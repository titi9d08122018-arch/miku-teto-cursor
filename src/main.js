const { app, BrowserWindow, Tray, Menu, screen, ipcMain, nativeImage, globalShortcut } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// Allow the unfocused transparent desktop overlay to play real Miku & Teto voice clips without autoplay blocking!
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

let overlayWin = null;
let studioWin = null;
let tray = null;
let cursorTimer = null;
let inputMonitorProc = null;

const appState = {
  charId: 'miku',
  showBones: false,
  enabled: true,
  scale: 1,
  soundEnabled: true,
  volume: 0.65,
};

function broadcastState() {
  if (overlayWin && !overlayWin.isDestroyed()) {
    overlayWin.webContents.send('state-update', appState);
  }
  if (studioWin && !studioWin.isDestroyed()) {
    studioWin.webContents.send('state-update', appState);
  }
  refreshTrayMenu();
}

function triggerOverlayAction(clipId) {
  if (overlayWin && !overlayWin.isDestroyed()) {
    overlayWin.webContents.send('trigger-action', clipId);
  }
}

function encodeRGBAtoPNG(width, height, rgba) {
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    crcTable[n] = c >>> 0;
  }
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  };
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 4);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function createTrayIcon(charId) {
  const size = 36;
  const rgba = Buffer.alloc(size * size * 4);
  const fill = charId === 'teto' ? [0xd1, 0x37, 0x57] : [0x49, 0xda, 0xc9];
  const cx = (size - 1) / 2;
  const cy = (size - 1) / 2;
  const outerR = 16.0;
  const innerR = 12.6;
  const eyeY = cy - 1.0;
  const eyeOffsetX = 4.6;
  const eyeR = 2.5;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const d = Math.hypot(x - cx, y - cy);
      if (d > outerR + 0.8) continue;

      let r = 255, g = 255, b = 255;
      let a = Math.max(0, Math.min(1, outerR + 0.8 - d));

      if (d < innerR) {
        const blend = Math.max(0, Math.min(1, innerR - d));
        r = Math.round(fill[0] * blend + 255 * (1 - blend));
        g = Math.round(fill[1] * blend + 255 * (1 - blend));
        b = Math.round(fill[2] * blend + 255 * (1 - blend));

        const dEyeL = Math.hypot(x - (cx - eyeOffsetX), y - eyeY);
        const dEyeR = Math.hypot(x - (cx + eyeOffsetX), y - eyeY);
        const dEye = Math.min(dEyeL, dEyeR);
        if (dEye < eyeR + 0.7) {
          const eBlend = Math.max(0, Math.min(1, eyeR + 0.7 - dEye));
          r = Math.round(255 * eBlend + r * (1 - eBlend));
          g = Math.round(255 * eBlend + g * (1 - eBlend));
          b = Math.round(255 * eBlend + b * (1 - eBlend));
        }
      }

      rgba[idx] = r;
      rgba[idx + 1] = g;
      rgba[idx + 2] = b;
      rgba[idx + 3] = Math.round(a * 255);
    }
  }

  const png = encodeRGBAtoPNG(size, size, rgba);
  return nativeImage.createFromBuffer(png, { scaleFactor: 2.0 });
}

function resolveMacInputMonitorPath() {
  const candidates = [
    path.join(process.resourcesPath || '', 'bin', 'mac-input-monitor'),
    path.join(__dirname, 'bin', 'mac-input-monitor'),
  ];
  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  return null;
}

function startMacInputMonitor() {
  if (process.platform !== 'darwin') return;
  const binPath = resolveMacInputMonitorPath();
  if (!binPath) return;

  try {
    inputMonitorProc = spawn(binPath, [], { stdio: ['pipe', 'pipe', 'ignore'] });
    let leftover = '';
    inputMonitorProc.stdout.setEncoding('utf8');
    inputMonitorProc.stdout.on('data', (chunk) => {
      leftover += chunk;
      const lines = leftover.split('\n');
      leftover = lines.pop() || '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
          const ev = JSON.parse(trimmed);
          if (appState.enabled && overlayWin && !overlayWin.isDestroyed()) {
            overlayWin.webContents.send('mouse-event', ev);
          }
        } catch (_e) {
          // Ignore malformed line
        }
      }
    });
    inputMonitorProc.on('exit', () => {
      inputMonitorProc = null;
    });
  } catch (_e) {
    inputMonitorProc = null;
  }
}

function createOverlayWindow() {
  const primary = screen.getPrimaryDisplay();
  const { x, y, width, height } = primary.bounds;

  overlayWin = new BrowserWindow({
    x,
    y,
    width,
    height,
    transparent: true,
    frame: false,
    hasShadow: false,
    resizable: false,
    movable: false,
    focusable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    enableLargerThanScreen: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  overlayWin.setAlwaysOnTop(true, 'screen-saver');
  overlayWin.setIgnoreMouseEvents(true, { forward: true });
  if (process.platform === 'darwin') {
    overlayWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  }

  overlayWin.loadFile(path.join(__dirname, 'overlay.html'));
  overlayWin.webContents.on('did-finish-load', () => {
    overlayWin.webContents.send('state-update', appState);
  });

  cursorTimer = setInterval(() => {
    if (!overlayWin || overlayWin.isDestroyed() || !appState.enabled) return;
    const pt = screen.getCursorScreenPoint();
    const bounds = overlayWin.getBounds();
    overlayWin.webContents.send('cursor-move', {
      x: pt.x - bounds.x,
      y: pt.y - bounds.y,
    });
  }, 16);
}

function openStudioWindow() {
  if (studioWin && !studioWin.isDestroyed()) {
    studioWin.show();
    studioWin.focus();
    return;
  }
  studioWin = new BrowserWindow({
    width: 1120,
    height: 780,
    minWidth: 760,
    minHeight: 560,
    title: 'Miku & Teto Cursor — Studio',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  studioWin.loadFile(path.join(__dirname, 'studio.html'));
  studioWin.webContents.on('did-finish-load', () => {
    studioWin.webContents.send('state-update', appState);
  });
  studioWin.on('closed', () => {
    studioWin = null;
  });
}

function refreshTrayMenu() {
  if (!tray) return;
  tray.setImage(createTrayIcon(appState.charId));
  const menu = Menu.buildFromTemplate([
    { label: 'Miku & Teto Cursor', enabled: false },
    { type: 'separator' },
    {
      label: 'Hatsune Miku',
      type: 'radio',
      checked: appState.charId === 'miku',
      click: () => {
        appState.charId = 'miku';
        broadcastState();
        triggerOverlayAction('wake');
      },
    },
    {
      label: 'Kasane Teto',
      type: 'radio',
      checked: appState.charId === 'teto',
      click: () => {
        appState.charId = 'teto';
        broadcastState();
        triggerOverlayAction('wake');
      },
    },
    { type: 'separator' },
    {
      label: 'Seguir cursor activo',
      type: 'checkbox',
      checked: appState.enabled,
      click: (item) => {
        appState.enabled = item.checked;
        if (overlayWin && !overlayWin.isDestroyed()) {
          if (appState.enabled) overlayWin.showInactive();
          else overlayWin.hide();
        }
        broadcastState();
      },
    },
    {
      label: 'Sonidos de voz (Miku & Teto)',
      type: 'checkbox',
      checked: appState.soundEnabled,
      click: (item) => {
        appState.soundEnabled = item.checked;
        broadcastState();
      },
    },
    {
      label: 'Volumen de voz',
      submenu: [
        { label: 'Suave (35%)', type: 'radio', checked: appState.volume === 0.35, click: () => { appState.volume = 0.35; broadcastState(); } },
        { label: 'Normal (65%)', type: 'radio', checked: appState.volume === 0.65, click: () => { appState.volume = 0.65; broadcastState(); } },
        { label: 'Alto (100%)', type: 'radio', checked: appState.volume === 1.0, click: () => { appState.volume = 1.0; broadcastState(); } },
      ],
    },
    {
      label: 'Mostrar huesos (Show bones)',
      type: 'checkbox',
      checked: appState.showBones,
      click: (item) => {
        appState.showBones = item.checked;
        broadcastState();
      },
    },
    {
      label: 'Tamaño del personaje',
      submenu: [
        { label: 'Pequeño (0.75x)', type: 'radio', checked: appState.scale === 0.75, click: () => { appState.scale = 0.75; broadcastState(); } },
        { label: 'Normal (1x)', type: 'radio', checked: appState.scale === 1, click: () => { appState.scale = 1; broadcastState(); } },
        { label: 'Grande (1.35x)', type: 'radio', checked: appState.scale === 1.35, click: () => { appState.scale = 1.35; broadcastState(); } },
      ],
    },
    {
      label: 'Acción rápida',
      submenu: [
        { label: 'Bailar ♪', click: () => triggerOverlayAction('dance') },
        { label: 'Cantar', click: () => triggerOverlayAction('sing') },
        { label: 'Girar 360°', click: () => triggerOverlayAction('spin') },
        { label: 'Saltar', click: () => triggerOverlayAction('bothHands') },
        { label: 'Sentarse / Esperar', click: () => triggerOverlayAction('sit') },
        { label: 'Dormir (con tema musical)', click: () => triggerOverlayAction('sleep') },
      ],
    },
    { type: 'separator' },
    { label: 'Abrir Studio (Play + Sprite Sheet)', click: openStudioWindow },
    { type: 'separator' },
    { label: 'Salir', click: () => app.quit() },
  ]);
  tray.setContextMenu(menu);
}

ipcMain.on('set-state', (_e, patch) => {
  Object.assign(appState, patch);
  if (typeof patch.enabled === 'boolean' && overlayWin && !overlayWin.isDestroyed()) {
    if (appState.enabled) overlayWin.showInactive();
    else overlayWin.hide();
  }
  broadcastState();
});

ipcMain.on('trigger-action', (_e, clipId) => {
  triggerOverlayAction(clipId);
});

app.whenReady().then(() => {
  createOverlayWindow();
  startMacInputMonitor();
  tray = new Tray(createTrayIcon(appState.charId));
  const hotkeyLabel = process.platform === 'darwin' ? 'Cmd+Shift+M' : 'Ctrl+Shift+M';
  tray.setToolTip(`Miku & Teto Cursor (${hotkeyLabel} para cambiar)`);
  tray.on('double-click', openStudioWindow);
  refreshTrayMenu();

  openStudioWindow();

  globalShortcut.register('CommandOrControl+Shift+M', () => {
    appState.charId = appState.charId === 'miku' ? 'teto' : 'miku';
    broadcastState();
    triggerOverlayAction('wake');
  });

  screen.on('display-metrics-changed', () => {
    if (overlayWin && !overlayWin.isDestroyed()) {
      const { x, y, width, height } = screen.getPrimaryDisplay().bounds;
      overlayWin.setBounds({ x, y, width, height });
    }
  });
});

app.on('activate', () => {
  openStudioWindow();
});

app.on('will-quit', () => {
  if (cursorTimer) clearInterval(cursorTimer);
  if (inputMonitorProc) {
    try { inputMonitorProc.kill(); } catch (_e) {}
    inputMonitorProc = null;
  }
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  // Keep running in the tray even if Studio is closed
});
