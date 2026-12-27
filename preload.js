const {contextBridge, ipcRenderer} = require('electron')
contextBridge.exposeInMainWorld('sidebar', {
  onTheme: fn => ipcRenderer.on('theme', (_, data) => fn(data)),
  openCalendar: index => ipcRenderer.send("open-calendar",index),
  panel: key => ipcRenderer.send("panel",key),
  onPanel: fn => ipcRenderer.on("panel",(_,key)=>fn(key)),
  onAgenda: fn => ipcRenderer.on("agenda",(_,data)=>fn(data)),
  save: (id,name) => ipcRenderer.invoke("account",id,name),
  select: index => ipcRenderer.send('select', index),
  refresh: () => ipcRenderer.send('refresh'),
  onChange: fn => ipcRenderer.on('accounts', (_, data) => fn(data))
})
