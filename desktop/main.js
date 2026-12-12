// Orza 2 masaüstü kabuğu: oyun sunucudan yüklenir, pencere tam ekran (F11 ile değişir).
const { app, BrowserWindow, Menu, shell } = require('electron');
const fs = require('fs'), path = require('path');
let url = 'http://156.233.34.211:3100/';
try { url = JSON.parse(fs.readFileSync(path.join(__dirname, 'server.json'), 'utf8')).url || url; } catch (e) { /* varsayılan */ }
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
function open() {
  const w = new BrowserWindow({ width: 1280, height: 720, backgroundColor: '#0e100d', title: 'Orza 2', icon: path.join(__dirname, 'icon.png'), autoHideMenuBar: true, webPreferences: { backgroundThrottling: false } });
  Menu.setApplicationMenu(null);
  w.loadURL(url);
  w.webContents.on('did-fail-load', () => setTimeout(() => w.loadURL(url), 3000));   // sunucu kapalıysa tekrar dener
  w.webContents.setWindowOpenHandler(({ url: u }) => { shell.openExternal(u); return { action: 'deny' }; });
  w.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11') w.setFullScreen(!w.isFullScreen()); });
}
app.whenReady().then(open);
app.on('window-all-closed', () => app.quit());
