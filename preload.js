const {contextBridge, ipcRenderer} = require('electron')
contextBridge.exposeInMainWorld('sidebar', {
  onTheme: fn => ipcRenderer.on('theme', (_, data) => fn(data)),
  select: index => ipcRenderer.send('select', index),
  refresh: () => ipcRenderer.send('refresh'),
  onChange: fn => ipcRenderer.on('accounts', (_, data) => fn(data))
})
