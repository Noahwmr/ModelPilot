import {createInterface} from 'node:readline'
import {spawn} from 'node:child_process'
import {writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

export function indicator(total,overlay=true,onPick){
  let folder,child,active
  if(overlay && process.platform==='win32'){
    folder=mkdtempSync(join(tmpdir(),'modelpilot-ui-'))
    const script=fileURLToPath(new URL('./indicator.ps1',import.meta.url))
    child=spawn('pwsh.exe',['-NoProfile','-NonInteractive','-STA','-File',script,folder,String(process.pid)],{windowsHide:true,stdio:['ignore',onPick?'pipe':'ignore','ignore']})
    child.on('error',()=>{console.warn('Overlay unavailable. See terminal.');rmSync(folder,{recursive:true,force:true})})
    child.on('exit',code=>{if(code) console.warn('Panel unavailable. See terminal.')})
    if(onPick){
      const picks=createInterface({input:child.stdout})
      picks.on('line',line=>{if(/^(luna|sol|terra|astra)$/.test(line))onPick(line)})
      child.stdout.unref()
    }
    child.unref()
  }
  if(overlay && process.platform==='linux' && (process.env.DISPLAY || process.env.WAYLAND_DISPLAY)){
    folder=mkdtempSync(join(tmpdir(),'modelpilot-ui-'))
    const script=fileURLToPath(new URL('./linux-indicator.mjs',import.meta.url))
    child=spawn(process.execPath,[script,folder,String(process.pid),onPick?'live':'batch'],{
      stdio:['ignore',onPick?'pipe':'ignore','ignore']
    })
    child.on('error',()=>console.warn('Linux panel unavailable. See terminal.'))
    child.on('exit',code=>{if(code)console.warn('Linux panel unavailable. See terminal.')})
    if(onPick){
      const picks=createInterface({input:child.stdout})
      picks.on('line',line=>{if(/^(luna|sol|terra|astra)$/.test(line))onPick(line)})
      child.stdout.unref()
    }
    child.unref()
  }
  function show(state){
    if(!active)return
    const {index,model,effort}=active
    const label='[ModelPilot] '+state+'  |  '+index+'/'+total+'  |  '+model+'  |  '+effort
    console.error(process.stderr.isTTY?'\x1b[1;36m'+label+'\x1b[0m':label)
    if(folder){
      try{writeFileSync(join(folder,'state.json'),JSON.stringify({...active,state,total,live:!!onPick}))}catch{}
    }
  }
  return {
    run(fn){return (step,done)=>{
      active={index:done.length+1,model:step.model,effort:step.effort}
      show(step.feedback?'Retrying':'Running')
      return fn(step,done)
    }},
    finish(ok){show(ok?'Complete':'Stopped')}
  }
}
