/**
 * The '#local-polyfills' alias is defined in both Vite config files
 */

import {settings} from '#local-polyfills';

import type {SettingKey, Settings} from '../shared/setting-defs.js';
import {DEFAULT_SETTINGS} from '../shared/setting-defs.js';

export async function getSetting<K extends SettingKey>(setting: K): Promise<Settings[K]> {
  if (await settings.has(setting)) {
    return await settings.get(setting);
  }
  return DEFAULT_SETTINGS[setting];
}

export async function setSetting<K extends SettingKey>(setting: K, value: Settings[K]) {
  await settings.set(setting, value);
}

export {loadSessionFileIfOpened, localesPath, openLink, setTheme, updateLanguage} from '#local-polyfills';
