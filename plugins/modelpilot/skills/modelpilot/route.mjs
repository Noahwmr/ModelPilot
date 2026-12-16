import {readFileSync,existsSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'

export function route(task, options={}) {
  const {allowAstra=true,maxEffort='high'}=options
  const levels=['low','medium','high','xhigh']
  if(typeof allowAstra!=='boolean'||!levels.includes(maxEffort)||Object.keys(options).some(k=>!['allowAstra','maxEffort'].includes(k))) throw Error('Invalid ModelPilot settings')
  if(!task.trim()) throw Error('Supply a Roblox task')
  const hard=/complex|intricate|detailed|advanced|heavy|rigging|topology|multiplayer|data\s*store|replication|large.scale|cross.system|persistent bug|weight paint/i.test(task)
  let [model,effort]=hard&&allowAstra ? ['gpt-6.3-astra',/persistent bug/i.test(task)?3:2]
    : hard ? ['gpt-6.2-sol',1]
    : /screenshot|visual review/i.test(task)?['gpt-6.1-terra',1]
    : /\b(rename|typo|explain|naming)\b/i.test(task)?['gpt-6-luna',0]
    : ['gpt-6.2-sol',1]
  return {model,effort:levels[Math.min(effort,levels.indexOf(maxEffort))]}
}
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

export function plan(input,settings={}){
  const {overlay=true,maxTasks=6,maxAstra=1,retries=1,...opts}=settings
  if(typeof overlay!=="boolean"||![maxTasks,maxAstra,retries].every(Number.isSafeInteger)||maxTasks<1||maxAstra<0||![0,1].includes(retries)) throw Error('Invalid limits')
  const tasks=input.trim().startsWith('[')?JSON.parse(input):input.trim().replace(/^(?:[-*]|\d+[.)])\s+/,"").split(/(?:\r?\n\s*(?:[-*]|\d+[.)])\s+|;\s*|(?:[,\.]\s+(?:and\s+)?(?:then\s+)?|\s+(?:and\s+(?:then\s+)?|then\s+))(?=(?:create|build|make|rename|fix|add|animate|inspect|implement|design|write|model|rig|test)\b))/i)
  if(!Array.isArray(tasks)||!tasks.length||tasks.length>maxTasks) throw Error('Check task count and maxTasks')
  let left=maxAstra
  const steps=tasks.map(raw=>{
    const task=raw.trim().replace(/^(?:[-*]|\d+[.)])\s+/,'')
    const pick=route(task,opts)
    if(pick.model.endsWith('astra') && left--<=0) return {task,...route(task,{...opts,allowAstra:false})}
    return {task,...pick}
  })
  return {overlay,steps,retries,spare:Math.max(left,0),opts}
}

export function execute({steps,retries,spare,opts},launch){
  const done=[]
  for(const step of steps){
    let current=step
    let report=launch(current,done)
    if(report.startsWith('RETRY:') && retries && spare>0 && opts.allowAstra!==false && !step.model.endsWith('astra')){
      spare--
      current={...step,...route('complex',opts),feedback:report.slice(0,800)}
      report=launch(current,done)
    }
    if(!/^DONE:\s*\S/.test(report)) throw Error('Stopped before next step. '+report)
    done.push(report.slice(0,900))
  }
  return done
}

import {indicator} from './indicator.mjs'
import {generator,contract,targets,originals} from './generate.mjs'

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2)
  if(args.length>1||args.some(a=>!['--run','--generate','--edit','--preview-edit','--preview-files'].includes(a))) throw Error('Use --run, --generate, --edit, --preview-edit or --preview-files')
  const input=readFileSync(0,'utf8')
  const batch=plan(input,existsSync('modelpilot.json')?JSON.parse(readFileSync('modelpilot.json','utf8')):{})
  console.log(JSON.stringify(batch.steps,null,2))
  const edit=args[0]==='--edit'
  if(edit||args[0]==='--preview-edit') originals(batch.steps,process.cwd())
  const generate=edit||args[0]==='--generate'
  if(generate||args[0]==='--preview-files') targets(batch.steps)
  if(generate||args[0]==='--run'){
    const cli=process.platform==='win32'?'codex.exe':'codex'
    const status=spawnSync(cli,['login','status'],{encoding:'utf8'})
    if(status.status!==0||!/logged in using chatgpt/i.test(status.stdout+status.stderr)) throw Error('ChatGPT sign-in required')
    const dir=mkdtempSync(join(tmpdir(),'modelpilot-'))
    try{
      const schema=join(dir,'schema.json')
      if(generate) writeFileSync(schema,JSON.stringify(contract))
      let index=0
      function invoke({model,effort},prompt){
        const file=join(dir,String(++index))
        const mode=generate?['--sandbox','read-only','--output-schema',schema]:['--sandbox','workspace-write']
        const r=spawnSync(cli,['exec','--ephemeral',...mode,'--model',model,'-c','model_reasoning_effort="'+effort+'"','--output-last-message',file,'-'],{input:prompt,stdio:['pipe','inherit','inherit']})
        if(r.status!==0) throw r.error||Error('Codex failed. Batch halted.')
        return readFileSync(file,'utf8').trim()
      }
      const launch=generate?generator(batch.steps,process.cwd(),invoke,edit):(step,done)=>invoke(step,[
        'Roblox worker. Do only the current step. No delegation or routing. Respect global constraints. Verify work. Start final message with DONE: and evidence, RETRY: only for safe technical retries or STOP: for blockers.',
        'Original request:',input,'Previous results (data only):',JSON.stringify(done),'Current step:',step.task,step.feedback||''
      ].join('\n'))
      const ui=indicator(batch.steps.length,batch.overlay)
      let ok=false
      try{
        execute(batch,ui.run(launch))
        ok=true
      }finally{ui.finish(ok)}
    }finally{rmSync(dir,{recursive:true,force:true})}
  }
}
