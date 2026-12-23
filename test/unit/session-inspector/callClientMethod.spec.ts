import {beforeEach, describe, expect, it, vi} from 'vitest';

import {
  METHOD_CALL_DONE,
  applyClientMethod,
  callClientMethod,
} from '../../../app/common/renderer/actions/SessionInspector.js';
import InspectorDriver from '../../../app/common/renderer/lib/appium/inspector-driver.js';

vi.mock('../../../app/common/renderer/utils/logger.js', () => ({
  log: {debug: () => {}, error: () => {}, info: () => {}, warn: () => {}},
}));
vi.mock('i18next', () => ({
  default: {isInitialized: true, use: () => ({}), init: () => {}, t: (key: string) => key},
}));
vi.mock('../../../app/common/renderer/polyfills.js', () => ({
  setSetting: () => Promise.resolve(),
  getSetting: () => Promise.resolve(false),
  openLink: () => {},
  setTheme: () => {},
  updateLanguage: () => {},
  localesPath: '',
  loadSessionFileIfOpened: () => Promise.resolve(null),
}));
vi.mock('../../../app/common/renderer/utils/notification.js', () => ({
  notification: {error: () => {}, info: () => {}},
}));
vi.mock('../../../app/common/renderer/lib/appium/inspector-driver.js', () => ({
  default: {instance: vi.fn<() => unknown>(), clearInstance: () => {}},
}));

function setup(autoSessionRestart: boolean, runError: Error) {
  vi.mocked(InspectorDriver.instance).mockReturnValue({run: () => Promise.reject(runError)} as never);
  const dispatch = vi.fn<(action: unknown) => void>();
  const getState = (() => ({inspector: {driver: {}, autoSessionRestart}})) as never;
  return {dispatch, getState};
}

describe('SessionInspector actions', function () {
  describe('#callClientMethod', function () {
    beforeEach(function () {
      vi.clearAllMocks();
    });

    it('should resolve undefined if the call failed and the session is not restarted', async function () {
      const {dispatch, getState} = setup(false, new Error('boom'));
      const result = await callClientMethod({methodName: 'getPageSource'})(dispatch, getState, undefined);
      expect(result).toBeUndefined();
      expect(dispatch).toHaveBeenCalledWith({type: METHOD_CALL_DONE});
    });

    it('should resolve an empty result if auto restart is on and the error does not need a restart', async function () {
      const {dispatch, getState} = setup(true, new Error('boom'));
      const result = await callClientMethod({methodName: 'getPageSource'})(dispatch, getState, undefined);
      expect(result).toEqual({});
      expect(dispatch).toHaveBeenCalledWith({type: METHOD_CALL_DONE});
    });
  });

  describe('#applyClientMethod', function () {
    it('should stop with an error if the client method call failed', async function () {
      const {dispatch, getState} = setup(false, new Error('boom'));
      await expect(applyClientMethod({methodName: 'getPageSource'})(dispatch, getState, undefined)).rejects.toThrow(
        'The client method call failed',
      );
    });
  });
});
