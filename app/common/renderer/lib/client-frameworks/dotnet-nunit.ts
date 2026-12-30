import refractorCsharp from 'refractor/csharp';

import {DRIVERS, PLATFORMS} from '../../constants/common.js';
import {ALL_STRATEGIES} from '../../constants/locator-strategies.js';
import type {LocatorStrategy} from '../../constants/locator-strategies.js';
import type {AutomationNameMap, PkgAndClassMap, PlatformNameMap, PointerActions} from '../../types/client-framework.js';
import CommonClientFramework from './common.js';

const PKG_AND_CLASS_MAP: PkgAndClassMap = {
  ANDROID: ['Appium.Android', 'AndroidDriver'],
  IOS: ['Appium.iOS', 'IOSDriver'],
  MACOS: ['Appium.Mac', 'MacDriver'],
  WINDOWS: ['Appium.Windows', 'WindowsDriver'],
  CHROMIUM: ['Chromium', 'ChromiumDriver'],
  SAFARI: ['Safari', 'SafariDriver'],
  GECKO: ['Firefox', 'FirefoxDriver'],
  UNKNOWN: ['unknownPlatform', 'UnknownDriver'],
};

const AUTOMATION_NAME_MAP: AutomationNameMap = new Map([
  [DRIVERS.UIAUTOMATOR2, PKG_AND_CLASS_MAP.ANDROID],
  [DRIVERS.ESPRESSO, PKG_AND_CLASS_MAP.ANDROID],
  [DRIVERS.XCUITEST, PKG_AND_CLASS_MAP.IOS],
  [DRIVERS.MAC2, PKG_AND_CLASS_MAP.MACOS],
  [DRIVERS.WINDOWS, PKG_AND_CLASS_MAP.WINDOWS],
  [DRIVERS.WINCORE, PKG_AND_CLASS_MAP.WINDOWS],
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
  [ALL_STRATEGIES.CSS]: 'By.CssSelector',
  [ALL_STRATEGIES.LINK_TEXT]: 'By.LinkText',
  [ALL_STRATEGIES.PARTIAL_LINK_TEXT]: 'By.PartialLinkText',
  [ALL_STRATEGIES.TAG_NAME]: 'By.TagName',
  [ALL_STRATEGIES.XPATH]: 'By.XPath',
  // Custom
  [ALL_STRATEGIES.ID]: 'MobileBy.Id',
  [ALL_STRATEGIES.NAME]: 'MobileBy.Name',
  [ALL_STRATEGIES.CLASS_NAME]: 'MobileBy.ClassName',
  [ALL_STRATEGIES.ACCESSIBILITY_ID]: 'MobileBy.AccessibilityId',
  [ALL_STRATEGIES.IOS_PREDICATE]: 'MobileBy.IosNSPredicate',
  [ALL_STRATEGIES.IOS_CLASS_CHAIN]: 'MobileBy.IosClassChain',
  [ALL_STRATEGIES.ANDROID_UIAUTOMATOR]: 'MobileBy.AndroidUIAutomator',
  [ALL_STRATEGIES.ANDROID_PREDICATE]: 'MobileBy.AndroidPredicateString',
  [ALL_STRATEGIES.ANDROID_CLASS_CHAIN]: 'MobileBy.AndroidClassChain',
  [ALL_STRATEGIES.TEXT]: 'MobileBy.AndroidText',
  [ALL_STRATEGIES.ANDROID_VIEWTAG]: 'MobileBy.AndroidViewTag',
  [ALL_STRATEGIES.ANDROID_DATAMATCHER]: 'MobileBy.AndroidDataMatcher',
  [ALL_STRATEGIES.ANDROID_VIEWMATCHER]: 'MobileBy.AndroidViewMatcher',
  [ALL_STRATEGIES.WIN_UIAUTOMATION]: 'MobileBy.WindowsAutomation',
};

// AppiumOptions has properties for these capabilities, and its AddAdditionalAppiumOption method
// throws an exception for the Appium ones
const CAPABILITY_PROPERTIES = new Map([
  ['platformName', 'PlatformName'],
  ['browserName', 'BrowserName'],
  ['automationName', 'AutomationName'],
  ['deviceName', 'DeviceName'],
  ['platformVersion', 'PlatformVersion'],
  ['app', 'App'],
]);

export default class DotNetNUnitFramework extends CommonClientFramework {
  static readableName = '.NET - NUnit';
  static refractorLang = 'csharp';
  static refractorLib = refractorCsharp;

  getCSharpVal(jsonVal: unknown): string {
    if (Array.isArray(jsonVal)) {
      const convertedItems = jsonVal.map((item) => this.getCSharpVal(item));
      return `new object[] {${convertedItems.join(', ')}}`;
    } else if (jsonVal !== null && typeof jsonVal === 'object') {
      const convertedItems = Object.entries(jsonVal).map(([k, v]) => `{${JSON.stringify(k)}, ${this.getCSharpVal(v)}}`);
      return `new Dictionary<string, dynamic> {${convertedItems.join(', ')}}`;
    }
    return JSON.stringify(jsonVal);
  }

  getOptionCode(capName: string, capValue: unknown): string {
    const property = CAPABILITY_PROPERTIES.get(capName.replace(/^appium:/, ''));
    if (property) {
      return `options.${property} = ${capValue === null ? 'null' : this.quote(capValue)};`;
    }
    return `options.AddAdditionalAppiumOption(${JSON.stringify(capName)}, ${this.getCSharpVal(capValue)});`;
  }

  // Settings and app state are only available in the Android and iOS drivers
  isAndroidOrIosDriver(): boolean {
    const pkgAndClass = this.getPackageAndClass(AUTOMATION_NAME_MAP, PLATFORM_NAME_MAP, PKG_AND_CLASS_MAP.UNKNOWN);
    return pkgAndClass === PKG_AND_CLASS_MAP.ANDROID || pkgAndClass === PKG_AND_CLASS_MAP.IOS;
  }

  wrapWithBoilerplate(code: string): string {
    const [pkg, cls] = this.getPackageAndClass(AUTOMATION_NAME_MAP, PLATFORM_NAME_MAP, PKG_AND_CLASS_MAP.UNKNOWN);
    let capStr = this.indent(
      Object.entries(this.caps)
        .map(([k, v]) => this.getOptionCode(k, v))
        .join('\n'),
      8,
    );

    return `// This sample code supports Appium .NET client >=8.1.0
// https://github.com/appium/dotnet-client
using System;
using System.Collections.Generic;
using System.Drawing;
using NUnit.Framework;
using OpenQA.Selenium;
using OpenQA.Selenium.Interactions;
using OpenQA.Selenium.Appium;
using OpenQA.Selenium.${pkg};
using OpenQA.Selenium.Appium.Enums;

namespace AppiumTests;

public class Tests
{
    private ${cls} _driver;

    [OneTimeSetUp]
    public void SetUp()
    {
        var serverUri = new Uri(${this.quote(this.serverUrl)});
        var options = new AppiumOptions();
${capStr}

        _driver = new ${cls}(serverUri, options);
    }

    [OneTimeTearDown]
    public void TearDown()
    {
        _driver.Dispose();
    }

    [Test]
    public void SampleTest()
    {
${this.indent(code, 8)}
    }
}
`;
  }

  addComment(comment: string): string {
    return `// ${comment}`;
  }

  codeFor_findAndAssign(strategy: LocatorStrategy, locator: string, localVar: string, isArray?: boolean): string {
    if (!STRATEGY_MAP[strategy]) {
      return this.handleUnsupportedLocatorStrategy(strategy, locator);
    }
    if (isArray) {
      return `var ${localVar} = _driver.FindElements(${STRATEGY_MAP[strategy]}(${JSON.stringify(locator)}));`;
    } else {
      return `var ${localVar} = _driver.FindElement(${STRATEGY_MAP[strategy]}(${JSON.stringify(locator)}));`;
    }
  }

  codeFor_elementClick(varName: string, varIndex: number | undefined): string {
    return `${this.getVarName(varName, varIndex)}.Click();`;
  }

  codeFor_elementClear(varName: string, varIndex: number | undefined): string {
    return `${this.getVarName(varName, varIndex)}.Clear();`;
  }

  codeFor_elementSendKeys(varName: string, varIndex: number | undefined, text: string): string {
    return `${this.getVarName(varName, varIndex)}.SendKeys(${JSON.stringify(text)});`;
  }

  codeFor_tap(varNameIgnore: unknown, varIndexIgnore: unknown, pointerActions: PointerActions): string {
    const {x, y} = this.getTapCoordinatesFromPointerActions(pointerActions);
    const finger = this.getResultVar('finger');
    const tapPoint = this.getResultVar('tapPoint');
    const tap = this.getResultVar('tap');
    return `
var ${finger} = new PointerInputDevice(PointerKind.Touch);
var ${tapPoint} = new Point(${x}, ${y});
var ${tap} = new ActionSequence(${finger});
${tap}.AddAction(${finger}.CreatePointerMove(CoordinateOrigin.Viewport, ${tapPoint}.X, ${tapPoint}.Y, TimeSpan.Zero));
${tap}.AddAction(${finger}.CreatePointerDown(MouseButton.Left));
${tap}.AddAction(${finger}.CreatePause(TimeSpan.FromMilliseconds(50)));
${tap}.AddAction(${finger}.CreatePointerUp(MouseButton.Left));
_driver.PerformActions(new List<ActionSequence> { ${tap} });
`;
  }

  codeFor_swipe(varNameIgnore: unknown, varIndexIgnore: unknown, pointerActions: PointerActions): string {
    const {x1, y1, x2, y2} = this.getSwipeCoordinatesFromPointerActions(pointerActions);
    const finger = this.getResultVar('finger');
    const start = this.getResultVar('start');
    const end = this.getResultVar('end');
    const swipe = this.getResultVar('swipe');
    return `
var ${finger} = new PointerInputDevice(PointerKind.Touch);
var ${start} = new Point(${x1}, ${y1});
var ${end} = new Point(${x2}, ${y2});
var ${swipe} = new ActionSequence(${finger});
${swipe}.AddAction(${finger}.CreatePointerMove(CoordinateOrigin.Viewport, ${start}.X, ${start}.Y, TimeSpan.Zero));
${swipe}.AddAction(${finger}.CreatePointerDown(MouseButton.Left));
${swipe}.AddAction(${finger}.CreatePointerMove(CoordinateOrigin.Viewport, ${end}.X, ${end}.Y, TimeSpan.FromMilliseconds(1000)));
${swipe}.AddAction(${finger}.CreatePointerUp(MouseButton.Left));
_driver.PerformActions(new List<ActionSequence> { ${swipe} });
`;
  }

  // Top-Level Commands

  codeFor_executeScriptNoArgs(scriptCmd: string): string {
    return `_driver.ExecuteScript(${JSON.stringify(scriptCmd)});`;
  }

  codeFor_executeScriptWithArgs(scriptCmd: string, jsonArg: unknown[]): string {
    // C# Dictionary accepts a sequence of tuples
    const scriptArg = jsonArg[0];
    const scriptArgVal = this.getCSharpVal(scriptArg);
    const wrappedScriptArgVal =
      scriptArg === null || Array.isArray(scriptArg) ? `(object) ${scriptArgVal}` : scriptArgVal;
    return `_driver.ExecuteScript(${JSON.stringify(scriptCmd)}, ${wrappedScriptArgVal});`;
  }

  codeFor_updateSettings(
    varNameIgnore: unknown,
    varIndexIgnore: unknown,
    settingsJson: Record<string, unknown>,
  ): string {
    if (!this.isAndroidOrIosDriver()) {
      return `// Not supported: updateSettings`;
    }
    try {
      const settings = Object.entries(settingsJson).map(
        ([settingName, settingValue]) =>
          `_driver.SetSetting(${this.quote(settingName)}, ${this.getCSharpVal(settingValue)});`,
      );
      return settings.join('\n');
    } catch {
      return `// Could not parse: ${JSON.stringify(settingsJson)}`;
    }
  }

  codeFor_getSettings(): string {
    if (!this.isAndroidOrIosDriver()) {
      return `// Not supported: getSettings`;
    }
    return `var ${this.getResultVar('settings')} = _driver.Settings;`;
  }

  // Session

  codeFor_status(): string {
    // The client has no named method for this command, so it is sent by its Selenium command name
    return `var ${this.getResultVar('status')} = _driver.ExecuteCustomDriverCommand(DriverCommand.Status);`;
  }

  codeFor_getSession(): string {
    return `var ${this.getResultVar('sessionDetails')} = _driver.SessionDetails;`;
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
    return `
var ${this.getResultVar('timeouts')} = new Dictionary<string, TimeSpan>()
{
    { "script", _driver.Manage().Timeouts().AsynchronousJavaScript },
    { "pageLoad", _driver.Manage().Timeouts().PageLoad },
    { "implicit", _driver.Manage().Timeouts().ImplicitWait }
};
`;
  }

  codeFor_setTimeouts(/*varNameIgnore, varIndexIgnore, timeoutsJson*/): string {
    return '/* TODO implement setTimeouts */';
  }

  codeFor_getLogTypes(): string {
    return `var ${this.getResultVar('logTypes')} = _driver.Manage().Logs.AvailableLogTypes;`;
  }

  codeFor_getLogs(varNameIgnore: unknown, varIndexIgnore: unknown, logType: string): string {
    return `var ${this.getResultVar('logs')} = _driver.Manage().Logs.GetLog(${this.quote(logType)});`;
  }

  // Context

  codeFor_getAppiumContext(): string {
    return `var ${this.getResultVar('context')} = _driver.Context;`;
  }

  codeFor_getAppiumContexts(): string {
    return `var ${this.getResultVar('contexts')} = _driver.Contexts;`;
  }

  codeFor_switchAppiumContext(varNameIgnore: unknown, varIndexIgnore: unknown, name: string): string {
    return `_driver.Context = ${this.quote(name)};`;
  }

  // Device Interaction

  codeFor_getWindowRect(): string {
    return `var ${this.getResultVar('windowRect')} = new Rectangle(_driver.Manage().Window.Position, _driver.Manage().Window.Size);`;
  }

  codeFor_takeScreenshot(): string {
    return `var ${this.getResultVar('screenshotBase64')} = _driver.GetScreenshot().AsBase64EncodedString;`;
  }

  codeFor_isKeyboardShown(): string {
    return `var ${this.getResultVar('isKeyboardShown')} = _driver.IsKeyboardShown();`;
  }

  codeFor_getOrientation(): string {
    return `var ${this.getResultVar('orientation')} = _driver.Orientation;`;
  }

  codeFor_setOrientation(varNameIgnore: unknown, varIndexIgnore: unknown, orientation: string): string {
    switch (String(orientation).toUpperCase()) {
      case 'PORTRAIT':
        return `_driver.Orientation = ScreenOrientation.Portrait;`;
      case 'LANDSCAPE':
        return `_driver.Orientation = ScreenOrientation.Landscape;`;
      default:
        return this.addComment(`Not supported: setOrientation with the value ${this.quote(orientation)}`);
    }
  }

  codeFor_getGeoLocation(): string {
    return `var ${this.getResultVar('location')} = _driver.Location;`;
  }

  codeFor_setGeoLocation(varNameIgnore: unknown, varIndexIgnore: unknown, location: unknown): string {
    const {latitude, longitude, altitude} = this.getGeoLocationCoords(location);
    const altitudeProp = altitude === undefined ? '' : `, Altitude = ${altitude}`;
    return `_driver.Location = new Location { Latitude = ${latitude}, Longitude = ${longitude}${altitudeProp} };`;
  }

  codeFor_rotateDevice(): string {
    return `// Not supported: rotateDevice`;
  }

  // App Management

  codeFor_installApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `_driver.InstallApp(${this.quote(app)});`;
  }

  codeFor_isAppInstalled(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `var ${this.getResultVar('isAppInstalled')} = _driver.IsAppInstalled(${this.quote(app)});`;
  }

  codeFor_activateApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `_driver.ActivateApp(${this.quote(app)});`;
  }

  codeFor_terminateApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `_driver.TerminateApp(${this.quote(app)});`;
  }

  codeFor_removeApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `_driver.RemoveApp(${this.quote(app)});`;
  }

  codeFor_queryAppState(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    if (!this.isAndroidOrIosDriver()) {
      return `// Not supported: queryAppState`;
    }
    return `var ${this.getResultVar('appState')} = _driver.GetAppState(${this.quote(app)});`;
  }

  // File Transfer

  codeFor_pushFile(
    varNameIgnore: unknown,
    varIndexIgnore: unknown,
    pathToInstallTo: string,
    fileContentString: string,
  ): string {
    // The recorded content is already Base64, and PushFile would encode a string again
    return `_driver.PushFile(${this.quote(pathToInstallTo)}, Convert.FromBase64String(${this.quote(fileContentString)}));`;
  }

  codeFor_pullFile(varNameIgnore: unknown, varIndexIgnore: unknown, pathToPullFrom: string): string {
    return `var ${this.getResultVar('fileBytes')} = _driver.PullFile(${this.quote(pathToPullFrom)});`;
  }

  codeFor_pullFolder(varNameIgnore: unknown, varIndexIgnore: unknown, folderToPullFrom: string): string {
    return `var ${this.getResultVar('zippedFolderBytes')} = _driver.PullFolder(${this.quote(folderToPullFrom)});`;
  }

  // Web

  codeFor_navigateTo(varNameIgnore: unknown, varIndexIgnore: unknown, url: string): string {
    return `_driver.Url = ${this.quote(url)};`;
  }

  codeFor_getUrl(): string {
    return `var ${this.getResultVar('currentUrl')} = _driver.Url;`;
  }

  codeFor_back(): string {
    return `_driver.Navigate().Back();`;
  }

  codeFor_forward(): string {
    return `_driver.Navigate().Forward();`;
  }

  codeFor_refresh(): string {
    return `_driver.Navigate().Refresh();`;
  }

  codeFor_getTitle(): string {
    return `var ${this.getResultVar('title')} = _driver.Title;`;
  }

  codeFor_getWindowHandle(): string {
    return `var ${this.getResultVar('windowHandle')} = _driver.CurrentWindowHandle;`;
  }

  codeFor_closeWindow(): string {
    return `_driver.Close();`;
  }

  codeFor_switchToWindow(varNameIgnore: unknown, varIndexIgnore: unknown, handle: string): string {
    return `_driver.SwitchTo().Window(${this.quote(handle)});`;
  }

  codeFor_getWindowHandles(): string {
    return `var ${this.getResultVar('windowHandles')} = _driver.WindowHandles;`;
  }

  codeFor_createWindow(): string {
    return `// Not supported: createWindow`;
  }
}
