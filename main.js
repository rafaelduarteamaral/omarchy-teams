const {app, nativeTheme, BrowserWindow, WebContentsView, ipcMain, shell, dialog} = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const activity = require('./activity')
const test = process.argv.includes('--smoke')
const base = test ? fs.mkdtempSync(path.join(app.getPath('temp'),'teams-test-'))
  : path.join(app.getPath('appData'),'omarchy-teams')
fs.mkdirSync(base,{recursive:true,mode:0o700})
app.setPath('userData',base)
const url = 'https://teams.microsoft.com/'
let width = 184
const views = []
let win, active = -1, accounts
function readAccounts() {
  const file = path.join(base,'accounts.json')
  if (!fs.existsSync(file)) {
    const list = [1,2].map(n => ({id:'account-'+n,name:'Teams '+n}))
    fs.writeFileSync(file,JSON.stringify(list,null,2),{mode:0o600})
  }
  const list = JSON.parse(fs.readFileSync(file,'utf8'))
  if (!Array.isArray(list) || !list.length || list.length>12 ||
      list.some(a=>typeof a.id!=='string' || !/^[a-z0-9-]{1,40}$/.test(a.id)
        || typeof a.name!=='string' || !a.name.trim() || a.name.length>60)
      || new Set(list.map(a=>a.id)).size!==list.length) throw Error(file)
  return list.map(({id,name})=>({id,name,count:null}))
}
function update() {
  if (win && !win.isDestroyed()) win.webContents.send('accounts',{accounts,active})
}
function resize() {
  const [w,h] = win.getContentSize()
  views[active]?.setBounds({x:width,y:0,width:Math.max(w-width,1),height:h})
}
function select(i) {
  if (!Number.isInteger(i) || !views[i]) return
  if (active>=0) views[active].setVisible(false)
  active=i
  resize()
  views[i].setVisible(true)
  views[i].webContents.focus()
  update()
}
function teams(u) {
  try {
    const {protocol,hostname}=new URL(u)
    return protocol==='https:' && /(^|\.)teams\.(microsoft\.com|live\.com|cloud\.microsoft)$/.test(hostname)
  } catch { return false }
}
function internal(u) {
  try {
    const {protocol,hostname}=new URL(u)
    return teams(u) || (protocol==='https:' && /^(login\.microsoftonline\.com|login\.live\.com|login\.microsoft\.com|account\.live\.com)$/.test(hostname))
  } catch { return false }
}
function guard(wc) {
  wc.on('will-navigate',(e,u)=>{
    if (!internal(u)) {
      e.preventDefault()
      if (u.startsWith('https://')) shell.openExternal(u)
    }
  })
  wc.setWindowOpenHandler(({url:u})=>{
    if (internal(u)) return {action:'allow',overrideBrowserWindowOptions:{
      webPreferences:{session:wc.session,sandbox:true,contextIsolation:true,nodeIntegration:false}
    }}
    if (u.startsWith('https://')) shell.openExternal(u)
    return {action:'deny'}
  })
  wc.on('did-create-window',child=>guard(child.webContents))
}
async function start() {
  accounts=readAccounts()
  if (test) accounts[0].name='<img src="x">'
  win=new BrowserWindow({width:1280,height:820,minWidth:780,minHeight:480,show:false,
    autoHideMenuBar:true,backgroundColor:'#191919',
    webPreferences:{offscreen:test,preload:path.join(__dirname,'preload.js'),sandbox:true,contextIsolation:true,nodeIntegration:false}})
  win.webContents.on('will-navigate',e=>e.preventDefault())
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  win.on('resize',resize)
  win.on('closed',()=>app.quit())
  ipcMain.on('select',(e,i)=>{if(e.sender===win.webContents) select(i)})
  ipcMain.on('refresh',e=>{if(e.sender===win.webContents && !test) views[active].webContents.loadURL(url).catch(()=>{})})
  await win.loadFile(path.join(__dirname,'sidebar.html'))
  await require('./theme').watch(theme=>{
    if(win.isDestroyed()) return
    width=theme.width
    nativeTheme.themeSource=theme.light?'light':'dark'
    win.setBackgroundColor(theme.bg)
    win.webContents.send('theme',theme)
    resize()
    update()
  })
  function shortcuts(event,input) {
    if(input.type==='keyDown' && input.alt && !input.control && !input.meta &&
       /^Digit[1-9]$/.test(input.code) && views[input.code[5]-1]) {
      event.preventDefault()
      select(input.code[5]-1)
    }
  }
  win.webContents.on('before-input-event',shortcuts)
  const loads=accounts.map((a,i)=>{
    const view=new WebContentsView({webPreferences:{partition:'persist:'+a.id,
      sandbox:true,nodeIntegration:false,contextIsolation:true,backgroundThrottling:false}})
    views.push(view)
    win.contentView.addChildView(view)
    view.setVisible(false)
    const wc=view.webContents
    wc.on("before-input-event",shortcuts)
    wc.setUserAgent(wc.getUserAgent().replace(/\S*Electron\/\S+|\S*electron\/\S+/gi,'').replace(/ +/g,' '))
    guard(wc)
    const allowed=(origin,p)=>teams(origin) && ['notifications','fullscreen','clipboard-sanitized-write'].includes(p)
    wc.session.setPermissionCheckHandler((_,p,origin)=>allowed(origin,p))
    wc.session.setPermissionRequestHandler((_,p,cb,d)=>cb(allowed(d.requestingUrl,p)))
    let busy=false
    async function check() {
      if (busy || wc.isDestroyed()) return
      busy=true
      try {
        const value=(test || teams(wc.getURL())) ? await wc.executeJavaScript('('+activity.toString()+')()') : null
        const count=typeof value==='string' && /^(?:\d{1,6}\+?|•)$/.test(value) ? value : null
        if (a.count!==count) {a.count=count;update()}
      } catch {} finally {busy=false}
    }
    wc.on('page-title-updated',check)
    wc.on('did-finish-load',check)
    const timer=setInterval(check,5000)
    wc.once('destroyed',()=>clearInterval(timer))
    return wc.loadURL(test?'data:text/html,<title>('+(i+1)+') Teams</title>':url).catch(()=>{})
  })
  select(0)
  if (!test) return win.show()
  await Promise.all(loads)
  await new Promise(r=>setTimeout(r,500))
  await win.webContents.executeJavaScript('document.querySelectorAll("nav button")[1].click()')
  await new Promise(r=>setTimeout(r,300))
  const labels=await win.webContents.executeJavaScript('Array.from(document.querySelectorAll("nav b"),el=>el.textContent)')
  if (await win.webContents.executeJavaScript('!!document.querySelector("nav img")')) throw Error('Unsafe label')
  if (active!==1 || labels.join()!=='1,2' || views[0].webContents.session===views[1].webContents.session) throw Error('Smoke test failed '+labels)
  if(process.env.PREVIEW_DIR) {
    views[active].setVisible(false)
    accounts=['Work','Studio','Projects','Personal'].map((name,i)=>({name,count:['3','0','12',null][i]}))
    await win.webContents.executeJavaScript('document.querySelector("nav").replaceChildren()')
    for(const mode of ['current','light']) {
      if(mode==='light') {
        const colors=fs.readFileSync('/usr/share/omarchy/themes/catppuccin-latte/colors.toml','utf8')
        const theme=require('./theme').parse(colors,'','monospace',6)
        width=theme.width
        win.webContents.send('theme',theme)
      }
      update()
      await new Promise(r=>setTimeout(r,250))
      const image=await win.webContents.capturePage({x:0,y:0,width,height:win.getContentSize()[1]},{stayHidden:true,stayAwake:true})
      fs.writeFileSync(path.join(process.env.PREVIEW_DIR,mode+'.png'),image.toPNG())
    }
  }
  console.log('PASS: isolated sessions, sidebar click, background badges')
  app.quit()
}
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance',()=>{if(win){win.restore();win.show();win.focus()}})
  app.whenReady().then(start).catch(e=>{
    console.error(e)
    if (!test) dialog.showErrorBox('Teams Sidebar',String(e))
    app.exit(1)
  })
}
