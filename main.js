const {app, nativeTheme, BrowserWindow, WebContentsView, ipcMain, shell, dialog} = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const {teams,install:installPermissions,pickScreen}=require('./permissions')
const activity = require('./activity')
const chat = require('./chat')
const calendar = require('./calendar')
const {randomUUID}=require('node:crypto')
let lastBar='',ready=false
function save(file,data) {
  const target=path.join(base,file)
  fs.writeFileSync(target+'.tmp',JSON.stringify(data,null,2),{mode:0o600})
  fs.renameSync(target+'.tmp',target)
}
function action(args) {
  const key=args.find(arg=>arg.startsWith('--teams-action='))?.slice(15)
  if(!ready) return
  if(key==='open') return select(active)
  if(key?.startsWith('id-')) return select(accounts.findIndex(a=>a.id===key.slice(3)))
  if(['calendar','manage','add'].includes(key)) showPanel(key)
}
function showPanel(key) {
  cancelCalendar()
  views[active]?.setVisible(false)
  win.webContents.focus()
  win.webContents.send('panel',key)
  if(key==='calendar') refreshCalendar()
}
let generation=0
const collectors=new Set()
function cancelCalendar() {
  generation++
  for(const wc of collectors) if(!wc.isDestroyed()) wc.close()
  collectors.clear()
}
function runPage(frame,fn) {
  return frame.executeJavaScript('('+fn.toString()+')()')
}
async function readFrames(wc) {
  const rows=[]
  for(const frame of wc.mainFrame.framesInSubtree) {
    if(!test && !teams(frame.url) && !/^https:\/\/outlook\.(office\.com|office365\.com|cloud\.microsoft)\//.test(frame.url)) continue
    if(frame===wc.mainFrame && !test && !await frame.executeJavaScript(`/calendar/i.test(location.href) || !!document.querySelector('[data-tid*="calendar-event"],[data-tid*="calendar-grid"],[aria-selected="true"][aria-label="Calendar"],[aria-selected="true"][aria-label="Calendário"],[data-event-id],[data-calitemid]')`)) continue
    const result=await runPage(frame,calendar.readCalendar).catch(()=>[])
    rows.push(...result.map(row=>calendar.normalize(row)).filter(Boolean))
  }
  return rows.slice(0,150)
}
async function collect(index,token) {
  const original=views[index].webContents
  if(!test && original.getURL() && !teams(original.getURL()) && !original.isLoading()) return 'login'
  if(!test && teams(original.getURL())) {
    const visible=await readFrames(original).catch(()=>[])
    if(visible.length) return visible
  }
  if(token!==generation) return 'unavailable'
  const view=new WebContentsView({webPreferences:{session:original.session,backgroundThrottling:false,sandbox:true,contextIsolation:true,nodeIntegration:false}})
  view.setBounds({x:0,y:0,width:1360,height:900})
  const wc=view.webContents
  collectors.add(wc)
  wc.setUserAgent(original.getUserAgent())
  guard(wc,{background:true})
  const when=new Date(Date.now()+86400000*(index+1)).toISOString()
  const fixture='<button aria-label="Calendar" onclick="document.querySelector(\'article\').hidden=false"></button><article hidden data-start="'+when+'">Meeting '+(index+1)+'</article>'
  let clicked=false,found=[],previous=''
  const deadline=setTimeout(()=>{if(!wc.isDestroyed()) wc.close()},32000)
  try {
    await wc.loadURL(test?'data:text/html,'+encodeURIComponent(fixture):url)
    for(let pass=0;pass<32 && token===generation && !wc.isDestroyed();pass++) {
      if(!test && !teams(wc.getURL())) {
        await new Promise(r=>setTimeout(r,650))
        if(pass>=9) return 'login'
        continue
      }
      if(!clicked) clicked=await runPage(wc.mainFrame,calendar.openCalendar)
      if(clicked) {
        const rows=await readFrames(wc)
        if(rows.length) {
          found=rows.slice(0,150)
          if(JSON.stringify(found)===previous) break
          previous=JSON.stringify(found)
        }
      }
      await new Promise(r=>setTimeout(r,test?40:650))
    }
    return found.length?found:clicked?'empty':'unavailable'
  } catch (err){ if(test) console.log(err);return found.length?found:'unavailable' }
  finally {
    clearTimeout(deadline)
    collectors.delete(wc)
    if(!wc.isDestroyed()) wc.close()
  }
}
function refreshCalendar() {
  cancelCalendar()
  const token=generation
  const agenda={}
  win.webContents.send('agenda',agenda)
  let next=0
  async function worker(){
    while(token===generation && next<accounts.length) {
      const index=next++
      const rows=await collect(index,token).catch(()=>'unavailable')
      if(token!==generation || win.isDestroyed()) return
      agenda[accounts[index].id]=rows
      win.webContents.send('agenda',agenda)
    }
  }
  worker()
  worker()
}
const test = process.argv.includes('--smoke')
const simulatedMedia=test && !process.argv.includes('--portal-test')
if (simulatedMedia) app.commandLine.appendSwitch('use-fake-device-for-media-stream')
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
  if (!win || win.isDestroyed()) return
  win.webContents.send('accounts',{accounts,active})
  const next=JSON.stringify(accounts)
  if(next!==lastBar) {
    try { save('bar.json',accounts);lastBar=next } catch { console.error('Cannot update bar') }
  }
}
function resize() {
  const [w,h] = win.getContentSize()
  views[active]?.setBounds({x:width,y:0,width:Math.max(w-width,1),height:h})
}
function select(i) {
  if (!Number.isInteger(i) || !views[i]) return
  if (active>=0) views[active].setVisible(false)
  cancelCalendar()
  win.webContents.send('panel','')
  active=i
  resize()
  views[i].setVisible(true)
  views[i].webContents.focus()
  update()
}
function internal(u) {
  try {
    const {protocol,hostname,port}=new URL(u)
    return teams(u) || (protocol==='https:' && !port && /^(login\.microsoftonline\.com|login\.live\.com|login\.microsoft\.com|account\.live\.com)$/.test(hostname))
  } catch { return false }
}
const testLinks=test ? [] : null
function openWebsite(value) {
  if (!URL.canParse(value)) return
  const target=new URL(value)
  if (!['http:','https:'].includes(target.protocol)) return
  if (testLinks) return testLinks.push(target.href)
  shell.openExternal(target.href).catch(()=>dialog.showErrorBox('Teams Sidebar',
    'Não foi possível abrir o link no navegador padrão.'))
}
function guard(wc,{background=false}={}) {
  // Every server hop must stay internal. Never hand automatic redirects
  // (which may carry sign-in parameters) to the external browser.
  wc.on('will-redirect',event=>{
    if (event.isMainFrame && !internal(event.url)) event.preventDefault()
  })
  wc.on('will-navigate',(e,u)=>{
    if (!internal(u)) {
      e.preventDefault()
      if (!background) openWebsite(u)
    }
  })
  wc.setWindowOpenHandler(({url:u})=>{
    if (background) return {action:'deny'}
    if (internal(u)) return {action:'allow',overrideBrowserWindowOptions:{
      show:!test,webPreferences:{session:wc.session,sandbox:true,contextIsolation:true,nodeIntegration:false}
    }}
    openWebsite(u)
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
  win.on('closed',()=>{cancelCalendar();app.quit()})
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
  function createView(a,i) {
    const view=new WebContentsView({webPreferences:{partition:'persist:'+a.id,
      sandbox:true,nodeIntegration:false,contextIsolation:true,backgroundThrottling:false}})
    views.push(view)
    win.contentView.addChildView(view)
    view.setVisible(false)
    const wc=view.webContents
    wc.on("before-input-event",shortcuts)
    wc.setUserAgent(wc.getUserAgent().replace(/\S*Electron\/\S+|\S*electron\/\S+/gi,'').replace(/ +/g,' '))
    guard(wc)
    installPermissions(wc.session,simulatedMedia ? frame=>frame : pickScreen)
    let busy=false
    async function check() {
      if (busy || wc.isDestroyed()) return
      busy=true
      try {
        const values=(test || teams(wc.getURL())) ? await wc.executeJavaScript('[('+activity.toString()+')(),('+chat.toString()+')()]') : []
        const value=values[0]
        const messages=typeof values[1]==='string' && /^(?:\d{1,6}\+?|•)$/.test(values[1]) ? values[1] : null
        const count=typeof value==='string' && /^(?:\d{1,6}\+?|•)$/.test(value) ? value : null
        if (a.count!==count || a.chat!==messages) {a.count=count;a.chat=messages;update()}
      } catch {} finally {busy=false}
    }
    wc.on('page-title-updated',check)
    wc.on('did-finish-load',check)
    const timer=setInterval(check,5000)
    wc.once('destroyed',()=>clearInterval(timer))
    return wc.loadURL(test?'data:text/html,<title>('+(i+1)+') Teams</title>':url).catch(()=>{})
  }
  const loads=accounts.map(createView)
  ipcMain.on('panel',(e,key)=>{
    if(e.sender===win.webContents && ['calendar','manage','add'].includes(key)) showPanel(key)
  })
  ipcMain.handle('account', (e,id,name)=>{
    if(e.sender!==win.webContents || typeof name!=='string' || !name.trim() || name.length>60 || /[\x00-\x1f]/.test(name)) return false
    const index=accounts.findIndex(a=>a.id===id)
    if(id===null ? accounts.length>=12 : index<0) return false
    const next=accounts.map(a=>({id:a.id,name:a.name}))
    if(id===null) next.push({id:randomUUID(),name:name.trim()})
    else next[index].name=name.trim()
    save('accounts.json',next)
    if(id===null) {
      accounts.push({...next.at(-1),count:null,chat:null})
      createView(accounts.at(-1),accounts.length-1)
      select(accounts.length-1)
    } else {
      accounts[index].name=name.trim()
      update()
    }
    return true
  })
  ipcMain.on('open-calendar',(e,i)=>{
    if(e.sender!==win.webContents || !Number.isInteger(i) || !views[i]) return
    select(i)
    const wc=views[i].webContents
    if(!test && teams(wc.getURL())) runPage(wc.mainFrame,calendar.openCalendar).catch(()=>{})
  })
  select(0)
  ready=true
  action(process.argv)
  if(!test) {
    app.on('before-quit',()=>{try {save('bar.json',accounts.map(({id,name})=>({id,name})))} catch {}})
    return win.show()
  }
  await Promise.all(loads)
  await new Promise(r=>setTimeout(r,500))
  await win.webContents.executeJavaScript('document.querySelectorAll("nav button")[1].click()')
  await new Promise(r=>setTimeout(r,300))
  const labels=await win.webContents.executeJavaScript('Array.from(document.querySelectorAll("nav b"),el=>el.textContent)')
  if (await win.webContents.executeJavaScript('!!document.querySelector("nav img")')) throw Error('Unsafe label')
  if (active!==1 || labels.join()!=='1,2' || views[0].webContents.session===views[1].webContents.session) throw Error('Smoke test failed '+labels)
  await require("./smoke")(win,base,action,views[1].webContents,testLinks,guard)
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
  app.on('second-instance',(_,argv)=>{if(win){win.restore();win.show();win.focus();action(argv)}})
  app.whenReady().then(start).catch(e=>{
    console.error(e)
    if (!test) dialog.showErrorBox('Teams Sidebar',String(e))
    app.exit(1)
  })
}
