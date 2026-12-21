// Run with Node 24 from the app directory. No Docker or live credentials needed.
import assert from 'node:assert/strict'
import {test} from 'node:test'
import fs from 'node:fs'
const load=path=>import('data:text/javascript;base64,'+fs.readFileSync(path).toString('base64'))
const {default:h,queueWaitMs}=await load('sandbox-handlers.mjs.template')
const {default:manifest}=await load('sandbox-manifest.mjs.template')
test('queue choices, deadlines and shutdown',async t=>{
  let value
  t.mock.method(fs,'readFileSync',path=>{
    assert.equal(path,'/control/queue-timeout')
    return value+'\n'
  })
  t.mock.method(fs,'existsSync',()=>false)
  for(const [option,minutes] of Object.entries({'15m':15,'30m':30,'1h':60,'2h':120,'4h':240,'8h':480,'12h':720,invalid:240})){
    value=option
    assert.equal(queueWaitMs(),minutes*60000)
    assert.ok(manifest.environmentDrivers[0].defaultAcquireTimeoutMs>=queueWaitMs()+30000)
  }
  t.mock.timers.enable({apis:['Date','setTimeout'],now:100000})
  value='4h'
  let done=false
  const result=assert.rejects(h.onEnvironmentAcquireLease({}),/queue timed out/).then(()=>{done=true})
  t.mock.timers.tick(4*3600000-1)
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(done,false)
  t.mock.timers.tick(1)
  await result
  const canceled=assert.rejects(h.onEnvironmentAcquireLease({}),/shutting down/)
  await h.onShutdown()
  await canceled
})
