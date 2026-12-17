import {join} from 'node:path';

import {BrowserWindow, Menu, nativeTheme} from 'electron';
import settings from 'electron-settings';

import {PREFERRED_THEME} from '../../common/shared/setting-defs.js';
import {isDev, onIPC} from './helpers.js';
import i18n from './i18next.js';
import {rebuildMenus} from './menus.js';

// ELECTRON_RENDERER_URL is set by electron-vite in dev mode
const rendererUrl = process.env.ELECTRON_RENDERER_URL as string;
const mainPath = isDev ? rendererUrl : join(__dirname, '..', 'renderer', 'index.html'); // from 'main' in package.json
const splashPath = isDev ? `${rendererUrl}/splash.html` : join(__dirname, '..', 'renderer', 'splash.html'); // from 'main' in package.json
const pathLoadMethod = isDev ? 'loadURL' : 'loadFile';

let mainWindow: BrowserWindow | null = null;

export async function setupMainWindow() {
  const preferredTheme = await settings.get(PREFERRED_THEME);
  const isDarkTheme = preferredTheme === 'dark' || (preferredTheme === 'system' && nativeTheme.shouldUseDarkColors);
  const backgroundColor = isDarkTheme ? '#191919' : '#f5f5f5';

  const splashWindow = buildSplashWindow(backgroundColor);
  splashWindow[pathLoadMethod](splashPath);
  splashWindow.show();

  const win = buildSessionWindow(backgroundColor);
  mainWindow = win;
  win[pathLoadMethod](mainPath);

  win.webContents.on('did-finish-load', () => {
    rebuildMenus(win);
    splashWindow.destroy();
    win.show();
    win.focus();
  });

  win.on('closed', () => {
    mainWindow = null;
  });

  // Dev tools are only available in dev mode
  if (isDev) {
    win.webContents.on('context-menu', (e, props) => {
      const {x, y} = props;

      Menu.buildFromTemplate([
        {
          label: i18n.t('Inspect element'),
          click() {
            win.webContents.inspectElement(x, y);
          },
        },
      ]).popup({window: win});
    });
  }

  // Override the 'content-type' header to allow connecting to Selenium Grid devices
  win.webContents.session.webRequest.onBeforeSendHeaders((details, callback) => {
    details.requestHeaders['content-type'] = 'application/json; charset=utf-8';
    callback({requestHeaders: details.requestHeaders});
  });

  // Not included in `setupIPCListeners` to avoid circular dependency
  onIPC('electron:updateLanguage', async (_evt, lngCode) => {
    await i18n.changeLanguage(lngCode);
    // The main window may be closed while other session windows remain open
    const menuWindow = mainWindow ?? BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
    if (menuWindow) {
      rebuildMenus(menuWindow);
    }
  });
}

export function launchNewSessionWindow() {
  const win = buildSessionWindow();
  win[pathLoadMethod](mainPath);
  win.show();
}

function buildSplashWindow(backgroundColor: string) {
  return new BrowserWindow({
    width: 300,
    height: 300,
    minWidth: 300,
    minHeight: 300,
    frame: false,
    backgroundColor,
    webPreferences: {
      devTools: false,
    },
  });
}

function buildSessionWindow(backgroundColor?: string) {
  return new BrowserWindow({
    show: false,
    width: 1100,
    height: 710,
    minWidth: 500,
    minHeight: 600,
    backgroundColor,
    webPreferences: {
      preload: join(__dirname, '..', 'preload', 'preload.mjs'), // from 'main' in package.json
      sandbox: false,
      nodeIntegration: true,
      contextIsolation: false,
    },
  });
}
