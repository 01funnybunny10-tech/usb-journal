const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

const configPath = path.join(app.getPath('userData'), 'config.json');

const DEFAULT_SETTINGS = {
  theme: 'midnight',
  font: 'auto',
  fontSize: 16,
  lineHeight: 1.7,
  editorWidth: 'comfort',
  texture: 'theme',
  autoSave: false,
  sidebarVisible: true
};

const THEME_BG = {
  midnight: '#121212',
  terminal: '#0a0f0b',
  cute: '#fff5f7',
  vintage: '#f3ead3'
};

const VALID_THEMES = new Set(['midnight', 'terminal', 'cute', 'vintage']);
const VALID_FONTS = new Set(['auto', 'sans', 'mono', 'rounded', 'serif', 'typewriter', 'handwriting']);
const VALID_LINE_HEIGHTS = new Set([1.45, 1.7, 2.0]);
const VALID_WIDTHS = new Set(['focused', 'comfort', 'wide', 'full']);
const VALID_TEXTURES = new Set(['theme', 'none', 'ruled', 'dots', 'scanlines']);

function sanitizeSettings(raw = {}) {
  const s = { ...DEFAULT_SETTINGS };
  if (VALID_THEMES.has(raw.theme)) s.theme = raw.theme;
  if (VALID_FONTS.has(raw.font)) s.font = raw.font;
  const size = Number(raw.fontSize);
  if (Number.isFinite(size)) s.fontSize = Math.min(24, Math.max(13, Math.round(size)));
  const lh = Number(raw.lineHeight);
  if (VALID_LINE_HEIGHTS.has(lh)) s.lineHeight = lh;
  if (VALID_WIDTHS.has(raw.editorWidth)) s.editorWidth = raw.editorWidth;
  if (VALID_TEXTURES.has(raw.texture)) s.texture = raw.texture;
  if (typeof raw.autoSave === 'boolean') s.autoSave = raw.autoSave;
  if (typeof raw.sidebarVisible === 'boolean') s.sidebarVisible = raw.sidebarVisible;
  return s;
}

function loadConfig() {
  try {
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      return {
        folderPath: typeof parsed.folderPath === 'string' ? parsed.folderPath : null,
        settings: sanitizeSettings(parsed.settings)
      };
    }
  } catch (e) {
    console.error('Failed to read config:', e);
  }
  return { folderPath: null, settings: { ...DEFAULT_SETTINGS } };
}

function saveConfig(config) {
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf-8');
}

function safeFilePath(folderPath, fileName) {
  const base = path.basename(String(fileName || ''));
  if (!base || base === '.' || base === '..') {
    throw new Error('Invalid filename');
  }
  return { base, fullPath: path.join(folderPath, base) };
}

let mainWindow = null;

function getThemeIconPath(theme) {
  const validTheme = VALID_THEMES.has(theme) ? theme : DEFAULT_SETTINGS.theme;
  const ext = process.platform === 'win32' ? 'ico' : 'png';
  const candidate = path.join(__dirname, 'assets', `icon-${validTheme}.${ext}`);
  if (fs.existsSync(candidate)) return candidate;
  return path.join(__dirname, 'assets', `icon.${ext}`);
}

function applyWindowIcon(theme) {
  const iconPath = getThemeIconPath(theme);
  if (!fs.existsSync(iconPath)) return;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setIcon(iconPath);
  }
  if (process.platform === 'darwin' && app.dock) {
    app.dock.setIcon(iconPath);
  }
}

function createWindow() {
  const { settings } = loadConfig();
  mainWindow = new BrowserWindow({
    width: 1140,
    height: 760,
    minWidth: 760,
    minHeight: 520,
    autoHideMenuBar: true,
    backgroundColor: THEME_BG[settings.theme] || THEME_BG.midnight,
    icon: getThemeIconPath(settings.theme),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  if (process.platform === 'darwin' && app.dock) {
    app.dock.setIcon(getThemeIconPath(settings.theme));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.loadFile('index.html');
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

// IPC: Pick a new folder and remember it without wiping settings
ipcMain.handle('select-folder', async () => {
  const result = await dialog.showOpenDialog({
    title: 'Select your USB Journal folder',
    properties: ['openDirectory', 'createDirectory']
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  const folderPath = result.filePaths[0];
  saveConfig({ ...loadConfig(), folderPath });
  return folderPath;
});

// IPC: Pick a parent directory for creating a new folder (without changing saved folder yet)
ipcMain.handle('choose-parent-folder', async (_, defaultPath) => {
  const opts = {
    title: 'Choose where to create the new folder',
    properties: ['openDirectory', 'createDirectory']
  };
  if (defaultPath && fs.existsSync(defaultPath)) {
    opts.defaultPath = defaultPath;
  }
  const result = await dialog.showOpenDialog(mainWindow || undefined, opts);
  if (result.canceled || result.filePaths.length === 0) return null;
  return result.filePaths[0];
});

// IPC: Create a new folder inside parentPath and switch to it
ipcMain.handle('create-folder', (_, parentPath, folderName) => {
  if (!parentPath || !fs.existsSync(parentPath) || !fs.statSync(parentPath).isDirectory()) {
    throw new Error('Please choose a valid parent location.');
  }
  const cleanName = String(folderName || '').trim();
  if (!cleanName || cleanName === '.' || cleanName === '..') {
    throw new Error('Please enter a valid folder name.');
  }
  if (/[<>:"/\\|?*\x00-\x1f]/.test(cleanName)) {
    throw new Error('Folder name cannot contain < > : " / \\ | ? *');
  }
  if (/[. ]$/.test(cleanName)) {
    throw new Error('Folder name cannot end with a space or period.');
  }
  const resolvedParent = path.resolve(parentPath);
  const targetPath = path.join(resolvedParent, cleanName);
  if (path.dirname(targetPath) !== resolvedParent) {
    throw new Error('Invalid folder name.');
  }
  if (fs.existsSync(targetPath)) {
    throw new Error(`"${cleanName}" already exists in this location.`);
  }
  fs.mkdirSync(targetPath);
  saveConfig({ ...loadConfig(), folderPath: targetPath });
  return targetPath;
});

// IPC: Get saved appearance/editor settings
ipcMain.handle('get-settings', () => {
  return loadConfig().settings;
});

// IPC: Save partial appearance/editor settings
ipcMain.handle('save-settings', (_, partial) => {
  const config = loadConfig();
  const nextSettings = sanitizeSettings({ ...config.settings, ...(partial || {}) });
  saveConfig({ ...config, settings: nextSettings });
  if (nextSettings.theme !== config.settings.theme || (partial && 'theme' in partial)) {
    applyWindowIcon(nextSettings.theme);
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setBackgroundColor(THEME_BG[nextSettings.theme] || THEME_BG.midnight);
  }
  return nextSettings;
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
  const { fullPath } = safeFilePath(folderPath, fileName);
  return fs.readFileSync(fullPath, 'utf-8');
});

// IPC: Save/create a .txt file
ipcMain.handle('save-file', (_, folderPath, fileName, content) => {
  const raw = String(fileName || '');
  const withExt = raw.toLowerCase().endsWith('.txt') ? raw : `${raw}.txt`;
  const { base, fullPath } = safeFilePath(folderPath, withExt);
  fs.writeFileSync(fullPath, content, 'utf-8');
  return base;
});

// IPC: Delete a .txt file
ipcMain.handle('delete-file', (_, folderPath, fileName) => {
  const { fullPath } = safeFilePath(folderPath, fileName);
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
  return true;
});
