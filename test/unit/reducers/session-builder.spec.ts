import {describe, expect, it, vi} from 'vitest';

import {
  NEW_SESSION_DONE,
  NEW_SESSION_LOADING,
  NEW_SESSION_REQUESTED,
  REMOVE_CAPABILITY,
  SET_CAPS_AND_SERVER,
  SET_STATE_FROM_FILE,
  SET_STATE_FROM_URL,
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

  it('should give the capabilities of a link distinct IDs and enable them', function () {
    const caps = [
      {id: 'x', type: 'text' as const, name: 'platformName', value: 'Android'},
      {id: 'x', type: 'text' as const, name: 'appium:app', value: 'app.apk', enabled: false},
    ];
    const loaded = builder(initialState, {type: SET_STATE_FROM_URL, state: {caps}});
    expect(loaded.caps.map(({enabled}) => enabled)).toEqual([true, false]);

    const removed = builder(loaded, {type: REMOVE_CAPABILITY, id: loaded.caps[0].id as string});
    expect(removed.caps.map(({name}) => name)).toEqual(['appium:app']);
  });

  it('should forget the loaded saved set when a session file is loaded', function () {
    const saved = builder(initialState, {
      type: SET_CAPS_AND_SERVER,
      server: {},
      serverType: 'remote',
      caps: [],
      uuid: 'saved-id',
      name: 'Saved set',
    });
    const loaded = builder(saved, {
      type: SET_STATE_FROM_FILE,
      sessionJSON: {version: 2, name: '', server: {}, serverType: 'remote', visibleProviders: [], caps: []},
    });
    expect(loaded.capsUUID).toBeNull();
    expect(loaded.capsName).toBeNull();
  });

  it('should return the same state for unrelated actions', function () {
    expect(builder(initialState, {type: 'UNKNOWN'} as never)).toBe(initialState);
  });
});
