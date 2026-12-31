import type {Driver, Platform} from '../../constants/common.js';
import type {LocatorStrategy} from '../../constants/locator-strategies.js';
import {DEFAULT_SWIPE, DEFAULT_TAP} from '../../constants/screenshot.js';
import type {
  AutomationNameMap,
  PkgAndClass,
  PlatformNameMap,
  PointerActions,
  PointerMoveAction,
  RecordedAction,
} from '../../types/client-framework.js';
import type {ServerUrlParts, SessionCapabilities} from '../../types/session.js';
import {isEmpty, isPlainObject} from '../../utils/common.js';

export default abstract class CommonClientFramework {
  readonly serverUrl: string;
  readonly serverUrlParts: ServerUrlParts;
  readonly caps: SessionCapabilities;
  actions: RecordedAction[] = [];
  protected localVarCount = 0;
  protected localVarCache: Record<string, string> = {};
  private readonly resultVarCounts = new Map<string, number>();

  constructor(serverUrl: string, serverUrlParts: ServerUrlParts, caps?: SessionCapabilities) {
    this.serverUrl = serverUrl;
    this.serverUrlParts = serverUrlParts;
    this.caps = caps || {};
  }

  abstract addComment(comment: string): string;
  abstract wrapWithBoilerplate(code: string): string;
  abstract codeFor_findAndAssign(
    strategy: LocatorStrategy,
    locator: string,
    localVar: string,
    isArray?: boolean,
  ): string;
  abstract codeFor_executeScriptNoArgs(scriptCmd: string): string;
  abstract codeFor_executeScriptWithArgs(scriptCmd: string, jsonArg: unknown[]): string;

  // Java and .NET client boilerplates must define imports from client classes
  // specific to the provided platform/automation name
  protected getPackageAndClass(
    automationNameMap: AutomationNameMap,
    platformNameMap: PlatformNameMap,
    defaultPkgClass: PkgAndClass,
  ): PkgAndClass {
    const automationName = (
      (this.caps['appium:automationName'] || this.caps.automationName) as string | undefined
    )?.toLowerCase() as Driver | undefined;
    const platformName = (this.caps.platformName as string | undefined)?.toLowerCase() as Platform | undefined;
    return (
      (automationName && automationNameMap.get(automationName)) ||
      (platformName && platformNameMap.get(platformName)) ||
      defaultPkgClass
    );
  }

  protected getTapCoordinatesFromPointerActions(pointerActions: PointerActions): {x: number; y: number} {
    // A tap always starts with a pointer move
    const pointerMoveAction = pointerActions[DEFAULT_TAP.POINTER_NAME][0] as PointerMoveAction;
    return {x: pointerMoveAction.x, y: pointerMoveAction.y};
  }

  protected getSwipeCoordinatesFromPointerActions(pointerActions: PointerActions): {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } {
    // A swipe always starts and ends with a pointer move
    const pointerMoveActionStart = pointerActions[DEFAULT_SWIPE.POINTER_NAME][0] as PointerMoveAction;
    const pointerMoveActionEnd = pointerActions[DEFAULT_SWIPE.POINTER_NAME][2] as PointerMoveAction;

    return {
      x1: pointerMoveActionStart.x,
      y1: pointerMoveActionStart.y,
      x2: pointerMoveActionEnd.x,
      y2: pointerMoveActionEnd.y,
    };
  }

  indent(str: string, spaces: number): string {
    const lines = str.split('\n');
    const spaceStr = ' '.repeat(spaces);
    return lines
      .filter((l) => !!l.trim())
      .map((l) => `${spaceStr}${l}`)
      .join('\n');
  }

  getCodeString(includeBoilerplate = false): string {
    this.resultVarCounts.clear();
    let str = '';
    let code: string | undefined;
    for (const {action, params} of this.actions) {
      // Not all actions are supported by all frameworks, so the handlers are looked up by name
      const genCodeFn = (this as unknown as Record<string, ((...args: unknown[]) => string | undefined) | undefined>)[
        `codeFor_${action}`
      ];
      if (!genCodeFn) {
        code = this.addComment(`Code generation for action '${action}' is not currently supported`);
      } else {
        code = genCodeFn.call(this, ...params);
      }
      if (code) {
        str += `${code}\n`;
      }
    }
    if (includeBoilerplate) {
      return this.wrapWithBoilerplate(str);
    }
    return str;
  }

  protected getNewLocalVar(): string {
    this.localVarCount++;
    return `el${this.localVarCount}`;
  }

  // The same command can be recorded several times, but some languages do not allow declaring
  // a variable twice, so any repeated name gets a number: title, title2, title3...
  protected getResultVar(name: string): string {
    const count = (this.resultVarCounts.get(name) ?? 0) + 1;
    this.resultVarCounts.set(name, count);
    return count === 1 ? name : `${name}${count}`;
  }

  protected getVarForFind(strategy: LocatorStrategy, locator: string): [string, boolean] {
    const key = `${strategy}-${locator}`;
    let wasNew = false;
    if (!this.localVarCache[key]) {
      this.localVarCache[key] = this.getNewLocalVar();
      wasNew = true;
    }
    return [this.localVarCache[key], wasNew];
  }

  protected getVarName(varName: string, varIndex?: number): string {
    if (varIndex || varIndex === 0) {
      return `${varName}[${varIndex}]`;
    }
    return varName;
  }

  // Escape a value as a string literal valid in Python, JS, Java and C# (a superset of JSON),
  // with the line separators JSON.stringify leaves raw also escaped, so a value taken from the
  // app under test or the server cannot close the literal or start a new line.
  quote(value: unknown): string {
    return JSON.stringify(String(value)).replace(
      /[\u0085\u2028\u2029]/g,
      (character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`,
    );
  }

  // setGeoLocation is recorded with a single location object ({latitude, longitude, altitude?}).
  // Its coordinates are written out as plain numbers, so only numeric literals reach the code
  // (any value that is not a finite number becomes NaN).
  // Altitude is optional and is returned as undefined when it was not provided.
  protected getGeoLocationCoords(location: unknown): {latitude: string; longitude: string; altitude?: string} {
    const coords: Record<string, unknown> = isPlainObject(location) ? location : {};
    const {latitude, longitude, altitude} = coords;
    const toNumber = (value: unknown): string => {
      const num = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
      return typeof num === 'number' && Number.isFinite(num) ? String(num) : 'NaN';
    };
    return {
      latitude: toNumber(latitude),
      longitude: toNumber(longitude),
      altitude: altitude == null ? undefined : toNumber(altitude),
    };
  }

  protected handleUnsupportedLocatorStrategy(strategy: string, locator: string): string {
    return this.addComment(
      `Code generation for locator strategy ${this.quote(strategy)} (selector ${this.quote(locator)}) is not currently supported`,
    );
  }

  // Common entrypoints for code generation

  codeFor_findElement(strategy: LocatorStrategy, locator: string): string {
    const [localVar, wasNew] = this.getVarForFind(strategy, locator);
    if (!wasNew) {
      // if we've already found this element, don't print out
      // finding it again
      return '';
    }
    return this.codeFor_findAndAssign(strategy, locator, localVar);
  }

  // Top-Level Commands

  codeFor_executeScript(
    varNameIgnore: unknown,
    varIndexIgnore: unknown,
    scriptCmd: string,
    jsonArg: unknown[],
  ): string {
    // jsonArg is expected to be an array with 0-1 objects
    if (isEmpty(jsonArg)) {
      return this.codeFor_executeScriptNoArgs(scriptCmd);
    }
    return this.codeFor_executeScriptWithArgs(scriptCmd, jsonArg);
  }

  // Device Interaction

  codeFor_getDeviceTime(): string {
    return this.codeFor_executeScriptNoArgs('mobile: getDeviceTime');
  }

  codeFor_hideKeyboard(): string {
    return this.codeFor_executeScriptNoArgs('mobile: hideKeyboard');
  }
}
