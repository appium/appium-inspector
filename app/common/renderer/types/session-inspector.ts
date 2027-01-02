import type {StringRecord} from '@appium/types';

import type {LocatorStrategy} from '../constants/locator-strategies.js';
import type {ScreenshotInteractionMode} from '../constants/screenshot.js';
import type {AppMode, ClientFramework, InspectorTab} from '../constants/session-inspector.js';
import type WDSessionDriver from '../lib/appium/session-driver.js';
import type {Gesture, SavedGesture} from './gesture.js';
import type {AppContext, WindowSize} from './inspector-driver.js';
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
