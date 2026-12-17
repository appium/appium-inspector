import type {LocalPolyfills, SettingsStorage} from '../../common/renderer/types/polyfills.js';
import type {SettingKey, Settings} from '../../common/shared/setting-defs.js';

const localesPath = './locales'; // relative path works for both dev and production

const openLink: LocalPolyfills['openLink'] = (link) => window.electronIPC.openLink(link);
const setTheme: LocalPolyfills['setTheme'] = (theme) => window.electronIPC.setTheme(theme);
const updateLanguage: LocalPolyfills['updateLanguage'] = (lngCode) => window.electronIPC.updateLanguage(lngCode);
const loadSessionFileIfOpened: LocalPolyfills['loadSessionFileIfOpened'] = () =>
  window.electronIPC.loadSessionFileIfOpened();

class ElectronSettings implements SettingsStorage {
  async has(key: SettingKey) {
    return await window.electronIPC.hasSetting(key);
  }

  async set<K extends SettingKey>(key: K, val: Settings[K]) {
    return await window.electronIPC.setSetting(key, val);
  }

  async get<K extends SettingKey>(key: K) {
    return await window.electronIPC.getSetting(key);
  }
}

const settings = new ElectronSettings();

// Compile-time check that this module satisfies the '#local-polyfills' contract
void ({loadSessionFileIfOpened, localesPath, openLink, setTheme, settings, updateLanguage} satisfies LocalPolyfills);

export {loadSessionFileIfOpened, localesPath, openLink, setTheme, settings, updateLanguage};
