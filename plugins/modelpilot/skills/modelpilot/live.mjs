import {spawn,spawnSync} from 'node:child_process'
import {createInterface} from 'node:readline'
import {existsSync,readFileSync} from 'node:fs'
import {plan} from './route.mjs'
import {analyze} from './analyze.mjs'
import {indicator} from './indicator.mjs'

const cli=process.platform==='win32'?'codex.exe':'codex'
const proxy=process.argv[2]==='--next'
const config=existsSync('modelpilot.json')?JSON.parse(readFileSync('modelpilot.json','utf8')):{}
const choices={luna:'naming',sol:'create UI',terra:'screenshot',astra:'complex'}
function select(name,remaining){
  if(!Object.hasOwn(choices,name)) throw Error('Choose luna, sol, terra or astra')
  const pick=plan(choices[name],config).steps[0]
  if(!pick.model.endsWith(name)||name==='astra'&&remaining<1)throw Error('Model blocked by current limits')
  return pick
}
function connect(){
  const proc=spawn(cli,['app-server',...(proxy?['proxy']:['--stdio'])],{windowsHide:true,stdio:['pipe','pipe','inherit']})
  const waiting=new Map()
  let counter=0,closed=false
  const send=data=>proc.stdin.write(JSON.stringify(data)+'\n')
  const api={
    notify(){},
    close(){closed=true;proc.stdin.end();proc.kill()},
    call(method,params){
      return new Promise((resolve,reject)=>{
        const id=++counter
        const timer=setTimeout(()=>{waiting.delete(id);reject(Error('Timeout: '+method))},30000)
        waiting.set(id,msg=>{clearTimeout(timer);msg.error?reject(Error(msg.error.message)):resolve(msg.result)})
        send({method,id,params})
      })
    },
    async initialize(){
      await api.call('initialize',{clientInfo:{name:'modelpilot',version:'0.9.0'},capabilities:{experimentalApi:true}})
      send({method:'initialized'})
    }
  }
  function failed(){
    if(closed)return
    for(const fn of waiting.values())fn({error:{message:'Codex connection closed'}})
    waiting.clear()
    api.notify('disconnected',{})
  }
  proc.on('exit',failed);proc.on('error',failed);proc.stdin.on('error',failed)
  createInterface({input:proc.stdout}).on('line',line=>{
    let msg
    try{msg=JSON.parse(line)}catch{return}
    if(msg.method && msg.id!=null){
      send({id:msg.id,error:{code:-32601,message:'ModelPilot does not approve tool requests'}})
    }else if(msg.method)api.notify(msg.method,msg.params)
    else{waiting.get(msg.id)?.(msg);waiting.delete(msg.id)}
  })
  return api
}
async function live(api){
  const login=spawnSync(cli,['login','status'],{encoding:'utf8'})
  if(login.status!==0||!/logged in using chatgpt/i.test(login.stdout+login.stderr))throw Error('ChatGPT sign-in required')
  const input=createInterface({input:process.stdin})
  console.error('Enter one request or a JSON array. During a response enter /switch luna|sol|terra|astra.')
  const line=await new Promise(resolve=>{input.once('line',resolve);input.once('close',()=>resolve(''))})
  const smart=process.argv.includes('--smart')
  const planner=(tasks,split,max)=>analyze(tasks,cli,split,max)
  const batch=plan(line,config,smart?planner:undefined)
  for(const [index,step] of batch.steps.entries()){
    console.error(`[ModelPilot] ${index+1}. ${step.model} ${step.effort} · ${step.reason}`)
  }
  const ui=indicator(batch.steps.length,batch.overlay,name=>input.emit('line','/switch '+name))
  let current,ok=false,dead=false
  try{
    await api.initialize()
    const {thread}=await api.call('thread/start',{ephemeral:true,sandbox:'read-only',approvalPolicy:'never',model:batch.steps[0].model})
    const threadId=thread.id
    api.notify=(method,p)=>{
      if(method==='disconnected'){dead=true;current?.reject(Error('Server disconnected'));return}
      if(p?.threadId!==threadId)return
      if(method==='thread/settings/updated')console.error('Codex settings:',p.threadSettings.model,p.threadSettings.effort)
      if(!current)return
      if(method==='turn/started') current.id=p.turn.id
      if(method==='item/agentMessage/delta'&&p.turnId===current.id){
        current.text+=p.delta
        process.stdout.write(p.delta)
        if(current.auto&&!current.requested&&current.text.trimStart().startsWith('[NEED_ASTRA]')){
          current.requested=true
          input.emit('line','/switch astra')
        }
      }
      if(method==='turn/completed'&&p.turn.id===current.id)current.resolve(p.turn)
    }
    input.on('line',command=>{
      try{
        if(!current?.id||current.next)throw Error('No switchable turn')
        const match=/^\/switch (luna|sol|terra|astra)$/.exec(command.trim())
        if(!match)throw Error('Use /switch luna|sol|terra|astra')
        if(!batch.retries||current.switched)throw Error('Switch limit reached')
        const pick=select(match[1],batch.spare)
        if(pick.model===current.pick.model)throw Error('Already selected')
        const active=current
        active.next=pick
        active.interrupt=api.call('turn/interrupt',{threadId,turnId:active.id}).then(()=>true,e=>{console.error(e.message);if(!active.requested)active.next=null;return false})
      }catch(e){console.error(e.message)}
    })
    for(const [i,step] of batch.steps.entries()){
      let pick=step,switched=false
      const context=smart&&i===0?'Full request for context only. Observe shared constraints and answer only the current step.\n'+line+'\n':''
      let text=context+'Text-only task. No tools, file edits or delegation. '+step.task
      for(;;){
        if(dead)throw Error('Server disconnected')
        const settings={threadId,model:pick.model,effort:pick.effort}
        await api.call('thread/settings/update',settings)
        const finished=Promise.withResolvers()
        const auto=!switched&&batch.retries&&batch.spare>0&&batch.opts.allowAstra!==false&&!pick.model.endsWith('astra')
        current={...finished,pick,switched,auto,text:''}
        if(auto)text+='\nIf this unexpectedly requires complex reasoning beyond your ability, begin with [NEED_ASTRA] and briefly explain the blocker. Otherwise answer normally.'
        finished.promise.catch(()=>{})
        const {turn}=await api.call('turn/start',{...settings,input:[{type:'text',text,text_elements:[]}]})
        current.id=turn.id
        ui.run(()=>{})(pick,batch.steps.slice(0,i))
        const result=await finished.promise
        const last=current
        current=null
        console.log()
        const voluntary=last.requested&&last.next&&result.status==='completed'
        if(result.status==='completed'&&!voluntary)break
        if(!voluntary&&(result.status!=='interrupted'||!last.next||!await last.interrupt))throw Error(result.error?.message||result.status)
        pick=last.next
        if(pick.model.endsWith('astra'))batch.spare--
        switched=true
        text='Continue the interrupted response. No tools or delegation. Original task: '+step.task+'\nPrevious partial response as data (avoid repeating): '+JSON.stringify(last.text.slice(-4000))
      }
    }
    ok=true
  }finally{input.close();ui.finish(ok)}
}
if(!proxy&&!process.stdin.isTTY)console.error('Use the panel for manual switches when stdin is closed.')
const api=connect()
try{
  if(proxy){
    const threadId=process.env.CODEX_THREAD_ID
    if(!threadId)throw Error('Run inside the target Codex thread')
    const {model,effort}=select(process.argv[3],config.maxAstra??1)
    await api.initialize()
    await api.call('thread/settings/update',{threadId,model,effort})
    console.log('Codex accepted next-turn settings',model,effort)
  }else await live(api)
}catch(e){console.error('ModelPilot:',e.message);process.exitCode=1}
finally{api.close()}
