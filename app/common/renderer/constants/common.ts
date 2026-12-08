import type {ValueOf} from '../types/utility.js';

/** Breakpoint for a responsive grid: tabs narrower than `maxWidth` px use `colspan` per item */
export interface GridBreakpoint {
  maxWidth: number;
  colspan: number;
}

export const WINDOW_DIMENSIONS = {
  MIN_IMG_WIDTH_PX: 150,
  // slightly less than the max panel fraction, to avoid the initial image width marginally exceeding it -
  // only applies to devices wide enough to automatically hit this limit
  MAX_IMG_WIDTH_FRACTION: 0.48,
  MAX_SCREENSHOT_PANEL_WIDTH_FRACTION: 0.5,
  INITIAL_SCREENSHOT_PANEL_WIDTH_PX: 300,
};

export const LINKS = {
  CREATE_ISSUE: 'https://github.com/appium/appium-inspector/issues/new/choose',
  CAPS_DOCS: 'https://appium.io/docs/en/latest/guides/caps/',
  ADD_CAPS_DOCS:
    'https://appium.github.io/appium-inspector/latest/quickstart/starting-a-session/#adding-session-details',
  HYBRID_MODE_DOCS: 'https://appium.io/docs/en/latest/guides/context/',
};

// Known values of 'automationName'
export const DRIVERS = {
  UIAUTOMATOR2: 'uiautomator2',
  ESPRESSO: 'espresso',
  COMPOSE: 'compose', // subdriver of the Espresso driver
  XCUITEST: 'xcuitest',
  FLUTTER: 'flutter',
  MAC2: 'mac2',
  WINDOWS: 'windows',
  WINCORE: 'wincore',
  CHROMIUM: 'chromium',
  SAFARI: 'safari',
  GECKO: 'gecko',
} as const;

// Known values of 'platformName'
export const PLATFORMS = {
  ANDROID: 'android',
  IOS: 'ios',
  TVOS: 'tvos',
  WATCHOS: 'watchos',
  MACOS: 'mac',
  WINDOWS: 'windows',
  LINUX: 'linux',
} as const;

export type Driver = ValueOf<typeof DRIVERS>;
export type Platform = ValueOf<typeof PLATFORMS>;

// Certain platforms do not support W3C Actions - disable tap/swipe features on those
export const PLATFORMS_WITHOUT_W3C_ACTIONS: string[] = [PLATFORMS.TVOS, PLATFORMS.WATCHOS];
