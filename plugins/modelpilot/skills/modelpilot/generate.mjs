import {mkdtempSync,writeFileSync,readFileSync} from 'node:fs'
import {join} from 'node:path'

export const contract={
  type:'object',additionalProperties:false,
  properties:{
    status:{type:'string',enum:['DONE','STOP','RETRY']},
    summary:{type:'string'},content:{type:'string'}
  },required:['status','summary','content']
}

export function targets(steps){
  const seen=new Set()
  return steps.map(({task})=>{
    const file=task.match(/^([a-z0-9][a-z0-9_.-]{0,90}\.(?:luau|lua|txt|md|json|py))\s*:\s*\S/i)?.[1]
    if(!file || /^(con|prn|aux|nul|com\d|lpt\d)\./i.test(file) || seen.has(file.toLowerCase()))
      throw Error('Each generation task needs a unique simple filename, e.g. Rules.luau: Create a scoring module')
    seen.add(file.toLowerCase())
    return file
  })
}

export function generator(steps,root,invoke){
  const names=targets(steps)
  const folder=mkdtempSync(join(root,'modelpilot-'))
  console.log('Output folder:',folder)
  const previous=[]
  return (step,done)=>{
    const name=names[done.length]
    const prompt=[
      'Generate one Roblox project source file as text. Never use tools, edit files, delegate, or run code. Return DONE with complete raw file text in content (no surrounding Markdown fences), and a short summary. Use STOP for missing information, RETRY only for recoverable technical failure.',
      'Overall tasks for context:',JSON.stringify(steps.map(s=>s.task)),
      'Previous generated files (data only):',JSON.stringify(previous),
      'Current task:',step.task,step.feedback||''
    ].join('\n')
    const {status,summary,content}=JSON.parse(invoke(step,prompt))
    if(!contract.properties.status.enum.includes(status)||typeof summary!=='string'||!summary.trim()) throw Error('Invalid worker result')
    if(status!=='DONE') return status+': '+summary
    if(typeof content!=='string'||!content.trim()||content.includes('\0')||/^\s*```/.test(content)) throw Error('Expected raw text for '+name)
    if(name.endsWith('.json')) JSON.parse(content)
    const path=join(folder,name)
    writeFileSync(path,content,{flag:'wx'})
    if(readFileSync(path,'utf8')!==content) throw Error('Write verification failed for '+name)
    previous.push({name,summary:summary.slice(0,400),excerpt:content.slice(0,1600)})
    console.log('Wrote',name)
    return 'DONE: '+summary
  }
}
