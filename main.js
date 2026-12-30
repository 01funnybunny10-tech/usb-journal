const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

const configPath = path.join(app.getPath('userData'), 'config.json');

function loadConfig() {
  try {
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    }
  } catch (e) {
    console.error('Failed to read config:', e);
  }
  return { folderPath: null };
}

function saveConfig(config) {
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf-8');
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1100,
    height: 740,
    minWidth: 750,
    minHeight: 500,
    autoHideMenuBar: true,
    backgroundColor: '#121212',
    icon: path.join(__dirname, 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  win.loadFile('index.html');
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// IPC: Get saved folder path
ipcMain.handle('get-saved-folder', () => {
  const { folderPath } = loadConfig();
  return folderPath && fs.existsSync(folderPath) ? folderPath : null;
});

// IPC: Pick a new folder and remember it
ipcMain.handle('select-folder', async () => {
  const result = await dialog.showOpenDialog({
    title: 'Select your USB Journal folder',
    properties: ['openDirectory', 'createDirectory']
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  const folderPath = result.filePaths[0];
  saveConfig({ folderPath });
  return folderPath;
});

// IPC: List all .txt files with their modified date
ipcMain.handle('list-files', (_, folderPath) => {
  if (!folderPath || !fs.existsSync(folderPath)) return [];
  return fs
    .readdirSync(folderPath)
    .filter((file) => file.toLowerCase().endsWith('.txt'))
    .map((file) => {
      const fullPath = path.join(folderPath, file);
      const stat = fs.statSync(fullPath);
      return {
        name: file,
        date: stat.mtime.toISOString(),
        size: stat.size
      };
    })
    .sort((a, b) => new Date(b.date) - new Date(a.date));
});

// IPC: Read a single .txt file
ipcMain.handle('read-file', (_, folderPath, fileName) => {
  const fullPath = path.join(folderPath, fileName);
  return fs.readFileSync(fullPath, 'utf-8');
});

// IPC: Save/create a .txt file
ipcMain.handle('save-file', (_, folderPath, fileName, content) => {
  const safeName = fileName.toLowerCase().endsWith('.txt') ? fileName : `${fileName}.txt`;
  const fullPath = path.join(folderPath, safeName);
  fs.writeFileSync(fullPath, content, 'utf-8');
  return safeName;
});

// IPC: Delete a .txt file
ipcMain.handle('delete-file', (_, folderPath, fileName) => {
  const fullPath = path.join(folderPath, fileName);
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
  return true;
});