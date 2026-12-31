import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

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

const CAPS_URL = 'http://localhost:4723/session/sess1/appium/capabilities';
const IOS_CAPS = {platformName: 'iOS', deviceName: 'iPhone'};

const fetchMock = vi.fn<(request: Request) => Promise<Response>>();

function getState(
  runningAppiumSessions: {id: string; capabilities: Record<string, unknown>}[] = [],
  serverType = 'remote',
) {
  return () => ({
    builder: {
      server: {
        remote: {hostname: 'localhost', port: 4723},
        lambdatest: {username: 'user', accessKey: 'key'},
      },
      serverType,
      runningAppiumSessions,
    },
  });
}

function mockServer(value: unknown, status = 200) {
  fetchMock.mockImplementation(() => Promise.resolve(Response.json({value}, {status})));
}

const attach = (state = getState()) =>
  newSession(null, 'sess1')(vi.fn<(action: unknown) => void>(), state as never, undefined);

const getRequestedUrls = () => fetchMock.mock.calls.map(([request]) => request.url);

function expectAttached(caps: Record<string, unknown>, opts: {isIOS: boolean; isAndroid: boolean}) {
  expect(notification.error).not.toHaveBeenCalled();
  expect(WDSessionStarter.attachToSession).toHaveBeenCalledExactlyOnceWith(
    'sess1',
    expect.objectContaining(opts),
    caps,
  );
}

function expectNotRunning() {
  expect(WDSessionStarter.attachToSession).not.toHaveBeenCalled();
  expect(notification.error).toHaveBeenCalledWith(expect.objectContaining({description: 'attachSessionNotRunning'}));
}

describe('SessionBuilder actions', function () {
  describe('#newSession (attaching)', function () {
    beforeEach(function () {
      vi.clearAllMocks();
      vi.stubGlobal('fetch', fetchMock);
      vi.mocked(WDSessionStarter.attachToSession).mockReturnValue({capabilities: {}} as never);
    });

    afterEach(function () {
      vi.unstubAllGlobals();
    });

    it('should fail with an error if the attached session has no platform name', async function () {
      expect(await attach(getState([{id: 'sess1', capabilities: {}}]))).toBe(false);
      expectNotRunning();
    });

    it('should not request the capabilities of a discovered session', async function () {
      expect(await attach(getState([{id: 'sess1', capabilities: IOS_CAPS}]))).toBe(true);
      expect(fetchMock).not.toHaveBeenCalled();
      expectAttached(IOS_CAPS, {isIOS: true, isAndroid: false});
    });

    it('should request the capabilities of a session that was not discovered', async function () {
      mockServer({capabilities: IOS_CAPS});
      expect(await attach()).toBe(true);
      expect(getRequestedUrls()).toEqual([CAPS_URL]);
      expectAttached(IOS_CAPS, {isIOS: true, isAndroid: false});
    });

    it.each([
      ['nothing', null],
      ['no capabilities', {}],
      ['no platform name', {capabilities: {deviceName: 'Pixel'}}],
    ])('should fail with an error if the server returns %s', async function (_, value) {
      mockServer(value);
      expect(await attach()).toBe(false);
      expectNotRunning();
    });

    it('should fail with an error if the server does not know the session', async function () {
      mockServer({error: 'invalid session id', message: '', stacktrace: ''}, 404);
      expect(await attach()).toBe(false);
      expect(getRequestedUrls()).toEqual([CAPS_URL]);
      expectNotRunning();
    });

    it('should unwrap TestMu AI capabilities', async function () {
      mockServer({capabilities: {desired: IOS_CAPS}});
      expect(await attach(getState([], 'lambdatest'))).toBe(true);
      expectAttached(IOS_CAPS, {isIOS: true, isAndroid: false});
    });
  });
});
