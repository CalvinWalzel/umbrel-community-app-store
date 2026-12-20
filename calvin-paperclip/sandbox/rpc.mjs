import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import assert from 'node:assert/strict'
const child=spawn('node',[process.argv[2]],{stdio:['pipe','pipe','inherit']})
const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]()
let id=0
async function call(method,params={}){
  child.stdin.write(JSON.stringify({jsonrpc:'2.0',id:++id,method,params})+'\n')
  for(;;){
    const r=JSON.parse((await lines.next()).value)
    if(r.id!==id)continue
    assert(!r.error,JSON.stringify(r.error))
    return r.result
  }
}
try {
  assert((await call('initialize',{config:{},manifest:{}})).ok)
  assert((await call('environmentProbe',{})).ok)
  const lease=await call('environmentAcquireLease')
  const {cwd}=await call('environmentRealizeWorkspace',{lease,workspace:{}})
  const result=await call('environmentExecute',{lease,cwd,command:'id',args:['-u']})
  assert.equal(result.stdout.trim(),'1001')
  assert.equal((await call('environmentReleaseLease',lease)).state,'destroyed')
  console.log('SDK lifecycle passed')
} finally {child.kill()}
