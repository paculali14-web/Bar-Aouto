import { app, BrowserWindow, ipcMain, Menu, shell } from 'electron';
import fs from 'fs';
import path from 'path';

let mainWindow: BrowserWindow | null = null;
let serverHandle: { port: number; close: () => Promise<void> } | null = null;

// Tek örnek kilidi: .exe'ye ikinci kez tıklanırsa mevcut pencere öne gelir
const gotTheLock = app.requestSingleInstanceLock();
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

function resolveAppPaths() {
  const isPackaged = app.isPackaged;
  const appRoot = isPackaged
    ? app.getAppPath()
    : path.resolve(__dirname, '..', '..');
  const unpackedRoot = appRoot.endsWith('app.asar')
    ? appRoot.replace(/app\.asar$/, 'app.asar.unpacked')
    : appRoot;

  const userDataDir = app.getPath('userData');
  const dbPath = path.join(userDataDir, 'baris-auto.db');
  const backupsDir = path.join(userDataDir, 'backups');

  const unpackedSeed = path.join(unpackedRoot, 'prisma', 'dev.db');
  const seedTemplateDb = fs.existsSync(unpackedSeed)
    ? unpackedSeed
    : path.join(appRoot, 'prisma', 'dev.db');

  const unpackedClient = path.join(unpackedRoot, 'client', 'dist');
  const clientDistDir = fs.existsSync(unpackedClient)
    ? unpackedClient
    : path.join(appRoot, 'client', 'dist');

  const iconFile = process.platform === 'darwin' ? 'icon.png' : 'icon.ico';
  const unpackedIcon = path.join(unpackedRoot, 'build', iconFile);
  const iconPath = fs.existsSync(unpackedIcon)
    ? unpackedIcon
    : path.join(appRoot, 'build', iconFile);

  if (!fs.existsSync(userDataDir)) {
    fs.mkdirSync(userDataDir, { recursive: true });
  }
  if (!fs.existsSync(backupsDir)) {
    fs.mkdirSync(backupsDir, { recursive: true });
  }

  // İlk açılışta hazır başlangıç veritabanını kullanıcı veri klasörüne kopyala
  if (!fs.existsSync(dbPath) && fs.existsSync(seedTemplateDb)) {
    fs.copyFileSync(seedTemplateDb, dbPath);
  }

  return { appRoot, dbPath, backupsDir, clientDistDir, iconPath };
}

async function createMainWindow(port: number, iconPath: string) {
  if (process.platform === 'darwin') {
    const macMenu = Menu.buildFromTemplate([
      {
        label: 'Barış Auto',
        submenu: [{ role: 'about' }, { type: 'separator' }, { role: 'quit' }],
      },
      {
        label: 'Düzen',
        submenu: [
          { role: 'undo' },
          { role: 'redo' },
          { type: 'separator' },
          { role: 'cut' },
          { role: 'copy' },
          { role: 'paste' },
          { role: 'selectAll' },
        ],
      },
    ]);
    Menu.setApplicationMenu(macMenu);
  } else {
    Menu.setApplicationMenu(null);
  }

  const win = new BrowserWindow({
    title: 'Barış Auto — Oto Yıkama Yönetim Sistemi',
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#0f172a',
    autoHideMenuBar: true,
    show: false,
    ...(fs.existsSync(iconPath) ? { icon: iconPath } : {}),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  // WhatsApp (wa.me) ve CSV indirme bağlantıları güvenli biçimde sistemde açılır
  win.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (
        parsed.protocol === 'https:' ||
        (parsed.protocol === 'http:' &&
          parsed.hostname === '127.0.0.1' &&
          parsed.pathname.startsWith('/api/cash/export.csv'))
      ) {
        void shell.openExternal(url);
      }
    } catch {
      // Geçersiz URL yoksayılır
    }
    return { action: 'deny' };
  });

  win.once('ready-to-show', () => {
    win.maximize();
    win.show();
  });

  win.on('closed', () => {
    mainWindow = null;
  });

  mainWindow = win;
  await win.loadURL(`http://127.0.0.1:${port}`);
}

app.whenReady().then(async () => {
  const { dbPath, backupsDir, clientDistDir, iconPath } = resolveAppPaths();

  // Prisma Client yüklenmeden önce DATABASE_URL ortam değişkenini ayarla
  process.env.DATABASE_URL = `file:${dbPath.replace(/\\/g, '/')}`;
  process.env.BARIS_DB_PATH = dbPath;
  process.env.BARIS_BACKUPS_DIR = backupsDir;
  process.env.BARIS_CLIENT_DIST = clientDistDir;
  process.env.BARIS_EMBEDDED = '1';

  // IPC: Sadece yedek klasörünü açma (dar kapsamlı güvenli komut)
  ipcMain.handle('desktop:open-backups', async () => {
    await shell.openPath(backupsDir);
    return { ok: true };
  });

  // Gömülü Express + Socket.io + Prisma sunucusunu başlat
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { startServer } = require(path.join(__dirname, '..', 'server', 'index.js'));
  serverHandle = await startServer({
    port: Number(process.env.PORT || 3000),
    dbPath,
    backupsDir,
    clientDistDir,
    silentTerminal: true,
  });

  await createMainWindow(serverHandle!.port, iconPath);
});

app.on('before-quit', async () => {
  if (serverHandle) {
    const handle = serverHandle;
    serverHandle = null;
    await handle.close();
  }
});

app.on('window-all-closed', async () => {
  if (serverHandle) {
    const handle = serverHandle;
    serverHandle = null;
    await handle.close();
  }
  app.quit();
});
