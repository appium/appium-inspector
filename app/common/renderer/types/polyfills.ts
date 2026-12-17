import type {LanguageCode} from '../../shared/i18next.config.js';
import type {SettingKey, Settings, Theme} from '../../shared/setting-defs.js';

type MaybePromise<T> = T | Promise<T>;

/** Persistent settings storage: localStorage (web) or electron-settings (Electron) */
export interface SettingsStorage {
  has: (key: SettingKey) => MaybePromise<boolean>;
  /** Only meaningful when `has(key)` is true */
  get: <K extends SettingKey>(key: K) => MaybePromise<Settings[K]>;
  set: <K extends SettingKey>(key: K, val: Settings[K]) => MaybePromise<void>;
}

/** Platform-specific API, provided by the module behind the '#local-polyfills' alias */
export interface LocalPolyfills {
  localesPath: string;
  settings: SettingsStorage;
  openLink: (url: string) => void;
  setTheme: (theme: Theme) => void;
  updateLanguage: (lngCode: LanguageCode) => void;
  /** Contents of the session file the app was opened with, if any */
  loadSessionFileIfOpened: () => MaybePromise<string | null>;
}

/** The API exposed to the Electron renderer by the preload script */
export interface ElectronIPC {
  hasSetting: (key: SettingKey) => Promise<boolean>;
  getSetting: <K extends SettingKey>(key: K) => Promise<Settings[K]>;
  setSetting: <K extends SettingKey>(key: K, val: Settings[K]) => Promise<void>;
  openLink: LocalPolyfills['openLink'];
  setTheme: LocalPolyfills['setTheme'];
  updateLanguage: LocalPolyfills['updateLanguage'];
  loadSessionFileIfOpened: () => Promise<string | null>;
}

declare global {
  interface Window {
    electronIPC: ElectronIPC;
  }
}
