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
import type {AppMode} from '../../constants/session-inspector.js';
import type {
  AndroidWebviewContext,
  AppContext,
  CachedElement,
  ContextUpdate,
  ExecuteMethodParams,
  ExecuteMethodResult,
  FetchElementNotFoundResult,
  FetchElementResult,
  FetchElementsResult,
  FoundElement,
  InspectorRunParams,
  InspectorRunResult,
  RefreshUpdate,
  ScreenshotUpdate,
  SourceUpdate,
  WindowSize,
  WindowUpdate,
} from '../../types/inspector-driver.js';
import {isEqual} from '../../utils/common.js';
import {log} from '../../utils/logger.js';
import {parseHtmlSource, setHtmlElementAttributes} from '../../utils/webview.js';
import type WDSessionDriver from './session-driver.js';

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
export const chromeContentViewSelector = (pkg: string): string =>
  `//*[@resource-id="${pkg}:id/compositor_view_holder"]/*[not(*) and not(@class="android.view.SurfaceView")]`;
export const chromeToolbarId = (pkg: string): string => `${pkg}:id/control_container`;
const IOS_SAFARI_BUNDLE_ID = 'com.apple.mobilesafari';
// iOS Safari portrait topbar, includes system statusbar and Safari tabbar (in top tab style)
const IOS_SAFARI_PORTRAIT_TOPBAR_SELECTOR =
  '**/XCUIElementTypeOther[`name CONTAINS "SafariWindow"`]' +
  '/XCUIElementTypeOther/XCUIElementTypeOther/XCUIElementTypeOther[2]';
// iOS Safari landscape tabbar is only shown when scrolled upwards, and is auto-hidden otherwise
const IOS_SAFARI_LANDSCAPE_TABBAR_SELECTOR = '**/XCUIElementTypeOther[`name == "Toolbar"`]';

// A method of the driver or an element, looked up by its name
type DynamicMethod = (...args: unknown[]) => Promise<unknown>;

const isUnknownError = (err: unknown): boolean => (err as Error).name === UNKNOWN_ERROR;

/** Rethrows an `unknown error` with `autoSessionRestart`, so that the session is restarted */
const rethrowIfReloadable = (err: unknown, autoSessionRestart?: boolean): void => {
  if (autoSessionRestart && isUnknownError(err)) {
    throw err;
  }
};

let _instance: InspectorDriver | null = null;

/**
 * Represents an unexpected or unknown WebDriver/Appium error.
 */
class WebdriverUnknownError extends Error {
  constructor(message: string) {
    super(message);
    this.name = UNKNOWN_ERROR;
  }
}

/**
 * Wrapper class providing access to the currently active Appium driver methods,
 * with additional Inspector-specific handling
 */
export default class InspectorDriver {
  readonly driver: WDSessionDriver;
  elementCache: Record<string, CachedElement> = {};
  protected elVarCount = 0;
  protected elArrayVarCount = 0;
  protected windowSizeCache: {raw?: WindowSize; adjusted?: WindowSize} = {};

  constructor(driver: WDSessionDriver) {
    this.driver = driver;
  }

  static instance(driver: WDSessionDriver): InspectorDriver {
    _instance ??= new this(driver);
    return _instance;
  }

  static clearInstance(): void {
    _instance = null;
  }

  async run(params: InspectorRunParams): Promise<InspectorRunResult> {
    const {
      methodName,
      strategy,
      selector,
      fetchArray = false,
      elementId,
      args = [],
      skipRefresh = false,
      skipScreenshot = false,
      preferSourceFirst = false,
      autoSessionRestart = false,
      appMode = APP_MODE.NATIVE,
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

    let res: InspectorRunResult = {};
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
          autoSessionRestart,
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
          autoSessionRestart,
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
    autoSessionRestart,
    appMode,
  }: ExecuteMethodParams): Promise<ExecuteMethodResult> {
    let cachedEl: CachedElement | undefined;
    let res: unknown = {};
    if (!Array.isArray(args) && args !== undefined) {
      args = [args];
    }

    if (elementId) {
      // Give the cached element a variable name (el1, el2, el3,...) the first time it's used
      cachedEl = this.elementCache[elementId] as CachedElement | undefined;
      if (!cachedEl) {
        throw new WebdriverUnknownError(SESSION_EXPIRED);
      }

      if (!cachedEl.variableName) {
        // now that we are actually going to use this element, let's assign it a variable name
        // if it doesn't already have one
        this.elVarCount += 1;
        cachedEl.variableName = `el${this.elVarCount}`;
      }

      const elMethod = (cachedEl.el as unknown as Record<string, DynamicMethod | undefined>)[methodName];
      if (typeof elMethod !== 'function') {
        throw new WebdriverUnknownError(SESSION_EXPIRED);
      }
      // and then execute whatever method we requested on the actual element
      res = await elMethod.apply(cachedEl.el, args ?? []);
    } else {
      // Specially handle the tap and swipe method
      if (([TAP, SWIPE, GESTURE] as string[]).includes(methodName)) {
        const pointerActions = (args as Record<string, unknown[]>[])[0];
        const actions = Object.keys(pointerActions).map((key) => ({
          type: 'pointer' as const,
          id: key,
          parameters: {pointerType: 'touch' as const},
          actions: pointerActions[key],
        }));
        res = await this.driver.performActions(actions as never);
      } else if (methodName !== 'getPageSource') {
        const driverMethod = (this.driver as unknown as Record<string, DynamicMethod | undefined>)[methodName];
        if (typeof driverMethod !== 'function') {
          throw new WebdriverUnknownError(SESSION_EXPIRED);
        }
        res = await driverMethod.apply(this.driver, args ?? []);
      }
    }

    const refreshUpdate = skipRefresh
      ? {}
      : await this.handleRefresh(skipScreenshot, appMode, preferSourceFirst, autoSessionRestart);

    return {
      ...cachedEl,
      ...refreshUpdate,
      commandRes: res,
    };
  }

  /**
   * Retrieves the source, screenshot and window size, and in hybrid mode also the contexts.
   * Only throws an `unknown error`, and only with `autoSessionRestart`.
   */
  async handleRefresh(
    skipScreenshot?: boolean,
    appMode?: AppMode,
    preferSourceFirst?: boolean,
    autoSessionRestart?: boolean,
  ): Promise<RefreshUpdate> {
    // Give the source/screenshot time to change
    await new Promise((resolve) => setTimeout(resolve, REFRESH_DELAY_MILLIS));

    const caps = this.driver.capabilities as {platformName?: string; automationName?: string} | undefined;
    const platformName = caps?.platformName?.toLowerCase();
    const automationName = caps?.automationName?.toLowerCase();

    const earlySourcePromise = preferSourceFirst ? this.getSourceUpdate(autoSessionRestart) : undefined;
    const screenshotPromise: Promise<ScreenshotUpdate> | ScreenshotUpdate = skipScreenshot
      ? {}
      : this.getScreenshotUpdate(autoSessionRestart);
    const windowSizePromise = this.getWindowUpdate(platformName, automationName, autoSessionRestart);
    const sourcePromise = earlySourcePromise ?? this.getSourceUpdate(autoSessionRestart);
    const [screenshotUpdate, windowSizeUpdate, sourceUpdate] = await Promise.all([
      screenshotPromise,
      windowSizePromise,
      sourcePromise,
    ]);
    // only do context updates if user has selected web/hybrid mode (takes forever)
    const contextUpdate: ContextUpdate & SourceUpdate =
      appMode === APP_MODE.WEB_HYBRID
        ? await this.getContextUpdate(windowSizeUpdate, automationName, autoSessionRestart)
        : {};
    return {
      ...contextUpdate,
      ...sourceUpdate,
      ...screenshotUpdate,
      ...windowSizeUpdate,
    };
  }

  async fetchElements({strategy, selector}: {strategy: string; selector: string}): Promise<FetchElementsResult> {
    const start = Date.now();
    const els = await this.driver.findElements(strategy, selector);
    const executionTime = Date.now() - start;

    this.elArrayVarCount += 1;
    const variableName = `els${this.elArrayVarCount}`;
    const variableType = 'array' as const;

    const elements: Record<string, CachedElement> = {};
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

  async fetchElement({
    strategy,
    selector,
  }: {
    strategy: string;
    selector: string;
  }): Promise<FetchElementResult | FetchElementNotFoundResult> {
    const start = Date.now();
    let element;
    try {
      element = await this.driver.findElement(strategy, selector);
    } catch (err) {
      if (isUnknownError(err)) {
        throw err;
      }
      return {};
    }

    const executionTime = Date.now() - start;

    const id = element.elementId;

    // Cache this ID along with its variable name, variable type and strategy/selector
    const elementData: FoundElement = {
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

  /**
   * Returns the window size, or the error if its retrieval failed.
   * Only throws an `unknown error`, and only with `autoSessionRestart`.
   */
  async getWindowUpdate(
    platformName?: string,
    automationName?: string,
    autoSessionRestart?: boolean,
  ): Promise<WindowUpdate> {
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
      const {realDisplaySize} = await this.driver.executeScript<{realDisplaySize: string}>('mobile:deviceInfo', []);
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
      rethrowIfReloadable(err, autoSessionRestart);
      return {windowSizeError: err};
    }
  }

  /**
   * Retrieve all detected contexts, as well as the current context. Only called while in hybrid mode.
   * If retrieval of either one fails, return the error(s)
   *
   * Additionally, if webview is used, adjust the found element positions to fit screenshot.
   * If this fails, return `sourceError`, or throw an `unknown error` with `autoSessionRestart`.
   */
  async getContextUpdate(
    {windowSize}: WindowUpdate,
    automationName?: string,
    autoSessionRestart?: boolean,
  ): Promise<ContextUpdate & SourceUpdate> {
    let contexts: AppContext[] | undefined;
    let contextsError: unknown;
    let currentContext: string;

    // First get the current context. If this fails,
    // assume that the driver doesn't support contexts at all and return early
    try {
      // The detailed context object is only returned when explicitly requested
      currentContext = (await this.driver.getAppiumContext()) as string;
    } catch (e) {
      return {currentContextError: e};
    }

    try {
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
    } catch (err) {
      rethrowIfReloadable(err, autoSessionRestart);
      // The driver may still be in the native context, which it cannot leave if the webview was closed
      try {
        if ((await this.driver.getAppiumContext()) !== currentContext) {
          await this.driver.switchAppiumContext(currentContext);
        }
      } catch {
        currentContext = NATIVE_APP;
      }
      // The element positions in the source are wrong without the recalculation
      return {contexts, contextsError, currentContext, sourceError: err};
    }

    return {contexts, contextsError, currentContext};
  }

  /**
   * Returns the source, or the error if its retrieval failed.
   * Only throws an `unknown error`, and only with `autoSessionRestart`.
   */
  async getSourceUpdate(autoSessionRestart?: boolean): Promise<SourceUpdate> {
    try {
      const source = parseHtmlSource(await this.driver.getPageSource());
      return {source};
    } catch (err) {
      rethrowIfReloadable(err, autoSessionRestart);
      return {sourceError: err};
    }
  }

  /**
   * Returns the screenshot, or the error if its retrieval failed.
   * Only throws an `unknown error`, and only with `autoSessionRestart`.
   */
  async getScreenshotUpdate(autoSessionRestart?: boolean): Promise<ScreenshotUpdate> {
    try {
      const screenshot = await this.driver.takeScreenshot();
      return {screenshot};
    } catch (err) {
      rethrowIfReloadable(err, autoSessionRestart);
      return {screenshotError: err};
    }
  }

  /**
   * Retrieve contexts using driver-specific methods, if possible
   *
   * @returns List of context objects
   */
  async getDriverSpecificContexts(automationName?: string): Promise<AppContext[]> {
    // Mac2 supports contexts and 'macos:getContexts' since 4.6.0 (Appium 3)
    // The NATIVE_APP context is always included
    if (automationName === DRIVERS.MAC2) {
      return await this.driver.executeScript<AppContext[]>('macos:getContexts', []);
    }

    // `mobile:getContexts` is supported by UiA2, Espresso, XCUITest and WinCore,
    // but possibly other third-party drivers as well, and since this used to be the default behavior,
    // ensure it is unconditionally attempted first
    try {
      const mobileContexts = await this.driver.executeScript<AndroidWebviewContext[] | AppContext[]>(
        'mobile:getContexts',
        [],
      );
      return this.driver.isAndroid
        ? this.parseAndroidContexts(mobileContexts as AndroidWebviewContext[])
        : (mobileContexts as AppContext[]);
    } catch {
      // `mobile:getContexts` doesn't work - try the standard endpoint instead
      const standardContexts = (await this.driver.getAppiumContexts()) as string[];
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
  parseAndroidContexts(contexts: AndroidWebviewContext[]): AppContext[] {
    const parsedWebviews: AppContext[] = [];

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
            let descriptionJSON: {attached?: boolean} = {attached: false};
            try {
              descriptionJSON = JSON.parse(page.description ?? '');
            } catch {}

            // You can have multiple `type` of pages, like service workers
            // We need to have pages with or 1. an attached view or 2. with an empty description
            return page.type === 'page' && (description === '' || descriptionJSON?.attached);
          })
          .map((page) => {
            parsedWebviews.push({
              id: webviewName as string,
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
   * @returns the origin, or undefined if the Chrome layout is not found
   */
  async getChromeViewportOrigin(): Promise<{x: number; y: number} | undefined> {
    // Best-effort lookup: any failure means the Chrome layout is not used
    const orNone =
      <T>(fallback: T) =>
      () =>
        fallback;

    // Only Chrome in the foreground has this layout, so other apps skip the hierarchy dump below
    const pkg = await this.driver.executeScript<string>('mobile:getCurrentPackage', []).catch(orNone(undefined));
    if (!pkg || !CHROME_PACKAGES.includes(pkg)) {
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
  async recalculateWebviewViewports(
    windowSize: WindowSize | undefined,
    currentContext: string,
    automationName?: string,
  ): Promise<void> {
    let webviewTopOffset: number | undefined;
    let webviewLeftOffset: number | undefined;

    try {
      if (automationName && ([DRIVERS.UIAUTOMATOR2, DRIVERS.ESPRESSO] as string[]).includes(automationName)) {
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
            const systemBars = await this.driver.executeScript<{statusBar: {height: number}}>(
              'mobile:getSystemBars',
              [],
            );
            webviewTopOffset = systemBars.statusBar.height;
          }
        }
      } else if (automationName === DRIVERS.XCUITEST) {
        // mobile:activeAppInfo exists since XCUITest 2.126.0 (pre-Appium 2)
        const curBundleId = (await this.driver.executeScript<{bundleId: string}>('mobile:activeAppInfo', [])).bundleId;
        if (curBundleId === IOS_SAFARI_BUNDLE_ID) {
          // The window size is unknown if its retrieval failed - assume portrait mode
          const isLandscape = windowSize !== undefined && windowSize.height < windowSize.width;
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
            webviewLeftOffset = (
              await this.driver.executeScript<{statusBarSize: {height: number}}>('mobile:deviceScreenInfo', [])
            ).statusBarSize.height;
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
    } catch (err) {
      if (isUnknownError(err)) {
        throw err;
      }
      log.warn(`Could not calculate webview viewport offsets: ${err}`);
    }

    // if not using iOS or Android, or if iOS element retrieval failed for any reason
    // (e.g. bars can be hidden), fallback to default values
    webviewTopOffset ??= 0;
    webviewLeftOffset ??= 0;

    // Native context calculation part is done - switch back to webview context
    await this.driver.switchAppiumContext(currentContext);

    // Adjust all elements by the calculated offsets
    await this.driver.executeScript(`return (${setHtmlElementAttributes.toString()}).apply(null, arguments)`, [
      {isAndroid: this.driver.isAndroid, webviewTopOffset, webviewLeftOffset},
    ]);
  }
}
