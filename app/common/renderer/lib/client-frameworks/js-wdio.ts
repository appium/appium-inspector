import refractorJs from 'refractor/javascript';

import {ALL_STRATEGIES} from '../../constants/locator-strategies.js';
import type {LocatorStrategy} from '../../constants/locator-strategies.js';
import type {PointerActions} from '../../types/client-framework.js';
import CommonClientFramework from './common.js';

// wdio allows to specify strategy as a locator prefix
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

export default class JsWdIoFramework extends CommonClientFramework {
  static readableName = 'JS/TS - WebdriverIO';
  static refractorLang = 'js';
  static refractorLib = refractorJs;

  wrapWithBoilerplate(code: string): string {
    return `// This sample code supports WebdriverIO client >=9.15.0
// (npm i --save webdriverio)
// Then paste this into a .js or .ts file and run with Node
// (modern Node can run TypeScript files directly if types are strippable):
// node <file>.js
// or: node <file>.ts

import {remote} from 'webdriverio';
async function main () {
  const caps = ${JSON.stringify(this.caps, null, 2)}
  const driver = await remote({
    protocol: ${this.quote(this.serverUrlParts.protocol)},
    hostname: ${this.quote(this.serverUrlParts.host)},
    port: ${this.serverUrlParts.port},
    path: ${this.quote(this.serverUrlParts.path)},
    capabilities: caps
  });
${this.indent(code, 2)}
  await driver.deleteSession();
}

main().catch(console.log);`;
  }

  addComment(comment: string): string {
    return `// ${comment}`;
  }

  codeFor_findAndAssign(strategy: LocatorStrategy, locator: string, localVar: string, isArray?: boolean): string {
    if (!STRATEGIES.includes(strategy)) {
      return this.handleUnsupportedLocatorStrategy(strategy, locator);
    }
    if (isArray) {
      return `const ${localVar} = await driver.$$(${JSON.stringify(`${strategy}:${locator}`)});`;
    } else {
      return `const ${localVar} = await driver.$(${JSON.stringify(`${strategy}:${locator}`)});`;
    }
  }

  codeFor_elementClick(varName: string, varIndex: number | undefined): string {
    return `await ${this.getVarName(varName, varIndex)}.click();`;
  }

  codeFor_elementClear(varName: string, varIndex: number | undefined): string {
    return `await ${this.getVarName(varName, varIndex)}.clearValue();`;
  }

  codeFor_elementSendKeys(varName: string, varIndex: number | undefined, text: string): string {
    return `await ${this.getVarName(varName, varIndex)}.addValue(${JSON.stringify(text)});`;
  }

  codeFor_tap(varNameIgnore: unknown, varIndexIgnore: unknown, pointerActions: PointerActions): string {
    const {x, y} = this.getTapCoordinatesFromPointerActions(pointerActions);
    return `await driver.action('pointer')
  .move({ duration: 0, x: ${x}, y: ${y} })
  .down({ button: 0 })
  .pause(50)
  .up({ button: 0 })
  .perform();
`;
  }

  codeFor_swipe(varNameIgnore: unknown, varIndexIgnore: unknown, pointerActions: PointerActions): string {
    const {x1, y1, x2, y2} = this.getSwipeCoordinatesFromPointerActions(pointerActions);
    return `await driver.action('pointer')
  .move({ duration: 0, x: ${x1}, y: ${y1} })
  .down({ button: 0 })
  .move({ duration: 1000, x: ${x2}, y: ${y2} })
  .up({ button: 0 })
  .perform();
`;
  }

  // Top-Level Commands

  codeFor_executeScriptNoArgs(scriptCmd: string): string {
    // WebdriverIO requires the args array even if it is empty
    return `await driver.executeScript(${JSON.stringify(scriptCmd)}, []);`;
  }

  codeFor_executeScriptWithArgs(scriptCmd: string, jsonArg: unknown[]): string {
    return `await driver.executeScript(${JSON.stringify(scriptCmd)}, ${JSON.stringify(jsonArg)});`;
  }

  codeFor_updateSettings(
    varNameIgnore: unknown,
    varIndexIgnore: unknown,
    settingsJson: Record<string, unknown>,
  ): string {
    return `await driver.updateSettings(${JSON.stringify(settingsJson)});`;
  }

  codeFor_getSettings(): string {
    return `let ${this.getResultVar('settings')} = await driver.getSettings();`;
  }

  // Session

  codeFor_status(): string {
    return `let ${this.getResultVar('status')} = await driver.status();`;
  }

  codeFor_getSession(): string {
    return `let ${this.getResultVar('sessionDetails')} = await driver.getSession();`;
  }

  codeFor_getAppiumCommands(): string {
    return `let ${this.getResultVar('appiumCommands')} = await driver.getAppiumCommands();`;
  }

  codeFor_getAppiumExtensions(): string {
    return `let ${this.getResultVar('appiumExtensions')} = await driver.getAppiumExtensions();`;
  }

  codeFor_getAppiumSessionCapabilities(): string {
    return `let ${this.getResultVar('sessionCaps')} = await driver.getAppiumSessionCapabilities();`;
  }

  codeFor_getTimeouts(): string {
    return `let ${this.getResultVar('timeouts')} = await driver.getTimeouts();`;
  }

  codeFor_setTimeouts(/*varNameIgnore, varIndexIgnore, timeoutsJson*/): string {
    return '/* TODO implement setTimeouts */';
  }

  codeFor_getLogTypes(): string {
    return `let ${this.getResultVar('logTypes')} = await driver.getLogTypes();`;
  }

  codeFor_getLogs(varNameIgnore: unknown, varIndexIgnore: unknown, logType: string): string {
    return `let ${this.getResultVar('logs')} = await driver.getLogs(${this.quote(logType)});`;
  }

  // Context

  codeFor_getAppiumContext(): string {
    return `let ${this.getResultVar('context')} = await driver.getAppiumContext();`;
  }

  codeFor_getAppiumContexts(): string {
    return `let ${this.getResultVar('contexts')} = await driver.getAppiumContexts();`;
  }

  codeFor_switchAppiumContext(varNameIgnore: unknown, varIndexIgnore: unknown, name: string): string {
    return `await driver.switchAppiumContext(${this.quote(name)});`;
  }

  // Device Interaction

  codeFor_getWindowRect(): string {
    return `let ${this.getResultVar('windowRect')} = await driver.getWindowRect();`;
  }

  codeFor_takeScreenshot(): string {
    return `let ${this.getResultVar('screenshot')} = await driver.takeScreenshot();`;
  }

  codeFor_isKeyboardShown(): string {
    return `let ${this.getResultVar('isKeyboardShown')} = await driver.isKeyboardShown();`;
  }

  codeFor_getOrientation(): string {
    return `let ${this.getResultVar('orientation')} = await driver.getOrientation();`;
  }

  codeFor_setOrientation(varNameIgnore: unknown, varIndexIgnore: unknown, orientation: string): string {
    return `await driver.setOrientation(${this.quote(orientation)});`;
  }

  codeFor_getGeoLocation(): string {
    return `let ${this.getResultVar('location')} = await driver.getGeoLocation();`;
  }

  codeFor_setGeoLocation(varNameIgnore: unknown, varIndexIgnore: unknown, location: unknown): string {
    const {latitude, longitude, altitude} = this.getGeoLocationCoords(location);
    const altitudeProp = altitude === undefined ? '' : `, altitude: ${altitude}`;
    return `await driver.setGeoLocation({latitude: ${latitude}, longitude: ${longitude}${altitudeProp}});`;
  }

  codeFor_rotateDevice(varNameIgnore: unknown, varIndexIgnore: unknown, x: number, y: number, z: number): string {
    return `await driver.rotateDevice(${x}, ${y}, ${z});`;
  }

  // App Management

  codeFor_installApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `await driver.installApp(${this.quote(app)});`;
  }

  codeFor_isAppInstalled(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `let ${this.getResultVar('isAppInstalled')} = await driver.isAppInstalled(${this.quote(app)});`;
  }

  codeFor_activateApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `await driver.activateApp(${this.quote(app)});`;
  }

  codeFor_terminateApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `await driver.terminateApp(${this.quote(app)});`;
  }

  codeFor_removeApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `await driver.removeApp(${this.quote(app)})`;
  }

  codeFor_queryAppState(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `let ${this.getResultVar('appState')} = await driver.queryAppState(${this.quote(app)});`;
  }

  // File Transfer

  codeFor_pushFile(
    varNameIgnore: unknown,
    varIndexIgnore: unknown,
    pathToInstallTo: string,
    fileContentString: string,
  ): string {
    return `await driver.pushFile(${this.quote(pathToInstallTo)}, ${this.quote(fileContentString)});`;
  }

  codeFor_pullFile(varNameIgnore: unknown, varIndexIgnore: unknown, pathToPullFrom: string): string {
    return `let ${this.getResultVar('fileBase64')} = await driver.pullFile(${this.quote(pathToPullFrom)});`;
  }

  codeFor_pullFolder(varNameIgnore: unknown, varIndexIgnore: unknown, folderToPullFrom: string): string {
    return `let ${this.getResultVar('folderBase64')} = await driver.pullFolder(${this.quote(folderToPullFrom)});`;
  }

  // Web

  codeFor_navigateTo(varNameIgnore: unknown, varIndexIgnore: unknown, url: string): string {
    return `await driver.navigateTo(${this.quote(url)});`;
  }

  codeFor_getUrl(): string {
    return `let ${this.getResultVar('currentUrl')} = await driver.getUrl();`;
  }

  codeFor_back(): string {
    return `await driver.back();`;
  }

  codeFor_forward(): string {
    return `await driver.forward();`;
  }

  codeFor_refresh(): string {
    return `await driver.refresh();`;
  }

  codeFor_getTitle(): string {
    return `let ${this.getResultVar('title')} = await driver.getTitle();`;
  }

  codeFor_getWindowHandle(): string {
    return `let ${this.getResultVar('windowHandle')} = await driver.getWindowHandle();`;
  }

  codeFor_closeWindow(): string {
    return `await driver.closeWindow();`;
  }

  codeFor_switchToWindow(varNameIgnore: unknown, varIndexIgnore: unknown, handle: string): string {
    return `await driver.switchToWindow(${this.quote(handle)});`;
  }

  codeFor_getWindowHandles(): string {
    return `let ${this.getResultVar('windowHandles')} = await driver.getWindowHandles();`;
  }

  codeFor_createWindow(varNameIgnore: unknown, varIndexIgnore: unknown, type: string): string {
    return `let ${this.getResultVar('newWindow')} = await driver.createWindow(${this.quote(type)});`;
  }
}
