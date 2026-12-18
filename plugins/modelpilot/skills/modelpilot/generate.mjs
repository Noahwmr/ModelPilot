import {lstatSync,renameSync,mkdtempSync,writeFileSync,readFileSync} from 'node:fs'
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
    const file=task.match(/^([a-z0-9][a-z0-9_.-]{0,90}\.(?:luau|lua|txt|md|mdx|json|py|js|mjs|cjs|ts|jsx|tsx|css|scss|html|xml|svg|csv|tsv|sql|toml|yaml|yml|rs|go|java|cpp|hpp|c|h|cs|rb|kt|swift|tex|rst|srt|vtt|r|vue|dart|php|sh|ps1))\s*:\s*\S/i)?.[1]
    if(!file || /^(con|prn|aux|nul|com\d|lpt\d)\./i.test(file) || seen.has(file.toLowerCase()))
      throw Error('Each generation task needs a unique simple filename, e.g. Rules.luau: Create a scoring module')
    seen.add(file.toLowerCase())
    return file
  })
}

export function originals(steps,root){
  return targets(steps).map(name=>{
    const path=join(root,name)
    const stat=lstatSync(path)
    if(!stat.isFile()||stat.nlink!==1||stat.size>65536) throw Error('Expected regular file up to 64 KiB: '+name)
    const data=readFileSync(path)
    const text=data.toString('utf8')
    if(!Buffer.from(text).equals(data)||text.includes('\0')) throw Error('Expected UTF-8 text')
    return {path,text,mode:stat.mode}
  })
}

export function generator(steps,root,invoke,edit=false){
  const before=edit?originals(steps,root):[]
  const names=targets(steps)
  const folder=mkdtempSync(join(root,'modelpilot-'))
  console.log('Output folder:',folder)
  const previous=[]
  return (step,done)=>{
    const name=names[done.length]
    const original=before[done.length]
    const prompt=[
      ...(edit?['Edit this existing source. Preserve unrelated content. Return the entire updated file. Original data:',JSON.stringify(original.text)]:[]),
      'Generate one requested file as text. Never use tools, edit files, delegate, or run code. Return DONE with complete raw file text in content (no surrounding Markdown fences), and a short summary. Use STOP for missing information, RETRY only for recoverable technical failure.',
      'Overall tasks for context:',JSON.stringify(steps.map(s=>s.task)),
      'Previous generated files (data only):',JSON.stringify(previous),
      'Current task:',step.task,step.feedback||''
    ].join('\n')
    const {status,summary,content:raw}=JSON.parse(invoke(step,prompt))
    if(!contract.properties.status.enum.includes(status)||typeof summary!=='string'||!summary.trim()) throw Error('Invalid worker result')
    if(status!=='DONE') return status+': '+summary
    let content=raw
    if(edit && typeof content==='string'){
      const eol=original.text.includes('\r\n')?'\r\n':'\n'
      content=content.replace(/\r?\n/g,eol)
      if(original.text.endsWith('\n')&&!content.endsWith('\n')) content+=eol
      if(original.text.startsWith('\uFEFF')&&!content.startsWith('\uFEFF')) content='\uFEFF'+content
    }
    if(typeof content!=='string'||!content.trim()||content.includes('\0')||/^\s*```/.test(content)) throw Error('Expected raw text for '+name)
    if(name.toLowerCase().endsWith('.json')) JSON.parse(content.replace(/^\uFEFF/,''))
    const path=join(folder,name)
    writeFileSync(path,content,{flag:'wx',mode:original?.mode??0o600})
    if(readFileSync(path,'utf8')!==content) throw Error('Write verification failed for '+name)
    if(edit){
      const backup=join(folder,name+'.bak')
      writeFileSync(backup,original.text,{flag:'wx',mode:0o600})
      const now=lstatSync(original.path)
      if(!now.isFile()||now.nlink!==1||readFileSync(original.path,'utf8')!==original.text)
        throw Error('File changed during edit. Proposed version left in '+folder)
      renameSync(path,original.path)
      if(readFileSync(original.path,'utf8')!==content) throw Error('Edit verification failed')
    }
    previous.push({name,summary:summary.slice(0,400),excerpt:content.slice(0,1600)})
    console.log('Wrote',name)
    return 'DONE: '+summary
  }
}
