// Definitions for all the persistent settings used in the app

import type {ServerType} from '../renderer/constants/session-builder.js';
import type {ClientFramework} from '../renderer/constants/session-inspector.js';
import type {SavedGesture} from '../renderer/types/gesture.js';
import type {LocatorSearchHistoryEntry} from '../renderer/types/locator.js';
import type {SavedSession} from '../renderer/types/session.js';
import {fallbackLng} from './i18next.config.js';
import type {LanguageCode} from './i18next.config.js';

export const PREFERRED_LANGUAGE = 'PREFERRED_LANGUAGE';
export const PREFERRED_THEME = 'PREFERRED_THEME';
export const PREFER_SOURCE_FIRST = 'PREFER_SOURCE_FIRST';
export const SAVED_SESSIONS = 'SAVED_SESSIONS';
export const SET_SAVED_GESTURES = 'SET_SAVED_GESTURES';
export const SERVER_ARGS = 'SERVER_ARGS';
export const SESSION_SERVER_PARAMS = 'SESSION_SERVER_PARAMS';
export const SESSION_SERVER_TYPE = 'SESSION_SERVER_TYPE';
export const SAVED_CLIENT_FRAMEWORK = 'SAVED_FRAMEWORK';
export const VISIBLE_PROVIDERS = 'VISIBLE_PROVIDERS';
export const IMPORTANT_SOURCE_ATTRIBUTES = 'IMPORTANT_SOURCE_ATTRIBUTES';
export const SOURCE_EXPANSION_DEPTH = 'SOURCE_EXPANSION_DEPTH';
export const LOCATOR_SEARCH_HISTORY = 'LOCATOR_SEARCH_HISTORY';

// Attributes which are listed in the source by default
export const IMPORTANT_SOURCE_ATTRS: string[] = [
  'AXDescription',
  'AXIdentifier',
  'content-desc',
  'id',
  'label',
  'name',
  'resource-id',
  'text',
  'value',
];

export type Theme = 'light' | 'dark' | 'system';

/** Value types of all persistent settings, keyed by setting name */
export interface Settings {
  [PREFERRED_LANGUAGE]: LanguageCode;
  [PREFERRED_THEME]: Theme;
  [PREFER_SOURCE_FIRST]: boolean;
  [SAVED_SESSIONS]: SavedSession[];
  [SET_SAVED_GESTURES]: SavedGesture[];
  [SERVER_ARGS]: Record<string, unknown> | null;
  [SESSION_SERVER_PARAMS]: Record<string, unknown> | null;
  [SESSION_SERVER_TYPE]: ServerType | null;
  [SAVED_CLIENT_FRAMEWORK]: ClientFramework;
  [VISIBLE_PROVIDERS]: ServerType[] | null;
  [IMPORTANT_SOURCE_ATTRIBUTES]: string[];
  [SOURCE_EXPANSION_DEPTH]: number;
  [LOCATOR_SEARCH_HISTORY]: LocatorSearchHistoryEntry[];
}

export type SettingKey = keyof Settings;

export const DEFAULT_SETTINGS: Settings = {
  [PREFERRED_LANGUAGE]: fallbackLng,
  [PREFERRED_THEME]: 'system',
  [PREFER_SOURCE_FIRST]: false,
  [SAVED_SESSIONS]: [],
  [SET_SAVED_GESTURES]: [],
  [SERVER_ARGS]: null,
  [SESSION_SERVER_PARAMS]: null,
  [SESSION_SERVER_TYPE]: null,
  [SAVED_CLIENT_FRAMEWORK]: 'java',
  [VISIBLE_PROVIDERS]: null,
  [IMPORTANT_SOURCE_ATTRIBUTES]: IMPORTANT_SOURCE_ATTRS,
  [SOURCE_EXPANSION_DEPTH]: 1,
  [LOCATOR_SEARCH_HISTORY]: [],
};
