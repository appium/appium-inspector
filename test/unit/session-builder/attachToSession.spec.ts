import {describe, expect, it, vi} from 'vitest';

import {newSession} from '../../../app/common/renderer/actions/SessionBuilder.js';
import WDSessionStarter from '../../../app/common/renderer/lib/appium/session-starter.js';
import {notification} from '../../../app/common/renderer/utils/notification.js';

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
vi.mock('../../../app/common/renderer/utils/notification.js', () => ({
  notification: {error: vi.fn<(args: unknown) => void>()},
}));
vi.mock('../../../app/common/renderer/lib/appium/session-starter.js', () => ({
  default: {attachToSession: vi.fn<() => unknown>(), newSession: vi.fn<() => unknown>()},
}));

function getState(capabilities: Record<string, unknown>) {
  return () => ({
    builder: {
      server: {remote: {hostname: 'localhost', port: 4723}},
      serverType: 'remote',
      runningAppiumSessions: [{id: 'sess1', capabilities}],
    },
  });
}

describe('SessionBuilder actions', function () {
  describe('#newSession (attaching)', function () {
    it('should fail with an error if the attached session has no platform name', async function () {
      const dispatch = vi.fn<(action: unknown) => void>();
      const result = await newSession(null, 'sess1')(dispatch, getState({}) as never, undefined);
      expect(result).toBe(false);
      expect(WDSessionStarter.attachToSession).not.toHaveBeenCalled();
      expect(notification.error).toHaveBeenCalledWith(
        expect.objectContaining({description: 'attachSessionNotRunning'}),
      );
    });
  });
});
