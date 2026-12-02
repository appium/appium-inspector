import type {RestCommandItemParam} from '@appium/types';

import type {GridBreakpoint} from './common.js';

export interface CommandDefinition {
  params?: RestCommandItemParam[];
  /** Refresh the source and screenshot after the command is executed */
  refresh?: boolean;
}

/**
 * Only used for the dynamic commands map.
 * Not all Appium commands exist in WDIO, and for those that do, they may have different names.
 * Since commands are retrieved with their Appium names, but executed using their WDIO names,
 * they must be filtered and renamed first, thereby requiring this mapping.
 * Any commands not in this map are considered to be unsupported.
 *
 * NOTE: This map should be updated whenever:
 * * WDIO or Appium adds a new command that already exists in the other tool
 * * WDIO or Appium changes the name of any command in this list
 */
export const APPIUM_TO_WD_COMMANDS: Record<string, string> = {
  // WDIO WebDriver standard protocol commands
  // https://webdriver.io/docs/api/webdriver
  // createSession: 'newSession', // not applicable for Commands tab
  // deleteSession: 'deleteSession', // not applicable for Commands tab
  getStatus: 'status',
  getTimeouts: 'getTimeouts',
  timeouts: 'setTimeouts',
  getUrl: 'getUrl',
  setUrl: 'navigateTo',
  back: 'back',
  forward: 'forward',
  refresh: 'refresh',
  title: 'getTitle',
  getWindowHandle: 'getWindowHandle',
  closeWindow: 'closeWindow',
  setWindow: 'switchToWindow',
  createNewWindow: 'createWindow',
  getWindowHandles: 'getWindowHandles',
  printPage: 'printPage',
  setFrame: 'switchToFrame', // internal-only since WDIO v10
  switchToParentFrame: 'switchToParentFrame',
  getWindowRect: 'getWindowRect',
  setWindowRect: 'setWindowRect',
  maximizeWindow: 'maximizeWindow',
  minimizeWindow: 'minimizeWindow',
  fullScreenWindow: 'fullscreenWindow',
  findElement: 'findElement',
  findElementFromShadowRoot: 'findElementFromShadowRoot',
  findElements: 'findElements',
  findElementsFromShadowRoot: 'findElementsFromShadowRoot',
  findElementFromElement: 'findElementFromElement',
  findElementsFromElement: 'findElementsFromElement',
  elementShadowRoot: 'getElementShadowRoot',
  active: 'getActiveElement',
  elementSelected: 'isElementSelected',
  elementDisplayed: 'isElementDisplayed',
  getAttribute: 'getElementAttribute',
  getProperty: 'getElementProperty',
  getCssProperty: 'getElementCSSValue',
  getText: 'getElementText',
  getName: 'getElementTagName',
  getElementRect: 'getElementRect',
  elementEnabled: 'isElementEnabled',
  click: 'elementClick',
  clear: 'elementClear',
  setValue: 'elementSendKeys',
  getPageSource: 'getPageSource',
  execute: 'executeScript',
  executeAsync: 'executeAsyncScript',
  getCookies: 'getAllCookies',
  setCookie: 'addCookie',
  deleteCookies: 'deleteAllCookies',
  getCookie: 'getNamedCookie',
  deleteCookie: 'deleteCookie',
  performActions: 'performActions',
  releaseActions: 'releaseActions',
  postDismissAlert: 'dismissAlert',
  postAcceptAlert: 'acceptAlert',
  getAlertText: 'getAlertText',
  setAlertText: 'sendAlertText',
  getScreenshot: 'takeScreenshot',
  getElementScreenshot: 'takeElementScreenshot',
  getComputedRole: 'getElementComputedRole',
  getComputedLabel: 'getElementComputedLabel',
  // WDIO WebDriver extended protocol commands
  // https://webdriver.io/docs/api/webdriver
  setPermissions: 'setPermissions',
  generateTestReport: 'generateTestReport',
  createVirtualSensor: 'createMockSensor',
  getVirtualSensorInfo: 'getMockSensor',
  updateVirtualSensorReading: 'updateMockSensor',
  deleteVirtualSensor: 'deleteMockSensor',
  addVirtualAuthenticator: 'addVirtualAuthenticator',
  removeVirtualAuthenticator: 'removeVirtualAuthenticator',
  addAuthCredential: 'addCredential',
  getAuthCredential: 'getCredentials',
  removeAllAuthCredentials: 'removeAllCredentials',
  removeAuthCredential: 'removeCredential',
  setUserAuthVerified: 'setUserVerified',
  // WDIO Appium protocol commands (includes some JSONWP/MJSONWP)
  // https://webdriver.io/docs/api/appium
  getLog: 'getLogs',
  getLogTypes: 'getLogTypes',
  getCurrentContext: 'getAppiumContext',
  getContexts: 'getAppiumContexts',
  setContext: 'switchAppiumContext',
  listCommands: 'getAppiumCommands',
  listExtensions: 'getAppiumExtensions',
  getAppiumSessionCapabilities: 'getAppiumSessionCapabilities',
  startRecordingScreen: 'startRecordingScreen', // driver-only
  stopRecordingScreen: 'stopRecordingScreen', // driver-only
  setRotation: 'rotateDevice',
  installApp: 'installApp',
  activateApp: 'activateApp',
  removeApp: 'removeApp',
  terminateApp: 'terminateApp',
  isAppInstalled: 'isAppInstalled',
  queryAppState: 'queryAppState',
  hideKeyboard: 'hideKeyboard',
  isKeyboardShown: 'isKeyboardShown',
  pushFile: 'pushFile',
  pullFile: 'pullFile',
  pullFolder: 'pullFolder',
  getDeviceTime: 'getDeviceTime',
  getSettings: 'getSettings',
  updateSettings: 'updateSettings',
  executeDriverScript: 'executeDriverScript', // execute-driver-plugin
  getLogEvents: 'getEvents',
  logCustomEvent: 'logEvent',
  compareImages: 'compareImages', // images-plugin
  getOrientation: 'getOrientation',
  setOrientation: 'setOrientation',
  // WDIO Appium protocol commands removed in Appium 4
  // (others were already removed in WDIO v10)
  // https://webdriver.io/docs/api/appium
  getSession: 'getSession',
  availableIMEEngines: 'availableIMEEngines', // driver-only since Appium 4
  getActiveIMEEngine: 'getActiveIMEEngine', // driver-only since Appium 4
  isIMEActivated: 'isIMEActivated', // driver-only since Appium 4
  deactivateIMEEngine: 'deactivateIMEEngine', // driver-only since Appium 4
  activateIMEEngine: 'activateIMEEngine', // driver-only since Appium 4
  setGeoLocation: 'setGeoLocation',
  getGeoLocation: 'getGeoLocation',
};

/**
 * Only used for the dynamic commands map.
 * Certain commands differ in their signature between Appium and WDIO,
 * so the WDIO formats must be explicitly defined.
 * Any URL parameters are excluded, as they are handled separately.
 */
export const COMMANDS_WITH_MISMATCHED_PARAMS: Record<string, RestCommandItemParam[]> = {
  execute: [
    // The WebDriver spec requires 'args' to be an array
    // (https://w3c.github.io/webdriver/#dfn-extract-the-script-arguments-from-a-request),
    // but if the script doesn't use any arguments, we allow the user to omit it.
    // This is handled in Commands.jsx:prepareCommand.
    {name: 'script', required: true},
    {name: 'args', required: false},
  ],
  timeouts: [
    // different order, no non-W3C params
    {name: 'implicit', required: false},
    {name: 'pageLoad', required: false},
    {name: 'script', required: false},
  ],
  printPage: [
    // page & margin separated into components
    {name: 'orientation', required: false},
    {name: 'scale', required: false},
    {name: 'background', required: false},
    {name: 'width', required: false},
    {name: 'height', required: false},
    {name: 'top', required: false},
    {name: 'bottom', required: false},
    {name: 'left', required: false},
    {name: 'right', required: false},
    {name: 'shrinkToFit', required: false},
    {name: 'pageRanges', required: false},
  ],
  getDeviceTime: [], // only GET endpoint is supported
};

/**
 * Only used for the static commands map.
 * Commonly used commands not hidden under a collapse.
 */
export const TOP_LEVEL_COMMANDS: Record<string, CommandDefinition> = {
  executeScript: {
    params: [
      {name: 'script', required: true},
      {name: 'args', required: false},
    ],
  },
  updateSettings: {
    params: [{name: 'settings', required: true}],
  },
  getSettings: {},
};

/**
 * Only used for the static commands map.
 * Defines the full mapping of categories and commands.
 *
 * NOTE: When changing top-level categories, update `en/translation.json`
 */
export const COMMAND_DEFINITIONS: Record<string, Record<string, CommandDefinition>> = {
  Session: {
    status: {},
    getSession: {},
    getAppiumCommands: {},
    getAppiumExtensions: {},
    getAppiumSessionCapabilities: {},
    getTimeouts: {},
    setTimeouts: {
      params: [
        {name: 'implicit', required: false},
        {name: 'pageLoad', required: false},
        {name: 'script', required: false},
      ],
    },
    getLogTypes: {},
    getLogs: {
      params: [{name: 'type', required: true}],
    },
  },
  Context: {
    getAppiumContext: {},
    getAppiumContexts: {},
    switchAppiumContext: {
      params: [{name: 'name', required: true}],
      refresh: true,
    },
  },
  'Device Interaction': {
    getWindowRect: {},
    takeScreenshot: {},
    getDeviceTime: {},
    hideKeyboard: {
      refresh: true,
    },
    isKeyboardShown: {},
    getOrientation: {},
    setOrientation: {
      params: [{name: 'orientation', required: true}],
      refresh: true,
    },
    getGeoLocation: {},
    setGeoLocation: {
      params: [{name: 'location', required: true}],
    },
    rotateDevice: {
      params: [
        {name: 'x', required: true},
        {name: 'y', required: true},
        {name: 'z', required: true},
      ],
      refresh: true,
    },
  },
  'App Management': {
    installApp: {
      params: [{name: 'appPath', required: true}],
    },
    isAppInstalled: {
      params: [{name: 'appId', required: true}],
    },
    activateApp: {
      params: [{name: 'appId', required: true}],
      refresh: true,
    },
    terminateApp: {
      params: [{name: 'appId', required: true}],
      refresh: true,
    },
    removeApp: {
      params: [{name: 'appId', required: true}],
    },
    queryAppState: {
      params: [{name: 'appId', required: true}],
    },
  },
  'File Transfer': {
    pushFile: {
      params: [
        {name: 'path', required: true},
        {name: 'data', required: true},
      ],
    },
    pullFile: {
      params: [{name: 'path', required: true}],
    },
    pullFolder: {
      params: [{name: 'path', required: true}],
    },
  },
  Web: {
    navigateTo: {
      params: [{name: 'url', required: true}],
      refresh: true,
    },
    getUrl: {},
    back: {
      refresh: true,
    },
    forward: {
      refresh: true,
    },
    refresh: {
      refresh: true,
    },
    getTitle: {},
    getWindowHandle: {},
    closeWindow: {
      refresh: true,
    },
    switchToWindow: {
      params: [{name: 'handle', required: true}],
      refresh: true,
    },
    getWindowHandles: {},
    createWindow: {
      params: [{name: 'type', required: true}],
      refresh: true,
    },
  },
};

export const COMMAND_EXECUTE_SCRIPT = 'executeScript';
export const COMMAND_UPDATE_SETTINGS = 'updateSettings';

/**
 * Breakpoints used for the grid of command buttons.
 * For each entry, colspan is the colspan to use for each button,
 * if the width of the Commands tab in pixels is below maxWidth.
 * The maxWidth values target around 200px minimum width for a button (including padding).
 */
export const COMMANDS_GRID_BREAKPOINTS: GridBreakpoint[] = [
  {maxWidth: 400, colspan: 24},
  {maxWidth: 600, colspan: 12},
  {maxWidth: 800, colspan: 8},
  {maxWidth: 1200, colspan: 6},
  {maxWidth: 1600, colspan: 4},
  {maxWidth: 2400, colspan: 3},
  {maxWidth: 4800, colspan: 2},
  {maxWidth: Number.MAX_SAFE_INTEGER, colspan: 1},
];

/**
 * Similar to COMMANDS_GRID_BREAKPOINTS, but due to execute methods having longer names,
 * these maxWidth values target around 250px minimum width for a button (including padding).
 */
export const EXECUTE_METHODS_GRID_BREAKPOINTS: GridBreakpoint[] = [
  {maxWidth: 500, colspan: 24},
  {maxWidth: 750, colspan: 12},
  {maxWidth: 1000, colspan: 8},
  {maxWidth: 1500, colspan: 6},
  {maxWidth: 2000, colspan: 4},
  {maxWidth: 3000, colspan: 3},
  {maxWidth: 6000, colspan: 2},
  {maxWidth: Number.MAX_SAFE_INTEGER, colspan: 1},
];
