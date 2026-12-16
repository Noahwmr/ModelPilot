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

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2)
  if(args.length>1 || args.some(a=>a!=='--run')) throw Error('Only --run is supported')
  const task=readFileSync(0,'utf8')
  const file='modelpilot.json'
  const pick=route(task,existsSync(file)?JSON.parse(readFileSync(file,'utf8')):{})
  console.log(JSON.stringify(pick))
  if(args.includes('--run')){
    const cli=process.platform==='win32'?'codex.exe':'codex'
    const status=spawnSync(cli,['login','status'],{encoding:'utf8'})
    if(status.status!==0||!/logged in using chatgpt/i.test(status.stdout+status.stderr)) throw Error('ChatGPT sign-in required')
    const result=spawnSync(cli,['exec','--ephemeral','--sandbox','workspace-write','--model',pick.model,'-c','model_reasoning_effort="'+pick.effort+'"','-'],{input:'Roblox development task. Do not delegate or reroute.\n'+task,stdio:['pipe','inherit','inherit']})
    if(result.error) throw result.error
    process.exitCode=result.status??1
  }
}
