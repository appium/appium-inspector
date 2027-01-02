import type {StringRecord} from '@appium/types';
import sanitize from 'sanitize-filename';

import {PREFER_SOURCE_FIRST, SAVED_CLIENT_FRAMEWORK, SET_SAVED_GESTURES} from '../../shared/setting-defs.js';
import {COMMAND_EXECUTE_SCRIPT, COMMAND_UPDATE_SETTINGS} from '../constants/commands.js';
import {DRIVERS} from '../constants/common.js';
import type {LocatorStrategy} from '../constants/locator-strategies.js';
import type {ScreenshotInteractionMode} from '../constants/screenshot.js';
import {APP_MODE, NATIVE_APP, UNKNOWN_ERROR} from '../constants/session-inspector.js';
import type {AppMode, ClientFramework, InspectorTab} from '../constants/session-inspector.js';
import i18n from '../i18next.js';
import InspectorDriver from '../lib/appium/inspector-driver.js';
import type WDSessionDriver from '../lib/appium/session-driver.js';
import {CLIENT_FRAMEWORK_MAP} from '../lib/client-frameworks/map.js';
import {getSetting, setSetting} from '../polyfills.js';
import type {AppThunk} from '../store.js';
import type {Gesture, SavedGesture} from '../types/gesture.js';
import type {
  CachedElement,
  ExecuteMethodResult,
  FetchElementResult,
  FetchElementsResult,
  InspectorRunParams,
  InspectorRunResult,
  WindowHandles,
  WindowSize,
} from '../types/inspector-driver.js';
import type {SuggestedLocatorList} from '../types/locator.js';
import type {ElementBounds, FeatureCaps, FindElementTime, ServerDetails} from '../types/session-inspector.js';
import type {SessionCapabilities} from '../types/session.js';
import type {SourceNode} from '../types/source.js';
import {debounce, isEmpty, omit} from '../utils/common.js';
import {downloadFile, readTextFromUploadedFiles} from '../utils/file-handling.js';
import {parseGestureFileContents} from '../utils/gesturefile-parsing.js';
import {getSuggestedLocators} from '../utils/locator-generation/common.js';
import {getOptimalXPath} from '../utils/locator-generation/xpath.js';
import {log} from '../utils/logger.js';
import {notification} from '../utils/notification.js';
import {getRandomId} from '../utils/other.js';
import {findDOMNodeByPath, findJSONElementByPath, xmlToDOM, xmlToJSON} from '../utils/source-parsing.js';
import {newSession, showError} from './SessionBuilder.js';
import type {ErrorLike} from './SessionBuilder.js';

export const SET_SESSION_DETAILS = 'SET_SESSION_DETAILS';
export const SET_SOURCE_AND_SCREENSHOT = 'SET_SOURCE_AND_SCREENSHOT';
export const SET_WINDOW_HANDLE_PICKER = 'SET_WINDOW_HANDLE_PICKER';
export const SET_WINDOW_HANDLES = 'SET_WINDOW_HANDLES';
export const STORE_SESSION_SETTINGS = 'STORE_SESSION_SETTINGS';
export const SESSION_DONE = 'SESSION_DONE';
export const SELECT_ELEMENT = 'SELECT_ELEMENT';
export const UNSELECT_ELEMENT = 'UNSELECT_ELEMENT';
export const SET_SELECTED_ELEMENT_ID = 'SET_SELECTED_ELEMENT_ID';
export const SET_INTERACTIONS_NOT_AVAILABLE = 'SET_INTERACTIONS_NOT_AVAILABLE';
export const METHOD_CALL_REQUESTED = 'METHOD_CALL_REQUESTED';
export const METHOD_CALL_DONE = 'METHOD_CALL_DONE';
export const SET_EXPANDED_PATHS = 'SET_EXPANDED_PATHS';
export const SET_OPTIMAL_LOCATORS = 'SET_OPTIMAL_LOCATORS';

export const SELECT_CENTROID = 'SELECT_CENTROID';
export const UNSELECT_CENTROID = 'UNSELECT_CENTROID';
export const SET_SHOW_CENTROIDS = 'SET_SHOW_CENTROIDS';

export const QUIT_SESSION_REQUESTED = 'QUIT_SESSION_REQUESTED';
export const QUIT_SESSION_DONE = 'QUIT_SESSION_DONE';
export const SET_SESSION_TIME = 'SET_SESSION_TIME';

export const START_RECORDING = 'START_RECORDING';
export const PAUSE_RECORDING = 'PAUSE_RECORDING';
export const CLEAR_RECORDING = 'CLEAR_RECORDING';
export const SET_CLIENT_FRAMEWORK = 'SET_CLIENT_FRAMEWORK';
export const RECORD_ACTION = 'RECORD_ACTION';
export const SET_SHOW_BOILERPLATE = 'SET_SHOW_BOILERPLATE';

export const SHOW_LOCATOR_SEARCH_MODAL = 'SHOW_LOCATOR_SEARCH_MODAL';
export const HIDE_LOCATOR_SEARCH_MODAL = 'HIDE_LOCATOR_SEARCH_MODAL';
export const SET_LOCATOR_SEARCH_STRATEGY = 'SET_LOCATOR_SEARCH_STRATEGY';
export const SET_LOCATOR_SEARCH_VALUE = 'SET_LOCATOR_SEARCH_VALUE';
export const SEARCHING_FOR_ELEMENTS = 'SEARCHING_FOR_ELEMENTS';
export const SEARCHING_FOR_ELEMENTS_COMPLETED = 'SEARCHING_FOR_ELEMENTS_COMPLETED';
export const GET_FIND_ELEMENTS_TIMES = 'GET_FIND_ELEMENTS_TIMES';
export const GET_FIND_ELEMENTS_TIMES_COMPLETED = 'GET_FIND_ELEMENTS_TIMES_COMPLETED';
export const SELECT_LOCATED_ELEMENT = 'SELECT_LOCATED_ELEMENT';
export const FINDING_ELEMENT_IN_SOURCE = 'FINDING_ELEMENT_IN_SOURCE';
export const FINDING_ELEMENT_IN_SOURCE_COMPLETED = 'FINDING_ELEMENT_IN_SOURCE_COMPLETED';
export const CLEAR_SEARCH_RESULTS = 'CLEAR_SEARCH_RESULTS';
export const ADD_ASSIGNED_VAR_CACHE = 'ADD_ASSIGNED_VAR_CACHE';
export const CLEAR_ASSIGNED_VAR_CACHE = 'CLEAR_ASSIGNED_VAR_CACHE';
export const SET_MJPEG_STATE = 'SET_MJPEG_STATE';
export const SET_SCREENSHOT_INTERACTION_MODE = 'SET_SCREENSHOT_INTERACTION_MODE';
export const SET_APP_MODE = 'SET_APP_MODE';
export const SET_SEARCHED_FOR_ELEMENT_BOUNDS = 'SET_SEARCHED_FOR_ELEMENT_BOUNDS';
export const CLEAR_SEARCHED_FOR_ELEMENT_BOUNDS = 'CLEAR_SEARCHED_FOR_ELEMENT_BOUNDS';

export const SET_COORD_START = 'SET_COORD_START';
export const SET_COORD_END = 'SET_COORD_END';
export const CLEAR_COORD_ACTION = 'CLEAR_COORD_ACTION';
export const PROMPT_KEEP_ALIVE = 'PROMPT_KEEP_ALIVE';
export const HIDE_PROMPT_KEEP_ALIVE = 'HIDE_PROMPT_KEEP_ALIVE';

export const SELECT_INSPECTOR_TAB = 'SELECT_INSPECTOR_TAB';

export const SET_CONTEXT = 'SET_CONTEXT';

export const SET_APP_ID = 'SET_APP_ID';
export const SET_SERVER_STATUS = 'SET_SERVER_STATUS';
export const SET_FLAT_SESSION_CAPS = 'SET_FLAT_SESSION_CAPS';

export const SET_KEEP_ALIVE_INTERVAL = 'SET_KEEP_ALIVE_INTERVAL';
export const SET_USER_WAIT_TIMEOUT = 'SET_USER_WAIT_TIMEOUT';
export const SET_LAST_ACTIVE_MOMENT = 'SET_LAST_ACTIVE_MOMENT';

export const SET_AWAITING_MJPEG_STREAM = 'SET_AWAITING_MJPEG_STREAM';

export const GESTURE_UPLOAD_REQUESTED = 'GESTURE_UPLOAD_REQUESTED';
export const GESTURE_UPLOAD_DONE = 'GESTURE_UPLOAD_DONE';
export const SHOW_GESTURE_EDITOR = 'SHOW_GESTURE_EDITOR';
export const HIDE_GESTURE_EDITOR = 'HIDE_GESTURE_EDITOR';
export const GET_SAVED_GESTURES_REQUESTED = 'GET_SAVED_GESTURES_REQUESTED';
export const GET_SAVED_GESTURES_DONE = 'GET_SAVED_GESTURES_DONE';
export const DELETE_SAVED_GESTURES_REQUESTED = 'DELETE_SAVED_GESTURES_REQUESTED';
export const DELETE_SAVED_GESTURES_DONE = 'DELETE_SAVED_GESTURES_DONE';
export const SET_LOADED_GESTURE = 'SET_LOADED_GESTURE';
export const REMOVE_LOADED_GESTURE = 'REMOVE_LOADED_GESTURE';
export const SHOW_GESTURE_ACTION = 'SHOW_GESTURE_ACTION';
export const HIDE_GESTURE_ACTION = 'HIDE_GESTURE_ACTION';
export const SELECT_TICK_ELEMENT = 'SELECT_TICK_ELEMENT';
export const UNSELECT_TICK_ELEMENT = 'UNSELECT_TICK_ELEMENT';
export const SET_GESTURE_TAP_COORDS_MODE = 'SET_GESTURE_TAP_COORDS_MODE';
export const CLEAR_TAP_COORDINATES = 'CLEAR_TAP_COORDINATES';

export const TOGGLE_SHOW_ATTRIBUTES = 'TOGGLE_SHOW_ATTRIBUTES';
export const SET_REFRESHING_STATE = 'SET_REFRESHING_STATE';

export const SET_AUTO_SESSION_RESTART = 'SET_AUTO_SESSION_RESTART';

const KEEP_ALIVE_PING_INTERVAL = 20 * 1000;
const NO_NEW_COMMAND_LIMIT = 24 * 60 * 60 * 1000; // Set timeout to 24 hours
let nextWindowHandleRequestId = 0;

type ThunkParams = Parameters<AppThunk>;
type Dispatch = ThunkParams[0];
type GetState = ThunkParams[1];

/** Parameters of a client method call */
export type ClientMethodParams = InspectorRunParams & {autoSessionRestart?: boolean; skipWindowHandleRefresh?: boolean};

/** Result of a client method call: whichever of these fields the called method returns */
export type ClientMethodResult = Partial<ExecuteMethodResult & FetchElementResult & FetchElementsResult> & {
  elementId?: string;
};

/**
 * Unwraps the result of `callClientMethod`, which is `undefined` if the call failed
 * (the error is already shown to the user). Throws in that case, so that the callers stop.
 */
function requireResult(result: ClientMethodResult | undefined): ClientMethodResult {
  if (!result) {
    throw new Error('The client method call failed');
  }
  return result;
}

// Sets the selected element in the source tree/state based on its path, and
// calculates the locator strategies that can later be used to look it up via Appium.
// Shared by selectElement and tapElement.
// Returns the computed strategy map.
function prepareElementSelection(path: string, dispatch: Dispatch, getState: GetState): SuggestedLocatorList {
  const {sourceJSON, sourceXML, expandedPaths, currentContext, featureCaps} = getState().inspector;
  const isNative = currentContext === NATIVE_APP;
  // Set the selected element in the source tree
  const selectedElement = findJSONElementByPath(path, sourceJSON as SourceNode);
  dispatch({type: SELECT_ELEMENT, selectedElement});

  // Expand all of this element's ancestors so that it's visible in the source tree
  // Make a copy of the array to avoid state mutation
  const copiedExpandedPaths = [...expandedPaths];
  let pathArr = path.split('.').slice(0, path.length - 1);
  while (pathArr.length > 1) {
    pathArr.splice(pathArr.length - 1);
    let ancestorPath = pathArr.join('.');
    if (!copiedExpandedPaths.includes(ancestorPath)) {
      copiedExpandedPaths.push(ancestorPath);
    }
  }
  dispatch({type: SET_EXPANDED_PATHS, paths: copiedExpandedPaths});

  // Calculate the recommended locator strategies
  const strategyMap = getSuggestedLocators(
    selectedElement,
    sourceXML as string,
    isNative,
    featureCaps.automationName as string,
  );
  dispatch({type: SET_OPTIMAL_LOCATORS, strategyMap});

  return strategyMap;
}

// Calls Appium's findElement for each candidate strategy/selector until one succeeds,
// caches the resulting elementId, and returns it (or null if none of them worked).
// Shared by selectElement (debounced below) and tapElement (called immediately).
async function resolveElementId(
  strategyMap: SuggestedLocatorList,
  dispatch: Dispatch,
  getState: GetState,
  path: string,
): Promise<string | null> {
  for (let [strategy, selector] of strategyMap) {
    // Get the information about the element
    const action = callClientMethod({
      strategy,
      selector,
    });
    let {elementId} = requireResult(await action(dispatch, getState));

    // Set the elementId for the selected element
    // (check first that the selectedElementPath didn't change, to avoid race conditions)
    if (elementId && getState().inspector.selectedElementPath === path) {
      dispatch({type: SET_SELECTED_ELEMENT_ID, elementId});
      return elementId;
    }
  }

  dispatch({type: SET_INTERACTIONS_NOT_AVAILABLE});
  return null;
}

// A debounced wrapper around resolveElementId, used while browsing/selecting elements
// one at a time (Element Mode), so that quickly selecting several elements in a row
// doesn't trigger a redundant Appium findElement call for each one.
const debouncedResolveElementId = debounce(resolveElementId, 1000);

export function selectElement(path: string): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    const strategyMap = prepareElementSelection(path, dispatch, getState);

    // Debounce find element so that if another element is selected shortly after, cancel the previous search
    await debouncedResolveElementId(strategyMap, dispatch, getState, path);
  };
}

export function unselectElement(): AppThunk {
  return (dispatch) => {
    dispatch({type: UNSELECT_ELEMENT});
  };
}

// Selects the element at the given source path and immediately taps it (elementClick),
// in a single action. Used by the 'Tap By Element' screenshot interaction mode, where
// every click is a deliberate one-shot action rather than a browsing/hover selection,
// so (unlike selectElement) this resolves the element right away instead of debouncing.
export function tapElement(path: string): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    const strategyMap = prepareElementSelection(path, dispatch, getState);

    // Cancel any pending debounced resolution left over from Element Mode, so it can't
    // race with (and overwrite the result of) this immediate resolution.
    debouncedResolveElementId.cancel();
    const elementId = await resolveElementId(strategyMap, dispatch, getState, path);
    if (elementId) {
      const tapAction = applyClientMethod({methodName: 'elementClick', elementId});
      await tapAction(dispatch, getState);
    }
  };
}

export function selectCentroid(path: string): AppThunk {
  return (dispatch) => {
    dispatch({type: SELECT_CENTROID, path});
  };
}

export function unselectCentroid(): AppThunk {
  return (dispatch) => {
    dispatch({type: UNSELECT_CENTROID});
  };
}

/**
 * Requests a method call on appium
 */
export function applyClientMethod<T = unknown>(params: ClientMethodParams): AppThunk<Promise<T>> {
  return async (dispatch, getState) => {
    const isRecording =
      params.methodName !== 'deleteSession' &&
      params.methodName !== 'getPageSource' &&
      params.methodName !== 'gesture' &&
      getState().inspector.isRecording;
    dispatch({type: METHOD_CALL_REQUESTED});
    const callAction = callClientMethod(params);
    const {
      contexts,
      contextsError,
      commandRes,
      currentContext,
      currentContextError,
      source,
      screenshot,
      windowSize,
      sourceError,
      screenshotError,
      windowSizeError,
      variableName,
      variableIndex,
      strategy,
      selector,
    } = requireResult(await callAction(dispatch, getState));

    // TODO: Implement recorder code for gestures
    if (isRecording) {
      // Add 'findAndAssign' line of code. Don't do it for arrays though. Arrays already have 'find' expression
      if (strategy && selector && !variableIndex && variableIndex !== 0) {
        const findAction = findAndAssign(strategy, selector, variableName as string, false);
        findAction(dispatch, getState);
      }

      // now record the actual action
      let args: unknown[] = [variableName, variableIndex];
      args = args.concat(params.args || []);
      dispatch({type: RECORD_ACTION, action: params.methodName, params: args});
    }
    // If updating settings, store the updated values
    if (params.methodName === COMMAND_UPDATE_SETTINGS) {
      const storeSettingsAction = storeSessionSettings((params.args as unknown[])[0] as Record<string, unknown>);
      await storeSettingsAction(dispatch, getState);
    }
    dispatch({type: METHOD_CALL_DONE});

    if (source) {
      dispatch({
        type: SET_SOURCE_AND_SCREENSHOT,
        contexts,
        currentContext,
        sourceJSON: xmlToJSON(source),
        sourceXML: source,
        screenshot,
        windowSize,
        contextsError,
        currentContextError,
        sourceError,
        screenshotError,
        windowSizeError,
      });
    }
    window.dispatchEvent(new Event('resize'));
    return commandRes as T;
  };
}

export function restartSession(
  error: ErrorLike & {name?: string},
  params: ClientMethodParams,
): AppThunk<Promise<ClientMethodResult | undefined>> {
  return async (dispatch, getState) => {
    if (error?.name !== UNKNOWN_ERROR) {
      showError(error, {methodName: params.methodName, secs: 10});
      dispatch({type: METHOD_CALL_DONE});
      return {}; // an empty result, so that the callers continue
    }
    showError(error, {methodName: params.methodName, secs: 3});
    notification.info({
      title: i18n.t('RestartSessionMessage'),
      duration: 3,
    });
    const quitSes = quitSession();
    const newSes = newSession(getState().builder.caps);
    const getPageSrc = applyClientMethod({methodName: 'getPageSource'});
    const storeSessionSet = storeSessionSettings();
    const getSavedClientFrame = getSavedClientFramework();
    const runKeepAliveLp = runKeepAliveLoop();
    const setSesTime = setSessionTime(Date.now());

    await quitSes(dispatch, getState);
    await newSes(dispatch, getState);
    await getPageSrc(dispatch, getState);
    await storeSessionSet(dispatch, getState);
    await getSavedClientFrame(dispatch, getState);
    runKeepAliveLp(dispatch, getState);
    setSesTime(dispatch, getState);
    dispatch({type: SET_AUTO_SESSION_RESTART, autoSessionRestart: true});
    dispatch({type: METHOD_CALL_DONE});
  };
}

export function addAssignedVarCache(varName: string): AppThunk {
  return (dispatch) => {
    dispatch({type: ADD_ASSIGNED_VAR_CACHE, varName});
  };
}

export function setExpandedPaths(paths: string[]): AppThunk {
  return (dispatch) => {
    dispatch({type: SET_EXPANDED_PATHS, paths});
  };
}

interface QuitSessionOptions {
  reason?: string;
  manualQuit?: boolean;
  detachOnly?: boolean;
}

/**
 * Quit the session and go back to the new session window
 */
export function quitSession({reason, manualQuit = true, detachOnly = false}: QuitSessionOptions = {}): AppThunk<
  Promise<void>
> {
  return async (dispatch, getState) => {
    const killAction = killKeepAliveLoop();
    killAction(dispatch, getState);
    if (!detachOnly) {
      const applyAction = applyClientMethod({methodName: 'deleteSession'});
      await applyAction(dispatch, getState);
    }
    dispatch({type: QUIT_SESSION_DONE});
    InspectorDriver.clearInstance(); // clear the 'cached' driver instance
    if (!manualQuit) {
      showError(new Error(reason || i18n.t('Session has been terminated')), {secs: 0});
    }
  };
}

export function startRecording(): AppThunk {
  return (dispatch) => {
    dispatch({type: START_RECORDING});
  };
}

export function pauseRecording(): AppThunk {
  return (dispatch) => {
    dispatch({type: PAUSE_RECORDING});
  };
}

export function clearRecording(): AppThunk {
  return (dispatch) => {
    dispatch({type: CLEAR_RECORDING});
    dispatch({type: CLEAR_ASSIGNED_VAR_CACHE}); // Get rid of the variable cache
  };
}

export function getSavedClientFramework(): AppThunk<Promise<void>> {
  return async (dispatch) => {
    let framework = await getSetting(SAVED_CLIENT_FRAMEWORK);
    dispatch({type: SET_CLIENT_FRAMEWORK, framework});
  };
}

export function setClientFramework(framework: ClientFramework): AppThunk<Promise<void>> {
  return async (dispatch) => {
    if (!CLIENT_FRAMEWORK_MAP[framework]) {
      throw new Error(i18n.t('frameworkNotSupported', {framework}));
    }
    await setSetting(SAVED_CLIENT_FRAMEWORK, framework);
    dispatch({type: SET_CLIENT_FRAMEWORK, framework});
  };
}

export function recordAction(action: string, params: unknown[]): AppThunk {
  return (dispatch) => {
    dispatch({type: RECORD_ACTION, action, params});
  };
}

export function toggleShowBoilerplate(): AppThunk {
  return (dispatch, getState) => {
    const show = !getState().inspector.showBoilerplate;
    dispatch({type: SET_SHOW_BOILERPLATE, show});
  };
}

interface SessionDetails {
  serverDetails: ServerDetails;
  driver: WDSessionDriver;
  sessionCaps: SessionCapabilities;
  appMode: AppMode;
  isUsingMjpegMode: boolean;
}

export function setSessionDetails({
  serverDetails,
  driver,
  sessionCaps,
  appMode,
  isUsingMjpegMode,
}: SessionDetails): AppThunk {
  return (dispatch) => {
    // Extract several capabilities from the finalised set of caps
    // that may be relevant for enabling specific Inspector features
    const featureCaps: FeatureCaps = {};
    for (const stringCapName of ['automationName', 'browserName', 'platformName'] as const) {
      featureCaps[stringCapName] = driver.capabilities[stringCapName]?.toLowerCase();
    }
    // Convert platformVersion to a float - even if it is in a semver-style format, where conversion
    // will only retain the first major & minor versions, this is sufficient for feature-gating
    featureCaps.platformVersion =
      parseFloat((driver.capabilities as {platformVersion?: string}).platformVersion as string) || undefined;

    dispatch({
      type: SET_SESSION_DETAILS,
      serverDetails,
      driver,
      sessionCaps,
      featureCaps,
      appMode,
      isUsingMjpegMode,
    });
  };
}

export function storeSessionSettings(
  updatedSessionSettings: Record<string, unknown> | null = null,
): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    let sessionSettings = updatedSessionSettings;
    if (sessionSettings === null) {
      const action = applyClientMethod<Record<string, unknown>>({
        methodName: 'getSettings',
        skipRefresh: true,
      });
      sessionSettings = await action(dispatch, getState);
    }
    dispatch({type: STORE_SESSION_SETTINGS, sessionSettings});
  };
}

export function showLocatorSearchModal(): AppThunk {
  return (dispatch) => {
    dispatch({type: SHOW_LOCATOR_SEARCH_MODAL});
  };
}

export function hideLocatorSearchModal(): AppThunk {
  return (dispatch) => {
    dispatch({type: HIDE_LOCATOR_SEARCH_MODAL});
  };
}

export function setLocatorSearchValue(locatorSearchValue: string): AppThunk {
  return (dispatch) => {
    dispatch({type: SET_LOCATOR_SEARCH_VALUE, locatorSearchValue});
  };
}

export function setLocatorSearchStrategy(locatorSearchStrategy: LocatorStrategy): AppThunk {
  return (dispatch) => {
    dispatch({type: SET_LOCATOR_SEARCH_STRATEGY, locatorSearchStrategy});
  };
}

export function setContext(context: string): AppThunk {
  return (dispatch) => {
    dispatch({type: SET_CONTEXT, context});
  };
}

export function searchForElement(strategy: LocatorStrategy, selector: string): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    const isRecording = getState().inspector.isRecording;
    dispatch({type: SEARCHING_FOR_ELEMENTS});
    try {
      const callAction = callClientMethod({strategy, selector, fetchArray: true});
      const {elements, variableName, executionTime} = requireResult(await callAction(dispatch, getState));
      if (isRecording) {
        const findAction = findAndAssign(strategy, selector, variableName as string, true);
        findAction(dispatch, getState);
      }
      const elementIds = (elements as CachedElement[]).map((el) => el.id);
      dispatch({type: SEARCHING_FOR_ELEMENTS_COMPLETED, elements: elementIds, executionTime});
    } catch (error) {
      dispatch({type: SEARCHING_FOR_ELEMENTS_COMPLETED});
      showError(error, {methodName: 10});
    }
  };
}

/**
 * Get all the find element times based on the find data source
 */
export function getFindElementsTimes(findDataSource: Omit<FindElementTime, 'time'>[]): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    dispatch({type: GET_FIND_ELEMENTS_TIMES});
    try {
      const findElementsExecutionTimes: FindElementTime[] = [];
      for (const element of findDataSource) {
        const {find, key, selector} = element;
        const action = callClientMethod({strategy: key, selector});
        const {executionTime} = requireResult(await action(dispatch, getState));
        findElementsExecutionTimes.push({find, key, selector, time: executionTime as number});
      }

      dispatch({
        type: GET_FIND_ELEMENTS_TIMES_COMPLETED,
        findElementsExecutionTimes: [...findElementsExecutionTimes].sort((a, b) => a.time - b.time),
      });
    } catch (error) {
      dispatch({type: GET_FIND_ELEMENTS_TIMES_COMPLETED});
      showError(error, {methodName: 10});
    }
  };
}

export function findAndAssign(strategy: string, selector: string, variableName: string, isArray: boolean): AppThunk {
  return (dispatch, getState) => {
    const {assignedVarCache} = getState().inspector;

    // If this call to 'findAndAssign' for this variable wasn't done already, do it now
    if (!assignedVarCache[variableName]) {
      dispatch({
        type: RECORD_ACTION,
        action: 'findAndAssign',
        params: [strategy, selector, variableName, isArray],
      });
      dispatch({type: ADD_ASSIGNED_VAR_CACHE, varName: variableName});
    }
  };
}

export function selectLocatedElement(elementId: string | null): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    dispatch({type: SELECT_LOCATED_ELEMENT, elementId});
    dispatch({type: CLEAR_SEARCHED_FOR_ELEMENT_BOUNDS});
    if (elementId) {
      try {
        const action = callClientMethod({
          elementId,
          methodName: 'getElementRect',
          skipRefresh: true,
        });
        const commandRes = requireResult(await action(dispatch, getState)).commandRes as WindowSize;
        dispatch({
          type: SET_SEARCHED_FOR_ELEMENT_BOUNDS,
          location: {x: commandRes.x, y: commandRes.y},
          size: {width: commandRes.width, height: commandRes.height},
        });
      } catch {}
    }
  };
}

/**
 * Given an element ID found through search, and its bounds,
 * attempt to find and select this element in the source tree
 */
export function findLocatedElementInSource(
  sourceJSON: SourceNode,
  sourceXML: string,
  bounds: ElementBounds | null,
  id: string,
): AppThunk<Promise<void>> {
  const UPPER_FILTER_LIMIT = 10;

  // Parse the source tree and find all nodes whose bounds match the expected bounds
  // Return the path of each node
  function findPathsMatchingBounds() {
    if (!bounds || !sourceJSON.children?.[0]?.attributes) {
      return null;
    }
    if (sourceJSON.children[0].attributes.bounds) {
      const [endX, endY] = [bounds.location.x + bounds.size.width, bounds.location.y + bounds.size.height];
      const coords = `[${bounds.location.x},${bounds.location.y}][${endX},${endY}]`;
      return findPathsFromCoords(sourceJSON.children, coords);
    } else if (sourceJSON.children[0].attributes.x) {
      const combinedBounds = {
        x: String(bounds.location.x),
        y: String(bounds.location.y),
        height: String(bounds.size.height),
        width: String(bounds.size.width),
      };
      return findPathsFromBounds(sourceJSON.children, combinedBounds);
    }
    return null;
  }

  // Recursive function for parsing source tree when elements have 'bounds' property
  function findPathsFromCoords(trees: SourceNode[], coords: string): string[] {
    const collectedPaths: string[] = [];
    for (const tree of trees) {
      if (tree.attributes.bounds === coords) {
        collectedPaths.push(tree.path);
      }
      if (tree.children.length) {
        collectedPaths.push(...findPathsFromCoords(tree.children, coords));
      }
    }
    return collectedPaths;
  }

  // Recursive function for parsing source tree when elements have 'x/y/height/width' properties
  function findPathsFromBounds(trees: SourceNode[], bounds: Record<string, string>): string[] {
    const collectedPaths: string[] = [];
    for (const tree of trees) {
      if (
        tree.attributes.x === bounds.x &&
        tree.attributes.y === bounds.y &&
        tree.attributes.height === bounds.height &&
        tree.attributes.width === bounds.width
      ) {
        collectedPaths.push(tree.path);
      }
      if (tree.children.length) {
        collectedPaths.push(...findPathsFromBounds(tree.children, bounds));
      }
    }
    return collectedPaths;
  }

  // If findPathsMatchingBounds found multiple items,
  // use Appium findElement to filter further by element ID
  async function filterFoundPaths(
    foundPaths: string[] | null,
    dispatch: Dispatch,
    getState: GetState,
  ): Promise<string | null> {
    if (!foundPaths) {
      return null;
    }
    if (foundPaths.length === 1) {
      return foundPaths[0];
    } else if (foundPaths.length !== 0 && foundPaths.length <= UPPER_FILTER_LIMIT) {
      return await findElementWithMatchingId(foundPaths, dispatch, getState);
    }
    return null;
  }

  // For each provided path, get its xpath and call Appium findElement
  // Return the path of the element whose ID matches the expected ID
  async function findElementWithMatchingId(
    foundPaths: string[],
    dispatch: Dispatch,
    getState: GetState,
  ): Promise<string | null> {
    const sourceDoc = xmlToDOM(sourceXML);
    for (const path of foundPaths) {
      const domNode = findDOMNodeByPath(path, sourceDoc);
      const xpath = getOptimalXPath(sourceDoc, domNode as NonNullable<typeof domNode>);
      const action = callClientMethod({strategy: 'xpath', selector: xpath as string});
      const {el} = requireResult(await action(dispatch, getState));
      if (el && el.elementId === id) {
        return path;
      }
    }
    return null;
  }

  return async (dispatch, getState) => {
    dispatch({type: FINDING_ELEMENT_IN_SOURCE});
    try {
      const foundPaths = findPathsMatchingBounds();
      const foundPath = await filterFoundPaths(foundPaths, dispatch, getState);
      if (foundPath) {
        const action = selectElement(foundPath);
        await action(dispatch, getState);
      } else {
        showError(new Error(i18n.t('findingElementInSourceFailed')), {secs: 8});
      }
    } finally {
      // Also reached if a client method call fails, otherwise the search results stay blocked
      dispatch({type: FINDING_ELEMENT_IN_SOURCE_COMPLETED});
    }
  };
}

export function clearSearchResults(): AppThunk {
  return (dispatch) => {
    dispatch({type: CLEAR_SEARCH_RESULTS});
    dispatch({type: CLEAR_SEARCHED_FOR_ELEMENT_BOUNDS});
  };
}

export function setMjpegState(targetMjpegState: boolean): AppThunk {
  return (dispatch) => {
    dispatch({type: SET_MJPEG_STATE, targetMjpegState});
  };
}

export function selectScreenshotInteractionMode(screenshotInteractionMode: ScreenshotInteractionMode): AppThunk {
  return (dispatch) => {
    dispatch({type: SET_SCREENSHOT_INTERACTION_MODE, screenshotInteractionMode});
  };
}

export function setRefreshingState(refreshStates: {source: boolean}): AppThunk {
  return (dispatch) => {
    dispatch({type: SET_REFRESHING_STATE, refreshStates});
  };
}

export function selectAppMode(mode: AppMode): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    const {appMode} = getState().inspector;
    dispatch({type: SET_APP_MODE, mode});
    // if we're transitioning to hybrid mode, do a pre-emptive search for contexts
    if (appMode !== mode && mode === APP_MODE.WEB_HYBRID) {
      const action = applyClientMethod({methodName: 'getPageSource'});
      await action(dispatch, getState);
    }
    if (appMode !== mode && mode === APP_MODE.NATIVE) {
      const action = applyClientMethod({methodName: 'switchAppiumContext', args: [NATIVE_APP]});
      await action(dispatch, getState);
    }
  };
}

export function toggleShowCentroids(): AppThunk {
  return (dispatch, getState) => {
    const {showCentroids} = getState().inspector;
    const show = !showCentroids;
    dispatch({type: SET_SHOW_CENTROIDS, show});
  };
}

export function getActiveAppId(automationName: string): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    try {
      if (automationName === DRIVERS.XCUITEST) {
        // mobile:activeAppInfo exists since XCUITest 2.126.0 (pre-Appium 2)
        const action = applyClientMethod<{bundleId: string}>({
          methodName: COMMAND_EXECUTE_SCRIPT,
          args: ['mobile:activeAppInfo', []],
          skipRefresh: true,
        });
        const {bundleId} = await action(dispatch, getState);
        dispatch({type: SET_APP_ID, appId: bundleId});
      }
      if (([DRIVERS.UIAUTOMATOR2, DRIVERS.ESPRESSO] as string[]).includes(automationName)) {
        // mobile:getCurrentPackage exists since UiA2 2.20 / Espresso 2.23 (Appium 2)
        const action = applyClientMethod<string>({
          methodName: COMMAND_EXECUTE_SCRIPT,
          args: ['mobile:getCurrentPackage', []],
          skipRefresh: true,
        });
        const appPackage = await action(dispatch, getState);
        dispatch({type: SET_APP_ID, appId: appPackage});
      }
    } catch (err) {
      log.error(`Could not Retrieve Active App ID: ${err}`);
    }
  };
}

export function getServerStatus(): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    const status = applyClientMethod<{build: StringRecord<unknown>}>({methodName: 'status', skipRefresh: true});
    const {build} = await status(dispatch, getState);
    dispatch({type: SET_SERVER_STATUS, status: build});
  };
}

export function getFlatSessionCaps(): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    try {
      const action = applyClientMethod<{capabilities: SessionCapabilities}>({
        methodName: 'getAppiumSessionCapabilities',
        skipRefresh: true,
      });
      const getCapsResponse = await action(dispatch, getState);
      const flatSessionCaps = getCapsResponse.capabilities;
      dispatch({type: SET_FLAT_SESSION_CAPS, flatSessionCaps});
    } catch {
      // No longer supported since Appium 4
      const action = applyClientMethod<SessionCapabilities>({methodName: 'getSession', skipRefresh: true});
      const flatSessionCaps = await action(dispatch, getState);
      dispatch({type: SET_FLAT_SESSION_CAPS, flatSessionCaps});
    }
  };
}

// Start the session timer once session starts
export function setSessionTime(time: number): AppThunk {
  return (dispatch) => {
    dispatch({type: SET_SESSION_TIME, sessionStartTime: time});
  };
}

export function setCoordStart(coordStartX: number, coordStartY: number): AppThunk {
  return (dispatch) => {
    dispatch({type: SET_COORD_START, coordStartX, coordStartY});
  };
}

export function setCoordEnd(coordEndX: number, coordEndY: number): AppThunk {
  return (dispatch) => {
    dispatch({type: SET_COORD_END, coordEndX, coordEndY});
  };
}

export function clearCoordAction(): AppThunk {
  return (dispatch) => {
    dispatch({type: CLEAR_COORD_ACTION});
  };
}

export function selectInspectorTab(interaction: InspectorTab): AppThunk {
  return (dispatch) => {
    dispatch({type: SELECT_INSPECTOR_TAB, interaction});
  };
}

export function getSupportedSessionMethods(): AppThunk<Promise<{commands: unknown; executeMethods: unknown}>> {
  return async (dispatch, getState) => {
    async function safelyCallCommand(methodName: string): Promise<unknown> {
      try {
        const action = executeDriverCommand({methodName});
        const {commandRes} = (await action(dispatch, getState)) as ExecuteMethodResult;
        return commandRes;
      } catch {
        return [];
      }
    }

    const [commands, executeMethods] = await Promise.all([
      safelyCallCommand('getAppiumCommands'),
      safelyCallCommand('getAppiumExtensions'),
    ]);
    return {commands, executeMethods};
  };
}

export function setUserWaitTimeout(userWaitTimeout: ReturnType<typeof setTimeout> | null): AppThunk {
  return (dispatch) => {
    dispatch({type: SET_USER_WAIT_TIMEOUT, userWaitTimeout});
  };
}

/**
 * Ping server every 30 seconds to prevent `newCommandTimeout` from killing session
 */
export function runKeepAliveLoop(): AppThunk {
  return (dispatch, getState) => {
    dispatch({type: SET_LAST_ACTIVE_MOMENT, lastActiveMoment: Date.now()});
    const {driver} = getState().inspector;

    const keepAliveInterval = setInterval(async () => {
      const {lastActiveMoment, showKeepAlivePrompt} = getState().inspector;
      log.info('Pinging Appium server to keep session active');
      try {
        await driver?.getTimeouts(); // Pings the Appium server to keep it alive
      } catch {}
      const now = Date.now();

      // If the new command limit has been surpassed, prompt user if they want to keep session going
      if (now - (lastActiveMoment ?? 0) > NO_NEW_COMMAND_LIMIT && !showKeepAlivePrompt) {
        dispatch({type: PROMPT_KEEP_ALIVE});
      }
    }, KEEP_ALIVE_PING_INTERVAL);
    dispatch({type: SET_KEEP_ALIVE_INTERVAL, keepAliveInterval});
  };
}

/**
 * Get rid of the intervals to keep the session alive
 */
export function killKeepAliveLoop(): AppThunk {
  return (dispatch, getState) => {
    const {keepAliveInterval} = getState().inspector;
    clearInterval(keepAliveInterval ?? undefined);
    dispatch({type: SET_KEEP_ALIVE_INTERVAL, keepAliveInterval: null});
  };
}

/**
 * Reset the new command clock and kill the wait for user timeout
 */
export function keepSessionAlive(): AppThunk {
  return (dispatch, getState) => {
    const {userWaitTimeout} = getState().inspector;
    dispatch({type: HIDE_PROMPT_KEEP_ALIVE});
    dispatch({type: SET_LAST_ACTIVE_MOMENT, lastActiveMoment: +new Date()});
    if (userWaitTimeout) {
      clearTimeout(userWaitTimeout);
      dispatch({type: SET_USER_WAIT_TIMEOUT, userWaitTimeout: null});
    }
  };
}

/**
 * Calls a client method. Resolves `undefined` if the call failed and the session was not restarted.
 */
export function callClientMethod(params: ClientMethodParams): AppThunk<Promise<ClientMethodResult | undefined>> {
  return async (dispatch, getState) => {
    const {driver, appMode, isUsingMjpegMode, isSourceRefreshOn, autoSessionRestart, currentContext} =
      getState().inspector;
    params.appMode = appMode;
    params.autoSessionRestart = autoSessionRestart;
    params.preferSourceFirst = await getSetting(PREFER_SOURCE_FIRST);

    // don't retrieve screenshot if we're already using the mjpeg stream
    if (isUsingMjpegMode) {
      params.skipScreenshot = true;
    }

    if (!isSourceRefreshOn) {
      params.skipRefresh = true;
    }

    log.info(`Calling client method with params:`);
    log.info(params);
    try {
      const action = keepSessionAlive();
      action(dispatch, getState);
      const inspectorDriver = InspectorDriver.instance(driver as WDSessionDriver);
      const {windowHandlePicker} = getState().inspector;
      const includeWindowHandles =
        !params.skipRefresh &&
        !params.skipWindowHandleRefresh &&
        !!windowHandlePicker &&
        !(windowHandlePicker.windows?.unsupported && windowHandlePicker.context === currentContext);
      const requestId = includeWindowHandles ? ++nextWindowHandleRequestId : undefined;
      const res = (await inspectorDriver.run({...params, includeWindowHandles})) as ClientMethodResult;
      if (res.windowHandleUpdate && windowHandlePicker && requestId !== undefined) {
        void storeWindowHandles(
          dispatch,
          res.windowHandleUpdate,
          windowHandlePicker.id,
          requestId,
          res.currentContext || currentContext,
        );
      }
      res.elementId = res.id;
      return res;
    } catch (error) {
      log.error(error);
      if (getState().inspector.autoSessionRestart) {
        const restartSes = restartSession(error, params);
        return await restartSes(dispatch, getState);
      }
      showError(error, {methodName: params.methodName, secs: 10});
      dispatch({type: METHOD_CALL_DONE});
      return undefined;
    }
  };
}

// Simple alternative to callClientMethod, for when we only want to
// run the command without any side-effects
export function executeDriverCommand(params: InspectorRunParams): AppThunk<Promise<InspectorRunResult>> {
  return async (_dispatch, getState) => {
    const {driver} = getState().inspector;
    params.skipRefresh = true;
    log.info(`Calling client method with params:`);
    log.info(params);
    const inspectorDriver = InspectorDriver.instance(driver as WDSessionDriver);
    return await inspectorDriver.run(params);
  };
}

async function storeWindowHandles(
  dispatch: Dispatch,
  update: Promise<WindowHandles>,
  pickerId: number,
  requestId: number,
  context?: string,
) {
  const windows = await update;
  dispatch({type: SET_WINDOW_HANDLES, pickerId, requestId, windows, context});
}

function loadWindowHandles(): AppThunk<Promise<void> | undefined> {
  return (dispatch, getState) => {
    const {driver, windowHandlePicker, currentContext} = getState().inspector;
    if (driver && windowHandlePicker) {
      const requestId = ++nextWindowHandleRequestId;
      const update = InspectorDriver.instance(driver as WDSessionDriver).getWindowHandlesUpdate();
      return storeWindowHandles(dispatch, update, windowHandlePicker.id, requestId, currentContext);
    }
  };
}

export function toggleWindowHandlePicker(): AppThunk<Promise<void> | undefined> {
  return (dispatch, getState) => {
    const picker = getState().inspector.windowHandlePicker ? null : {id: ++nextWindowHandleRequestId};
    dispatch({type: SET_WINDOW_HANDLE_PICKER, picker});
    if (picker) {
      return dispatch(loadWindowHandles());
    }
  };
}

export function switchWebDriverWindow(handle: string): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    const {driver} = getState().inspector;
    try {
      await dispatch(applyClientMethod({methodName: 'switchToWindow', args: [handle], skipWindowHandleRefresh: true}));
    } catch {
      // The normal command path already reported the driver error.
    } finally {
      if (getState().inspector.driver === driver) {
        void dispatch(loadWindowHandles());
      }
    }
  };
}

export function setAwaitingMjpegStream(isAwaiting: boolean): AppThunk {
  return (dispatch) => {
    dispatch({type: SET_AWAITING_MJPEG_STREAM, isAwaiting});
  };
}

export function importGestureFiles(fileList: File[]): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    dispatch({type: GESTURE_UPLOAD_REQUESTED});
    const gestures = await readTextFromUploadedFiles(fileList);
    const invalidGestureFiles: string[] = [];
    const parsedGestures: Gesture[] = [];
    for (const gesture of gestures) {
      // Some error occurred while reading the uploaded file
      if (gesture.error || gesture.content === undefined) {
        invalidGestureFiles.push(gesture.fileName);
        continue;
      }
      const gestureJSON = parseAndValidateGestureFileString(gesture.content);
      if (!gestureJSON) {
        invalidGestureFiles.push(gesture.fileName);
        continue;
      }
      parsedGestures.push(gestureJSON);
    }

    for (const parsedGesture of parsedGestures) {
      await saveGesture(parsedGesture)(dispatch, getState);
    }
    dispatch({type: GESTURE_UPLOAD_DONE});

    if (!isEmpty(invalidGestureFiles)) {
      notification.error({
        title: i18n.t('unableToImportGestureFiles', {fileNames: invalidGestureFiles.join(', ')}),
        duration: 0,
      });
    }
  };
}

export function exportSavedGesture(gestureJSON: SavedGesture): AppThunk<Promise<void>> {
  return async () => {
    const cleanedName = `gesture-${gestureJSON.name}`;
    const gestureToExport = omit(gestureJSON, ['id', 'date']);
    const href = `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify(gestureToExport, null, 2))}`;
    const escapedName = sanitize(cleanedName, {replacement: '_'});
    const fileName = `${escapedName}.json`;
    downloadFile(href, fileName);
  };
}

export function saveGesture(gesture: Gesture & {id?: string; date?: number}): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    const savedGestures = (await getSetting(SET_SAVED_GESTURES)) || [];

    if (gesture.id) {
      // Editing an already saved gesture
      for (const savedGesture of savedGestures) {
        if (savedGesture.id === gesture.id) {
          savedGesture.name = gesture.name;
          savedGesture.description = gesture.description;
          savedGesture.actions = gesture.actions;
        }
      }
    } else {
      // Adding a new gesture
      gesture.id = getRandomId();
      gesture.date = Date.now();
      savedGestures.push(gesture as SavedGesture);
    }

    await setSetting(SET_SAVED_GESTURES, savedGestures);
    const action = getSavedGestures();
    await action(dispatch, getState);
  };
}

export function getSavedGestures(): AppThunk<Promise<void>> {
  return async (dispatch) => {
    dispatch({type: GET_SAVED_GESTURES_REQUESTED});
    const savedGestures = await getSetting(SET_SAVED_GESTURES);
    dispatch({type: GET_SAVED_GESTURES_DONE, savedGestures});
  };
}

export function deleteSavedGesture(id: string): AppThunk<Promise<void>> {
  return async (dispatch) => {
    dispatch({type: DELETE_SAVED_GESTURES_REQUESTED, deleteGesture: id});
    const gestures = await getSetting(SET_SAVED_GESTURES);
    const newGestures = gestures.filter((gesture) => gesture.id !== id);
    await setSetting(SET_SAVED_GESTURES, newGestures);
    dispatch({type: DELETE_SAVED_GESTURES_DONE});
    dispatch({type: GET_SAVED_GESTURES_DONE, savedGestures: newGestures});
  };
}

export function showGestureEditor(): AppThunk {
  return (dispatch) => {
    dispatch({type: SHOW_GESTURE_EDITOR});
    dispatch({type: SET_SCREENSHOT_INTERACTION_MODE, screenshotInteractionMode: 'gesture'});
  };
}

export function hideGestureEditor(): AppThunk {
  return (dispatch) => {
    dispatch({type: HIDE_GESTURE_EDITOR});
    dispatch({type: SET_SCREENSHOT_INTERACTION_MODE, screenshotInteractionMode: 'select'});
  };
}

export function setLoadedGesture(loadedGesture: Gesture): AppThunk {
  return (dispatch) => {
    dispatch({type: SET_LOADED_GESTURE, loadedGesture});
  };
}

export function removeLoadedGesture(): AppThunk {
  return (dispatch) => {
    dispatch({type: REMOVE_LOADED_GESTURE});
  };
}

export function displayGesture(showGesture: Gesture): AppThunk {
  return (dispatch) => {
    dispatch({type: SHOW_GESTURE_ACTION, showGesture});
  };
}

export function removeGestureDisplay(): AppThunk {
  return (dispatch) => {
    dispatch({type: HIDE_GESTURE_ACTION});
  };
}

export function selectTick(tick: string): AppThunk {
  return (dispatch, getState) => {
    const {tickCoordinates} = getState().inspector;

    if (tickCoordinates) {
      dispatch({type: SET_GESTURE_TAP_COORDS_MODE, x: undefined, y: undefined});
    }

    dispatch({type: SELECT_TICK_ELEMENT, selectedTick: tick});
  };
}

export function unselectTick(): AppThunk {
  return (dispatch) => {
    dispatch({type: CLEAR_TAP_COORDINATES});
    dispatch({type: UNSELECT_TICK_ELEMENT});
  };
}

export function tapTickCoordinates(x?: number, y?: number): AppThunk {
  return (dispatch) => {
    dispatch({type: SET_GESTURE_TAP_COORDS_MODE, x, y});
  };
}

export function toggleShowAttributes(): AppThunk {
  return (dispatch) => {
    dispatch({type: TOGGLE_SHOW_ATTRIBUTES});
  };
}

export function toggleAutoSessionRestart(): AppThunk {
  return (dispatch, getState) => {
    const autoSessionRestart = !getState().inspector.autoSessionRestart;
    dispatch({type: SET_AUTO_SESSION_RESTART, autoSessionRestart});
  };
}

function parseAndValidateGestureFileString(gestureFileString: string): Gesture | null {
  const gestureJSON = parseGestureFileContents(gestureFileString);
  if (gestureJSON === null) {
    return null;
  }
  return omit(gestureJSON as Gesture & {id?: string; date?: number}, ['id', 'date']);
}
