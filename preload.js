const { contextBridge, ipcRenderer } = require('electron/renderer')
/*window.addEventListener('DOMContentLoaded', () => {
    const replaceText = (selector, text) => {
      const element = document.getElementById(selector)
      if (element) element.innerText = text
    }
  
    for (const dependency of ['chrome', 'node', 'electron']) {
      replaceText(`${dependency}-version`, process.versions[dependency])
    }
})*/

contextBridge.exposeInMainWorld('menu', {
  close: () => ipcRenderer.invoke('menu:close'),
  quit: () => ipcRenderer.invoke('menu:quit'),
  minimize: () => ipcRenderer.invoke('menu:minimize'),
  maximize: () => ipcRenderer.invoke('menu:maximize')
})