import type {StringRecord} from '@appium/types';

import type {LocatorStrategy} from '../constants/locator-strategies.js';
import type {ScreenshotInteractionMode} from '../constants/screenshot.js';
import type {AppMode, ClientFramework, InspectorTab} from '../constants/session-inspector.js';
import type WDSessionDriver from '../lib/appium/session-driver.js';
import type {Gesture, SavedGesture} from './gesture.js';
import type {AppContext, WindowHandles, WindowSize} from './inspector-driver.js';
import type {SuggestedLocatorList} from './locator.js';
import type {SessionCapabilities, ServerUrlParts} from './session.js';
import type {EmptySource, SourceNode} from './source.js';

/** Details of the server that the current session runs on */
export interface ServerDetails {
  username?: string;
  accessKey?: string;
  headers?: Record<string, string>;
  serverUrl: string;
  serverUrlParts: ServerUrlParts;
  mjpegScreenshotUrl?: string | null;
}

/** Session capabilities that enable or disable specific Inspector features (lowercased) */
export interface FeatureCaps {
  automationName?: string;
  browserName?: string;
  platformName?: string;
  platformVersion?: number;
}

/** A recorded action, with the parameters that its code is generated from */
export interface RecordedAction {
  action: string;
  params: unknown[];
}

/** The execution time of finding an element by one of its suggested locators */
export interface FindElementTime {
  find: string;
  key: LocatorStrategy;
  selector: string;
  time: number;
}

/** The element selected in the source tree, with the locators suggested for it */
export interface SelectedElement extends SourceNode {
  strategyMap?: SuggestedLocatorList;
}

/** The bounds of the element found by a search, in the app window coordinates */
export interface ElementBounds {
  location: {x: number; y: number};
  size: {width: number; height: number};
}

/** The state of the visible window selector. The optional fields are only present after the handles are retrieved. */
export interface WindowHandlePicker {
  id: number;
  /** The ID of the request that the current handles come from */
  requestId?: number;
  /** The context that the handles were requested in */
  context?: string;
  windows?: WindowHandles;
}

/** The Redux state of the session inspector. The optional fields are only present after their action. */
export interface SessionInspectorState {
  savedGestures: SavedGesture[];
  driver: WDSessionDriver | null;
  keepAliveInterval: ReturnType<typeof setInterval> | null;
  showKeepAlivePrompt: boolean;
  userWaitTimeout: ReturnType<typeof setTimeout> | null;
  lastActiveMoment: number | null;
  expandedPaths: string[];
  isRecording: boolean;
  isSourceRefreshOn: boolean;
  showBoilerplate: boolean;
  recordedActions: RecordedAction[];
  clientFramework: ClientFramework;
  serverDetails: Partial<ServerDetails>;
  sessionCaps: SessionCapabilities;
  featureCaps: FeatureCaps;
  sessionSettings: Record<string, unknown>;
  windowHandlePicker: WindowHandlePicker | null;
  isGestureEditorVisible: boolean;
  isLocatorSearchModalVisible: boolean;
  showCentroids: boolean;
  locatorSearchStrategy: LocatorStrategy;
  locatorSearchValue: string;
  isSearchingForElements: boolean;
  /** The names of the variables that already have their 'find' code recorded */
  assignedVarCache: Record<string, boolean>;
  screenshotInteractionMode: ScreenshotInteractionMode;
  searchedForElementBounds: ElementBounds | null;
  selectedInspectorTab: InspectorTab;
  appMode: AppMode;
  findElementsExecutionTimes: FindElementTime[];
  isFindingElementsTimes: boolean;
  isFindingLocatedElementInSource: boolean;
  isAwaitingMjpegStream: boolean;
  showSourceAttrs: boolean;
  isUploadingGestureFiles: boolean;
  autoSessionRestart: boolean;
  contexts?: AppContext[];
  contextsError?: unknown;
  currentContext?: string;
  currentContextError?: unknown;
  sourceJSON?: SourceNode | EmptySource;
  sourceXML?: string;
  sourceError?: unknown;
  screenshot?: string;
  screenshotError?: unknown;
  windowSize?: WindowSize;
  windowSizeError?: unknown;
  methodCallInProgress?: boolean;
  isQuittingSession?: boolean;
  isSessionDone?: boolean;
  selectedElement?: SelectedElement;
  selectedElementPath?: string | null;
  selectedElementId?: string | null;
  selectedElementSearchInProgress?: boolean;
  elementInteractionsNotAvailable?: boolean;
  selectedCentroid?: string;
  isUsingMjpegMode?: boolean;
  /** The IDs of the elements found by the locator search, and the ID of the selected one */
  locatedElements?: string[] | null;
  locatedElementsExecutionTime?: number | null;
  locatedElement?: string | null;
  coordStart?: {x: number; y: number} | null;
  coordEnd?: {x: number; y: number} | null;
  sessionStartTime?: number;
  appId?: string;
  /** The server build information */
  status?: StringRecord<unknown>;
  flatSessionCaps?: SessionCapabilities;
  getSavedGesturesRequested?: boolean;
  /** The ID of the gesture being deleted */
  deleteGesture?: string;
  loadedGesture?: Gesture;
  showGesture?: Gesture;
  /** The ID of the selected gesture tick */
  selectedTick?: string;
  tickCoordinates?: {x?: number; y?: number};
}

/** All actions handled by the session inspector reducer, keyed by their type */
export interface SessionInspectorActions {
  SET_SOURCE_AND_SCREENSHOT: Pick<
    SessionInspectorState,
    | 'contexts'
    | 'contextsError'
    | 'currentContext'
    | 'currentContextError'
    | 'sourceJSON'
    | 'sourceXML'
    | 'sourceError'
    | 'screenshot'
    | 'screenshotError'
    | 'windowSize'
    | 'windowSizeError'
  >;
  QUIT_SESSION_REQUESTED: {};
  QUIT_SESSION_DONE: {};
  SESSION_DONE: {};
  SELECT_ELEMENT: {selectedElement: SourceNode};
  SET_OPTIMAL_LOCATORS: {strategyMap: SuggestedLocatorList};
  UNSELECT_ELEMENT: {};
  SELECT_CENTROID: {path: string};
  UNSELECT_CENTROID: {};
  SET_SELECTED_ELEMENT_ID: {elementId: string};
  SET_INTERACTIONS_NOT_AVAILABLE: {};
  METHOD_CALL_REQUESTED: {};
  METHOD_CALL_DONE: {};
  SET_EXPANDED_PATHS: {paths: string[]};
  START_RECORDING: {};
  PAUSE_RECORDING: {};
  CLEAR_RECORDING: {};
  SET_CLIENT_FRAMEWORK: {framework: ClientFramework};
  RECORD_ACTION: RecordedAction;
  ADD_ASSIGNED_VAR_CACHE: {varName: string};
  CLEAR_ASSIGNED_VAR_CACHE: {};
  SET_SHOW_BOILERPLATE: {show: boolean};
  SET_SESSION_DETAILS: {
    serverDetails: ServerDetails;
    driver: WDSessionDriver;
    sessionCaps: SessionCapabilities;
    featureCaps: FeatureCaps;
    appMode: AppMode;
    isUsingMjpegMode: boolean;
  };
  SET_WINDOW_HANDLE_PICKER: {picker: WindowHandlePicker | null};
  SET_WINDOW_HANDLES: {pickerId: number; requestId: number; windows: WindowHandles; context?: string};
  STORE_SESSION_SETTINGS: {sessionSettings: Record<string, unknown>};
  SHOW_LOCATOR_SEARCH_MODAL: {};
  HIDE_LOCATOR_SEARCH_MODAL: {};
  SET_LOCATOR_SEARCH_STRATEGY: {locatorSearchStrategy: LocatorStrategy};
  SET_LOCATOR_SEARCH_VALUE: {locatorSearchValue: string};
  SEARCHING_FOR_ELEMENTS: {};
  SEARCHING_FOR_ELEMENTS_COMPLETED: {elements?: string[]; executionTime?: number};
  GET_FIND_ELEMENTS_TIMES: {};
  GET_FIND_ELEMENTS_TIMES_COMPLETED: {findElementsExecutionTimes?: FindElementTime[]};
  SELECT_LOCATED_ELEMENT: {elementId: string | null};
  FINDING_ELEMENT_IN_SOURCE: {};
  FINDING_ELEMENT_IN_SOURCE_COMPLETED: {};
  CLEAR_SEARCH_RESULTS: {};
  SET_MJPEG_STATE: {targetMjpegState: boolean};
  SET_SCREENSHOT_INTERACTION_MODE: {screenshotInteractionMode: ScreenshotInteractionMode};
  SET_COORD_START: {coordStartX: number; coordStartY: number};
  SET_COORD_END: {coordEndX: number; coordEndY: number};
  CLEAR_COORD_ACTION: {};
  SET_SEARCHED_FOR_ELEMENT_BOUNDS: ElementBounds;
  CLEAR_SEARCHED_FOR_ELEMENT_BOUNDS: {};
  PROMPT_KEEP_ALIVE: {};
  HIDE_PROMPT_KEEP_ALIVE: {};
  SELECT_INSPECTOR_TAB: {interaction: InspectorTab};
  SET_APP_MODE: {mode: AppMode};
  SET_SHOW_CENTROIDS: {show: boolean};
  SET_CONTEXT: {context: string};
  SET_KEEP_ALIVE_INTERVAL: {keepAliveInterval: ReturnType<typeof setInterval> | null};
  SET_USER_WAIT_TIMEOUT: {userWaitTimeout: ReturnType<typeof setTimeout> | null};
  SET_LAST_ACTIVE_MOMENT: {lastActiveMoment: number};
  SET_SESSION_TIME: {sessionStartTime: number};
  SET_APP_ID: {appId: string};
  SET_SERVER_STATUS: {status: StringRecord<unknown>};
  SET_FLAT_SESSION_CAPS: {flatSessionCaps: SessionCapabilities};
  SET_AWAITING_MJPEG_STREAM: {isAwaiting: boolean};
  GESTURE_UPLOAD_REQUESTED: {};
  GESTURE_UPLOAD_DONE: {};
  SHOW_GESTURE_EDITOR: {};
  HIDE_GESTURE_EDITOR: {};
  GET_SAVED_GESTURES_REQUESTED: {};
  GET_SAVED_GESTURES_DONE: {savedGestures: SavedGesture[] | null};
  DELETE_SAVED_GESTURES_REQUESTED: {deleteGesture: string};
  DELETE_SAVED_GESTURES_DONE: {};
  SET_LOADED_GESTURE: {loadedGesture: Gesture};
  REMOVE_LOADED_GESTURE: {};
  SHOW_GESTURE_ACTION: {showGesture: Gesture};
  HIDE_GESTURE_ACTION: {};
  SELECT_TICK_ELEMENT: {selectedTick: string};
  UNSELECT_TICK_ELEMENT: {};
  SET_GESTURE_TAP_COORDS_MODE: {x?: number; y?: number};
  CLEAR_TAP_COORDINATES: {};
  TOGGLE_SHOW_ATTRIBUTES: {};
  SET_REFRESHING_STATE: {refreshStates: {source: boolean}};
  SET_AUTO_SESSION_RESTART: {autoSessionRestart: boolean};
}

export type SessionInspectorAction = {
  [T in keyof SessionInspectorActions]: {type: T} & SessionInspectorActions[T];
}[keyof SessionInspectorActions];
