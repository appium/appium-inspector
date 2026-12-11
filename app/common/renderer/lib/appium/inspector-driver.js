import {DRIVERS, PLATFORMS} from '../../constants/common.js';
import {ALL_STRATEGIES} from '../../constants/locator-strategies.js';
import {SCREENSHOT_INTERACTION_MODE} from '../../constants/screenshot.js';
import {
  APP_MODE,
  NATIVE_APP,
  REFRESH_DELAY_MILLIS,
  SESSION_EXPIRED,
  UNKNOWN_ERROR,
} from '../../constants/session-inspector.js';
import {isEqual} from '../../utils/common.js';
import {log} from '../../utils/logger.js';
import {parseHtmlSource, setHtmlElementAttributes} from '../../utils/webview.js';

const {TAP, SWIPE, GESTURE} = SCREENSHOT_INTERACTION_MODE;

// Selector for the Android webview - includes the correct top and bottom boundaries
const ANDROID_WEBVIEW_SELECTOR = 'android.webkit.WebView';
// Since Chrome 158, the `android.webkit.WebView` is no longer exposed when only UiAutomation is connected.
// In such cases, retrieve the webview boundaries using the `compositor_view_holder` and `control_container` elements
// Requires ignoreUnimportantViews=false (the default)
const CHROME_PACKAGES = [
  'com.android.chrome',
  'com.chrome.beta',
  'com.chrome.dev',
  'com.chrome.canary',
  'org.chromium.chrome',
];
export const chromeContentViewSelector = (pkg) =>
  `//*[@resource-id="${pkg}:id/compositor_view_holder"]/*[not(*) and not(@class="android.view.SurfaceView")]`;
export const chromeToolbarId = (pkg) => `${pkg}:id/control_container`;
const IOS_SAFARI_BUNDLE_ID = 'com.apple.mobilesafari';
// iOS Safari portrait topbar, includes system statusbar and Safari tabbar (in top tab style)
const IOS_SAFARI_PORTRAIT_TOPBAR_SELECTOR =
  '**/XCUIElementTypeOther[`name CONTAINS "SafariWindow"`]' +
  '/XCUIElementTypeOther/XCUIElementTypeOther/XCUIElementTypeOther[2]';
// iOS Safari landscape tabbar is only shown when scrolled upwards, and is auto-hidden otherwise
const IOS_SAFARI_LANDSCAPE_TABBAR_SELECTOR = '**/XCUIElementTypeOther[`name == "Toolbar"`]';

let _instance = null;

/**
 * Represents an unexpected or unknown WebDriver/Appium error.
 */
class WebdriverUnknownError extends Error {
  constructor(message) {
    super(message);
    this.name = UNKNOWN_ERROR;
  }
}

/**
 * Wrapper class providing access to the currently active Appium driver methods,
 * with additional Inspector-specific handling
 */
export default class InspectorDriver {
  constructor(driver) {
    this.driver = driver;
    this.elementCache = {};
    this.elVarCount = 0;
    this.elArrayVarCount = 0;
    this.windowSizeCache = {raw: {}, adjusted: {}};
  }

  static instance(driver) {
    _instance ??= new this(driver);
    return _instance;
  }

  static clearInstance() {
    _instance = null;
  }

  async run(params) {
    const {
      methodName, // Optional. Name of method being provided
      strategy, // Optional. Element locator strategy
      selector, // Optional. Element fetch selector
      fetchArray = false, // Optional. Are we fetching an array of elements or just one?
      elementId, // Optional. Element being operated on
      args = [], // Optional. Arguments passed to method
      skipRefresh = false, // Optional. Do we want the updated source and screenshot?
      skipScreenshot = false, // Optional. Do we want to skip getting screenshot alone?
      preferSourceFirst = false, // Optional. Do we request the source before the other refresh requests?
      includeWindowHandles = false,
      appMode = APP_MODE.NATIVE, // Optional. Whether we're in a native or hybrid mode
    } = params;

    if (methodName === 'deleteSession') {
      try {
        await this.driver.deleteSession();
      } catch {}

      // when we've quit the session, there's no source/screenshot to send back
      return {
        source: null,
        screenshot: null,
        windowSize: null,
        result: null,
      };
    }

    let res = {};
    if (methodName) {
      if (elementId) {
        log.info(
          `Handling client method request with method '${methodName}', ` +
            `args ${JSON.stringify(args)} and elementId ${elementId}`,
        );
        res = await this.executeMethod({
          elementId,
          methodName,
          args,
          skipRefresh,
          skipScreenshot,
          preferSourceFirst,
          includeWindowHandles,
          appMode,
        });
      } else {
        log.info(`Handling client method request with method '${methodName}' and args ${JSON.stringify(args)}`);
        res = await this.executeMethod({
          methodName,
          args,
          skipRefresh,
          skipScreenshot,
          preferSourceFirst,
          includeWindowHandles,
          appMode,
        });
      }
    } else if (strategy && selector) {
      if (fetchArray) {
        log.info(`Fetching elements with selector '${selector}' and strategy ${strategy}`);
        res = await this.fetchElements({strategy, selector});
      } else {
        log.info(`Fetching an element with selector '${selector}' and strategy ${strategy}`);
        res = await this.fetchElement({strategy, selector});
      }
    }

    return res;
  }

  async executeMethod({
    elementId,
    methodName,
    args,
    skipRefresh,
    skipScreenshot,
    preferSourceFirst,
    includeWindowHandles,
    appMode,
  }) {
    let cachedEl;
    let res = {};
    if (!Array.isArray(args) && args !== undefined) {
      args = [args];
    }

    if (elementId) {
      // Give the cached element a variable name (el1, el2, el3,...) the first time it's used
      cachedEl = this.elementCache[elementId];

      if (!cachedEl.variableName) {
        // now that we are actually going to use this element, let's assign it a variable name
        // if it doesn't already have one
        this.elVarCount += 1;
        cachedEl.variableName = `el${this.elVarCount}`;
      }

      if (typeof cachedEl.el[methodName] !== 'function') {
        throw new WebdriverUnknownError(SESSION_EXPIRED);
      }
      // and then execute whatever method we requested on the actual element
      res = await cachedEl.el[methodName].apply(cachedEl.el, args);
    } else {
      // Specially handle the tap and swipe method
      if ([TAP, SWIPE, GESTURE].includes(methodName)) {
        const actions = Object.keys(args[0]).map((key) => ({
          type: 'pointer',
          id: key,
          parameters: {pointerType: 'touch'},
          actions: args[0][key],
        }));
        res = await this.driver.performActions(actions);
      } else if (methodName !== 'getPageSource') {
        if (typeof this.driver[methodName] !== 'function') {
          throw new WebdriverUnknownError(SESSION_EXPIRED);
        }
        res = await this.driver[methodName].apply(this.driver, args);
      }
    }

    const refreshUpdate = skipRefresh
      ? {}
      : await this.handleRefresh(skipScreenshot, appMode, preferSourceFirst, includeWindowHandles);

    return {
      ...cachedEl,
      ...refreshUpdate,
      commandRes: res,
    };
  }

  async handleRefresh(skipScreenshot, appMode, preferSourceFirst, includeWindowHandles) {
    // Give the source/screenshot time to change
    await new Promise((resolve) => setTimeout(resolve, REFRESH_DELAY_MILLIS));

    const platformName = this.driver.capabilities?.platformName?.toLowerCase();
    const automationName = this.driver.capabilities?.automationName?.toLowerCase();

    const earlySourcePromise = preferSourceFirst ? this.getSourceUpdate() : undefined;
    const screenshotPromise = skipScreenshot ? {} : this.getScreenshotUpdate();
    const windowSizePromise = this.getWindowUpdate(platformName, automationName);
    const sourcePromise = earlySourcePromise ?? this.getSourceUpdate();
    const isHybrid = appMode === APP_MODE.WEB_HYBRID;
    const earlyWindowHandleUpdate = includeWindowHandles && !isHybrid ? this.getWindowHandlesUpdate() : undefined;
    const [screenshotUpdate, windowSizeUpdate, sourceUpdate] = await Promise.all([
      screenshotPromise,
      windowSizePromise,
      sourcePromise,
    ]);
    // only do context updates if user has selected web/hybrid mode (takes forever)
    const contextUpdate = isHybrid ? await this.getContextUpdate(windowSizeUpdate, automationName) : {};
    // Hybrid context discovery can temporarily change contexts. Start the window
    // lookup after it restores the active context, without holding up the refresh.
    const windowHandleUpdate =
      earlyWindowHandleUpdate ?? (includeWindowHandles ? this.getWindowHandlesUpdate() : undefined);
    return {
      ...contextUpdate,
      ...sourceUpdate,
      ...screenshotUpdate,
      ...windowSizeUpdate,
      ...(windowHandleUpdate && {windowHandleUpdate}),
    };
  }

  async getWindowHandlesUpdate() {
    if (typeof this.driver.getWindowHandles !== 'function') {
      return {unavailable: true, unsupported: true};
    }

    // The current handle is optional. Start both requests together, but only
    // wait for the current handle if the driver returned a non-empty list.
    const current = Promise.resolve()
      .then(() => this.driver.getWindowHandle())
      .catch(() => undefined);
    try {
      const handles = await this.driver.getWindowHandles();
      if (!Array.isArray(handles)) {
        return {unavailable: true};
      }
      return {handles, currentHandle: handles.length ? await current : undefined};
    } catch (error) {
      const unsupported = ['unknown command', 'unsupported operation', 'unknown method'].includes(error?.name);
      return {unavailable: true, unsupported};
    }
  }

  async fetchElements({strategy, selector}) {
    const start = Date.now();
    const els = await this.driver.findElements(strategy, selector);
    const executionTime = Date.now() - start;

    this.elArrayVarCount += 1;
    const variableName = `els${this.elArrayVarCount}`;
    const variableType = 'array';

    const elements = {};
    // Cache the elements that we find
    const elementList = els.map((el, index) => {
      const res = {
        el,
        variableName,
        variableIndex: index,
        variableType: 'string',
        id: el.elementId,
        strategy,
        selector,
      };
      elements[el.elementId] = res;
      return res;
    });

    this.elementCache = {...this.elementCache, ...elements};

    return {
      variableName,
      variableType,
      strategy,
      selector,
      elements: elementList,
      executionTime,
    };
  }

  async fetchElement({strategy, selector}) {
    const start = Date.now();
    let element;
    try {
      element = await this.driver.findElement(strategy, selector);
    } catch (err) {
      if (err.name === UNKNOWN_ERROR) {
        throw err;
      }
      return {};
    }

    const executionTime = Date.now() - start;

    const id = element.elementId;

    // Cache this ID along with its variable name, variable type and strategy/selector
    const elementData = {
      el: element,
      variableType: 'string',
      strategy,
      selector,
      id,
    };

    this.elementCache[id] = elementData;

    return {
      ...elementData,
      executionTime,
    };
  }

  async getWindowUpdate(platformName, automationName) {
    try {
      const driverWindowSize = await this.driver.getWindowRect();
      if (platformName !== PLATFORMS.ANDROID || automationName !== DRIVERS.UIAUTOMATOR2) {
        return {windowSize: driverWindowSize};
      }
      // UiAutomator2 requires adjustments depending on the result of `mobile: deviceInfo`.
      // Use a cache to avoid re-triggering this method every time.
      if (isEqual(driverWindowSize, this.windowSizeCache.raw)) {
        return {windowSize: this.windowSizeCache.adjusted};
      }
      // Window size has changed since the cached value - trigger the method
      const adjustedWindowSize = {...driverWindowSize};
      const {realDisplaySize} = await this.driver.executeScript('mobile:deviceInfo', []);
      // realDisplaySize value fits portrait mode for phones, but landscape mode for tablets
      const [width, height] = realDisplaySize.split('x').map((param) => parseInt(param, 10));
      // check if the orientation for driverWindowSize matches orientation for realDisplaySize
      if (driverWindowSize.height >= driverWindowSize.width === height >= width) {
        adjustedWindowSize.height = height;
        adjustedWindowSize.width = width;
      } else {
        // orientations do not match - swap dimensions
        adjustedWindowSize.height = width;
        adjustedWindowSize.width = height;
      }
      // Finally, update the cache
      this.windowSizeCache.raw = driverWindowSize;
      this.windowSizeCache.adjusted = adjustedWindowSize;
      return {windowSize: adjustedWindowSize};
    } catch (err) {
      if (err.name === UNKNOWN_ERROR) {
        throw err;
      }
      return {windowSizeError: err};
    }
  }

  // Retrieve all detected contexts, as well as the current context
  // If retrieval of either one fails, return the error(s)
  // Additionally, if webview is used, adjust the found element positions to fit screenshot
  // Only called while in hybrid mode
  async getContextUpdate({windowSize}, automationName) {
    let contexts, contextsError, currentContext;

    // First get the current context. If this fails,
    // assume that the driver doesn't support contexts at all and return early
    try {
      currentContext = await this.driver.getAppiumContext();
    } catch (e) {
      return {currentContextError: e};
    }

    // The retrieval of all contexts and webview position adjustments requires native context
    // (retrieval may also work in webview mode, but is expected to always work in native mode)
    if (currentContext !== NATIVE_APP) {
      await this.driver.switchAppiumContext(NATIVE_APP);
    }

    // Retrieve all contexts using driver-specific approaches where possible
    try {
      contexts = await this.getDriverSpecificContexts(automationName);
    } catch (e) {
      contextsError = e;
    }

    // Webview contexts need viewport recalculation to account for any top and left offsets
    if (currentContext !== NATIVE_APP) {
      await this.recalculateWebviewViewports(windowSize, currentContext, automationName);
    }

    return {contexts, contextsError, currentContext};
  }

  async getSourceUpdate() {
    try {
      const source = parseHtmlSource(await this.driver.getPageSource());
      return {source};
    } catch (err) {
      if (err.name === UNKNOWN_ERROR) {
        throw err;
      }
      return {sourceError: err};
    }
  }

  async getScreenshotUpdate() {
    try {
      const screenshot = await this.driver.takeScreenshot();
      return {screenshot};
    } catch (err) {
      if (err.name === UNKNOWN_ERROR) {
        throw err;
      }
      return {screenshotError: err};
    }
  }

  /**
   * Retrieve contexts using driver-specific methods, if possible
   *
   * @returns {Promise<Array<Object>>} List of context objects
   *
   */
  async getDriverSpecificContexts(automationName) {
    // Mac2 supports contexts and 'macos:getContexts' since 4.6.0 (Appium 3)
    // The NATIVE_APP context is always included
    if (automationName === DRIVERS.MAC2) {
      return await this.driver.executeScript('macos:getContexts', []);
    }

    // `mobile:getContexts` is supported by UiA2, Espresso, XCUITest and WinCore,
    // but possibly other third-party drivers as well, and since this used to be the default behavior,
    // ensure it is unconditionally attempted first
    try {
      const mobileContexts = await this.driver.executeScript('mobile:getContexts', []);
      return this.driver.isAndroid ? this.parseAndroidContexts(mobileContexts) : mobileContexts;
    } catch {
      // `mobile:getContexts` doesn't work - try the standard endpoint instead
      const standardContexts = await this.driver.getAppiumContexts();
      // Standard contexts are an array of strings instead of objects with `id`, like for above methods
      return standardContexts.map((contextId) => ({id: contextId}));
    }
  }

  /**
   * Parse the Android contexts webview data
   *
   * Returns
   * {
   *   id: string;             // NATIVE_APP or the webview name
   *   title?: string;         // the name of the page
   *   url?: string;           // the url
   *   bundleId?: string;      // for iOS
   *   packageName?: string;   // for Android
   *   handle?: string;        // the id of the active page in the webview of Android
   * }[];
   */
  parseAndroidContexts(contexts) {
    const parsedWebviews = [];

    // Walk over every context and add all webviews into the parsedWebviews array
    contexts
      // Filter out all contexts that have a webviewName
      .filter((webview) => Object.hasOwn(webview, 'webviewName'))
      // Now construct a new array with data
      .map(({info, pages, webviewName}) => {
        // The context result can have:
        // - no pages => this might be Chrome running in the background
        // - pages => this can be:
        //   - Chrome with one or multiple tabs open
        //   - A webview with one or multiple webviews
        if (!pages) {
          return;
        }

        pages
          .filter((page) => {
            // The description is a string and:
            // 1. can contain a JSON string for webviews which can contain
            //    an `attached`-value telling if the webview is active
            // 2. can be an empty string, this is most of the times for tabs
            //    in Chrome
            const description = Object.hasOwn(page, 'description') ? page.description : '';
            let descriptionJSON = {attached: false};
            try {
              descriptionJSON = JSON.parse(page.description);
            } catch {}

            // You can have multiple `type` of pages, like service workers
            // We need to have pages with or 1. an attached view or 2. with an empty description
            return page.type === 'page' && (description === '' || descriptionJSON.attached);
          })
          .map((page) => {
            parsedWebviews.push({
              id: webviewName,
              ...(page && Object.hasOwn(page, 'title') ? {title: page.title} : {}),
              ...(page && Object.hasOwn(page, 'url') ? {url: page.url} : {}),
              ...(page && Object.hasOwn(info, 'Android-Package') ? {packageName: info['Android-Package']} : {}),
              ...(page && Object.hasOwn(page, 'id') ? {handle: page.id} : {}),
            });
          });

        return parsedWebviews;
      });

    return [
      // The Android contexts dont have the `NATIVE_APP` context so add it here
      {id: NATIVE_APP},
      // Add the parsedWebviews, but make sure to filter out all undefined webviews
      ...parsedWebviews.filter(Boolean),
    ];
  }

  /**
   * Finds the top-left corner of the page viewport in Chrome when Chrome exposes no WebView element.
   * The content view also covers the area under Chrome's toolbar, so the viewport starts below the toolbar.
   *
   * @returns {Promise<{x: number, y: number} | undefined>} the origin, or undefined if the Chrome layout is not found
   */
  async getChromeViewportOrigin() {
    // Best-effort lookup: any failure means the Chrome layout is not used
    const orNone = (fallback) => () => fallback;

    // Only Chrome in the foreground has this layout, so other apps skip the hierarchy dump below
    const pkg = await this.driver.executeScript('mobile:getCurrentPackage', []);
    if (!CHROME_PACKAGES.includes(pkg)) {
      return undefined;
    }

    const [contentViews, toolbars] = await Promise.all([
      this.driver.findElements('xpath', chromeContentViewSelector(pkg)).catch(orNone([])),
      // The toolbar is missing while it is scrolled away, and it does not push the page down when
      // the address bar is moved to the bottom of the screen
      this.driver.findElements('id', chromeToolbarId(pkg)).catch(orNone([])),
    ]);
    if (contentViews.length !== 1) {
      return undefined;
    }
    const [contentRect, toolbarRect] = await Promise.all([
      contentViews[0].getElementRect().catch(orNone(undefined)),
      toolbars.length === 1 ? toolbars[0].getElementRect().catch(orNone(undefined)) : undefined,
    ]);
    if (!contentRect) {
      return undefined;
    }
    const isToolbarAtTop = toolbarRect !== undefined && toolbarRect.y < contentRect.y + contentRect.height / 2;
    return {
      x: contentRect.x,
      y: isToolbarAtTop ? Math.max(contentRect.y, toolbarRect.y + toolbarRect.height) : contentRect.y,
    };
  }

  /**
   * Calculates and applies offsets for the current webview.
   * Not applicable in non-webview contexts.
   */
  async recalculateWebviewViewports(windowSize, currentContext, automationName) {
    let webviewTopOffset, webviewLeftOffset;

    if ([DRIVERS.UIAUTOMATOR2, DRIVERS.ESPRESSO].includes(automationName)) {
      // on Android, find the root webview element and use its X and Y startpoints
      const webview = await this.fetchElement({
        strategy: 'class name',
        selector: ANDROID_WEBVIEW_SELECTOR,
      });
      if (webview.el) {
        const {x, y} = await webview.el.getElementRect();
        webviewTopOffset = y;
        webviewLeftOffset = x;
      } else {
        // Espresso cannot find elements by xpath, and cannot automate Chrome anyway
        const chromeViewportOrigin =
          automationName === DRIVERS.UIAUTOMATOR2 ? await this.getChromeViewportOrigin() : undefined;
        if (chromeViewportOrigin) {
          webviewTopOffset = chromeViewportOrigin.y;
          webviewLeftOffset = chromeViewportOrigin.x;
        } else {
          // fallback to default top offset value if element retrieval failed
          // mobile:getSystemBars exists since UiA2 2.21 / Espresso 2.23 (Appium 2)
          const systemBars = await this.driver.executeScript('mobile:getSystemBars', []);
          webviewTopOffset = systemBars.statusBar.height;
        }
      }
    } else if (automationName === DRIVERS.XCUITEST) {
      // mobile:activeAppInfo exists since XCUITest 2.126.0 (pre-Appium 2)
      const curBundleId = (await this.driver.executeScript('mobile:activeAppInfo', [])).bundleId;
      if (curBundleId === IOS_SAFARI_BUNDLE_ID) {
        const isLandscape = windowSize.height < windowSize.width;
        // Top bar exists for both portrait and landscape modes
        const topBar = await this.fetchElement({
          strategy: ALL_STRATEGIES.IOS_CLASS_CHAIN,
          selector: isLandscape ? IOS_SAFARI_LANDSCAPE_TABBAR_SELECTOR : IOS_SAFARI_PORTRAIT_TOPBAR_SELECTOR,
        });
        if (topBar.el) {
          const topBarRect = await topBar.el.getElementRect();
          // iPhone Duo portrait mode moves this top bar to the right side, in which case no top offset is needed
          if (topBarRect.width > topBarRect.height) {
            webviewTopOffset = topBarRect.height;
          }
        }
        if (isLandscape) {
          // Landscape mode also has side offsets
          // mobile:deviceScreenInfo exists since XCUITest 3.38.0 (pre-Appium 2)
          webviewLeftOffset = (await this.driver.executeScript('mobile:deviceScreenInfo', [])).statusBarSize.height;
        }
      } else {
        // If we have a non-Safari hybrid view, just find the first WebView element
        // and use its position as the offset. Unfortunately this doesn't work for Safari
        const wv = await this.fetchElement({
          strategy: 'class name',
          selector: 'XCUIElementTypeWebView',
        });
        if (wv.el) {
          const {x, y} = await wv.el.getElementRect();
          webviewTopOffset = y;
          webviewLeftOffset = x;
        }
      }
    }

    // if not using iOS or Android, or if iOS element retrieval failed for any reason
    // (e.g. bars can be hidden), fallback to default values
    webviewTopOffset ??= 0;
    webviewLeftOffset ??= 0;

    // Native context calculation part is done - switch back to webview context
    await this.driver.switchAppiumContext(currentContext);

    // Adjust all elements by the calculated offsets
    await this.driver.executeScript(`return (${setHtmlElementAttributes}).apply(null, arguments)`, [
      {isAndroid: this.driver.isAndroid, webviewTopOffset, webviewLeftOffset},
    ]);
  }
}
