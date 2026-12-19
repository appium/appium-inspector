import {describe, expect, it, vi} from 'vitest';

import {
  NEW_SESSION_DONE,
  NEW_SESSION_LOADING,
  NEW_SESSION_REQUESTED,
} from '../../../app/common/renderer/actions/SessionBuilder.js';
import builder from '../../../app/common/renderer/reducers/SessionBuilder.js';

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

const initialState = builder(undefined, {type: '@@INIT'} as never);

describe('session builder reducer', function () {
  it('should replace the requested flag with the loading flag and remove both when done', function () {
    const requested = builder(initialState, {type: NEW_SESSION_REQUESTED});
    expect(requested.newSessionRequested).toBe(true);

    const loading = builder(requested, {type: NEW_SESSION_LOADING});
    expect(loading.newSessionLoading).toBe(true);
    expect(loading).not.toHaveProperty('newSessionRequested');

    const done = builder(loading, {type: NEW_SESSION_DONE});
    expect(done).not.toHaveProperty('newSessionLoading');
  });

  it('should return the same state for unrelated actions', function () {
    expect(builder(initialState, {type: 'UNKNOWN'} as never)).toBe(initialState);
  });
});
