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
