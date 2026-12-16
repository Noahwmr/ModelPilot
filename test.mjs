import assert from 'node:assert/strict'
import {route} from './skills/modelpilot/route.mjs'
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
