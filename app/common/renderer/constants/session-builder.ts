import type {ValueOf} from '../types/utility.js';

export const SESSION_BUILDER_TABS = {
  CAPS_BUILDER: 'new',
  ENV_VARS: 'envVars',
  SAVED_CAPS: 'saved',
  ATTACH_TO_SESSION: 'attach',
} as const;

export type SessionBuilderTab = ValueOf<typeof SESSION_BUILDER_TABS>;

// Below this window width, the JSON preview panel no longer has enough room
// to sit beside the capability editor/saved sets panel, so it wraps below it instead.
export const SESSION_BUILDER_NARROW_LAYOUT_BREAKPOINT = 800;

export const SESSION_FILE_EXTENSION = '.appiumsession';

export const SESSION_FILE_VERSIONS = {
  V1: '1.0',
  V2: 2,
  LATEST: 2,
} as const;

export type SessionFileVersion = ValueOf<typeof SESSION_FILE_VERSIONS>;

export const DEFAULT_SESSION_NAME = '(unnamed)';

export const SERVER_TYPES = {
  LOCAL: 'local',
  REMOTE: 'remote',
  ADVANCED: 'advanced',
  SAUCE: 'sauce',
  HEADSPIN: 'headspin',
  BROWSERSTACK: 'browserstack',
  TESTMUAI: 'lambdatest',
  TESTINGBOT: 'testingbot',
  EXPERITEST: 'experitest',
  ROBOTQA: 'roboticmobi',
  REMOTETESTKIT: 'remotetestkit',
  BITBAR: 'bitbar',
  KOBITON: 'kobiton',
  PERFECTO: 'perfecto',
  PCLOUDY: 'pcloudy',
  MOBITRU: 'mobitru',
  // The value stays 'tvlabs' for backwards compatibility: it is the key under which
  // saved sessions, saved server params and session files store Device.io settings
  DEVICEIO: 'tvlabs',
  TESTCRIBE: 'testcribe',
  WEBMATE: 'webmate',
  FIREFLINKDEVICEFARM: 'fireflinkdevicefarm',
  RABBITQA: 'rabbitqa',
  ROBOTACTIONS: 'robotactions',
  ASTROFARM: 'astrofarm',
  MOZARK: 'mozark',
} as const;

export type ServerType = ValueOf<typeof SERVER_TYPES>;

// The Sauce Labs data centers offered in the server tab, in display order. Each value becomes
// part of the ondemand hostname, so this list is also the allowlist the Sauce vendor validates
// a session's data center against (see lib/vendor/saucelabs.ts) -- the single source for both
// the UI options and that guard, so a new data center is added in one place.
export const SAUCE_DATA_CENTERS = [
  {value: 'us-west-1', labelKey: 'US-West'},
  {value: 'us-east-4', labelKey: 'US-East'},
  {value: 'eu-central-1', labelKey: 'EU-Central'},
  {value: 'asia-south-2', labelKey: 'Asia-South'},
] as const;

export type SauceDataCenter = (typeof SAUCE_DATA_CENTERS)[number]['value'];

export const SAVED_SESSIONS_TABLE_VALUES = {
  DATE_COLUMN_WIDTH: '105px',
  ACTIONS_COLUMN_WIDTH: '124px',
};

// Placeholder values for specific cloud provider input fields
export const PROVIDER_VALUES = {
  EXPERITEST_ACCESS_KEY: 'accessKey',
  EXPERITEST_URL: 'https://example.experitest.com',
  HEADSPIN_URL: 'https://xxxx.headspin.io:4723/v0/your-api-token/wd/hub',
  PCLOUDY_USERNAME: 'username@pcloudy.com',
  PCLOUDY_HOST: 'cloud.pcloudy.com',
  PCLOUDY_ACCESS_KEY: 'kjdgtdwn65fdasd78uy6y',
  PERFECTO_URL: 'cloud.Perfectomobile.com',
  TESTCRIBE_API_KEY: 'your-api-key',
  RABBITQA_API_KEY: 'your-api-key',
  ASTROFARM_URL: 'https://astrofarm-domain/d/appium/your-authentication-token',
};

export const ADD_CLOUD_PROVIDER_TAB_KEY = 'addCloudProvider';

export const SERVER_ADVANCED_PARAMS = {
  ALLOW_UNAUTHORIZED: 'allowUnauthorized',
  PROXY: 'proxy',
  USE_PROXY: 'useProxy',
} as const;

export type ServerAdvancedParam = ValueOf<typeof SERVER_ADVANCED_PARAMS>;

export const CAPABILITY_TYPES = {
  TEXT: 'text',
  BOOL: 'boolean',
  NUM: 'number',
  OBJECT: 'object',
  // historical
  FILE: 'file',
  JSON_OBJECT: 'json_object',
} as const;

export type CapabilityType = ValueOf<typeof CAPABILITY_TYPES>;

export const STANDARD_W3C_CAPS: string[] = [
  'platformName',
  'browserName',
  'browserVersion',
  'acceptInsecureCerts',
  'pageLoadStrategy',
  'proxy',
  'setWindowRect',
  'timeouts',
  'strictFileInteractability',
  'unhandledPromptBehavior',
  'userAgent',
  'webSocketUrl', // WebDriver BiDi
];
