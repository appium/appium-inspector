import refractorRuby from 'refractor/ruby';

import {ALL_STRATEGIES} from '../../constants/locator-strategies.js';
import type {LocatorStrategy} from '../../constants/locator-strategies.js';
import type {PointerActions} from '../../types/client-framework.js';
import CommonClientFramework from './common.js';

const STRATEGY_MAP = {
  // W3C
  [ALL_STRATEGIES.CSS]: ':css',
  [ALL_STRATEGIES.LINK_TEXT]: ':link_text',
  [ALL_STRATEGIES.PARTIAL_LINK_TEXT]: ':partial_link_text',
  [ALL_STRATEGIES.TAG_NAME]: ':tag_name',
  [ALL_STRATEGIES.XPATH]: ':xpath',
  // Custom
  [ALL_STRATEGIES.ID]: ':id',
  [ALL_STRATEGIES.NAME]: ':name',
  [ALL_STRATEGIES.CLASS_NAME]: ':class_name',
  [ALL_STRATEGIES.ACCESSIBILITY_ID]: ':accessibility_id',
  [ALL_STRATEGIES.IOS_PREDICATE]: ':predicate',
  [ALL_STRATEGIES.IOS_CLASS_CHAIN]: ':class_chain',
  [ALL_STRATEGIES.ANDROID_UIAUTOMATOR]: ':uiautomator',
  [ALL_STRATEGIES.ANDROID_PREDICATE]: ':android_predicate_string',
  [ALL_STRATEGIES.ANDROID_CLASS_CHAIN]: ':android_class_chain',
  [ALL_STRATEGIES.TEXT]: ':text',
  [ALL_STRATEGIES.ANDROID_VIEWTAG]: ':viewtag',
  [ALL_STRATEGIES.ANDROID_DATAMATCHER]: ':data_matcher',
  [ALL_STRATEGIES.ANDROID_VIEWMATCHER]: ':view_matcher',
  [ALL_STRATEGIES.WIN_UIAUTOMATION]: ':windows_uiautomation',
};

export default class RubyFramework extends CommonClientFramework {
  static readableName = 'Ruby';
  static refractorLang = 'ruby';
  static refractorLib = refractorRuby;

  // Use this instead of JSON.stringify, as it puts quotes around dictionary keys
  getRubyVal(jsonVal: unknown): string {
    if (jsonVal === null) {
      return 'nil';
    } else if (Array.isArray(jsonVal)) {
      const convertedItems = jsonVal.map((item) => this.getRubyVal(item));
      return `[${convertedItems.join(', ')}]`;
    } else if (typeof jsonVal === 'object') {
      const convertedItems = Object.entries(jsonVal)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => `${this.getRubyKey(k)}: ${this.getRubyVal(v)}`);
      return `{${convertedItems.join(', ')}}`;
    } else if (typeof jsonVal === 'string') {
      return this.getRubyString(jsonVal);
    }
    return JSON.stringify(jsonVal);
  }

  // Keys are emitted as Ruby symbols. Plain identifiers stay bare (`foo:`).
  getRubyKey(key: string): string {
    if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
      return key;
    }
    return this.getRubyString(key);
  }

  wrapWithBoilerplate(code: string): string {
    const capStr = Object.entries(this.caps)
      .map(([k, v]) => `caps[${this.getRubyString(k)}] = ${this.getRubyVal(v)}`)
      .join('\n');
    return `# This sample code supports Appium Ruby lib core client >=5
# gem install appium_lib_core
# Then you can paste this into a file and simply run with Ruby

require 'appium_lib_core'
require 'base64'

caps = {}
${capStr}

core = Appium::Core.for url: ${this.getRubyString(this.serverUrl)}, caps: caps
driver = core.start_driver

${code}
driver.quit`;
  }

  addComment(comment: string): string {
    return `# ${comment}`;
  }

  codeFor_findAndAssign(strategy: LocatorStrategy, locator: string, localVar: string, isArray?: boolean): string {
    if (!STRATEGY_MAP[strategy]) {
      return this.handleUnsupportedLocatorStrategy(strategy, locator);
    }
    if (isArray) {
      return `${localVar} = driver.find_elements ${STRATEGY_MAP[strategy]}, ${this.getRubyString(locator)}`;
    } else {
      return `${localVar} = driver.find_element ${STRATEGY_MAP[strategy]}, ${this.getRubyString(locator)}`;
    }
  }

  codeFor_elementClick(varName: string, varIndex: number | undefined): string {
    return `${this.getVarName(varName, varIndex)}.click`;
  }

  codeFor_elementClear(varName: string, varIndex: number | undefined): string {
    return `${this.getVarName(varName, varIndex)}.clear`;
  }

  codeFor_elementSendKeys(varName: string, varIndex: number | undefined, text: string): string {
    return `${this.getVarName(varName, varIndex)}.send_keys ${this.getRubyString(text)}`;
  }

  codeFor_tap(varNameIgnore: unknown, varIndexIgnore: unknown, pointerActions: PointerActions): string {
    const {x, y} = this.getTapCoordinatesFromPointerActions(pointerActions);
    return `driver
  .action
  .move_to_location(${x}, ${y})
  .pointer_down(:left)
  .release
  .perform
`;
  }

  codeFor_swipe(varNameIgnore: unknown, varIndexIgnore: unknown, pointerActions: PointerActions): string {
    const {x1, y1, x2, y2} = this.getSwipeCoordinatesFromPointerActions(pointerActions);
    return `driver
  .action
  .move_to_location(${x1}, ${y1})
  .pointer_down(:left)
  .move_to_location(${x2}, ${y2})
  .release
  .perform
`;
  }

  // Top-Level Commands

  codeFor_executeScriptNoArgs(scriptCmd: string): string {
    return `driver.execute_script ${this.getRubyString(scriptCmd)}`;
  }

  codeFor_executeScriptWithArgs(scriptCmd: string, jsonArg: unknown[]): string {
    return `driver.execute_script ${this.getRubyString(scriptCmd)}, ${this.getRubyVal(jsonArg[0])}`;
  }

  codeFor_updateSettings(
    varNameIgnore: unknown,
    varIndexIgnore: unknown,
    settingsJson: Record<string, unknown>,
  ): string {
    return `driver.update_settings(${this.getRubyVal(settingsJson)})`;
  }

  codeFor_getSettings(): string {
    return `settings = driver.settings.get`;
  }

  // Session

  codeFor_status(): string {
    return `status = driver.remote_status`;
  }

  codeFor_getSession(): string {
    return `caps = driver.capabilities`;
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
    return `timeouts = driver.get_timeouts`;
  }

  codeFor_setTimeouts(/*varNameIgnore, varIndexIgnore, timeoutsJson*/): string {
    return '# TODO implement setTimeouts';
  }

  codeFor_getLogTypes(): string {
    return `log_types = driver.logs.available_types`;
  }

  codeFor_getLogs(varNameIgnore: unknown, varIndexIgnore: unknown, logType: string): string {
    return `logs = driver.logs.get :${this.getRubyString(logType.toLowerCase())}`;
  }

  // Context

  codeFor_getAppiumContext(): string {
    return `context = driver.current_context`;
  }

  codeFor_getAppiumContexts(): string {
    return `contexts = driver.available_contexts`;
  }

  codeFor_switchAppiumContext(varNameIgnore: unknown, varIndexIgnore: unknown, name: string): string {
    return `driver.context = ${this.getRubyString(name)}`;
  }

  // Device Interaction

  codeFor_getWindowRect(): string {
    return `window_rect = driver.window_rect`;
  }

  codeFor_takeScreenshot(): string {
    return `screenshot = driver.screenshot_as :base64`;
  }

  codeFor_isKeyboardShown(): string {
    return `is_keyboard_shown = driver.keyboard_shown?`;
  }

  codeFor_getOrientation(): string {
    return `orientation = driver.orientation`;
  }

  codeFor_setOrientation(varNameIgnore: unknown, varIndexIgnore: unknown, orientation: string): string {
    return `driver.rotation = :${this.getRubyString(orientation.toLowerCase())}`;
  }

  codeFor_getGeoLocation(): string {
    return `location = driver.location`;
  }

  codeFor_setGeoLocation(varNameIgnore: unknown, varIndexIgnore: unknown, location: unknown): string {
    const {latitude, longitude, altitude} = this.getGeoLocationCoords(location);
    // The Ruby client's set_location requires an altitude, so fall back to 0.0 like its bridge does
    return `driver.set_location ${latitude}, ${longitude}, ${altitude ?? '0.0'}`;
  }

  codeFor_rotateDevice(): string {
    return `# Not supported: rotateDevice`;
  }

  // App Management

  codeFor_installApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `driver.install_app ${this.getRubyString(app)}`;
  }

  codeFor_isAppInstalled(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `is_app_installed = driver.app_installed? ${this.getRubyString(app)}`;
  }

  codeFor_activateApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `driver.activate_app ${this.getRubyString(app)}`;
  }

  codeFor_terminateApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `driver.terminate_app ${this.getRubyString(app)}`;
  }

  codeFor_removeApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `driver.remove_app ${this.getRubyString(app)}`;
  }

  codeFor_queryAppState(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `app_state = driver.query_app_state ${this.getRubyString(app)}`;
  }

  // File Transfer

  codeFor_pushFile(
    varNameIgnore: unknown,
    varIndexIgnore: unknown,
    pathToInstallTo: string,
    fileContentString: string,
  ): string {
    // The recorded content is already Base64, and push_file encodes filedata again
    return `driver.push_file ${this.getRubyString(pathToInstallTo)}, Base64.decode64(${this.getRubyString(fileContentString)})`;
  }

  codeFor_pullFile(varNameIgnore: unknown, varIndexIgnore: unknown, pathToPullFrom: string): string {
    return `driver.pull_file ${this.getRubyString(pathToPullFrom)}`;
  }

  codeFor_pullFolder(varNameIgnore: unknown, varIndexIgnore: unknown, folderToPullFrom: string): string {
    return `driver.pull_folder ${this.getRubyString(folderToPullFrom)}`;
  }

  // Web

  codeFor_navigateTo(varNameIgnore: unknown, varIndexIgnore: unknown, url: string): string {
    return `driver.get ${this.getRubyString(url)}`;
  }

  codeFor_getUrl(): string {
    return `current_url = driver.current_url`;
  }

  codeFor_back(): string {
    return `driver.back`;
  }

  codeFor_forward(): string {
    return `driver.navigate.forward`;
  }

  codeFor_refresh(): string {
    return `driver.navigate.refresh`;
  }

  codeFor_getTitle(): string {
    return `title = driver.title`;
  }

  codeFor_getWindowHandle(): string {
    return `window_handle = driver.window_handle`;
  }

  codeFor_closeWindow(): string {
    return `driver.close`;
  }

  codeFor_switchToWindow(varNameIgnore: unknown, varIndexIgnore: unknown, handle: string): string {
    return `driver.switch_to.window ${this.getRubyString(handle)}`;
  }

  codeFor_getWindowHandles(): string {
    return `window_handles = driver.window_handles`;
  }

  codeFor_createWindow(): string {
    return `# Not supported: createWindow`;
  }

  // Ruby normalizes raw CRLF inside strings, so line-break strings need escaped
  // double quotes, with every # escaped to keep interpolation disabled.
  private getRubyString(str: string): string {
    if (/[\r\n]/.test(str)) {
      const escaped = str
        .replace(/\\/g, '\\\\')
        .replace(/"/g, '\\"')
        .replace(/#/g, '\\#')
        .replace(/\r/g, '\\r')
        .replace(/\n/g, '\\n');
      return `"${escaped}"`;
    }
    // Single-quoted Ruby strings only escape backslashes and apostrophes.
    const escaped = str.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    return `'${escaped}'`;
  }
}
