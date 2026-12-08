import type {ValueOf} from '../types/utility.js';
import {isObjectValue} from '../utils/common.js';
import {DRIVERS} from './common.js';
import type {Driver} from './common.js';

export const W3C_STRATEGIES = {
  // Drivers may not support all of these in native context
  CSS: 'css selector',
  LINK_TEXT: 'link text',
  PARTIAL_LINK_TEXT: 'partial link text',
  TAG_NAME: 'tag name',
  XPATH: 'xpath',
} as const;

export const CUSTOM_STRATEGIES = {
  // JSONWP/MJSONWP
  ID: 'id',
  NAME: 'name',
  CLASS_NAME: 'class name',
  ACCESSIBILITY_ID: 'accessibility id',
  // XCUITest & Mac2
  IOS_PREDICATE: '-ios predicate string',
  IOS_CLASS_CHAIN: '-ios class chain',
  // UiAutomator2
  ANDROID_UIAUTOMATOR: '-android uiautomator',
  ANDROID_PREDICATE: '-android predicate string',
  ANDROID_CLASS_CHAIN: '-android class chain',
  // Espresso
  TEXT: 'text',
  ANDROID_VIEWTAG: '-android viewtag',
  ANDROID_DATAMATCHER: '-android datamatcher',
  ANDROID_VIEWMATCHER: '-android viewmatcher',
  // WinCore
  WIN_UIAUTOMATION: '-windows uiautomation',
} as const;

export const ALL_STRATEGIES = {...W3C_STRATEGIES, ...CUSTOM_STRATEGIES};

export type W3CStrategy = ValueOf<typeof W3C_STRATEGIES>;
export type CustomStrategy = ValueOf<typeof CUSTOM_STRATEGIES>;
export type LocatorStrategy = W3CStrategy | CustomStrategy;

export type LocatorStrategyProperties = {
  /**
   * One or more element attributes whose values directly map to this locator strategy
   */
  mappedAttrs?: Array<string>;
  /**
   * Link to the driver documentation for this locator strategy
   */
  docs?: string;
};
export type LocatorStrategyMap = Partial<Record<LocatorStrategy, LocatorStrategyProperties>>;

// Render names of raw locator strategies ('-ios class chain' -> 'Class Chain')
export const RENDERED_STRATEGIES = Object.fromEntries(
  Object.values(ALL_STRATEGIES).map((v) => {
    const nameSplit = v.split(' ');
    // Remove any custom prefix that begins with a dash
    if (nameSplit[0].startsWith('-')) {
      nameSplit.splice(0, 1);
    }
    const capitalizedName = nameSplit.map((w) => w[0].toUpperCase() + w.substring(1)).join(' ');
    return [v, capitalizedName];
  }),
) as Record<LocatorStrategy, string>;

// Driver-specific mapping

// Strategies used in native view for drivers not specified below
export const DEFAULT_STRATEGIES: LocatorStrategyMap = {
  [ALL_STRATEGIES.ID]: {mappedAttrs: ['id', 'rntestid', 'resource-id']},
  [ALL_STRATEGIES.ACCESSIBILITY_ID]: {mappedAttrs: ['name', 'content-desc', 'AutomationId']},
  [ALL_STRATEGIES.NAME]: {mappedAttrs: ['Name']},
  [ALL_STRATEGIES.CLASS_NAME]: {mappedAttrs: ['class', 'type', 'ClassName']},
  [ALL_STRATEGIES.XPATH]: {},
};

// https://appium.github.io/appium-uiautomator2-driver/latest/reference/locator-strategies/
const UIAUTOMATOR2_STRATEGIES: LocatorStrategyMap = {
  [ALL_STRATEGIES.ID]: {mappedAttrs: ['resource-id']},
  [ALL_STRATEGIES.ACCESSIBILITY_ID]: {mappedAttrs: ['content-desc']},
  [ALL_STRATEGIES.CLASS_NAME]: {mappedAttrs: ['class']},
  [ALL_STRATEGIES.ANDROID_UIAUTOMATOR]: {
    docs: 'https://appium.github.io/appium-uiautomator2-driver/latest/guides/uiautomator-locator-strategy/',
  },
  [ALL_STRATEGIES.ANDROID_PREDICATE]: {
    docs: 'https://appium.github.io/appium-uiautomator2-driver/latest/guides/android-class-chain/#predicate-string-strategy',
  },
  [ALL_STRATEGIES.ANDROID_CLASS_CHAIN]: {
    docs: 'https://appium.github.io/appium-uiautomator2-driver/latest/guides/android-class-chain/',
  },
  [ALL_STRATEGIES.XPATH]: {},
};

// https://appium.github.io/appium-espresso-driver/latest/reference/locator-strategies/
const ESPRESSO_STRATEGIES: LocatorStrategyMap = {
  [ALL_STRATEGIES.ID]: {mappedAttrs: ['resource-id']},
  [ALL_STRATEGIES.ACCESSIBILITY_ID]: {mappedAttrs: ['content-desc']},
  [ALL_STRATEGIES.CLASS_NAME]: {mappedAttrs: ['class']},
  [ALL_STRATEGIES.TEXT]: {mappedAttrs: ['text']},
  [ALL_STRATEGIES.ANDROID_VIEWTAG]: {mappedAttrs: ['view-tag']},
  [ALL_STRATEGIES.TAG_NAME]: {}, // alias for ANDROID_VIEWTAG
  [ALL_STRATEGIES.ANDROID_DATAMATCHER]: {
    docs: 'https://appium.github.io/appium-espresso-driver/latest/guides/datamatcher-selector/',
  },
  [ALL_STRATEGIES.ANDROID_VIEWMATCHER]: {},
  [ALL_STRATEGIES.XPATH]: {},
};

// https://appium.github.io/appium-xcuitest-driver/latest/reference/locator-strategies/
const XCUITEST_STRATEGIES: LocatorStrategyMap = {
  [ALL_STRATEGIES.ID]: {}, // alias for ACCESSIBILITY_ID
  [ALL_STRATEGIES.ACCESSIBILITY_ID]: {mappedAttrs: ['name']},
  [ALL_STRATEGIES.NAME]: {}, // alias for ACCESSIBILITY_ID
  [ALL_STRATEGIES.CLASS_NAME]: {mappedAttrs: ['type']},
  [ALL_STRATEGIES.IOS_PREDICATE]: {
    docs: 'https://appium.github.io/appium-xcuitest-driver/latest/reference/ios-predicate/',
  },
  [ALL_STRATEGIES.IOS_CLASS_CHAIN]: {
    docs: 'https://appium.github.io/appium-xcuitest-driver/latest/reference/ios-class-chain/',
  },
  [ALL_STRATEGIES.XPATH]: {},
};

// https://appium.github.io/appium-mac2-driver/latest/reference/locator-strategies/
const MAC2_STRATEGIES: LocatorStrategyMap = {
  [ALL_STRATEGIES.ID]: {}, // alias for ACCESSIBILITY_ID
  [ALL_STRATEGIES.ACCESSIBILITY_ID]: {mappedAttrs: ['identifier']},
  [ALL_STRATEGIES.NAME]: {}, // alias for ACCESSIBILITY_ID
  [ALL_STRATEGIES.CLASS_NAME]: {}, // strategy uses type name, but elementType attribute uses its integer-encoded value
  [ALL_STRATEGIES.IOS_PREDICATE]: {docs: 'https://appium.github.io/appium-mac2-driver/latest/guides/predicate/'},
  [ALL_STRATEGIES.IOS_CLASS_CHAIN]: {docs: 'https://appium.github.io/appium-mac2-driver/latest/guides/class-chain/'},
  [ALL_STRATEGIES.XPATH]: {},
};

// https://appium.github.io/appium-wincore-driver/latest/reference/locator-strategies/
const WINCORE_STRATEGIES: LocatorStrategyMap = {
  [ALL_STRATEGIES.ID]: {}, // RuntimeId is not stable between runs
  [ALL_STRATEGIES.ACCESSIBILITY_ID]: {mappedAttrs: ['AutomationId']},
  [ALL_STRATEGIES.NAME]: {mappedAttrs: ['Name']},
  [ALL_STRATEGIES.CLASS_NAME]: {mappedAttrs: ['ClassName']},
  [ALL_STRATEGIES.TAG_NAME]: {mappedAttrs: ['LocalizedControlType']},
  [ALL_STRATEGIES.CSS]: {},
  [ALL_STRATEGIES.WIN_UIAUTOMATION]: {
    docs: 'https://appium.github.io/appium-wincore-driver/latest/reference/windows-uiautomation/',
  },
  [ALL_STRATEGIES.XPATH]: {},
};

// https://github.com/appium/appium-windows-driver/#element-location
const WINDOWS_STRATEGIES: LocatorStrategyMap = {
  [ALL_STRATEGIES.ID]: {}, // RuntimeId is not stable between runs
  [ALL_STRATEGIES.ACCESSIBILITY_ID]: {mappedAttrs: ['AutomationId']},
  [ALL_STRATEGIES.NAME]: {mappedAttrs: ['Name']},
  [ALL_STRATEGIES.CLASS_NAME]: {mappedAttrs: ['ClassName']},
  [ALL_STRATEGIES.TAG_NAME]: {mappedAttrs: ['LocalizedControlType']},
  [ALL_STRATEGIES.XPATH]: {},
};

// This excludes drivers that only support web contexts
export const DRIVER_STRATEGIES: Partial<Record<Driver, LocatorStrategyMap>> = {
  [DRIVERS.ESPRESSO]: ESPRESSO_STRATEGIES,
  [DRIVERS.MAC2]: MAC2_STRATEGIES,
  [DRIVERS.UIAUTOMATOR2]: UIAUTOMATOR2_STRATEGIES,
  [DRIVERS.WINCORE]: WINCORE_STRATEGIES,
  [DRIVERS.WINDOWS]: WINDOWS_STRATEGIES,
  [DRIVERS.XCUITEST]: XCUITEST_STRATEGIES,
};

/** Get the native locator strategies of a driver, or undefined if it has none (or is not a known driver) */
export const getDriverStrategies = (automationName?: string): LocatorStrategyMap | undefined =>
  isObjectValue(DRIVERS, automationName) ? DRIVER_STRATEGIES[automationName] : undefined;
