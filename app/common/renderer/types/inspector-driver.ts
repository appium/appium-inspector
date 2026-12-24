import type {RectReturn} from '@wdio/protocols';

import type {AppMode} from '../constants/session-inspector.js';
import type {WDSessionElement} from '../lib/appium/session-element.js';

/** Position and size of the app window or an element */
export type WindowSize = RectReturn;

/** A context (native or webview) of the app */
export interface AppContext {
  /** NATIVE_APP or the webview name */
  id: string;
  /** The name of the page */
  title?: string;
  url?: string;
  /** For iOS */
  bundleId?: string;
  /** For Android */
  packageName?: string;
  /** The ID of the active page in the webview of Android */
  handle?: string;
}

/** A page of an Android webview, as returned by `mobile: getContexts` */
export interface AndroidWebviewPage {
  id?: string;
  title?: string;
  type?: string;
  url?: string;
  /** Empty for Chrome tabs, or a JSON string with an `attached` value for webviews */
  description?: string;
  /** Other fields of the DevTools page info */
  [key: string]: unknown;
}

/** A webview of Android, as returned by `mobile: getContexts` */
export interface AndroidWebviewContext {
  webviewName?: string;
  info: Record<string, string>;
  pages?: AndroidWebviewPage[];
  [key: string]: unknown;
}

/** Parameters of `InspectorDriver.executeMethod` */
export interface ExecuteMethodParams {
  /** Name of the method being executed */
  methodName: string;
  /** Element being operated on */
  elementId?: string;
  /** Arguments passed to the method */
  args?: unknown[];
  /** Whether to skip getting the updated source and screenshot */
  skipRefresh?: boolean;
  /** Whether to skip getting the screenshot alone */
  skipScreenshot?: boolean;
  /** Whether to request the source before the other refresh requests */
  preferSourceFirst?: boolean;
  /** Whether to also request the window handles during the refresh */
  includeWindowHandles?: boolean;
  /** Whether the app is in native or hybrid mode */
  appMode?: AppMode;
}

/** Parameters of `InspectorDriver.run`, which either executes a method or finds elements */
export interface InspectorRunParams extends Partial<ExecuteMethodParams> {
  /** Element locator strategy */
  strategy?: string;
  /** Element fetch selector */
  selector?: string;
  /** Whether to fetch an array of elements or just one */
  fetchArray?: boolean;
}

/** How the element(s) were found */
interface ElementLocator {
  strategy: string;
  selector: string;
}

/** How long finding the element(s) took */
interface FindDuration {
  executionTime: number;
}

/** A single element found by the driver */
export interface FoundElement extends ElementLocator {
  el: WDSessionElement;
  id: string;
  variableType: string;
}

/** A found element in the cache, with the info needed to refer to it in the generated code */
export interface CachedElement extends FoundElement {
  variableName?: string;
  variableIndex?: number;
}

/** Result of finding a single element */
export interface FetchElementResult extends FoundElement, FindDuration {}

/** Result of finding a single element that does not exist */
export type FetchElementNotFoundResult = Record<string, never>;

/** Result of finding multiple elements */
export interface FetchElementsResult extends ElementLocator, FindDuration {
  variableName: string;
  variableType: 'array';
  elements: CachedElement[];
}

/** Results of retrieving the window size. On failure, only the error is set. */
export interface WindowUpdate {
  windowSize?: WindowSize;
  windowSizeError?: unknown;
}

/** Results of retrieving the contexts. On failure, the errors are set. */
export interface ContextUpdate {
  contexts?: AppContext[];
  contextsError?: unknown;
  currentContext?: string;
  currentContextError?: unknown;
}

/** Result of retrieving the page source. On failure, only the error is set. */
export interface SourceUpdate {
  source?: string;
  sourceError?: unknown;
}

/** Result of taking a screenshot. On failure, only the error is set. */
export interface ScreenshotUpdate {
  screenshot?: string;
  screenshotError?: unknown;
}

/** The windows exposed by the driver, or the reason why they could not be listed */
export interface WindowHandles {
  handles?: string[];
  currentHandle?: string;
  unavailable?: boolean;
  /** Whether the driver does not implement the command at all */
  unsupported?: boolean;
}

/** All updated app data retrieved after a command */
export type RefreshUpdate = ContextUpdate &
  SourceUpdate &
  ScreenshotUpdate &
  WindowUpdate & {
    windowHandleUpdate?: Promise<WindowHandles>;
  };

/** Result of executing a method on the driver or an element, with the optional app data update */
export type ExecuteMethodResult = Partial<CachedElement> & RefreshUpdate & {commandRes: unknown};

/** Result of ending the session, where there is no app data to return */
export interface DeleteSessionResult {
  source: null;
  screenshot: null;
  windowSize: null;
  result: null;
}

/** Result of `InspectorDriver.run` */
export type InspectorRunResult =
  | DeleteSessionResult
  | ExecuteMethodResult
  | FetchElementResult
  | FetchElementNotFoundResult
  | FetchElementsResult;
