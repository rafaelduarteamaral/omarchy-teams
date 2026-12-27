const {contextBridge, ipcRenderer} = require('electron')
contextBridge.exposeInMainWorld('sidebar', {
  select: index => ipcRenderer.send('select', index),
  refresh: () => ipcRenderer.send('refresh'),
  onChange: fn => ipcRenderer.on('accounts', (_, data) => fn(data))
})
