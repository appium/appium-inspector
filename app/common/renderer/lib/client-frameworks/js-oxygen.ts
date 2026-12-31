import refractorJs from 'refractor/javascript';

import {ALL_STRATEGIES} from '../../constants/locator-strategies.js';
import type {LocatorStrategy} from '../../constants/locator-strategies.js';
import type {PointerActions} from '../../types/client-framework.js';
import CommonClientFramework from './common.js';

// oxygen internally uses wdio for element search
const STRATEGIES: LocatorStrategy[] = [
  // W3C
  ALL_STRATEGIES.CSS,
  ALL_STRATEGIES.LINK_TEXT,
  ALL_STRATEGIES.PARTIAL_LINK_TEXT,
  ALL_STRATEGIES.TAG_NAME,
  ALL_STRATEGIES.XPATH,
  // Custom
  ALL_STRATEGIES.ID,
  ALL_STRATEGIES.NAME,
  ALL_STRATEGIES.CLASS_NAME,
  ALL_STRATEGIES.ACCESSIBILITY_ID,
  ALL_STRATEGIES.IOS_PREDICATE,
  ALL_STRATEGIES.IOS_CLASS_CHAIN,
  ALL_STRATEGIES.ANDROID_UIAUTOMATOR,
  // ALL_STRATEGIES.ANDROID_PREDICATE,
  // ALL_STRATEGIES.ANDROID_CLASS_CHAIN,
  // ALL_STRATEGIES.TEXT,
  ALL_STRATEGIES.ANDROID_VIEWTAG,
  ALL_STRATEGIES.ANDROID_DATAMATCHER,
  ALL_STRATEGIES.ANDROID_VIEWMATCHER,
  // ALL_STRATEGIES.WIN_UIAUTOMATION,
];

export default class JsOxygenFramework extends CommonClientFramework {
  static readableName = 'JS - Oxygen HQ';
  static refractorLang = 'js';
  static refractorLib = refractorJs;

  wrapWithBoilerplate(code: string): string {
    return `// This sample code uses the Oxygen HQ client library
// (npm install oxygen-cli -g)
// Then paste this into a .js file and run with:
// oxygen <file>.js

const caps = ${JSON.stringify(this.caps, null, 2)};
const appiumUrl = ${this.quote(this.serverUrl)};
${this.type}.init(caps, appiumUrl);

${code}`;
  }

  addComment(comment: string): string {
    return `// ${comment}`;
  }

  codeFor_findAndAssign(strategy: LocatorStrategy, locator: string, localVar: string, isArray?: boolean): string {
    if (!STRATEGIES.includes(strategy)) {
      return this.handleUnsupportedLocatorStrategy(strategy, locator);
    }
    if (isArray) {
      return `const ${localVar} = ${this.type}.findElements(${JSON.stringify(`${strategy}:${locator}`)});`;
    } else {
      return `const ${localVar} = ${this.type}.findElement(${JSON.stringify(`${strategy}:${locator}`)});`;
    }
  }

  codeFor_elementClick(varName: string, varIndex: number | undefined): string {
    return `${this.type}.click(${this.getVarName(varName, varIndex)});`;
  }

  codeFor_elementClear(varName: string, varIndex: number | undefined): string {
    return `${this.type}.clear(${this.getVarName(varName, varIndex)});`;
  }

  codeFor_elementSendKeys(varName: string, varIndex: number | undefined, text: string): string {
    return `${this.type}.type(${this.getVarName(varName, varIndex)}, ${JSON.stringify(text)});`;
  }

  // Oxygen's own tap and swipe commands use the touch endpoints that Appium 3 removed,
  // so gestures are generated as W3C actions
  codeFor_tap(varNameIgnore: unknown, varIndexIgnore: unknown, pointerActions: PointerActions): string {
    const {x, y} = this.getTapCoordinatesFromPointerActions(pointerActions);
    return `${this.type}.getDriver().action('pointer', {parameters: {pointerType: 'touch'}})
  .move({ duration: 0, x: ${x}, y: ${y} })
  .down({ button: 0 })
  .pause(50)
  .up({ button: 0 })
  .perform();`;
  }

  codeFor_swipe(varNameIgnore: unknown, varIndexIgnore: unknown, pointerActions: PointerActions): string {
    const {x1, y1, x2, y2} = this.getSwipeCoordinatesFromPointerActions(pointerActions);
    return `${this.type}.getDriver().action('pointer', {parameters: {pointerType: 'touch'}})
  .move({ duration: 0, x: ${x1}, y: ${y1} })
  .down({ button: 0 })
  .move({ duration: 1000, x: ${x2}, y: ${y2} })
  .up({ button: 0 })
  .perform();`;
  }

  // Top-Level Commands

  codeFor_executeScriptNoArgs(scriptCmd: string): string {
    // The WebdriverIO driver used by Oxygen requires the args array even if it is empty
    return `${this.type}.getDriver().executeScript(${JSON.stringify(scriptCmd)}, []);`;
  }

  codeFor_executeScriptWithArgs(scriptCmd: string, jsonArg: unknown[]): string {
    return `${this.type}.getDriver().executeScript(${JSON.stringify(scriptCmd)}, ${JSON.stringify(jsonArg)});`;
  }

  codeFor_updateSettings(
    varNameIgnore: unknown,
    varIndexIgnore: unknown,
    settingsJson: Record<string, unknown>,
  ): string {
    return `${this.type}.getDriver().updateSettings(${JSON.stringify(settingsJson)});`;
  }

  codeFor_getSettings(): string {
    return `let ${this.getResultVar('settings')} = ${this.type}.getDriver().getSettings();`;
  }

  // Session

  codeFor_status(): string {
    return `let ${this.getResultVar('status')} = ${this.type}.getDriver().status();`;
  }

  codeFor_getSession(): string {
    // 'caps' is already declared in the boilerplate
    return `let ${this.getResultVar('sessionDetails')} = ${this.type}.getDriver().getSession();`;
  }

  codeFor_getAppiumCommands(): string {
    return this.addComment('Not supported: getAppiumCommands');
  }

  codeFor_getAppiumExtensions(): string {
    return this.addComment('Not supported: getAppiumExtensions');
  }

  codeFor_getAppiumSessionCapabilities(): string {
    return this.addComment('Not supported: getAppiumSessionCapabilities');
  }

  codeFor_getTimeouts(): string {
    return `let ${this.getResultVar('timeouts')} = ${this.type}.getDriver().getTimeouts();`;
  }

  codeFor_setTimeouts(/*varNameIgnore, varIndexIgnore, timeoutsJson*/): string {
    return '/* TODO implement setTimeouts */';
  }

  codeFor_getLogTypes(): string {
    return `let ${this.getResultVar('getLogTypes')} = ${this.type}.getDriver().getLogTypes();`;
  }

  codeFor_getLogs(varNameIgnore: unknown, varIndexIgnore: unknown, logType: string): string {
    return `let ${this.getResultVar('logs')} = ${this.type}.getDriver().getLogs(${this.quote(logType)});`;
  }

  // Context

  codeFor_getAppiumContext(): string {
    return `let ${this.getResultVar('context')} = ${this.type}.getDriver().getContext();`;
  }

  codeFor_getAppiumContexts(): string {
    return `let ${this.getResultVar('contexts')} = ${this.type}.getDriver().getContexts();`;
  }

  codeFor_switchAppiumContext(varNameIgnore: unknown, varIndexIgnore: unknown, name: string): string {
    return `${this.type}.setContext(${this.quote(name)});`;
  }

  // Device Interaction

  codeFor_getWindowRect(): string {
    return `let ${this.getResultVar('windowRect')} = ${this.type}.getDriver().getWindowRect();`;
  }

  codeFor_takeScreenshot(): string {
    return `let ${this.getResultVar('screenshot')} = ${this.type}.takeScreenshot();`;
  }

  codeFor_isKeyboardShown(): string {
    return `let ${this.getResultVar('isKeyboardShown')} = ${this.type}.getDriver().isKeyboardShown();`;
  }

  codeFor_getOrientation(): string {
    return `let ${this.getResultVar('orientation')} = ${this.type}.getDriver().getOrientation();`;
  }

  codeFor_setOrientation(varNameIgnore: unknown, varIndexIgnore: unknown, orientation: string): string {
    return `${this.type}.getDriver().setOrientation(${this.quote(orientation)});`;
  }

  codeFor_getGeoLocation(): string {
    return `let ${this.getResultVar('location')} = ${this.type}.getDriver().getGeoLocation();`;
  }

  codeFor_setGeoLocation(varNameIgnore: unknown, varIndexIgnore: unknown, location: unknown): string {
    const {latitude, longitude, altitude} = this.getGeoLocationCoords(location);
    const altitudeProp = altitude === undefined ? '' : `, altitude: ${altitude}`;
    return `${this.type}.getDriver().setGeoLocation({latitude: ${latitude}, longitude: ${longitude}${altitudeProp}});`;
  }

  codeFor_rotateDevice(varNameIgnore: unknown, varIndexIgnore: unknown, x: number, y: number, z: number): string {
    return `${this.type}.getDriver().rotateDevice(${x}, ${y}, ${z});`;
  }

  // App Management

  codeFor_installApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `${this.type}.getDriver().installApp(${this.quote(app)});`;
  }

  codeFor_isAppInstalled(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `let ${this.getResultVar('isAppInstalled')} = ${this.type}.getDriver().isAppInstalled(${this.quote(app)});`;
  }

  codeFor_activateApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `${this.type}.getDriver().activateApp(${this.quote(app)});`;
  }

  codeFor_terminateApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `${this.type}.getDriver().terminateApp(${this.quote(app)});`;
  }

  codeFor_removeApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `${this.type}.getDriver().removeApp(${this.quote(app)});`;
  }

  codeFor_queryAppState(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `let ${this.getResultVar('appState')} = ${this.type}.getDriver().queryAppState(${this.quote(app)});`;
  }

  // File Transfer

  codeFor_pushFile(
    varNameIgnore: unknown,
    varIndexIgnore: unknown,
    pathToInstallTo: string,
    fileContentString: string,
  ): string {
    return `${this.type}.getDriver().pushFile(${this.quote(pathToInstallTo)}, ${this.quote(fileContentString)});`;
  }

  codeFor_pullFile(varNameIgnore: unknown, varIndexIgnore: unknown, pathToPullFrom: string): string {
    return `let ${this.getResultVar('fileBase64')} = ${this.type}.getDriver().pullFile(${this.quote(pathToPullFrom)});`;
  }

  codeFor_pullFolder(varNameIgnore: unknown, varIndexIgnore: unknown, folderToPullFrom: string): string {
    return `let ${this.getResultVar('folderBase64')} = ${this.type}.getDriver().pullFolder(${this.quote(folderToPullFrom)});`;
  }

  // Web

  codeFor_navigateTo(varNameIgnore: unknown, varIndexIgnore: unknown, url: string): string {
    return `${this.type}.getDriver().navigateTo(${this.quote(url)});`;
  }

  codeFor_getUrl(): string {
    return `let ${this.getResultVar('currentUrl')} = ${this.type}.getDriver().getUrl();`;
  }

  codeFor_back(): string {
    return `${this.type}.back();`;
  }

  codeFor_forward(): string {
    return `${this.type}.getDriver().forward();`;
  }

  codeFor_refresh(): string {
    return `${this.type}.getDriver().refresh();`;
  }

  codeFor_getTitle(): string {
    return `let ${this.getResultVar('title')} = ${this.type}.getDriver().getTitle();`;
  }

  codeFor_getWindowHandle(): string {
    return `let ${this.getResultVar('windowHandle')} = ${this.type}.getDriver().getWindowHandle();`;
  }

  codeFor_closeWindow(): string {
    return `${this.type}.getDriver().closeWindow();`;
  }

  codeFor_switchToWindow(varNameIgnore: unknown, varIndexIgnore: unknown, handle: string): string {
    return `${this.type}.selectWindow(${this.quote(handle)});`;
  }

  codeFor_getWindowHandles(): string {
    return `let ${this.getResultVar('windowHandles')} = ${this.type}.getWindowHandles();`;
  }

  codeFor_createWindow(varNameIgnore: unknown, varIndexIgnore: unknown, type: string): string {
    return `let ${this.getResultVar('newWindow')} = await ${this.type}.getDriver().createWindow(${this.quote(type)});`;
  }

  private get type(): 'win' | 'mob' {
    if ((this.caps.platformName as string | undefined)?.toLowerCase() === 'windows') {
      return 'win';
    }
    return 'mob';
  }
}
