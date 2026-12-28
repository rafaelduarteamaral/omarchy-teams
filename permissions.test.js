const test=require('node:test')
const assert=require('node:assert/strict')
const {install}=require('./permissions')
const url='https://teams.microsoft.com/'
const external='https://login.microsoftonline.com/'
function setup(pick) {
  const session={
    setPermissionCheckHandler(fn){this.check=fn},
    setPermissionRequestHandler(fn){this.request=fn},
    setDisplayMediaRequestHandler(fn){this.share=fn}
  }
  install(session,pick)
  return session
}
test('permission checks and requests agree for Teams and embedded pages',()=>{
  const s=setup()
  for (const origin of [url,'https://teams.cloud.microsoft/','https://teams.live.com/',external,
    'https://teams.microsoft.com.evil.example/','http://teams.microsoft.com/','https://teams.microsoft.com:9000/','null']) {
    const trusted=[url,'https://teams.cloud.microsoft/','https://teams.live.com/'].includes(origin)
    const grants=['notifications','fullscreen','media','clipboard-sanitized-write']
    for (const name of [...grants,'display-capture','geolocation','clipboard-read','usb','serial','hid','fileSystem','midi','unknown']) {
      for (const top of [url,external]) {
        const wc={getURL:()=>top}
        const expected=trusted && top===url && grants.includes(name)
        assert.equal(s.check(wc,name,origin),expected)
        let result
        s.request(wc,name,value=>result=value,{requestingUrl:origin})
        assert.equal(result,expected)
      }
    }
  }
})
const request=()=>({frame:{url,top:{url},isDestroyed:()=>false},securityOrigin:url,userGesture:true,videoRequested:true})
async function share(s,req=request()) {
  const results=[]
  await s.share(req,value=>results.push(value))
  assert.equal(results.length,1)
  return results[0]
}
test('untrusted, inactive and audio-only requests never open a picker',async()=>{
  let calls=0
  const s=setup(()=>++calls)
  for(const changes of [{userGesture:false},{videoRequested:false},{frame:null},{securityOrigin:external},
    {frame:{...request().frame,top:{url:external}}},{frame:{...request().frame,isDestroyed:()=>true}}]) {
    assert.equal(await share(s,{...request(),...changes}),null)
  }
  assert.equal(calls,0)
})
test('cancellation, navigation and concurrent requests across accounts',async()=>{
  assert.equal(await share(setup(()=>null)),null)
  const req=request()
  let resolve
  const first=share(setup(()=>new Promise(done=>{resolve=done})),req)
  const second=setup(()=>({id:'chosen'}))
  assert.equal(await share(second),null)
  req.frame.url=external
  resolve({id:'stale'})
  assert.equal(await first,null)
  assert.deepEqual(await share(second),{video:{id:'chosen'}})
})
