import type {LanguageCode} from '../common/shared/i18next.config.js';
import type {SettingKey, Settings, Theme} from '../common/shared/setting-defs.js';

/** Request-response IPC channels (`ipcRenderer.invoke` / `ipcMain.handle`) */
export interface IPCInvokeChannels {
  'settings:has': {args: [key: SettingKey]; result: boolean};
  // The value is `undefined` for a setting that was never saved, so check `settings:has` first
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
