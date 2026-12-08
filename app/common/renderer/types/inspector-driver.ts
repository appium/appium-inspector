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

/** Parameters of `InspectorDriver.run` */
export interface InspectorRunParams {
  /** Name of the method being executed */
  methodName?: string;
  /** Element locator strategy */
  strategy?: string;
  /** Element fetch selector */
  selector?: string;
  /** Whether to fetch an array of elements or just one */
  fetchArray?: boolean;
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
  /** Whether the app is in native or hybrid mode */
  appMode?: AppMode;
}

/** Parameters of `InspectorDriver.executeMethod` */
export interface ExecuteMethodParams {
  elementId?: string;
  methodName: string;
  args?: unknown[];
  skipRefresh?: boolean;
  skipScreenshot?: boolean;
  preferSourceFirst?: boolean;
  appMode?: AppMode;
}

/** An element found by the driver, with the info needed to refer to it in the generated code */
export interface CachedElement {
  el: WDSessionElement;
  variableName?: string;
  variableIndex?: number;
  variableType: string;
  id: string;
  strategy: string;
  selector: string;
}

/** Result of finding a single element (empty if the element was not found) */
export type FetchElementResult = Partial<CachedElement> & {executionTime?: number};

/** Result of finding multiple elements */
export interface FetchElementsResult {
  variableName: string;
  variableType: 'array';
  strategy: string;
  selector: string;
  elements: CachedElement[];
  executionTime: number;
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

/** All updated app data retrieved after a command */
export type RefreshUpdate = ContextUpdate & SourceUpdate & ScreenshotUpdate & WindowUpdate;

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
export type InspectorRunResult = DeleteSessionResult | ExecuteMethodResult | FetchElementResult | FetchElementsResult;
