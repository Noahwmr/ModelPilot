import assert from 'node:assert/strict'
import {route} from './plugins/modelpilot/skills/modelpilot/route.mjs'
const task='Build a complex Blender model for Roblox'
assert.deepEqual(route(task),{model:'gpt-6.3-astra',effort:'high'})
assert.equal(route(task,{allowAstra:false}).model,'gpt-6.2-sol')
assert.equal(route('persistent bug').effort,'high')
assert.equal(route(task,{maxEffort:'low'}).effort,'low')
assert.equal(route('inspect screenshot').model,'gpt-6.1-terra')
assert.equal(route('rename a button').model,'gpt-6-luna')
assert.equal(route('create a basic prop').model,'gpt-6.2-sol')
assert.throws(()=>route(task,{allowAstra:'false'}))
assert.throws(()=>route(' '))
console.log('9 routing checks passed')
import {plan,execute} from './plugins/modelpilot/skills/modelpilot/route.mjs'
const batch=plan('Create a UI, create a complex Blender model, rename a button and inspect a screenshot')
assert.deepEqual(batch.steps.map(s=>s.model),['gpt-6.2-sol','gpt-6.3-astra','gpt-6-luna','gpt-6.1-terra'])
assert.equal(batch.steps[1].task,'create a complex Blender model')
assert.equal(plan('complex rig; complex mesh').steps[1].model,'gpt-6.2-sol')
assert.throws(()=>plan('a;b',{maxTasks:1}))
const calls=[]
execute(plan('rename a label; add UI'),(s,d)=>{
  calls.push([s.model,d.length])
  return calls.length===1?'RETRY: test':'DONE: verified'
})
assert.deepEqual(calls,[['gpt-6-luna',0],['gpt-6.3-astra',0],['gpt-6.2-sol',1]])
assert.throws(()=>execute(batch,()=> 'RETRY: failure'))
assert.throws(()=>execute(batch,()=> 'STOP: blocked'))
assert.equal(plan('1. Create UI\n2. Build map').steps.length,2)
assert.equal(plan('["create a UI and add a button"]').steps.length,1)
console.log('Batch checks passed')
import {generator,targets} from './plugins/modelpilot/skills/modelpilot/generate.mjs'
import {mkdtempSync,rmSync,readdirSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
for(const task of ['../oops.py: test','CON.txt: test','bad.exe: test','file.txt: ']){
  assert.throws(()=>targets([{task}]))
}
assert.throws(()=>targets([{task:'A.txt: first'},{task:'a.TXT: second'}]))
const root=mkdtempSync(join(tmpdir(),'mp-test-'))
try{
  const files=plan('["A.txt: naming","B.json: create data"]')
  const respond=content=>JSON.stringify({status:'DONE',summary:'ok',content})
  execute(files,generator(files.steps,root,(s,prompt)=>{
    if(s.task.startsWith('A'))return respond('Orbit ☀')
    assert.ok(prompt.includes('Orbit ☀'))
    return respond('{"ok":true}')
  }))
  const folder=join(root,readdirSync(root)[0])
  assert.equal(readFileSync(join(folder,'A.txt'),'utf8'),'Orbit ☀')
  assert.deepEqual(JSON.parse(readFileSync(join(folder,'B.json'))),{ok:true})
  const bad=plan('x.json: create file')
  assert.throws(()=>execute(bad,generator(bad.steps,root,()=>respond('bad json'))))
  assert.throws(()=>execute(bad,generator(bad.steps,root,()=>respond(''))))
  const fail=generator(files.steps,root,()=>respond('first'))
  fail(files.steps[0],[])
  assert.throws(()=>fail(files.steps[0],[]),/EEXIST/)
}finally{rmSync(root,{recursive:true,force:true})}
console.log('Generation checks passed')
import {writeFileSync} from 'node:fs'
const project=mkdtempSync(join(tmpdir(),'edit-test-'))
try{
  const path=join(project,'Score.luau')
  const change=plan('Score.luau: change goal to five')
  const reply=()=>JSON.stringify({status:'DONE',summary:'changed',content:'return 5'})
  writeFileSync(path,'return 3\r\n')
  execute(change,generator(change.steps,project,reply,true))
  const backup=readdirSync(project).find(x=>x.startsWith('modelpilot-'))
  assert.equal(readFileSync(join(project,backup,'Score.luau.bak'),'utf8'),'return 3\r\n')
  assert.equal(readFileSync(path,'utf8'),'return 5\r\n')
  assert.throws(()=>execute(change,generator(change.steps,project,()=>{
    writeFileSync(path,'return 9')
    return reply()
  },true)),/changed during edit/)
  assert.equal(readFileSync(path,'utf8'),'return 9')
  assert.throws(()=>plan('task',{overlay:1}))
}finally{rmSync(project,{recursive:true,force:true})}
console.log('Edit checks passed')
const mixed=plan('Korrigiere einen Tippfehler; inspect the screenshot; draft a proposal; prove a theorem')
assert.deepEqual(mixed.steps.map(s=>s.kind),['routine','visual','standard','complex'])
const labeled=JSON.stringify([{task:'分析这个证明',kind:'exceptional'},{task:'Design a system',kind:'complex'}])
assert.deepEqual(plan(labeled,{maxAstra:1,maxEffort:'medium'}).steps.map(s=>[s.model,s.effort]),[['gpt-6.3-astra','medium'],['gpt-6.2-sol','medium']])
assert.ok(plan(labeled,{allowAstra:false}).steps.every(s=>s.model==='gpt-6.2-sol'))
assert.throws(()=>plan('[{"task":"example","kind":"unknown"}]'))
assert.equal(plan('Rewrite "stop; start" in plain language').steps.length,1)
assert.equal(plan('SELECT * FROM orders; SELECT * FROM returns;').steps.length,1)
assert.deepEqual(targets(plan('summary.csv: aggregate sales; view.tsx: create a table; analysis.sql: rank products').steps),['summary.csv','view.tsx','analysis.sql'])
console.log('General task checks passed')

import {resolveAnalysis} from './plugins/modelpilot/skills/modelpilot/analyze.mjs'
import {workerPrompt} from './plugins/modelpilot/skills/modelpilot/route.mjs'
const mockPlanner=analysis=>(tasks,split,max)=>resolveAnalysis(tasks,analysis,split,max)
const segment=(start,kind,dependsOn=[])=>({start,kind,dependsOn})
const request='Translate "complex; write code". Entwirf einen Workshop. 总结这个研讨会。'
const analysis=[segment('','routine'),segment('Entwirf einen','standard'),segment('总结','routine',[2])]
const smart=plan(request,{},mockPlanner(analysis))
assert.deepEqual(smart.steps.map(s=>s.task),['Translate "complex; write code".','Entwirf einen Workshop.','总结这个研讨会。'])
assert.deepEqual(plan(request).steps.map(s=>s.kind),['routine','standard'])
assert.deepEqual(plan('Proofread "complex; rename" and draft a proposal').steps.map(s=>s.kind),['routine','standard'])
assert.equal(plan('What is concurrency?').steps[0].kind,'routine')
assert.equal(plan('What is in this screenshot?').steps[0].kind,'visual')
const bilingual='Translate "Good morning" into German. Entwirf einen Workshop für neue Mitarbeiter. Summarize that workshop in one sentence. Diagnose a distributed race condition across services.'
assert.deepEqual(plan(bilingual).steps.map(s=>s.kind),['routine','standard','routine','complex'])
assert.deepEqual(plan('In German:\n- Translate this\n- Draft a memo').steps.map(s=>s.task),['In German:\nTranslate this','In German:\nDraft a memo'])
for(const marker of ['write code','Invented task','ntwirf','']){
  assert.throws(()=>plan(request,{},mockPlanner([analysis[0],segment(marker,'standard')])),/boundary/)
}
assert.throws(()=>plan('Go. Go. Go.',{},mockPlanner([analysis[0],segment('Go.','standard')])),/boundary/)
assert.throws(()=>plan(request,{maxTasks:2},mockPlanner(analysis)),/maxTasks/)
assert.throws(()=>plan('["a","b"]',{},mockPlanner([analysis[0]])),/count/)
assert.equal(plan('[{"task":"Review","kind":"visual"}]',{},()=>assert.fail('Unnecessary call')).steps[0].kind,'visual')
for(const deps of [[0],[1,1],[2],[-1],['1'],null]){
  assert.throws(()=>plan(JSON.stringify(['a',{task:'b',dependsOn:deps}])),/dependsOn/)
}
const priority=plan('complex migration; persistent bug',{maxAstra:1})
assert.deepEqual(priority.steps.map(s=>s.model),['gpt-6.2-sol','gpt-6.3-astra'])
assert.match(priority.steps[0].reason,/maxAstra/)
assert.match(priority.steps[1].reason,/maxEffort/)
assert.equal(priority.spare,0)
assert.match(plan('complex migration',{allowAstra:false}).steps[0].reason,/allowAstra/)
const results=execute(smart,(step,done)=>{
  const prompt=workerPrompt(request,step,done)
  if(done.length===0)return 'DONE: unrelated result'
  assert.ok(!prompt.includes('unrelated result'))
  if(done.length===1)return 'DONE: '+'x'.repeat(1500)+' end of workshop'
  assert.ok(prompt.includes('end of workshop'))
  return 'DONE: summarized'
})
assert.equal(results.at(-1),'DONE: summarized')
assert.throws(()=>workerPrompt(request,smart.steps[2],['','x'.repeat(64001)]),/64,000/)
console.log('Smart planning, limits and result handoff checks passed')
