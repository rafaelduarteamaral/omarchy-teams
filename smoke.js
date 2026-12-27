const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
module.exports=async function smoke(win,base,action) {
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
}
