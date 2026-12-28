const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
module.exports=async function smoke(win,base,action,wc,testLinks,guard) {
  const execute=code=>win.webContents.executeJavaScript(code)
  const wait=async condition=>{
    for(let i=0;i<80;i++){
      if(await execute(condition)) return
      await new Promise(r=>setTimeout(r,50))
    }
    throw Error(condition)
  }
  action(['--teams-action=manage'])
  await wait('document.querySelectorAll("form").length===2')
  await execute('document.querySelector("input").value="Studio";document.querySelector("form").requestSubmit()')
  await wait('document.querySelector("nav span").textContent==="Studio"')
  await execute('document.querySelector("#add").click()')
  await wait('document.querySelectorAll("form").length===1')
  await execute('document.querySelector("input").value="Projects";document.querySelector("form").requestSubmit()')
  await wait('document.querySelectorAll("nav button").length===3 && document.querySelector("main").hidden')
  const accounts=JSON.parse(fs.readFileSync(path.join(base,'accounts.json')))
  assert.equal(accounts[0].id,'account-1')
  assert.equal(accounts[2].name,'Projects')
  action(['--teams-action=calendar'])
  await wait('document.querySelectorAll("time").length===3')
  if(process.env.PREVIEW_DIR){
    await new Promise(r=>setTimeout(r,200))
    const image=await win.webContents.capturePage()
    fs.writeFileSync(path.join(process.env.PREVIEW_DIR,'calendar.png'),image.toPNG())
  }
  action(['--teams-action=id-account-2'])
  await wait('document.querySelector("main").hidden && document.querySelectorAll("nav button")[1].getAttribute("aria-current")==="true"')
  console.log('PASS: menu actions, rename, add, calendar and account switch')

  // Serve test pages locally in the temporary profile with synthetic devices.
  const home='https://teams.microsoft.com/'
  const login='https://login.microsoftonline.com/'
  const outside='https://example.org/redirect-target'
  const requests=[]
  wc.session.protocol.handle('https',request=>{
    requests.push(request.url)
    if (request.url===home+'signin') return Response.redirect(login,302)
    if (request.url===home+'chain') return Response.redirect(login+'next',302)
    if (request.url===login+'next') return Response.redirect(outside,307)
    return new Response('<title>Media</title>',{headers:{'Content-Type':'text/html'}})
  })
  const share=`(async()=>{
    try {
      const stream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:true})
      const tracks=stream.getTracks()
      tracks.forEach(track=>track.stop())
      return tracks.map(track=>track.kind).join(',')
    } catch (error) { return error.name }
  })()`
  if (process.argv.includes('--portal-test')) {
    await wc.loadURL('https://teams.microsoft.com/')
    const result=await wc.executeJavaScript(share,true)
    console.log('Portal result:',result)
    assert.match(result,/^(video|AbortError|NotAllowedError)$/)
    return
  }
  const {WebContentsView}=require('electron')
  const calendar=new WebContentsView({webPreferences:{session:wc.session,sandbox:true}})
  guard(calendar.webContents,{background:true})
  for (const view of [wc,calendar.webContents]) {
    await view.loadURL(home+'signin')
    assert.equal(view.getURL(),login)
    requests.length=0
    await assert.rejects(view.loadURL(home+'chain'))
    assert.ok(requests.includes(login+'next'))
    assert.ok(!requests.includes(outside))
    assert.notEqual(view.getURL(),outside)
    assert.deepEqual(testLinks,[])
  }
  calendar.webContents.close()
  await wc.loadURL(home)
  requests.length=0
  const popupBlocked=new Promise(resolve=>wc.once('did-create-window',child=>{
    child.webContents.once('did-stop-loading',()=>resolve(child))
  }))
  await wc.executeJavaScript("void window.open('/chain')",true)
  const popup=await popupBlocked
  assert.ok(requests.includes(login+'next'))
  assert.ok(!requests.includes(outside))
  assert.notEqual(popup.webContents.getURL(),outside)
  assert.deepEqual(testLinks,[])
  popup.destroy()
  console.log('PASS: login allowed, external redirects blocked in account, calendar and popup')
  for (const target of ['_self','_blank']) {
    for (const href of ['https://example.org/a?x=1&y=2#b','http://example.org/']) {
      await wc.executeJavaScript(`{
        const a=document.createElement('a')
        a.href=${JSON.stringify(href)}
        a.target='${target}'
        a.click()
      }`,true)
      for(let n=0;n<40 && !testLinks.length;n++) await new Promise(r=>setTimeout(r,25))
      assert.deepEqual(testLinks.splice(0),[href])
      assert.equal(wc.getURL(),home)
    }
  }
  await wc.executeJavaScript("void window.open('file:///tmp/blocked')",true)
  assert.deepEqual(testLinks,[])
  console.log('PASS: external HTTP and HTTPS links routed to browser, Teams stays open')
  const capture=`(async()=>{
    try {
      const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:true})
      const tracks=stream.getTracks()
      tracks.forEach(track=>track.stop())
      return tracks.map(track=>track.kind).sort().join(',')
    } catch (error) { return error.name }
  })()`
  for (const host of ['teams.microsoft.com','teams.cloud.microsoft','teams.live.com','teams.microsoft.com.example.org']) {
    await wc.loadURL('https://'+host+'/')
    assert.equal(await wc.executeJavaScript(capture),
      host.endsWith('.example.org')?'NotAllowedError':'audio,video',host)
  }
  assert.match(await wc.executeJavaScript(share,true),/^(AbortError|NotAllowedError)$/)
  await wc.loadURL("https://teams.microsoft.com/")
  assert.equal(await wc.executeJavaScript(share,true),"video")
  console.log('PASS: Teams audio, video and screen sharing, unrelated origin denied')
}
