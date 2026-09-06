import { app, BrowserWindow } from 'electron';
import path from 'path';
import { initDatabase, saveDbToDisk, flushDbToDiskImmediate } from './database';
import { registerIpcHandlers } from './ipc-handlers';

let mainWindow: BrowserWindow | null = null;

async function createWindow(): Promise<void> {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 700,
    title: 'Mahavir Bhishi - Offline Digital Ledger',
    icon: path.join(__dirname, '../../src/renderer/assets/logo.jpg'),
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
    autoHideMenuBar: false,
    show: false,
  });

  mainWindow.once('ready-to-show', () => {
    if (mainWindow) mainWindow.show();
  });

  const distHtmlPath = path.join(__dirname, '../../dist/index.html');
  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else if (require('fs').existsSync(distHtmlPath)) {
    mainWindow.loadFile(distHtmlPath);
  } else {
    mainWindow.loadURL('http://localhost:5173');
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  registerIpcHandlers();
  try {
    await initDatabase();
  } catch (err) {
    console.error('Fatal error initializing database:', err);
  }
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('before-quit', () => {
  flushDbToDiskImmediate();
});

app.on('window-all-closed', () => {
  flushDbToDiskImmediate();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
