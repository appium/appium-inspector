import {describe, expect, it, vi} from 'vitest';

import {
  ADD_ASSIGNED_VAR_CACHE,
  CLEAR_ASSIGNED_VAR_CACHE,
  GET_FIND_ELEMENTS_TIMES_COMPLETED,
  SET_OPTIMAL_LOCATORS,
} from '../../../app/common/renderer/actions/SessionInspector.js';
import inspector from '../../../app/common/renderer/reducers/SessionInspector.js';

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

const initialState = inspector(undefined, {type: '@@INIT'} as never);

describe('session inspector reducer', function () {
  it('should reset the find element times if they could not be retrieved', function () {
    const state = inspector(initialState, {type: GET_FIND_ELEMENTS_TIMES_COMPLETED});
    expect(state.findElementsExecutionTimes).toEqual([]);
    expect(state.isFindingElementsTimes).toBe(false);
  });

  it('should clear the assigned variable cache to an empty object', function () {
    const withVar = inspector(initialState, {type: ADD_ASSIGNED_VAR_CACHE, varName: 'el1'});
    expect(withVar.assignedVarCache).toEqual({el1: true});
    expect(inspector(withVar, {type: CLEAR_ASSIGNED_VAR_CACHE}).assignedVarCache).toEqual({});
  });

  it('should ignore optimal locators if no element is selected', function () {
    expect(inspector(initialState, {type: SET_OPTIMAL_LOCATORS, strategyMap: []})).toBe(initialState);
  });

  it('should return the same state for unrelated actions', function () {
    expect(inspector(initialState, {type: 'UNKNOWN'} as never)).toBe(initialState);
  });
});
