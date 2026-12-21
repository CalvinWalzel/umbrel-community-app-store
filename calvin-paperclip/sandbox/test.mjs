import assert from 'node:assert/strict'
import h from './sandbox-handlers.mjs'
const probe=await h.onEnvironmentProbe()
console.log(probe)
assert(probe.ok)
const acquire=()=>h.onEnvironmentAcquireLease({})
const run=(lease,script,extra={})=>h.onEnvironmentExecute({lease,command:'sh',args:['-ec',script],...extra})
const [first,second]=await Promise.all([acquire(),acquire()])
assert.notEqual(first.providerLeaseId,second.providerLeaseId)
await assert.rejects(h.onEnvironmentAcquireLease({requestedExpiresAt:new Date(Date.now()+500).toISOString()}),/queue timed out/)
const order=[]
const third=acquire().then(l=>{order.push(3);return l})
const fourth=acquire().then(l=>{order.push(4);return l})
const r=await run(first,`test ! -e /var/run/docker.sock
test ! -e /paperclip/instances
test ! -w /control
test ! -w /opt/broker.mjs
grep -q 'CapEff:.*0000000000000000' /proc/self/status
echo hello > AGENTS.md
cat`,{stdin:'hello'})
assert.equal(r.stdout,'hello',JSON.stringify(r))
const js=`
const child=require('child_process').spawn('codex',['app-server','-c','default_permissions="paperclip-runner-external-sandbox"','-c','permissions.paperclip-runner-external-sandbox.filesystem={":root"="write"}','-c','permissions.paperclip-runner-external-sandbox.network.enabled=true'],{stdio:['pipe','pipe','inherit']})
function send(id,method,params){child.stdin.write(JSON.stringify({id,method,params})+'\\n')}
send(1,'initialize',{clientInfo:{name:'probe',version:'1'},capabilities:{experimentalApi:true}})
require('readline').createInterface({input:child.stdout}).on('line',line=>{
 const r=JSON.parse(line)
 if(r.error) throw Error(r.error.message)
 if(r.id===1) send(2,'thread/start',{permissions:'paperclip-runner-external-sandbox',cwd:process.cwd(),ephemeral:true,approvalPolicy:'never'})
 if(r.id===2 && r.result.thread){console.log('thread OK'); child.stdin.end()}
})
setTimeout(()=>process.exit(1),15000).unref()
`
const thread=await h.onEnvironmentExecute({lease:first,command:'node',args:['-e',js]})
console.log(thread.stdout,thread.exitCode)
assert.match(thread.stdout,/thread OK/,thread.stderr)
const releaseStarted=Date.now()
await h.onEnvironmentReleaseLease(first)
assert.equal((await run(second,"test ! -e AGENTS.md")).exitCode,0)
const next=await third
assert.ok(Date.parse(next.expiresAt)>=releaseStarted+3599500)
assert.deepEqual(order,[3])
await h.onEnvironmentReleaseLease(second)
const last=await fourth
assert.deepEqual(order,[3,4])
await h.onEnvironmentReleaseLease(last)
await assert.rejects(run(first,'true'),/Unknown lease/)
assert.equal((await run(next,'test ! -e AGENTS.md')).exitCode,0)
await h.onEnvironmentDestroyLease(next)
console.log('Reset, exclusion, stale lease and isolation checks passed')
