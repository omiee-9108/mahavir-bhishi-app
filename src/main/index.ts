import fs from 'fs';
import { app, BrowserWindow, nativeImage } from 'electron';
import path from 'path';
import { initDatabase, saveDbToDisk, flushDbToDiskImmediate } from './database';
import { registerIpcHandlers } from './ipc-handlers';

// Set Windows AppUserModelId for correct Taskbar grouping and pin icon
if (process.platform === 'win32') {
  app.setAppUserModelId('com.mahavir.bhishi');
}

// Single instance lock to prevent database lock conflicts on Windows
const gotTheLock = app.requestSingleInstanceLock();
let mainWindow: BrowserWindow | null = null;

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function getAppIcon(): string | undefined {
  const possiblePaths = [
    path.join(__dirname, '../../build/icon.ico'),
    path.join(process.resourcesPath || '', 'build/icon.ico'),
    path.join(app ? app.getAppPath() : '', 'build/icon.ico'),
    path.join(__dirname, '../../build/icon.png'),
    path.join(__dirname, '../../build/logo.jpg'),
    path.join(process.resourcesPath || '', 'build/icon.png'),
    path.join(process.resourcesPath || '', 'build/logo.jpg'),
    path.join(app ? app.getAppPath() : '', 'build/icon.png'),
    path.join(app ? app.getAppPath() : '', 'build/logo.jpg'),
    path.join(__dirname, '../../src/renderer/assets/logo.jpg'),
  ];
  for (const p of possiblePaths) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

// Global crash protection for Windows
process.on('uncaughtException', (err) => {
  console.error('[Mahavir Bhishi] Uncaught Exception:', err);
  try {
    const logPath = path.join(app.getPath('userData'), 'crash.log');
    fs.appendFileSync(logPath, `[${new Date().toISOString()}] Uncaught Exception: ${err?.stack || err}\n`);
  } catch (e) {}
});

process.on('unhandledRejection', (reason) => {
  console.error('[Mahavir Bhishi] Unhandled Rejection:', reason);
  try {
    const logPath = path.join(app.getPath('userData'), 'crash.log');
    fs.appendFileSync(logPath, `[${new Date().toISOString()}] Unhandled Rejection: ${reason}\n`);
  } catch (e) {}
});

async function createWindow(): Promise<void> {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 700,
    title: 'Mahavir Bhishi - Offline Digital Ledger',
    icon: getAppIcon(),
    backgroundColor: '#F1F4F8',
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
    autoHideMenuBar: true,
    show: false,
  });

  if (app.isPackaged) {
    mainWindow.removeMenu();
  }

  mainWindow.once('ready-to-show', () => {
    if (mainWindow) mainWindow.show();
  });

  const distHtmlPath = path.join(__dirname, '../../dist/index.html');
  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else if (fs.existsSync(distHtmlPath)) {
    mainWindow.loadFile(distHtmlPath);
  } else {
    mainWindow.loadURL('http://localhost:5173');
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  if (gotTheLock) {
    if (process.platform === 'darwin' && app.dock) {
      try {
        const dockIconPath = path.join(__dirname, '../../build/icon.png');
        if (fs.existsSync(dockIconPath)) {
          const img = nativeImage.createFromPath(dockIconPath);
          app.dock.setIcon(img);
        }
      } catch (dockErr) {
        console.warn('Could not set dock icon:', dockErr);
      }
    }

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
  }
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
