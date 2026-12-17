import type {LanguageCode} from './i18next.config.js';
import type {SettingKey, Settings, Theme} from './setting-defs.js';

/** Request-response IPC channels (`ipcRenderer.invoke` / `ipcMain.handle`) */
export interface IPCInvokeChannels {
  'settings:has': {args: [key: SettingKey]; result: boolean};
  'settings:get': {args: [key: SettingKey]; result: Settings[SettingKey]};
  'settings:set': {args: [key: SettingKey, value: Settings[SettingKey]]; result: void};
  'sessionfile:loadIfOpened': {args: []; result: string | null};
}

/** One-way IPC channels (`ipcRenderer.send` / `ipcMain.on`), keyed to their arguments */
export interface IPCSendChannels {
  'electron:openLink': [link: string];
  'electron:setTheme': [theme: Theme];
  'electron:updateLanguage': [lngCode: LanguageCode];
}
