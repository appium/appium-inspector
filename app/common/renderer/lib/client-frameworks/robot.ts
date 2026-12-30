import refractorRobot from 'refractor/robotframework';

import {ALL_STRATEGIES} from '../../constants/locator-strategies.js';
import type {LocatorStrategy} from '../../constants/locator-strategies.js';
import type {PointerActions} from '../../types/client-framework.js';
import CommonClientFramework from './common.js';

const STRATEGY_MAP = {
  // W3C
  [ALL_STRATEGIES.CSS]: 'css',
  // [ALL_STRATEGIES.LINK_TEXT]: 'not supported',
  // [ALL_STRATEGIES.PARTIAL_LINK_TEXT]: 'not supported',
  // [ALL_STRATEGIES.TAG_NAME]: 'not supported',
  [ALL_STRATEGIES.XPATH]: 'xpath',
  // Custom
  [ALL_STRATEGIES.ID]: 'id',
  [ALL_STRATEGIES.NAME]: 'name',
  [ALL_STRATEGIES.CLASS_NAME]: 'class',
  [ALL_STRATEGIES.ACCESSIBILITY_ID]: 'accessibility_id',
  [ALL_STRATEGIES.IOS_PREDICATE]: 'predicate',
  [ALL_STRATEGIES.IOS_CLASS_CHAIN]: 'chain',
  [ALL_STRATEGIES.ANDROID_UIAUTOMATOR]: 'android',
  // [ALL_STRATEGIES.ANDROID_PREDICATE]: 'not supported',
  // [ALL_STRATEGIES.ANDROID_CLASS_CHAIN]: 'not supported',
  // [ALL_STRATEGIES.TEXT]: 'not supported',
  // [ALL_STRATEGIES.ANDROID_VIEWTAG]: 'not supported',
  // [ALL_STRATEGIES.ANDROID_DATAMATCHER]: 'not supported',
  // [ALL_STRATEGIES.ANDROID_VIEWMATCHER]: 'not supported',
  // [ALL_STRATEGIES.WIN_UIAUTOMATION]: 'not supported',
};

// Characters with a short Robot escape: common whitespace and Robot syntax characters
const ROBOT_ESCAPES = new Map<string, string>([
  ['\n', '\\n'],
  ['\r', '\\r'],
  ['\t', '\\t'],
  ...Array.from('\\$@&%#=|', (character): [string, string] => [character, `\\${character}`]),
]);

export default class RobotFramework extends CommonClientFramework {
  static readableName = 'Robot Framework';
  static refractorLang = 'robot';
  static refractorLib = refractorRobot;

  getRobotVal(jsonVal: unknown, variables: string[] = []): string {
    if (jsonVal === null) {
      return '${None}';
    } else if (typeof jsonVal === 'boolean') {
      return jsonVal ? '${True}' : '${False}';
    } else if (typeof jsonVal === 'number') {
      return `$\{${jsonVal}}`;
    } else if (typeof jsonVal === 'object') {
      const isList = Array.isArray(jsonVal);
      const items = isList
        ? jsonVal.map((value) => this.getRobotVal(value, variables))
        : Object.entries(jsonVal)
            .filter(([, value]) => value !== undefined)
            .map(([key, value]) => `${this.escapeRobotString(key)}=${this.getRobotVal(value, variables)}`);
      const variable = `$\{value${variables.length}}`;
      variables.push(`${variable} =    Create ${isList ? 'List' : 'Dictionary'}    ${items.join('    ')}`);
      return variable;
    }
    // Only non-JSON values (e.g. undefined) get here
    // oxlint-disable-next-line typescript/no-base-to-string
    return typeof jsonVal === 'string' ? this.escapeRobotString(jsonVal) : String(jsonVal);
  }

  wrapWithBoilerplate(code: string): string {
    const variables: string[] = [];
    const capsParams = Object.entries(this.caps).map(
      ([k, v]) => `${this.escapeRobotString(k)}=${this.getRobotVal(v, variables)}`,
    );
    return `# This sample code supports Appium Robot client >=3.1
# pip install robotframework-appiumlibrary
# Then you can paste this into a file and simply run with Robot
#
# Find keywords at: http://serhatbolsu.github.io/robotframework-appiumlibrary/AppiumLibrary.html
#
# If your tests fails saying 'did not match any elements' consider using 'wait activity' or
# 'wait until page contains element' before a click command

*** Settings ***
Library           AppiumLibrary
Test Teardown     Close Application

*** Test Cases ***
Test Case Name
${this.indent(variables.join('\n'), 4)}
    Open Application    ${this.escapeRobotString(this.serverUrl)}    ${capsParams.join('    ')}
${this.indent(code, 4)}
`;
  }

  addComment(comment: string): string {
    return `# ${comment}`;
  }

  codeFor_findAndAssign(strategy: LocatorStrategy, locator: string, localVar: string /*, isArray*/): string {
    if (!STRATEGY_MAP[strategy]) {
      return this.handleUnsupportedLocatorStrategy(strategy, locator);
    }

    return `$\{${localVar}} =    Set Variable     ${STRATEGY_MAP[strategy]}=${this.escapeRobotString(locator)}`;
  }

  codeFor_elementClick(varName: string, varIndex: number | undefined): string {
    return `Click Element    $\{${this.getVarName(varName, varIndex)}}`;
  }

  codeFor_elementClear(varName: string, varIndex: number | undefined): string {
    return `Clear Text    $\{${this.getVarName(varName, varIndex)}}`;
  }

  codeFor_elementSendKeys(varName: string, varIndex: number | undefined, text: string): string {
    return `Input Text    $\{${this.getVarName(varName, varIndex)}}    ${this.escapeRobotString(text)}`;
  }

  codeFor_tap(varNameIgnore: unknown, varIndexIgnore: unknown, pointerActions: PointerActions): string {
    const {x, y} = this.getTapCoordinatesFromPointerActions(pointerActions);
    return `@{finger} =    Create List    $\{${x}}    $\{${y}}
Tap With Positions    100ms    $\{finger}`;
  }

  codeFor_swipe(varNameIgnore: unknown, varIndexIgnore: unknown, pointerActions: PointerActions): string {
    const {x1, y1, x2, y2} = this.getSwipeCoordinatesFromPointerActions(pointerActions);
    return `Swipe    start_x=$\{${x1}}    start_y=$\{${y1}}    end_x=$\{${x2}}    end_y=$\{${y2}}`;
  }

  // Top-Level Commands

  codeFor_executeScriptNoArgs(scriptCmd: string): string {
    return `Execute Script    ${this.escapeRobotString(scriptCmd)}`;
  }

  codeFor_executeScriptWithArgs(scriptCmd: string, jsonArg: unknown[], varAssignment = ''): string {
    // Execute Script only accepts named arguments, so null cannot be passed
    if (jsonArg[0] === null) {
      return `${varAssignment}${this.codeFor_executeScriptNoArgs(scriptCmd)}`;
    }
    const variables: string[] = [];
    // change the JSON object into a format accepted by Create Dictionary: a sequence of key=value
    const argsValuesStrings = Object.entries(jsonArg[0] as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => `${this.escapeRobotString(k)}=${this.getRobotVal(v, variables)}`);
    variables.push(`&{scriptArgument} =    Create Dictionary    ${argsValuesStrings.join('    ')}`);
    return `${variables.join('\n')}
${varAssignment}Execute Script    ${this.escapeRobotString(scriptCmd)}    &{scriptArgument}`;
  }

  codeFor_updateSettings(): string {
    return '# Not supported: updateSettings';
  }

  codeFor_getSettings(): string {
    return '# Not supported: getSettings';
  }

  // Session

  codeFor_status(): string {
    return '# Not supported: status';
  }

  codeFor_getSession(): string {
    return '# Not supported: getSession';
  }

  codeFor_getAppiumCommands(): string {
    return `# Not supported: getAppiumCommands`;
  }

  codeFor_getAppiumExtensions(): string {
    return `# Not supported: getAppiumExtensions`;
  }

  codeFor_getAppiumSessionCapabilities(): string {
    return `# Not supported: getAppiumSessionCapabilities`;
  }

  codeFor_getTimeouts(): string {
    return '# Not supported: getTimeouts';
  }

  codeFor_setTimeouts(): string {
    // There is 'Set Appium Timeout' which may be different
    return '# Not supported: setTimeouts';
  }

  codeFor_getLogTypes(): string {
    return '# Not supported: getLogTypes';
  }

  codeFor_getLogs(): string {
    return '# Not supported: getLogs';
  }

  // Context

  codeFor_getAppiumContext(): string {
    return '${context} =    Get Current Context';
  }

  codeFor_getAppiumContexts(): string {
    return '${contexts} =    Get Contexts';
  }

  codeFor_switchAppiumContext(varNameIgnore: unknown, varIndexIgnore: unknown, name: string): string {
    return `Switch To Context    ${this.escapeRobotString(name)}`;
  }

  // Device Interaction

  codeFor_getWindowRect(): string {
    return `# Not supported: getWindowRect`;
  }

  codeFor_takeScreenshot(): string {
    return `Capture Page Screenshot`;
  }

  codeFor_isKeyboardShown(): string {
    return `$\{is_keyboard_shown} =    ${this.codeFor_executeScriptNoArgs('mobile: isKeyboardShown')}`;
  }

  codeFor_getOrientation(): string {
    return '# Not supported: getOrientation';
  }

  codeFor_setOrientation(varNameIgnore: unknown, varIndexIgnore: unknown, orientation: string): string | undefined {
    if (orientation === 'LANDSCAPE') {
      return 'Landscape';
    } else if (orientation === 'PORTRAIT') {
      return 'Portrait';
    }
    return undefined;
  }

  codeFor_getGeoLocation(): string {
    return '# Not supported: getGeoLocation';
  }

  codeFor_setGeoLocation(varNameIgnore: unknown, varIndexIgnore: unknown, location: unknown): string {
    const {latitude, longitude, altitude} = this.getGeoLocationCoords(location);
    const altitudeArg = altitude === undefined ? '' : `    $\{${altitude}}`;
    return `Set Location    $\{${latitude}}    $\{${longitude}}${altitudeArg}`;
  }

  codeFor_rotateDevice(): string {
    return '# Not supported: rotateDevice';
  }

  // App Management

  codeFor_installApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    // The Install App keyword also requires the app package, which is not recorded.
    // The app parameter is called 'app' or 'appPath' depending on the driver.
    return this.codeFor_executeScriptWithArgs('mobile: installApp', [{app, appPath: app}]);
  }

  codeFor_isAppInstalled(): string {
    return '# Not supported: isAppInstalled';
  }

  codeFor_activateApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `Activate Application    ${this.escapeRobotString(app)}`;
  }

  codeFor_terminateApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `Terminate Application    ${this.escapeRobotString(app)}`;
  }

  codeFor_removeApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `Remove Application    ${this.escapeRobotString(app)}`;
  }

  codeFor_queryAppState(): string {
    return `# Not supported: queryAppState`;
  }

  // File Transfer

  codeFor_pushFile(
    varNameIgnore: unknown,
    varIndexIgnore: unknown,
    pathToInstallTo: string,
    fileContentString: string,
  ): string {
    // The recorded content is already Base64, which the Push File keyword cannot send
    return this.codeFor_executeScriptWithArgs('mobile: pushFile', [
      {remotePath: pathToInstallTo, payload: fileContentString},
    ]);
  }

  codeFor_pullFile(varNameIgnore: unknown, varIndexIgnore: unknown, pathToPullFrom: string): string {
    return `$\{file_base64} =    Pull File    ${this.escapeRobotString(pathToPullFrom)}`;
  }

  codeFor_pullFolder(varNameIgnore: unknown, varIndexIgnore: unknown, folderToPullFrom: string): string {
    return `$\{folder_base64} =    Pull Folder    ${this.escapeRobotString(folderToPullFrom)}`;
  }

  // Web

  codeFor_navigateTo(varNameIgnore: unknown, varIndexIgnore: unknown, url: string): string {
    return `Go To Url    ${this.escapeRobotString(url)}`;
  }

  codeFor_getUrl(): string {
    return '${current_url} =    Get Window Url';
  }

  codeFor_back(): string {
    return `Go Back`;
  }

  codeFor_forward(): string {
    return '# Not supported: forward';
  }

  codeFor_refresh(): string {
    return '# Not supported: refresh';
  }

  codeFor_getTitle(): string {
    return '${title} =    Get Window Title';
  }

  codeFor_getWindowHandle(): string {
    return '# Not supported: getWindowHandle';
  }

  codeFor_closeWindow(): string {
    return `# Not supported: closeWindow`;
  }

  codeFor_switchToWindow(varNameIgnore: unknown, varIndexIgnore: unknown, handle: string): string {
    return `Switch To Window    ${this.escapeRobotString(handle)}`;
  }

  codeFor_getWindowHandles(): string {
    return '${window_handles} =    Get Windows';
  }

  codeFor_createWindow(): string {
    return '# Not supported: createWindow';
  }

  // User strings must stay in one literal cell, not become Robot syntax or keywords.
  private escapeRobotString(value: string): string {
    if (value === '') {
      return '${EMPTY}';
    }
    const characters = Array.from(value);
    return characters
      .map((character, index) => {
        const escapedCharacter = ROBOT_ESCAPES.get(character);
        if (escapedCharacter !== undefined) {
          return escapedCharacter;
        }
        // A single interior space is legal in a space-separated Robot cell.
        if (
          character === ' ' &&
          index > 0 &&
          index < characters.length - 1 &&
          !/\s/.test(characters[index - 1]) &&
          !/\s/.test(characters[index + 1])
        ) {
          return character;
        }
        const code = character.charCodeAt(0);
        const isControl = code < 0x20 || (code >= 0x7f && code <= 0x9f);
        if (!/\s/.test(character) && !isControl) {
          return character;
        }
        const hex = code.toString(16).padStart(code <= 0xff ? 2 : 4, '0');
        return `\\${code <= 0xff ? 'x' : 'u'}${hex}`;
      })
      .join('');
  }
}
