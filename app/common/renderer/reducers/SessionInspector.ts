import type {StringRecord} from '@appium/types';
import {createSlice} from '@reduxjs/toolkit';
import type {PayloadAction} from '@reduxjs/toolkit';

import type {LocatorStrategy} from '../constants/locator-strategies.js';
import {SCREENSHOT_INTERACTION_MODE} from '../constants/screenshot.js';
import type {ScreenshotInteractionMode} from '../constants/screenshot.js';
import {APP_MODE, CLIENT_FRAMEWORKS, INSPECTOR_TABS, NATIVE_APP} from '../constants/session-inspector.js';
import type {AppMode, ClientFramework, InspectorTab} from '../constants/session-inspector.js';
import type WDSessionDriver from '../lib/appium/session-driver.js';
import type {Gesture, SavedGesture} from '../types/gesture.js';
import type {SuggestedLocatorList} from '../types/locator.js';
import type {
  ElementBounds,
  FeatureCaps,
  FindElementTime,
  RecordedAction,
  ServerDetails,
  SessionInspectorState,
} from '../types/session-inspector.js';
import type {SessionCapabilities} from '../types/session.js';
import type {SourceNode} from '../types/source.js';

type SourceAndScreenshotPayload = Pick<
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

type SessionDetailsPayload = {
  serverDetails: ServerDetails;
  driver: WDSessionDriver;
  sessionCaps: SessionCapabilities;
  featureCaps: FeatureCaps;
  appMode: AppMode;
  isUsingMjpegMode: boolean;
};

type SearchCompletedPayload = {
  elements?: string[];
  executionTime?: number;
};

const INITIAL_STATE: SessionInspectorState = {
  savedGestures: [],
  driver: null,
  keepAliveInterval: null,
  showKeepAlivePrompt: false,
  userWaitTimeout: null,
  lastActiveMoment: null,
  expandedPaths: ['0'],
  isRecording: false,
  isSourceRefreshOn: true,
  showBoilerplate: false,
  recordedActions: [],
  clientFramework: CLIENT_FRAMEWORKS.JAVA_JUNIT4,
  serverDetails: {},
  sessionCaps: {},
  featureCaps: {},
  sessionSettings: {},
  isGestureEditorVisible: false,
  isLocatorSearchModalVisible: false,
  showCentroids: false,
  locatorSearchStrategy: 'id',
  locatorSearchValue: '',
  isSearchingForElements: false,
  assignedVarCache: {},
  screenshotInteractionMode: SCREENSHOT_INTERACTION_MODE.SELECT,
  searchedForElementBounds: null,
  selectedInspectorTab: INSPECTOR_TABS.SOURCE,
  appMode: APP_MODE.NATIVE,
  findElementsExecutionTimes: [],
  isFindingElementsTimes: false,
  isFindingLocatedElementInSource: false,
  isAwaitingMjpegStream: true,
  showSourceAttrs: false,
  isUploadingGestureFiles: false,
  autoSessionRestart: false,
};

export const sessionInspectorSlice = createSlice({
  name: 'inspector',
  initialState: INITIAL_STATE,
  reducers: {
    setSourceAndScreenshot(state, action: PayloadAction<SourceAndScreenshotPayload>) {
      const payload = action.payload;
      state.contexts = payload.contexts;
      state.contextsError = payload.contextsError;
      state.currentContext = payload.currentContext || NATIVE_APP;
      state.currentContextError = payload.currentContextError;
      state.sourceJSON = payload.sourceJSON;
      state.sourceXML = payload.sourceXML;
      state.sourceError = payload.sourceError;
      state.screenshot = payload.screenshot;
      state.screenshotError = payload.screenshotError;
      state.windowSize = payload.windowSize;
      state.windowSizeError = payload.windowSizeError;
      state.findElementsExecutionTimes = [];
    },

    quitSessionRequested(state) {
      state.methodCallInProgress = true;
      state.isQuittingSession = true;
    },

    quitSessionDone() {
      return INITIAL_STATE;
    },

    sessionDone(state) {
      state.isSessionDone = true;
      state.methodCallInProgress = false;
    },

    selectElement(state, action: PayloadAction<SourceNode>) {
      state.selectedElement = action.payload;
      state.selectedElementPath = action.payload.path;
      state.selectedElementId = null;
      state.selectedElementSearchInProgress = true;
      state.elementInteractionsNotAvailable = false;
      state.findElementsExecutionTimes = [];
    },

    setOptimalLocators(state, action: PayloadAction<SuggestedLocatorList>) {
      if (!state.selectedElement) {
        return;
      }
      state.selectedElement.strategyMap = action.payload;
    },

    unselectElement(state) {
      state.selectedElement = undefined;
      state.selectedElementPath = null;
      state.selectedElementId = null;
      state.selectedElementSearchInProgress = false;
    },

    selectCentroid(state, action: PayloadAction<string>) {
      state.selectedCentroid = action.payload;
    },

    unselectCentroid(state) {
      delete state.selectedCentroid;
    },

    setSelectedElementId(state, action: PayloadAction<string>) {
      state.selectedElementId = action.payload;
      state.selectedElementSearchInProgress = false;
      state.findElementsExecutionTimes = [];
    },

    setInteractionsNotAvailable(state) {
      state.elementInteractionsNotAvailable = true;
      state.selectedElementSearchInProgress = false;
    },

    methodCallRequested(state) {
      state.methodCallInProgress = true;
    },

    methodCallDone(state) {
      state.methodCallInProgress = false;
    },

    setExpandedPaths(state, action: PayloadAction<string[]>) {
      state.expandedPaths = action.payload;
      state.findElementsExecutionTimes = [];
    },

    startRecording(state) {
      state.isRecording = true;
    },

    pauseRecording(state) {
      state.isRecording = false;
    },

    clearRecording(state) {
      state.recordedActions = [];
    },

    setClientFramework(state, action: PayloadAction<ClientFramework>) {
      state.clientFramework = action.payload;
    },

    recordAction(state, action: PayloadAction<RecordedAction>) {
      state.recordedActions.push(action.payload);
    },

    addAssignedVarCache(state, action: PayloadAction<string>) {
      state.assignedVarCache[action.payload] = true;
    },

    clearAssignedVarCache(state) {
      state.assignedVarCache = {};
    },

    setShowBoilerplate(state, action: PayloadAction<boolean>) {
      state.showBoilerplate = action.payload;
    },

    setSessionDetails(state, action: PayloadAction<SessionDetailsPayload>) {
      const payload = action.payload;
      state.serverDetails = payload.serverDetails;
      // Immer's draft type disagrees with WDSessionDriver's recursive JSONLike capabilities map
      state.driver = payload.driver as unknown as typeof state.driver;
      state.sessionCaps = payload.sessionCaps;
      state.featureCaps = payload.featureCaps;
      state.appMode = payload.appMode;
      state.isUsingMjpegMode = payload.isUsingMjpegMode;
    },

    storeSessionSettings(state, action: PayloadAction<Record<string, unknown>>) {
      state.sessionSettings = {...state.sessionSettings, ...action.payload};
    },

    showLocatorSearchModal(state) {
      state.isLocatorSearchModalVisible = true;
    },

    hideLocatorSearchModal(state) {
      state.isLocatorSearchModalVisible = false;
    },

    setLocatorSearchStrategy(state, action: PayloadAction<LocatorStrategy>) {
      state.locatorSearchStrategy = action.payload;
    },

    setLocatorSearchValue(state, action: PayloadAction<string>) {
      state.locatorSearchValue = action.payload;
    },

    searchingForElements(state) {
      state.locatedElements = null;
      state.locatedElementsExecutionTime = null;
      state.locatedElement = null;
      state.isSearchingForElements = true;
    },

    searchingForElementsCompleted(state, action: PayloadAction<SearchCompletedPayload | undefined>) {
      state.locatedElements = action.payload?.elements;
      state.locatedElementsExecutionTime = action.payload?.executionTime;
      state.isSearchingForElements = false;
    },

    getFindElementsTimes(state) {
      state.isFindingElementsTimes = true;
    },

    getFindElementsTimesCompleted(state, action: PayloadAction<FindElementTime[] | undefined>) {
      state.findElementsExecutionTimes = action.payload || [];
      state.isFindingElementsTimes = false;
    },

    selectLocatedElement(state, action: PayloadAction<string | null>) {
      state.locatedElement = action.payload;
    },

    findingElementInSource(state) {
      state.isFindingLocatedElementInSource = true;
    },

    findingElementInSourceCompleted(state) {
      state.isFindingLocatedElementInSource = false;
    },

    clearSearchResults(state) {
      state.locatedElements = null;
      state.isFindingLocatedElementInSource = false;
    },

    setMjpegState(state, action: PayloadAction<boolean>) {
      state.isUsingMjpegMode = action.payload;
    },

    setScreenshotInteractionMode(state, action: PayloadAction<ScreenshotInteractionMode>) {
      state.screenshotInteractionMode = action.payload;
    },

    setCoordStart(state, action: PayloadAction<{x: number; y: number}>) {
      state.coordStart = {x: action.payload.x, y: action.payload.y};
    },

    setCoordEnd(state, action: PayloadAction<{x: number; y: number}>) {
      state.coordEnd = {x: action.payload.x, y: action.payload.y};
    },

    clearCoordAction(state) {
      state.coordStart = null;
      state.coordEnd = null;
    },

    setSearchedForElementBounds(state, action: PayloadAction<ElementBounds>) {
      state.searchedForElementBounds = {
        location: action.payload.location,
        size: action.payload.size,
      };
    },

    clearSearchedForElementBounds(state) {
      state.searchedForElementBounds = null;
    },

    promptKeepAlive(state) {
      state.showKeepAlivePrompt = true;
    },

    hidePromptKeepAlive(state) {
      state.showKeepAlivePrompt = false;
    },

    selectInspectorTab(state, action: PayloadAction<InspectorTab>) {
      state.selectedInspectorTab = action.payload;
    },

    setAppMode(state, action: PayloadAction<AppMode>) {
      state.appMode = action.payload;
    },

    setShowCentroids(state, action: PayloadAction<boolean>) {
      state.showCentroids = action.payload;
    },

    setContext(state, action: PayloadAction<string>) {
      state.currentContext = action.payload;
    },

    setKeepAliveInterval(state, action: PayloadAction<ReturnType<typeof setInterval> | null>) {
      state.keepAliveInterval = action.payload;
    },

    setUserWaitTimeout(state, action: PayloadAction<ReturnType<typeof setTimeout> | null>) {
      state.userWaitTimeout = action.payload;
    },

    setLastActiveMoment(state, action: PayloadAction<number>) {
      state.lastActiveMoment = action.payload;
    },

    setSessionTime(state, action: PayloadAction<number>) {
      state.sessionStartTime = action.payload;
    },

    setAppId(state, action: PayloadAction<string>) {
      state.appId = action.payload;
    },

    setServerStatus(state, action: PayloadAction<StringRecord<unknown>>) {
      state.status = action.payload;
    },

    setFlatSessionCaps(state, action: PayloadAction<SessionCapabilities>) {
      state.flatSessionCaps = action.payload;
    },

    setAwaitingMjpegStream(state, action: PayloadAction<boolean>) {
      state.isAwaitingMjpegStream = action.payload;
    },

    gestureUploadRequested(state) {
      state.isUploadingGestureFiles = true;
    },

    gestureUploadDone(state) {
      state.isUploadingGestureFiles = false;
    },

    showGestureEditor(state) {
      state.isGestureEditorVisible = true;
    },

    hideGestureEditor(state) {
      state.isGestureEditorVisible = false;
    },

    getSavedGesturesRequested(state) {
      state.getSavedGesturesRequested = true;
    },

    getSavedGesturesDone(state, action: PayloadAction<SavedGesture[] | null | undefined>) {
      state.savedGestures = action.payload || [];
      delete state.getSavedGesturesRequested;
    },

    deleteSavedGesturesRequested(state, action: PayloadAction<string>) {
      state.deleteGesture = action.payload;
    },

    deleteSavedGesturesDone(state) {
      delete state.deleteGesture;
    },

    setLoadedGesture(state, action: PayloadAction<Gesture>) {
      state.loadedGesture = action.payload;
    },

    removeLoadedGesture(state) {
      delete state.loadedGesture;
    },

    showGestureAction(state, action: PayloadAction<Gesture>) {
      state.showGesture = action.payload;
    },

    hideGestureAction(state) {
      delete state.showGesture;
    },

    selectTickElement(state, action: PayloadAction<string>) {
      state.selectedTick = action.payload;
    },

    unselectTickElement(state) {
      delete state.selectedTick;
    },

    setGestureTapCoordsMode(state, action: PayloadAction<{x?: number; y?: number}>) {
      state.tickCoordinates = {
        x: action.payload.x,
        y: action.payload.y,
      };
    },

    clearTapCoordinates(state) {
      delete state.tickCoordinates;
    },

    toggleShowAttributes(state) {
      state.showSourceAttrs = !state.showSourceAttrs;
    },

    setRefreshingState(state, action: PayloadAction<{source: boolean}>) {
      state.isSourceRefreshOn = action.payload.source;
    },

    setAutoSessionRestart(state, action: PayloadAction<boolean>) {
      state.autoSessionRestart = action.payload;
    },
  },
});

export const inspectorActions = sessionInspectorSlice.actions;

export const {
  setSourceAndScreenshot,
  quitSessionRequested,
  quitSessionDone,
  sessionDone,
  selectElement,
  setOptimalLocators,
  unselectElement,
  selectCentroid,
  unselectCentroid,
  setSelectedElementId,
  setInteractionsNotAvailable,
  methodCallRequested,
  methodCallDone,
  setExpandedPaths,
  startRecording,
  pauseRecording,
  clearRecording,
  setClientFramework,
  recordAction,
  addAssignedVarCache,
  clearAssignedVarCache,
  setShowBoilerplate,
  setSessionDetails,
  storeSessionSettings,
  showLocatorSearchModal,
  hideLocatorSearchModal,
  setLocatorSearchStrategy,
  setLocatorSearchValue,
  searchingForElements,
  searchingForElementsCompleted,
  getFindElementsTimes,
  getFindElementsTimesCompleted,
  selectLocatedElement,
  findingElementInSource,
  findingElementInSourceCompleted,
  clearSearchResults,
  setMjpegState,
  setScreenshotInteractionMode,
  setCoordStart,
  setCoordEnd,
  clearCoordAction,
  setSearchedForElementBounds,
  clearSearchedForElementBounds,
  promptKeepAlive,
  hidePromptKeepAlive,
  selectInspectorTab,
  setAppMode,
  setShowCentroids,
  setContext,
  setKeepAliveInterval,
  setUserWaitTimeout,
  setLastActiveMoment,
  setSessionTime,
  setAppId,
  setServerStatus,
  setFlatSessionCaps,
  setAwaitingMjpegStream,
  gestureUploadRequested,
  gestureUploadDone,
  showGestureEditor,
  hideGestureEditor,
  getSavedGesturesRequested,
  getSavedGesturesDone,
  deleteSavedGesturesRequested,
  deleteSavedGesturesDone,
  setLoadedGesture,
  removeLoadedGesture,
  showGestureAction,
  hideGestureAction,
  selectTickElement,
  unselectTickElement,
  setGestureTapCoordsMode,
  clearTapCoordinates,
  toggleShowAttributes,
  setRefreshingState,
  setAutoSessionRestart,
} = sessionInspectorSlice.actions;

export default sessionInspectorSlice.reducer;
