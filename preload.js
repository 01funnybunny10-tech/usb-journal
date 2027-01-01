const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('journalAPI', {
  getSavedFolder: () => ipcRenderer.invoke('get-saved-folder'),
  selectFolder: () => ipcRenderer.invoke('select-folder'),
  chooseParentFolder: (defaultPath) => ipcRenderer.invoke('choose-parent-folder', defaultPath),
  createFolder: (parentPath, folderName) => ipcRenderer.invoke('create-folder', parentPath, folderName),
  getSettings: () => ipcRenderer.invoke('get-settings'),
  saveSettings: (partial) => ipcRenderer.invoke('save-settings', partial),
  listFiles: (folder) => ipcRenderer.invoke('list-files', folder),
  readFile: (folder, name) => ipcRenderer.invoke('read-file', folder, name),
  saveFile: (folder, name, content) => ipcRenderer.invoke('save-file', folder, name, content),
  deleteFile: (folder, name) => ipcRenderer.invoke('delete-file', folder, name)
});
