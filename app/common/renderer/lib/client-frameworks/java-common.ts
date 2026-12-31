import refractorJava from 'refractor/java';

import {DRIVERS, PLATFORMS} from '../../constants/common.js';
import {ALL_STRATEGIES} from '../../constants/locator-strategies.js';
import type {LocatorStrategy} from '../../constants/locator-strategies.js';
import type {AutomationNameMap, PkgAndClassMap, PlatformNameMap, PointerActions} from '../../types/client-framework.js';
import CommonClientFramework from './common.js';

const PKG_AND_CLASS_MAP: PkgAndClassMap = {
  ANDROID: ['android', 'AndroidDriver'],
  IOS: ['ios', 'IOSDriver'],
  MACOS: ['mac', 'Mac2Driver'],
  WINDOWS: ['windows', 'WindowsDriver'],
  WINCORE: ['wincore', 'WincoreDriver'],
  CHROMIUM: ['chromium', 'ChromiumDriver'],
  SAFARI: ['safari', 'SafariDriver'],
  GECKO: ['gecko', 'GeckoDriver'],
  UNKNOWN: ['unknownPlatform', 'UnknownDriver'],
};

const AUTOMATION_NAME_MAP: AutomationNameMap = new Map([
  [DRIVERS.UIAUTOMATOR2, PKG_AND_CLASS_MAP.ANDROID],
  [DRIVERS.ESPRESSO, PKG_AND_CLASS_MAP.ANDROID],
  [DRIVERS.XCUITEST, PKG_AND_CLASS_MAP.IOS],
  [DRIVERS.MAC2, PKG_AND_CLASS_MAP.MACOS],
  [DRIVERS.WINDOWS, PKG_AND_CLASS_MAP.WINDOWS],
  [DRIVERS.WINCORE, PKG_AND_CLASS_MAP.WINCORE],
  [DRIVERS.CHROMIUM, PKG_AND_CLASS_MAP.CHROMIUM],
  [DRIVERS.SAFARI, PKG_AND_CLASS_MAP.SAFARI],
  [DRIVERS.GECKO, PKG_AND_CLASS_MAP.GECKO],
]);

const PLATFORM_NAME_MAP: PlatformNameMap = new Map([
  [PLATFORMS.ANDROID, PKG_AND_CLASS_MAP.ANDROID],
  [PLATFORMS.IOS, PKG_AND_CLASS_MAP.IOS],
  [PLATFORMS.MACOS, PKG_AND_CLASS_MAP.MACOS],
  [PLATFORMS.WINDOWS, PKG_AND_CLASS_MAP.WINDOWS],
]);

const STRATEGY_MAP = {
  // W3C
  [ALL_STRATEGIES.CSS]: 'By.cssSelector',
  [ALL_STRATEGIES.LINK_TEXT]: 'By.linkText',
  [ALL_STRATEGIES.PARTIAL_LINK_TEXT]: 'By.partialLinkText',
  [ALL_STRATEGIES.TAG_NAME]: 'By.tagName',
  [ALL_STRATEGIES.XPATH]: 'By.xpath',
  // Custom
  [ALL_STRATEGIES.ID]: 'AppiumBy.id',
  [ALL_STRATEGIES.NAME]: 'AppiumBy.name',
  [ALL_STRATEGIES.CLASS_NAME]: 'AppiumBy.className',
  [ALL_STRATEGIES.ACCESSIBILITY_ID]: 'AppiumBy.accessibilityId',
  [ALL_STRATEGIES.IOS_PREDICATE]: 'AppiumBy.iOSNsPredicateString',
  [ALL_STRATEGIES.IOS_CLASS_CHAIN]: 'AppiumBy.iOSClassChain',
  [ALL_STRATEGIES.ANDROID_UIAUTOMATOR]: 'AppiumBy.androidUIAutomator',
  [ALL_STRATEGIES.ANDROID_PREDICATE]: 'AppiumBy.androidPredicateString',
  [ALL_STRATEGIES.ANDROID_CLASS_CHAIN]: 'AppiumBy.androidClassChain',
  [ALL_STRATEGIES.TEXT]: 'AppiumBy.androidText',
  [ALL_STRATEGIES.ANDROID_VIEWTAG]: 'AppiumBy.androidViewTag',
  [ALL_STRATEGIES.ANDROID_DATAMATCHER]: 'AppiumBy.androidDataMatcher',
  [ALL_STRATEGIES.ANDROID_VIEWMATCHER]: 'AppiumBy.androidViewMatcher',
  [ALL_STRATEGIES.WIN_UIAUTOMATION]: 'AppiumBy.windowsUIAutomation',
};

export default abstract class JavaFramework extends CommonClientFramework {
  static refractorLang = 'java';
  static refractorLib = refractorJava;

  getJavaVal(jsonVal: unknown): string {
    if (Array.isArray(jsonVal)) {
      const convertedItems = jsonVal.map((item) => this.getJavaVal(item));
      // The explicit array keeps empty and single-null lists safe from varargs ambiguity.
      return `Arrays.asList(new Object[] {${convertedItems.join(', ')}})`;
    } else if (jsonVal !== null && typeof jsonVal === 'object') {
      const entries = Object.entries(jsonVal).filter(([, v]) => v !== undefined);
      // Map.entry and Map.ofEntries throw on null values, so maps holding nulls use a HashMap
      if (entries.some(([, v]) => v === null)) {
        const putCalls = entries.map(([k, v]) => `put(${JSON.stringify(k)}, ${this.getJavaVal(v)});`);
        return `new HashMap<String, Object>() {{ ${putCalls.join(' ')} }}`;
      }
      const convertedItems = entries.map(([k, v]) => `Map.entry(${JSON.stringify(k)}, ${this.getJavaVal(v)})`);
      return `Map.ofEntries(${convertedItems.join(', ')})`;
    }
    return JSON.stringify(jsonVal);
  }

  addComment(comment: string): string {
    return `// ${comment}`;
  }

  codeFor_findAndAssign(strategy: LocatorStrategy, locator: string, localVar: string, isArray?: boolean): string {
    if (!STRATEGY_MAP[strategy]) {
      return this.handleUnsupportedLocatorStrategy(strategy, locator);
    }
    if (isArray) {
      return `List<WebElement> ${localVar} = driver.findElements(${STRATEGY_MAP[strategy]}(${JSON.stringify(locator)}));`;
    } else {
      return `WebElement ${localVar} = driver.findElement(${STRATEGY_MAP[strategy]}(${JSON.stringify(locator)}));`;
    }
  }

  codeFor_elementClick(varName: string, varIndex: number | undefined): string {
    return `${this.getVarName(varName, varIndex)}.click();`;
  }

  codeFor_elementClear(varName: string, varIndex: number | undefined): string {
    return `${this.getVarName(varName, varIndex)}.clear();`;
  }

  codeFor_elementSendKeys(varName: string, varIndex: number | undefined, text: string): string {
    return `${this.getVarName(varName, varIndex)}.sendKeys(${JSON.stringify(text)});`;
  }

  codeFor_tap(varNameIgnore: unknown, varIndexIgnore: unknown, pointerActions: PointerActions): string {
    const {x, y} = this.getTapCoordinatesFromPointerActions(pointerActions);
    const finger = this.getResultVar('finger');
    const tapPoint = this.getResultVar('tapPoint');
    const tap = this.getResultVar('tap');
    return `
final var ${finger} = new PointerInput(PointerInput.Kind.TOUCH, "finger");
var ${tapPoint} = new Point(${x}, ${y});
var ${tap} = new Sequence(${finger}, 1);
${tap}.addAction(${finger}.createPointerMove(Duration.ofMillis(0),
    PointerInput.Origin.viewport(), ${tapPoint}.x, ${tapPoint}.y));
${tap}.addAction(${finger}.createPointerDown(PointerInput.MouseButton.LEFT.asArg()));
${tap}.addAction(new Pause(${finger}, Duration.ofMillis(50)));
${tap}.addAction(${finger}.createPointerUp(PointerInput.MouseButton.LEFT.asArg()));
driver.perform(Arrays.asList(${tap}));
    `;
  }

  codeFor_swipe(varNameIgnore: unknown, varIndexIgnore: unknown, pointerActions: PointerActions): string {
    const {x1, y1, x2, y2} = this.getSwipeCoordinatesFromPointerActions(pointerActions);
    const finger = this.getResultVar('finger');
    const start = this.getResultVar('start');
    const end = this.getResultVar('end');
    const swipe = this.getResultVar('swipe');
    return `
final var ${finger} = new PointerInput(PointerInput.Kind.TOUCH, "finger");
var ${start} = new Point(${x1}, ${y1});
var ${end} = new Point (${x2}, ${y2});
var ${swipe} = new Sequence(${finger}, 1);
${swipe}.addAction(${finger}.createPointerMove(Duration.ofMillis(0),
    PointerInput.Origin.viewport(), ${start}.getX(), ${start}.getY()));
${swipe}.addAction(${finger}.createPointerDown(PointerInput.MouseButton.LEFT.asArg()));
${swipe}.addAction(${finger}.createPointerMove(Duration.ofMillis(1000),
    PointerInput.Origin.viewport(), ${end}.getX(), ${end}.getY()));
${swipe}.addAction(${finger}.createPointerUp(PointerInput.MouseButton.LEFT.asArg()));
driver.perform(Arrays.asList(${swipe}));
  `;
  }

  // Top-Level Commands

  codeFor_executeScriptNoArgs(scriptCmd: string): string {
    return `driver.executeScript(${this.quote(scriptCmd)});`;
  }

  codeFor_executeScriptWithArgs(scriptCmd: string, jsonArg: unknown[]): string {
    // Java dictionary needs to use the Map.ofEntries(Map.entry() ...) syntax
    const scriptArgVal = jsonArg[0] === null ? '(Object) null' : this.getJavaVal(jsonArg[0]);
    return `driver.executeScript(${this.quote(scriptCmd)}, ${scriptArgVal});`;
  }

  codeFor_updateSettings(
    varNameIgnore: unknown,
    varIndexIgnore: unknown,
    settingsJson: Record<string, unknown>,
  ): string {
    try {
      const settings = Object.entries(settingsJson).map(
        ([settingName, settingValue]) =>
          `driver.setSetting(${this.quote(settingName)}, ${this.getJavaVal(settingValue)});`,
      );
      return settings.join('\n');
    } catch {
      return `// Could not parse: ${JSON.stringify(settingsJson)}`;
    }
  }

  codeFor_getSettings(): string {
    return `var ${this.getResultVar('settings')} = driver.getSettings();`;
  }

  // Session

  codeFor_status(): string {
    return `var ${this.getResultVar('status')} = driver.getStatus();`;
  }

  codeFor_getSession(): string {
    return `var ${this.getResultVar('caps')} = driver.getCapabilities();`;
  }

  codeFor_getAppiumCommands(): string {
    return `// Not supported: getAppiumCommands`;
  }

  codeFor_getAppiumExtensions(): string {
    return `// Not supported: getAppiumExtensions`;
  }

  codeFor_getAppiumSessionCapabilities(): string {
    return `// Not supported: getAppiumSessionCapabilities`;
  }

  codeFor_getTimeouts(): string {
    const implicitTimeout = this.getResultVar('implicitTimeout');
    const pageLoadTimeout = this.getResultVar('pageLoadTimeout');
    const scriptTimeout = this.getResultVar('scriptTimeout');
    const timeouts = this.getResultVar('timeouts');
    return `
var ${implicitTimeout} = driver.manage().timeouts().getImplicitWaitTimeout();
var ${pageLoadTimeout} = driver.manage().timeouts().getPageLoadTimeout();
var ${scriptTimeout} = driver.manage().timeouts().getScriptTimeout();
var ${timeouts} = Map.ofEntries(
  Map.entry("implicit", ${implicitTimeout}),
  Map.entry("pageLoad", ${pageLoadTimeout}),
  Map.entry("script", ${scriptTimeout})
);
`;
  }

  codeFor_setTimeouts(/*varNameIgnore, varIndexIgnore, timeoutsJson*/): string {
    return '/* TODO implement setTimeouts */';
  }

  codeFor_getLogTypes(): string {
    return `var ${this.getResultVar('getLogTypes')} = driver.manage().logs().getAvailableLogTypes();`;
  }

  codeFor_getLogs(varNameIgnore: unknown, varIndexIgnore: unknown, logType: string): string {
    return `var ${this.getResultVar('logEntries')} = driver.manage().logs().get(${this.quote(logType)});`;
  }

  // Context

  codeFor_getAppiumContext(): string {
    return `var ${this.getResultVar('context')} = driver.getContext();`;
  }

  codeFor_getAppiumContexts(): string {
    return `var ${this.getResultVar('contexts')} = driver.getContextHandles();`;
  }

  codeFor_switchAppiumContext(varNameIgnore: unknown, varIndexIgnore: unknown, name: string): string {
    return `driver.context(${this.quote(name)});`;
  }

  // Device Interaction

  codeFor_getWindowRect(): string {
    return `// Not supported: getWindowRect`;
  }

  codeFor_takeScreenshot(): string {
    return `byte[] ${this.getResultVar('screenshot')} = Base64.getEncoder().encode(driver.getScreenshotAs(OutputType.BYTES));`;
  }

  codeFor_isKeyboardShown(): string {
    return `var ${this.getResultVar('isKeyboardShown')} = driver.isKeyboardShown();`;
  }

  codeFor_getOrientation(): string {
    return `var ${this.getResultVar('orientation')} = driver.getOrientation();`;
  }

  codeFor_setOrientation(varNameIgnore: unknown, varIndexIgnore: unknown, orientation: string): string {
    return `driver.rotate(ScreenOrientation.valueOf(${this.quote(String(orientation).toUpperCase())}));`;
  }

  codeFor_getGeoLocation(): string {
    return `var ${this.getResultVar('location')} = driver.getLocation();`;
  }

  codeFor_setGeoLocation(varNameIgnore: unknown, varIndexIgnore: unknown, location: unknown): string {
    const {latitude, longitude, altitude} = this.getGeoLocationCoords(location);
    let altitudeArg = '';
    if (altitude !== undefined) {
      // Location takes the altitude as a Double, which an int literal like 100 cannot be boxed to
      altitudeArg = `, ${/^-?\d+$/.test(altitude) ? `${altitude}.0` : altitude}`;
    }
    return `driver.setLocation(new Location(${latitude}, ${longitude}${altitudeArg}));`;
  }

  codeFor_rotateDevice(varNameIgnore: unknown, varIndexIgnore: unknown, x: number, y: number, z: number): string {
    return `driver.rotate(new DeviceRotation(${x}, ${y}, ${z}));`;
  }

  // App Management

  codeFor_installApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `driver.installApp(${this.quote(app)});`;
  }

  codeFor_isAppInstalled(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `var ${this.getResultVar('isAppInstalled')} = driver.isAppInstalled(${this.quote(app)});`;
  }

  codeFor_activateApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `driver.activateApp(${this.quote(app)});`;
  }

  codeFor_terminateApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `driver.terminateApp(${this.quote(app)});`;
  }

  codeFor_removeApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `driver.removeApp(${this.quote(app)});`;
  }

  codeFor_queryAppState(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `var ${this.getResultVar('appState')} = driver.queryAppState(${this.quote(app)});`;
  }

  // File Transfer

  codeFor_pushFile(
    varNameIgnore: unknown,
    varIndexIgnore: unknown,
    pathToInstallTo: string,
    fileContentString: string,
  ): string {
    return `driver.pushFile(${this.quote(pathToInstallTo)}, ${this.quote(fileContentString)}.getBytes());`;
  }

  codeFor_pullFile(varNameIgnore: unknown, varIndexIgnore: unknown, pathToPullFrom: string): string {
    return `var ${this.getResultVar('fileBase64')} = driver.pullFile(${this.quote(pathToPullFrom)});`;
  }

  codeFor_pullFolder(varNameIgnore: unknown, varIndexIgnore: unknown, folderToPullFrom: string): string {
    return `var ${this.getResultVar('folderBase64')} = driver.pullFolder(${this.quote(folderToPullFrom)});`;
  }

  // Web

  codeFor_navigateTo(varNameIgnore: unknown, varIndexIgnore: unknown, url: string): string {
    return `driver.get(${this.quote(url)});`;
  }

  codeFor_getUrl(): string {
    return `var ${this.getResultVar('currentUrl')} = driver.getCurrentUrl();`;
  }

  codeFor_back(): string {
    return `driver.navigate().back();`;
  }

  codeFor_forward(): string {
    return `driver.navigate().forward();`;
  }

  codeFor_refresh(): string {
    return `driver.navigate().refresh();`;
  }

  codeFor_getTitle(): string {
    return `var ${this.getResultVar('title')} = driver.getTitle();`;
  }

  codeFor_getWindowHandle(): string {
    return `var ${this.getResultVar('windowHandle')} = driver.getWindowHandle();`;
  }

  codeFor_closeWindow(): string {
    return `driver.close();`;
  }

  codeFor_switchToWindow(varNameIgnore: unknown, varIndexIgnore: unknown, handle: string): string {
    return `driver.switchTo().window(${this.quote(handle)});`;
  }

  codeFor_getWindowHandles(): string {
    return `var ${this.getResultVar('windowHandles')} = driver.getWindowHandles();`;
  }

  codeFor_createWindow(): string {
    return `// Not supported: createWindow`;
  }

  protected override getVarName(varName: string, varIndex?: number): string {
    if (varIndex || varIndex === 0) {
      return `${varName}.get(${varIndex})`;
    }
    return varName;
  }

  protected getBoilerplateParams(): [pkg: string, cls: string, capStr: string] {
    const [pkg, cls] = this.getPackageAndClass(AUTOMATION_NAME_MAP, PLATFORM_NAME_MAP, PKG_AND_CLASS_MAP.UNKNOWN);
    const capStr = this.indent(
      Object.entries(this.caps)
        .map(([k, v]) => `.amend(${JSON.stringify(k)}, ${this.getJavaVal(v)})`)
        .join('\n'),
      6,
    );
    return [pkg, cls, capStr];
  }
}
