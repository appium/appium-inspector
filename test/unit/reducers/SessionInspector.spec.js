import {describe, expect, it} from 'vitest';

import {SCREENSHOT_INTERACTION_MODE} from '../../../app/common/renderer/constants/screenshot.js';
import {
  APP_MODE,
  CLIENT_FRAMEWORKS,
  INSPECTOR_TABS,
  NATIVE_APP,
} from '../../../app/common/renderer/constants/session-inspector.js';
import inspectorReducer, {
  addAssignedVarCache,
  clearAssignedVarCache,
  clearCoordAction,
  clearRecording,
  clearSearchedForElementBounds,
  clearSearchResults,
  clearTapCoordinates,
  deleteSavedGesturesDone,
  deleteSavedGesturesRequested,
  findingElementInSource,
  findingElementInSourceCompleted,
  gestureUploadDone,
  gestureUploadRequested,
  getFindElementsTimes,
  getFindElementsTimesCompleted,
  getSavedGesturesDone,
  getSavedGesturesRequested,
  hideGestureAction,
  hideGestureEditor,
  hideLocatorSearchModal,
  hidePromptKeepAlive,
  methodCallDone,
  methodCallRequested,
  pauseRecording,
  promptKeepAlive,
  quitSessionDone,
  quitSessionRequested,
  recordAction,
  removeLoadedGesture,
  searchingForElements,
  searchingForElementsCompleted,
  selectCentroid,
  selectElement,
  selectInspectorTab,
  selectLocatedElement,
  selectTickElement,
  sessionDone,
  setAppId,
  setAppMode,
  setAutoSessionRestart,
  setAwaitingMjpegStream,
  setClientFramework,
  setContext,
  setCoordEnd,
  setCoordStart,
  setExpandedPaths,
  setFlatSessionCaps,
  setGestureTapCoordsMode,
  setInteractionsNotAvailable,
  setKeepAliveInterval,
  setLastActiveMoment,
  setLoadedGesture,
  setLocatorSearchStrategy,
  setLocatorSearchValue,
  setMjpegState,
  setOptimalLocators,
  setRefreshingState,
  setScreenshotInteractionMode,
  setSearchedForElementBounds,
  setSelectedElementId,
  setServerStatus,
  setSessionDetails,
  setSessionTime,
  setShowBoilerplate,
  setShowCentroids,
  setSourceAndScreenshot,
  setUserWaitTimeout,
  showGestureAction,
  showGestureEditor,
  showLocatorSearchModal,
  startRecording,
  storeSessionSettings,
  toggleShowAttributes,
  unselectCentroid,
  unselectElement,
  unselectTickElement,
} from '../../../app/common/renderer/reducers/SessionInspector.js';

describe('SessionInspector slice reducer', function () {
  it('returns the expected initial state', function () {
    const state = inspectorReducer(undefined, {type: '@@INIT'});
    expect(state.expandedPaths).toEqual(['0']);
    expect(state.clientFramework).toBe(CLIENT_FRAMEWORKS.JAVA_JUNIT4);
    expect(state.screenshotInteractionMode).toBe(SCREENSHOT_INTERACTION_MODE.SELECT);
    expect(state.selectedInspectorTab).toBe(INSPECTOR_TABS.SOURCE);
    expect(state.appMode).toBe(APP_MODE.NATIVE);
    expect(state.isSourceRefreshOn).toBe(true);
    expect(state.showSourceAttrs).toBe(false);
    expect(state.autoSessionRestart).toBe(false);
  });

  it('uses slice-prefixed action types and resets state on quitSessionDone', function () {
    expect(setSourceAndScreenshot.type).toBe('inspector/setSourceAndScreenshot');
    let state = inspectorReducer(
      undefined,
      setSourceAndScreenshot({
        contexts: [NATIVE_APP],
        sourceXML: '<hierarchy/>',
        sourceJSON: {children: []},
        screenshot: 'abc',
      }),
    );
    expect(state.currentContext).toBe(NATIVE_APP);
    expect(state.sourceXML).toBe('<hierarchy/>');

    state = inspectorReducer(state, quitSessionRequested());
    expect(state.methodCallInProgress).toBe(true);
    expect(state.isQuittingSession).toBe(true);

    state = inspectorReducer(state, quitSessionDone());
    expect(state.sourceXML).toBeUndefined();
    expect(state.isQuittingSession).toBeUndefined();
    expect(state.expandedPaths).toEqual(['0']);
  });

  it('handles element selection, centroids, method calls, and expanded paths', function () {
    let state = inspectorReducer(undefined, selectElement({path: '0.1', tagName: 'Button'}));
    expect(state.selectedElementPath).toBe('0.1');
    expect(state.selectedElementSearchInProgress).toBe(true);

    state = inspectorReducer(state, setOptimalLocators([['id', 'btn']]));
    expect(state.selectedElement.strategyMap).toEqual([['id', 'btn']]);

    state = inspectorReducer(state, setSelectedElementId('el-1'));
    expect(state.selectedElementId).toBe('el-1');
    expect(state.selectedElementSearchInProgress).toBe(false);

    state = inspectorReducer(state, setInteractionsNotAvailable());
    expect(state.elementInteractionsNotAvailable).toBe(true);

    state = inspectorReducer(state, unselectElement());
    expect(state.selectedElement).toBeUndefined();
    expect(state.selectedElementPath).toBeNull();
    expect(state.selectedElementId).toBeNull();

    state = inspectorReducer(state, selectCentroid('0.1'));
    expect(state.selectedCentroid).toBe('0.1');
    state = inspectorReducer(state, unselectCentroid());
    expect('selectedCentroid' in state).toBe(false);

    state = inspectorReducer(state, methodCallRequested());
    expect(state.methodCallInProgress).toBe(true);
    state = inspectorReducer(state, methodCallDone());
    expect(state.methodCallInProgress).toBe(false);
    state = inspectorReducer(state, sessionDone());
    expect(state.isSessionDone).toBe(true);

    state = inspectorReducer(state, setExpandedPaths(['0', '0.1']));
    expect(state.expandedPaths).toEqual(['0', '0.1']);
  });

  it('handles recording, locator search, and empty completion payloads', function () {
    let state = inspectorReducer(undefined, startRecording());
    expect(state.isRecording).toBe(true);
    state = inspectorReducer(state, recordAction({action: 'click', params: ['el1']}));
    state = inspectorReducer(state, addAssignedVarCache('el1'));
    expect(state.recordedActions).toEqual([{action: 'click', params: ['el1']}]);
    expect(state.assignedVarCache).toEqual({el1: true});

    state = inspectorReducer(state, setShowBoilerplate(true));
    state = inspectorReducer(state, setClientFramework(CLIENT_FRAMEWORKS.JS_WDIO));
    expect(state.showBoilerplate).toBe(true);
    expect(state.clientFramework).toBe(CLIENT_FRAMEWORKS.JS_WDIO);

    state = inspectorReducer(state, pauseRecording());
    state = inspectorReducer(state, clearRecording());
    state = inspectorReducer(state, clearAssignedVarCache());
    expect(state.isRecording).toBe(false);
    expect(state.recordedActions).toEqual([]);
    expect(state.assignedVarCache).toEqual({});

    state = inspectorReducer(state, showLocatorSearchModal());
    state = inspectorReducer(state, setLocatorSearchStrategy('xpath'));
    state = inspectorReducer(state, setLocatorSearchValue('//Button'));
    expect(state.isLocatorSearchModalVisible).toBe(true);
    expect(state.locatorSearchStrategy).toBe('xpath');
    expect(state.locatorSearchValue).toBe('//Button');

    state = inspectorReducer(state, searchingForElements());
    expect(state.isSearchingForElements).toBe(true);
    state = inspectorReducer(state, searchingForElementsCompleted({elements: ['e1'], executionTime: 12}));
    expect(state.locatedElements).toEqual(['e1']);
    expect(state.locatedElementsExecutionTime).toBe(12);
    expect(state.isSearchingForElements).toBe(false);

    // Error path dispatches completion with no payload
    state = inspectorReducer(state, searchingForElements());
    state = inspectorReducer(state, searchingForElementsCompleted());
    expect(state.isSearchingForElements).toBe(false);
    expect(state.locatedElements).toBeUndefined();

    state = inspectorReducer(state, getFindElementsTimes());
    expect(state.isFindingElementsTimes).toBe(true);
    state = inspectorReducer(state, getFindElementsTimesCompleted([{key: 'id', time: 5}]));
    expect(state.findElementsExecutionTimes).toEqual([{key: 'id', time: 5}]);
    state = inspectorReducer(state, getFindElementsTimesCompleted());
    expect(state.isFindingElementsTimes).toBe(false);

    state = inspectorReducer(state, selectLocatedElement('e1'));
    state = inspectorReducer(state, findingElementInSource());
    expect(state.locatedElement).toBe('e1');
    expect(state.isFindingLocatedElementInSource).toBe(true);
    state = inspectorReducer(state, findingElementInSourceCompleted());
    expect(state.isFindingLocatedElementInSource).toBe(false);
    state = inspectorReducer(state, clearSearchResults());
    expect(state.locatedElements).toBeNull();
    state = inspectorReducer(state, hideLocatorSearchModal());
    expect(state.isLocatorSearchModalVisible).toBe(false);
  });

  it('handles session details, coordinates, keep-alive, gestures, and toggles', function () {
    const fakeDriver = {sessionId: '123'};
    let state = inspectorReducer(
      undefined,
      setSessionDetails({
        serverDetails: {serverUrl: 'http://localhost:4723'},
        driver: fakeDriver,
        sessionCaps: {platformName: 'Android'},
        featureCaps: {platformName: 'android'},
        appMode: APP_MODE.WEB_HYBRID,
        isUsingMjpegMode: true,
      }),
    );
    expect(state.driver).toBe(fakeDriver);
    expect(state.appMode).toBe(APP_MODE.WEB_HYBRID);

    state = inspectorReducer(state, storeSessionSettings({allowInvisibleElements: true}));
    state = inspectorReducer(state, storeSessionSettings({ignoreUnimportantViews: false}));
    expect(state.sessionSettings).toEqual({allowInvisibleElements: true, ignoreUnimportantViews: false});

    state = inspectorReducer(state, setMjpegState(false));
    state = inspectorReducer(state, setAwaitingMjpegStream(false));
    state = inspectorReducer(state, setScreenshotInteractionMode(SCREENSHOT_INTERACTION_MODE.SWIPE));
    state = inspectorReducer(state, setCoordStart({coordStartX: 10, coordStartY: 20}));
    state = inspectorReducer(state, setCoordEnd({coordEndX: 30, coordEndY: 40}));
    expect(state.coordStart).toEqual({x: 10, y: 20});
    expect(state.coordEnd).toEqual({x: 30, y: 40});
    state = inspectorReducer(state, clearCoordAction());
    expect(state.coordStart).toBeNull();
    expect(state.coordEnd).toBeNull();

    state = inspectorReducer(state, setSearchedForElementBounds({location: {x: 1, y: 2}, size: {width: 3, height: 4}}));
    expect(state.searchedForElementBounds).toEqual({location: {x: 1, y: 2}, size: {width: 3, height: 4}});
    state = inspectorReducer(state, clearSearchedForElementBounds());
    expect(state.searchedForElementBounds).toBeNull();

    state = inspectorReducer(state, promptKeepAlive());
    expect(state.showKeepAlivePrompt).toBe(true);
    state = inspectorReducer(state, hidePromptKeepAlive());
    expect(state.showKeepAlivePrompt).toBe(false);

    state = inspectorReducer(state, selectInspectorTab(INSPECTOR_TABS.COMMANDS));
    state = inspectorReducer(state, setAppMode(APP_MODE.NATIVE));
    state = inspectorReducer(state, setShowCentroids(true));
    state = inspectorReducer(state, setContext('WEBVIEW_1'));
    state = inspectorReducer(state, setKeepAliveInterval(42));
    state = inspectorReducer(state, setUserWaitTimeout(99));
    state = inspectorReducer(state, setLastActiveMoment(1000));
    state = inspectorReducer(state, setSessionTime(2000));
    state = inspectorReducer(state, setAppId('com.example.app'));
    state = inspectorReducer(state, setServerStatus({version: '3.0.0'}));
    state = inspectorReducer(state, setFlatSessionCaps({platformName: 'Android'}));
    expect(state.selectedInspectorTab).toBe(INSPECTOR_TABS.COMMANDS);
    expect(state.currentContext).toBe('WEBVIEW_1');
    expect(state.sessionStartTime).toBe(2000);
    expect(state.appId).toBe('com.example.app');

    state = inspectorReducer(state, gestureUploadRequested());
    expect(state.isUploadingGestureFiles).toBe(true);
    state = inspectorReducer(state, gestureUploadDone());
    expect(state.isUploadingGestureFiles).toBe(false);

    state = inspectorReducer(state, showGestureEditor());
    expect(state.isGestureEditorVisible).toBe(true);
    state = inspectorReducer(state, hideGestureEditor());
    expect(state.isGestureEditorVisible).toBe(false);

    state = inspectorReducer(state, getSavedGesturesRequested());
    expect(state.getSavedGesturesRequested).toBe(true);
    state = inspectorReducer(state, getSavedGesturesDone([{id: 'g1'}]));
    expect(state.savedGestures).toEqual([{id: 'g1'}]);
    expect('getSavedGesturesRequested' in state).toBe(false);

    state = inspectorReducer(state, deleteSavedGesturesRequested('g1'));
    expect(state.deleteGesture).toBe('g1');
    state = inspectorReducer(state, deleteSavedGesturesDone());
    expect('deleteGesture' in state).toBe(false);

    state = inspectorReducer(state, setLoadedGesture({id: 'g1'}));
    expect(state.loadedGesture).toEqual({id: 'g1'});
    state = inspectorReducer(state, removeLoadedGesture());
    expect('loadedGesture' in state).toBe(false);

    state = inspectorReducer(state, showGestureAction({id: 'g1'}));
    expect(state.showGesture).toEqual({id: 'g1'});
    state = inspectorReducer(state, hideGestureAction());
    expect('showGesture' in state).toBe(false);

    state = inspectorReducer(state, selectTickElement('0-1'));
    expect(state.selectedTick).toBe('0-1');
    state = inspectorReducer(state, unselectTickElement());
    expect('selectedTick' in state).toBe(false);

    state = inspectorReducer(state, setGestureTapCoordsMode({x: 15, y: 25}));
    expect(state.tickCoordinates).toEqual({x: 15, y: 25});
    state = inspectorReducer(state, clearTapCoordinates());
    expect('tickCoordinates' in state).toBe(false);

    state = inspectorReducer(state, toggleShowAttributes());
    expect(state.showSourceAttrs).toBe(true);
    state = inspectorReducer(state, setRefreshingState({source: false}));
    expect(state.isSourceRefreshOn).toBe(false);
    state = inspectorReducer(state, setAutoSessionRestart(true));
    expect(state.autoSessionRestart).toBe(true);
  });
});
