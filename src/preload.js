// preload.js 是网页和 Electron 主进程之间的一座小桥。
// 页面只能调用这里明确公开的方法，理解起来也比在页面里直接使用 Node.js 更简单。

const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('desktop', {
  minimize: () => ipcRenderer.send('window:minimize'),
  toggleMaximize: () => ipcRenderer.send('window:toggle-maximize'),
  close: () => ipcRenderer.send('window:close'),
  retryDsh: () => ipcRenderer.send('dsh:retry'),

  onWindowMaximized: (callback) => {
    ipcRenderer.on('window:maximized', (_event, value) => callback(value))
  },

  onDshStatus: (callback) => {
    ipcRenderer.on('dsh:status', (_event, status) => callback(status))
  }
})
