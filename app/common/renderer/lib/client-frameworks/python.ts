import refractorPython from 'refractor/python';

import {ALL_STRATEGIES} from '../../constants/locator-strategies.js';
import type {LocatorStrategy} from '../../constants/locator-strategies.js';
import type {PointerActions} from '../../types/client-framework.js';
import CommonClientFramework from './common.js';

const STRATEGY_MAP = {
  // W3C
  [ALL_STRATEGIES.CSS]: 'CSS_SELECTOR',
  [ALL_STRATEGIES.LINK_TEXT]: 'LINK_TEXT',
  [ALL_STRATEGIES.PARTIAL_LINK_TEXT]: 'PARTIAL_LINK_TEXT',
  [ALL_STRATEGIES.TAG_NAME]: 'TAG_NAME',
  [ALL_STRATEGIES.XPATH]: 'XPATH',
  // Custom
  [ALL_STRATEGIES.ID]: 'ID',
  [ALL_STRATEGIES.NAME]: 'NAME',
  [ALL_STRATEGIES.CLASS_NAME]: 'CLASS_NAME',
  [ALL_STRATEGIES.ACCESSIBILITY_ID]: 'ACCESSIBILITY_ID',
  [ALL_STRATEGIES.IOS_PREDICATE]: 'IOS_PREDICATE',
  [ALL_STRATEGIES.IOS_CLASS_CHAIN]: 'IOS_CLASS_CHAIN',
  [ALL_STRATEGIES.ANDROID_UIAUTOMATOR]: 'ANDROID_UIAUTOMATOR',
  [ALL_STRATEGIES.ANDROID_PREDICATE]: 'ANDROID_PREDICATE',
  [ALL_STRATEGIES.ANDROID_CLASS_CHAIN]: 'ANDROID_CLASS_CHAIN',
  [ALL_STRATEGIES.TEXT]: 'ANDROID_TEXT',
  [ALL_STRATEGIES.ANDROID_VIEWTAG]: 'ANDROID_VIEWTAG',
  [ALL_STRATEGIES.ANDROID_DATAMATCHER]: 'ANDROID_DATA_MATCHER',
  [ALL_STRATEGIES.ANDROID_VIEWMATCHER]: 'ANDROID_VIEW_MATCHER',
  [ALL_STRATEGIES.WIN_UIAUTOMATION]: 'WINDOWS_UI_AUTOMATION',
};

export default class PythonFramework extends CommonClientFramework {
  static readableName = 'Python';
  static refractorLang = 'python';
  static refractorLib = refractorPython;

  wrapWithBoilerplate(code: string): string {
    let optionsStr = Object.entries(this.caps)
      .map(([k, v]) => `${JSON.stringify(k)}: ${this.getPythonVal(v)}`)
      .join(',\n\t');
    optionsStr = `{\n\t${optionsStr}\n}`;
    return `# This sample code supports Appium Python client >=2.3.0
# pip install Appium-Python-Client
# Then you can paste this into a file and simply run with Python

from appium import webdriver
from appium.options.common.base import AppiumOptions
from appium.webdriver.common.appiumby import AppiumBy

# For W3C actions
from selenium.webdriver.common.action_chains import ActionChains
from selenium.webdriver.common.actions import interaction
from selenium.webdriver.common.actions.action_builder import ActionBuilder
from selenium.webdriver.common.actions.pointer_input import PointerInput

options = AppiumOptions()
options.load_capabilities(${optionsStr})

driver = webdriver.Remote(${this.quote(this.serverUrl)}, options=options)

${code}
driver.quit()`;
  }

  addComment(comment: string): string {
    return `# ${comment}`;
  }

  codeFor_findAndAssign(strategy: LocatorStrategy, locator: string, localVar: string, isArray?: boolean): string {
    if (!STRATEGY_MAP[strategy]) {
      return this.handleUnsupportedLocatorStrategy(strategy, locator);
    }
    if (isArray) {
      return `${localVar} = driver.find_elements(by=AppiumBy.${STRATEGY_MAP[strategy]}, value=${JSON.stringify(locator)})`;
    } else {
      return `${localVar} = driver.find_element(by=AppiumBy.${STRATEGY_MAP[strategy]}, value=${JSON.stringify(locator)})`;
    }
  }

  codeFor_elementClick(varName: string, varIndex: number | undefined): string {
    return `${this.getVarName(varName, varIndex)}.click()`;
  }

  codeFor_elementClear(varName: string, varIndex: number | undefined): string {
    return `${this.getVarName(varName, varIndex)}.clear()`;
  }

  codeFor_elementSendKeys(varName: string, varIndex: number | undefined, text: string): string {
    return `${this.getVarName(varName, varIndex)}.send_keys(${JSON.stringify(text)})`;
  }

  codeFor_tap(varNameIgnore: unknown, varIndexIgnore: unknown, pointerActions: PointerActions): string {
    const {x, y} = this.getTapCoordinatesFromPointerActions(pointerActions);
    return `actions = ActionChains(driver)
actions.w3c_actions = ActionBuilder(driver, mouse=PointerInput(interaction.POINTER_TOUCH, "touch"))
actions.w3c_actions.pointer_action.move_to_location(${x}, ${y})
actions.w3c_actions.pointer_action.pointer_down()
actions.w3c_actions.pointer_action.pause(0.1)
actions.w3c_actions.pointer_action.release()
actions.perform()
`;
  }

  codeFor_swipe(varNameIgnore: unknown, varIndexIgnore: unknown, pointerActions: PointerActions): string {
    const {x1, y1, x2, y2} = this.getSwipeCoordinatesFromPointerActions(pointerActions);
    return `actions = ActionChains(driver)
actions.w3c_actions = ActionBuilder(driver, mouse=PointerInput(interaction.POINTER_TOUCH, "touch"))
actions.w3c_actions.pointer_action.move_to_location(${x1}, ${y1})
actions.w3c_actions.pointer_action.pointer_down()
actions.w3c_actions.pointer_action.move_to_location(${x2}, ${y2})
actions.w3c_actions.pointer_action.release()
actions.perform()
`;
  }

  // Top-Level Commands

  codeFor_executeScriptNoArgs(scriptCmd: string): string {
    return `driver.execute_script(${this.quote(scriptCmd)})`;
  }

  codeFor_executeScriptWithArgs(scriptCmd: string, jsonArg: unknown[]): string {
    return `driver.execute_script(${this.quote(scriptCmd)}, ${this.getPythonVal(jsonArg[0])})`;
  }

  codeFor_updateSettings(
    varNameIgnore: unknown,
    varIndexIgnore: unknown,
    settingsJson: Record<string, unknown>,
  ): string {
    return `driver.update_settings(${this.getPythonVal(settingsJson)})`;
  }

  codeFor_getSettings(): string {
    return `settings = driver.get_settings()`;
  }

  // Session

  codeFor_status(): string {
    return `status = driver.get_status()`;
  }

  codeFor_getSession(): string {
    return `desired_caps = driver.desired_capabilities()`;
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
    return 'timeouts = driver.timeouts()';
  }

  codeFor_setTimeouts(/*varNameIgnore, varIndexIgnore, timeoutsJson*/): string {
    return '# TODO implement setTimeouts';
  }

  codeFor_getLogTypes(): string {
    return `log_types = driver.log_types()`;
  }

  codeFor_getLogs(varNameIgnore: unknown, varIndexIgnore: unknown, logType: string): string {
    return `logs = driver.get_log(${this.quote(logType)})`;
  }

  // Context

  codeFor_getAppiumContext(): string {
    return `context = driver.current_context`;
  }

  codeFor_getAppiumContexts(): string {
    return `contexts = driver.contexts`;
  }

  codeFor_switchAppiumContext(varNameIgnore: unknown, varIndexIgnore: unknown, name: string): string {
    return `driver.switch_to.context(${this.quote(name)})`;
  }

  // Device Interaction

  codeFor_getWindowRect(): string {
    return `window_rect = driver.get_window_rect()`;
  }

  codeFor_takeScreenshot(): string {
    return `screenshot = driver.get_screenshot_as_base64()`;
  }

  codeFor_isKeyboardShown(): string {
    return `is_keyboard_shown = driver.is_keyboard_shown()`;
  }

  codeFor_getOrientation(): string {
    return `orientation = driver.orientation`;
  }

  codeFor_setOrientation(varNameIgnore: unknown, varIndexIgnore: unknown, orientation: string): string {
    return `driver.orientation = ${this.quote(orientation)}`;
  }

  codeFor_getGeoLocation(): string {
    return `location = driver.location()`;
  }

  codeFor_setGeoLocation(varNameIgnore: unknown, varIndexIgnore: unknown, location: unknown): string {
    const {latitude, longitude, altitude} = this.getGeoLocationCoords(location);
    const altitudeArg = altitude === undefined ? '' : `, ${altitude}`;
    return `driver.set_location(${latitude}, ${longitude}${altitudeArg})`;
  }

  codeFor_rotateDevice(): string {
    return `# Not supported: rotate device`;
  }

  // App Management

  codeFor_installApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `driver.install_app(${this.quote(app)})`;
  }

  codeFor_isAppInstalled(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `is_app_installed = driver.is_app_installed(${this.quote(app)})`;
  }

  codeFor_activateApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `driver.activate_app(${this.quote(app)})`;
  }

  codeFor_terminateApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `driver.terminate_app(${this.quote(app)})`;
  }

  codeFor_removeApp(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `driver.remove_app(${this.quote(app)})`;
  }

  codeFor_queryAppState(varNameIgnore: unknown, varIndexIgnore: unknown, app: string): string {
    return `app_state = driver.query_app_state(${this.quote(app)})`;
  }

  // File Transfer

  codeFor_pushFile(
    varNameIgnore: unknown,
    varIndexIgnore: unknown,
    pathToInstallTo: string,
    fileContentString: string,
  ): string {
    return `driver.push_file(${this.quote(pathToInstallTo)}, ${this.quote(fileContentString)})`;
  }

  codeFor_pullFile(varNameIgnore: unknown, varIndexIgnore: unknown, pathToPullFrom: string): string {
    return `file_base64 = driver.pull_file(${this.quote(pathToPullFrom)})`;
  }

  codeFor_pullFolder(varNameIgnore: unknown, varIndexIgnore: unknown, folderToPullFrom: string): string {
    return `folder_base64 = driver.pull_folder(${this.quote(folderToPullFrom)})`;
  }

  // Web

  codeFor_navigateTo(varNameIgnore: unknown, varIndexIgnore: unknown, url: string): string {
    return `driver.get(${this.quote(url)})`;
  }

  codeFor_getUrl(): string {
    return `current_url = driver.current_url`;
  }

  codeFor_back(): string {
    return `driver.back()`;
  }

  codeFor_forward(): string {
    return `driver.forward()`;
  }

  codeFor_refresh(): string {
    return `driver.refresh()`;
  }

  codeFor_getTitle(): string {
    return `title = driver.title`;
  }

  codeFor_getWindowHandle(): string {
    return `window_handle = driver.current_window_handle`;
  }

  codeFor_closeWindow(): string {
    return `driver.close()`;
  }

  codeFor_switchToWindow(varNameIgnore: unknown, varIndexIgnore: unknown, handle: string): string {
    return `driver.switch_to.window(${this.quote(handle)})`;
  }

  codeFor_getWindowHandles(): string {
    return `window_handles = driver.window_handles`;
  }

  codeFor_createWindow(): string {
    return '# Not supported: createWindow';
  }

  private getPythonVal(jsonVal: unknown): string {
    if (jsonVal === null) {
      return 'None';
    } else if (typeof jsonVal === 'boolean') {
      return jsonVal ? 'True' : 'False';
    } else if (Array.isArray(jsonVal)) {
      const convertedItems = jsonVal.map((item) => this.getPythonVal(item));
      return `[${convertedItems.join(', ')}]`;
    } else if (typeof jsonVal === 'object') {
      const convertedItems = Object.entries(jsonVal)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => `${JSON.stringify(k)}: ${this.getPythonVal(v)}`);
      return `{${convertedItems.join(', ')}}`;
    }
    return JSON.stringify(jsonVal);
  }
}
