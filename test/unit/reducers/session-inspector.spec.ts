import {describe, expect, it, vi} from 'vitest';

import {NATIVE_APP} from '../../../app/common/renderer/constants/session-inspector.js';
import inspector, {inspectorActions} from '../../../app/common/renderer/reducers/SessionInspector.js';
import type {Gesture, SavedGesture} from '../../../app/common/renderer/types/gesture.js';
import type {SourceNode} from '../../../app/common/renderer/types/source.js';

vi.mock('../../../app/common/renderer/utils/logger.js', () => ({
  log: {debug: () => {}, error: () => {}, info: () => {}, warn: () => {}},
}));
vi.mock('i18next', () => ({
  default: {isInitialized: true, use: () => ({}), init: () => {}, t: (key: string) => key},
}));
vi.mock('../../../app/common/renderer/polyfills.js', () => ({
  setSetting: () => Promise.resolve(),
  getSetting: () => Promise.resolve(null),
  openLink: () => {},
  setTheme: () => {},
  updateLanguage: () => {},
  localesPath: '',
  loadSessionFileIfOpened: () => Promise.resolve(null),
}));

const initialState = inspector(undefined, {type: '@@INIT'});

const sampleElement: SourceNode = {
  path: '0.1',
  tagName: 'android.widget.Button',
  attributes: {text: 'OK'},
  children: [],
};

const sampleGesture: Gesture = {
  name: 'Swipe',
  description: 'Swipe up',
  actions: [],
};

const sampleSavedGesture: SavedGesture = {
  ...sampleGesture,
  id: 'g1',
  date: 123456,
};

describe('session inspector reducer', function () {
  it('should reset the find element times if they could not be retrieved', function () {
    const busy = inspector(initialState, inspectorActions.getFindElementsTimes());
    expect(busy.isFindingElementsTimes).toBe(true);
    const state = inspector(busy, inspectorActions.getFindElementsTimesCompleted(undefined));
    expect(state.findElementsExecutionTimes).toEqual([]);
    expect(state.isFindingElementsTimes).toBe(false);
  });

  it('should clear the assigned variable cache to an empty object', function () {
    const withVar = inspector(initialState, inspectorActions.addAssignedVarCache('el1'));
    expect(withVar.assignedVarCache).toEqual({el1: true});
    expect(inspector(withVar, inspectorActions.clearAssignedVarCache()).assignedVarCache).toEqual({});
  });

  it('should ignore optimal locators if no element is selected', function () {
    expect(inspector(initialState, inspectorActions.setOptimalLocators([]))).toBe(initialState);
  });

  it('should return the same state for unrelated actions', function () {
    expect(inspector(initialState, {type: 'UNKNOWN'})).toBe(initialState);
  });

  it('should default currentContext to NATIVE_APP and reset find times on source update', function () {
    const withTimes = inspector(
      initialState,
      inspectorActions.getFindElementsTimesCompleted([{find: 'id', key: 'id', selector: 'a', time: 10}]),
    );
    const updated = inspector(
      withTimes,
      inspectorActions.setSourceAndScreenshot({
        sourceXML: '<root/>',
        screenshot: 'base64data',
      }),
    );
    expect(updated.currentContext).toBe(NATIVE_APP);
    expect(updated.sourceXML).toBe('<root/>');
    expect(updated.screenshot).toBe('base64data');
    expect(updated.findElementsExecutionTimes).toEqual([]);
  });

  it('should manage element selection, optimal locators, and unselection', function () {
    const selected = inspector(initialState, inspectorActions.selectElement(sampleElement));
    expect(selected.selectedElement).toEqual(sampleElement);
    expect(selected.selectedElementPath).toBe('0.1');
    expect(selected.selectedElementId).toBeNull();
    expect(selected.selectedElementSearchInProgress).toBe(true);
    expect(selected.elementInteractionsNotAvailable).toBe(false);

    const withLocators = inspector(selected, inspectorActions.setOptimalLocators([['id', 'btn']]));
    expect(withLocators.selectedElement?.strategyMap).toEqual([['id', 'btn']]);
    expect(sampleElement).not.toHaveProperty('strategyMap');

    const withId = inspector(withLocators, inspectorActions.setSelectedElementId('el-42'));
    expect(withId.selectedElementId).toBe('el-42');
    expect(withId.selectedElementSearchInProgress).toBe(false);

    const unselected = inspector(withId, inspectorActions.unselectElement());
    expect(unselected.selectedElement).toBeUndefined();
    expect(unselected.selectedElementPath).toBeNull();
    expect(unselected.selectedElementId).toBeNull();
    expect(unselected.selectedElementSearchInProgress).toBe(false);
  });

  it('should omit optional keys when clearing centroid, gestures, tick, and tap coordinates', function () {
    let state = inspector(initialState, inspectorActions.selectCentroid('0.1'));
    expect(state.selectedCentroid).toBe('0.1');
    state = inspector(state, inspectorActions.unselectCentroid());
    expect('selectedCentroid' in state).toBe(false);

    state = inspector(state, inspectorActions.getSavedGesturesRequested());
    expect(state.getSavedGesturesRequested).toBe(true);
    state = inspector(state, inspectorActions.getSavedGesturesDone(null));
    expect(state.savedGestures).toEqual([]);
    expect('getSavedGesturesRequested' in state).toBe(false);

    state = inspector(state, inspectorActions.getSavedGesturesDone([sampleSavedGesture]));
    expect(state.savedGestures).toEqual([sampleSavedGesture]);

    state = inspector(state, inspectorActions.deleteSavedGesturesRequested('g1'));
    expect(state.deleteGesture).toBe('g1');
    state = inspector(state, inspectorActions.deleteSavedGesturesDone());
    expect('deleteGesture' in state).toBe(false);

    state = inspector(state, inspectorActions.setLoadedGesture(sampleGesture));
    expect(state.loadedGesture).toEqual(sampleGesture);
    state = inspector(state, inspectorActions.removeLoadedGesture());
    expect('loadedGesture' in state).toBe(false);

    state = inspector(state, inspectorActions.showGestureAction(sampleGesture));
    expect(state.showGesture).toEqual(sampleGesture);
    state = inspector(state, inspectorActions.hideGestureAction());
    expect('showGesture' in state).toBe(false);

    state = inspector(state, inspectorActions.selectTickElement('tick-1'));
    expect(state.selectedTick).toBe('tick-1');
    state = inspector(state, inspectorActions.unselectTickElement());
    expect('selectedTick' in state).toBe(false);

    state = inspector(state, inspectorActions.setGestureTapCoordsMode({x: 10, y: 20}));
    expect(state.tickCoordinates).toEqual({x: 10, y: 20});
    state = inspector(state, inspectorActions.clearTapCoordinates());
    expect('tickCoordinates' in state).toBe(false);
  });

  it('should reset to initial state on quitSessionDone and preserve session flags', function () {
    let state = inspector(initialState, inspectorActions.quitSessionRequested());
    expect(state.methodCallInProgress).toBe(true);
    expect(state.isQuittingSession).toBe(true);

    state = inspector(state, inspectorActions.sessionDone());
    expect(state.isSessionDone).toBe(true);
    expect(state.methodCallInProgress).toBe(false);

    state = inspector(state, inspectorActions.quitSessionDone());
    expect(state).toEqual(initialState);
  });

  it('should track recording actions, session settings merge, and toggles', function () {
    let state = inspector(initialState, inspectorActions.startRecording());
    expect(state.isRecording).toBe(true);

    state = inspector(state, inspectorActions.recordAction({action: 'elementClick', params: ['el1']}));
    expect(state.recordedActions).toEqual([{action: 'elementClick', params: ['el1']}]);
    expect(initialState.recordedActions).toEqual([]);

    state = inspector(state, inspectorActions.pauseRecording());
    expect(state.isRecording).toBe(false);

    state = inspector(state, inspectorActions.clearRecording());
    expect(state.recordedActions).toEqual([]);

    state = inspector(state, inspectorActions.storeSessionSettings({a: 1}));
    state = inspector(state, inspectorActions.storeSessionSettings({b: 2}));
    expect(state.sessionSettings).toEqual({a: 1, b: 2});

    state = inspector(state, inspectorActions.toggleShowAttributes());
    expect(state.showSourceAttrs).toBe(true);
    state = inspector(state, inspectorActions.setRefreshingState({source: false}));
    expect(state.isSourceRefreshOn).toBe(false);
    state = inspector(state, inspectorActions.setAutoSessionRestart(true));
    expect(state.autoSessionRestart).toBe(true);
  });

  it('should handle search lifecycle, coords, and element bounds', function () {
    let state = inspector(initialState, inspectorActions.searchingForElements());
    expect(state.isSearchingForElements).toBe(true);
    expect(state.locatedElements).toBeNull();

    state = inspector(state, inspectorActions.searchingForElementsCompleted({elements: ['e1'], executionTime: 25}));
    expect(state.locatedElements).toEqual(['e1']);
    expect(state.locatedElementsExecutionTime).toBe(25);
    expect(state.isSearchingForElements).toBe(false);

    state = inspector(state, inspectorActions.searchingForElementsCompleted(undefined));
    expect(state.locatedElements).toBeUndefined();
    expect(state.locatedElementsExecutionTime).toBeUndefined();

    state = inspector(state, inspectorActions.findingElementInSource());
    expect(state.isFindingLocatedElementInSource).toBe(true);
    state = inspector(state, inspectorActions.clearSearchResults());
    expect(state.locatedElements).toBeNull();
    expect(state.isFindingLocatedElementInSource).toBe(false);

    state = inspector(state, inspectorActions.setCoordStart({x: 1, y: 2}));
    state = inspector(state, inspectorActions.setCoordEnd({x: 3, y: 4}));
    expect(state.coordStart).toEqual({x: 1, y: 2});
    expect(state.coordEnd).toEqual({x: 3, y: 4});
    state = inspector(state, inspectorActions.clearCoordAction());
    expect(state.coordStart).toBeNull();
    expect(state.coordEnd).toBeNull();

    const bounds = {location: {x: 5, y: 6}, size: {width: 100, height: 50}};
    state = inspector(state, inspectorActions.setSearchedForElementBounds(bounds));
    expect(state.searchedForElementBounds).toEqual(bounds);
    state = inspector(state, inspectorActions.clearSearchedForElementBounds());
    expect(state.searchedForElementBounds).toBeNull();
  });

  it('should store session details including the driver instance reference', function () {
    const fakeDriver = {sessionId: 'sess-1'} as never;
    const serverDetails = {
      serverUrl: 'http://127.0.0.1:4723',
      serverUrlParts: {hostname: '127.0.0.1', port: '4723', path: '/', protocol: 'http:'},
    } as never;
    const state = inspector(
      initialState,
      inspectorActions.setSessionDetails({
        serverDetails,
        driver: fakeDriver,
        sessionCaps: {platformName: 'Android'},
        featureCaps: {platformName: 'android'},
        appMode: 'native',
        isUsingMjpegMode: true,
      }),
    );
    expect(state.driver).toBe(fakeDriver);
    expect(state.serverDetails).toEqual(serverDetails);
    expect(state.sessionCaps).toEqual({platformName: 'Android'});
    expect(state.featureCaps).toEqual({platformName: 'android'});
    expect(state.appMode).toBe('native');
    expect(state.isUsingMjpegMode).toBe(true);
  });
});
