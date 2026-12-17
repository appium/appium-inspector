import type {LocalPolyfills, SettingsStorage} from '../common/renderer/types/polyfills.js';
import type {SettingKey, Settings} from '../common/shared/setting-defs.js';

// Adjust locales path depending on Vite base (web vs plugin)
const viteBase = import.meta.env.BASE_URL;
const vitePath = `${viteBase.replace(/\/+$/, '')}/`;

const localesPath =
  process.env.NODE_ENV === 'development'
    ? '/locales' // 'public' folder contents are served at '/'
    : `..${vitePath}locales`; // from 'dist-browser/assets/'

const openLink: LocalPolyfills['openLink'] = (url) => window.open(url, '');
const setTheme: LocalPolyfills['setTheme'] = () => {}; // only relevant in Electron build
const updateLanguage: LocalPolyfills['updateLanguage'] = () => {}; // only relevant in Electron build
const loadSessionFileIfOpened: LocalPolyfills['loadSessionFileIfOpened'] = () => null; // only relevant in Electron build

class BrowserSettings implements SettingsStorage {
  has(key: SettingKey) {
    return localStorage.getItem(key) !== null;
  }

  set<K extends SettingKey>(key: K, val: Settings[K]) {
    return localStorage.setItem(key, JSON.stringify(val));
  }

  get<K extends SettingKey>(key: K): Settings[K] {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  }
}

const settings = new BrowserSettings();

// Compile-time check that this module satisfies the '#local-polyfills' contract
void ({loadSessionFileIfOpened, localesPath, openLink, setTheme, settings, updateLanguage} satisfies LocalPolyfills);

export {loadSessionFileIfOpened, localesPath, openLink, setTheme, settings, updateLanguage};
