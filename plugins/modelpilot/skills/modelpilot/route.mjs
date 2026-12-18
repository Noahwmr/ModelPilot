import {readFileSync,existsSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'

import {classify,selection,parseTasks} from './classify.mjs'
export function route(task,options={}){
  if(typeof task!=='string'||!task.trim())throw Error('Supply a task')
  return selection(classify(task),options)
}
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

export function plan(input,settings={}){
  const {overlay=true,maxTasks=6,maxAstra=1,retries=1,...opts}=settings
  if(typeof overlay!=="boolean"||![maxTasks,maxAstra,retries].every(Number.isSafeInteger)||maxTasks<1||maxAstra<0||![0,1].includes(retries)) throw Error('Invalid limits')
  const tasks=parseTasks(input)
  if(!Array.isArray(tasks)||!tasks.length||tasks.length>maxTasks) throw Error('Check task count and maxTasks')
  let left=maxAstra
  const steps=tasks.map(raw=>{
    const item=typeof raw==='string'?{task:raw}:raw
    if(!item||typeof item.task!=='string'||!item.task.trim())throw Error('Each task needs nonempty text')
    const task=item.task.trim()
    const kind=item.kind??classify(task)
    const pick=selection(kind,opts)
    if(pick.model.endsWith('astra')){
      if(left===0)return {task,kind,...selection(kind,{...opts,allowAstra:false}),limited:true}
      left--
    }
    return {task,kind,...pick}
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
      current={...step,...selection('complex',opts),feedback:report.slice(0,800)}
      report=launch(current,done)
    }
    if(!/^DONE:\s*\S/.test(report)) throw Error('Stopped before next step. '+report)
    done.push(report.slice(0,900))
  }
  return done
}

import {analyze} from './analyze.mjs'
import {indicator} from './indicator.mjs'
import {generator,contract,targets,originals} from './generate.mjs'

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  if(process.argv.slice(2).includes('--help')){
    console.log('Pipe a task or JSON array to node route.mjs [--smart] [--run | --preview-files | --generate | --preview-edit | --edit]. Default: offline preview. --smart spends one Luna call on classification.')
    process.exit(0)
  }
  const smart=process.argv.slice(2).includes('--smart')
  const args=process.argv.slice(2).filter(a=>a!=='--smart')
  if(args.length>1||args.some(a=>!['--run','--generate','--edit','--preview-edit','--preview-files'].includes(a))) throw Error('Use --run, --generate, --edit, --preview-edit or --preview-files')
  const input=readFileSync(0,'utf8')
  const settings=existsSync('modelpilot.json')?JSON.parse(readFileSync('modelpilot.json','utf8')):{}
  let batch=plan(input,settings)
  const cli=process.platform==='win32'?'codex.exe':'codex'
  if(smart||['--run','--generate','--edit'].includes(args[0])){
    const login=spawnSync(cli,['login','status'],{encoding:'utf8'})
    if(login.status!==0||!/logged in using chatgpt/i.test(login.stdout+login.stderr))throw Error('ChatGPT sign-in required')
  }
  if(smart)batch=plan(analyze(batch.steps,cli),settings)
  console.log(JSON.stringify(batch.steps,null,2))
  const edit=args[0]==='--edit'
  if(edit||args[0]==='--preview-edit') originals(batch.steps,process.cwd())
  const generate=edit||args[0]==='--generate'
  if(generate||args[0]==='--preview-files') targets(batch.steps)
  if(generate||args[0]==='--run'){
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
        'ModelPilot worker. Follow the language and domain of the task. Do only the current step. No delegation or routing. Respect global constraints. Verify work. Start final message with DONE: and evidence, RETRY: only for safe technical retries or STOP: for blockers.',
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
