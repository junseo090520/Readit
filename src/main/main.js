const { app, BrowserWindow, Menu, Tray, ipcMain, screen } = require('electron');
const path = require('node:path');
const desktopLayer = require('./desktopLayer');
const finishedStore = require('./finishedStore');
const jsonFile = require('./jsonFile');
const reportStore = require('./reportStore');
const trayIcon = require('./trayIcon');

const SIZE = { width: 380, height: 350 };
const MIN_SIZE = { width: 280, height: 300 };
const MARGIN = 16;
const REOPEN_DELAY_MS = 3000;

let widget = null;
let tray = null;
let settings = {};
let settingsPath = null;
let quitting = false;
let boundsTimer = null;
// 화면 배율이 125%, 150%이면 창이 요청한 크기보다 1~2px 크게 만들어진다. 저장할 때 빼지 않으면 켤 때마다 커진다.
let sizeError = { width: 0, height: 0 };

function updateSettings(changes) {
  settings = { ...settings, ...changes };
  try {
    jsonFile.write(settingsPath, settings);
  } catch (error) {
    console.error('설정을 저장하지 못했습니다:', error);
  }
}

// 저장한 위치가 지금 연결된 화면 안에 있을 때만 쓰고, 아니면 우측 하단에 둔다.
function getStartBounds() {
  const saved = settings.bounds;
  if (saved && ['x', 'y', 'width', 'height'].every((key) => Number.isInteger(saved[key]))) {
    const area = screen.getDisplayMatching(saved).workArea;
    const headerVisible = saved.x + saved.width > area.x + 60 && saved.x < area.x + area.width - 60
      && saved.y >= area.y && saved.y < area.y + area.height - 30;
    if (headerVisible) return saved;
  }
  const area = screen.getPrimaryDisplay().workArea;
  return {
    ...SIZE,
    x: area.x + area.width - SIZE.width - MARGIN,
    y: area.y + area.height - SIZE.height - MARGIN,
  };
}

function rememberBounds() {
  clearTimeout(boundsTimer);
  boundsTimer = setTimeout(() => {
    if (!widget) return;
    const { x, y, width, height } = widget.getBounds();
    updateSettings({ bounds: { x, y, width: width - sizeError.width, height: height - sizeError.height } });
  }, 400);
}

function createWidget() {
  const start = getStartBounds();
  widget = new BrowserWindow({
    ...start,
    minWidth: MIN_SIZE.width,
    minHeight: MIN_SIZE.height,
    title: 'Readit',
    frame: false,
    show: false,
    skipTaskbar: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    alwaysOnTop: settings.pinned === true,
    backgroundColor: '#f5faf9',
    webPreferences: { preload: path.join(__dirname, '../preload.js') },
  });
  widget.setBounds(start);
  const actual = widget.getBounds();
  sizeError = { width: actual.width - start.width, height: actual.height - start.height };
  desktopLayer.attach(widget);
  widget.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  widget.webContents.on('will-navigate', (event) => event.preventDefault());
  widget.on('move', rememberBounds);
  widget.on('resize', rememberBounds);
  widget.once('ready-to-show', () => widget.showInactive());
  // 탐색기가 다시 시작되면 소유자인 바탕화면과 함께 위젯도 닫히므로 다시 연다.
  widget.on('closed', () => {
    widget = null;
    if (!quitting) setTimeout(() => { if (!widget && !quitting) createWidget(); }, REOPEN_DELAY_MS);
  });
  widget.loadFile(path.join(__dirname, '../renderer/index.html'));
}

function showWidget() {
  if (!widget) return createWidget();
  widget.show();
  widget.focus();
}

// 설치하지 않고 실행할 때는 electron.exe에 프로젝트 폴더를 넘겨야 한다.
const getLoginItem = () => ({ path: process.execPath, args: app.isPackaged ? [] : [`"${app.getAppPath()}"`] });

function refreshTrayMenu() {
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: '위젯 보기', click: showWidget },
    { label: '위젯 숨기기', click: () => widget?.hide() },
    { type: 'separator' },
    {
      label: '컴퓨터를 켜면 자동 실행',
      type: 'checkbox',
      checked: app.getLoginItemSettings(getLoginItem()).openAtLogin,
      click: ({ checked }) => {
        app.setLoginItemSettings({ ...getLoginItem(), openAtLogin: checked });
        refreshTrayMenu();
      },
    },
    { type: 'separator' },
    { label: '종료', click: () => app.quit() },
  ]));
}

function registerIpc() {
  ipcMain.handle('reports:list', () => reportStore.list());
  ipcMain.handle('reports:save', (event, report) => reportStore.save(report));
  ipcMain.handle('reports:remove', (event, id) => reportStore.remove(id));
  ipcMain.handle('finished:list', () => finishedStore.list());
  ipcMain.handle('finished:save', (event, titles) => finishedStore.save(titles));
  ipcMain.handle('pin:get', () => settings.pinned === true);
  ipcMain.handle('pin:set', (event, pinned) => {
    updateSettings({ pinned: pinned === true });
    widget.setAlwaysOnTop(settings.pinned);
    return settings.pinned;
  });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', showWidget);
  app.on('before-quit', () => { quitting = true; });
  app.on('window-all-closed', () => { /* 트레이에서 종료할 때까지 계속 실행한다 */ });
  app.whenReady().then(() => {
    // 독후감을 사용자가 직접 찾고 백업할 수 있게 문서 폴더에 둔다.
    const dataDir = app.commandLine.getSwitchValue('data-dir') || path.join(app.getPath('documents'), 'Readit');
    settingsPath = path.join(dataDir, 'settings.json');
    settings = jsonFile.read(settingsPath, (value) => value !== null && typeof value === 'object', {});
    reportStore.load(path.join(dataDir, 'reports.json'));
    finishedStore.load(path.join(dataDir, 'finished.json'));
    registerIpc();
    tray = new Tray(trayIcon.create());
    tray.setToolTip('Readit');
    tray.on('click', showWidget);
    refreshTrayMenu();
    createWidget();
  });
}
