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

const NEW_URL = 'http://localhost:4723/session/sess1/appium/capabilities';
const OLD_URL = 'http://localhost:4723/session/sess1';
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

// Answers the known paths with the given values, and any other path the way Appium answers an unknown one
function mockServer(values: Record<string, unknown>) {
  fetchMock.mockImplementation((request) => {
    const path = Object.keys(values).find((known) => request.url.endsWith(known));
    return Promise.resolve(
      path === undefined
        ? Response.json({value: {error: 'unknown command', message: '', stacktrace: ''}}, {status: 404})
        : Response.json({value: values[path]}),
    );
  });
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
      vi.useRealTimers();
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

    it('should attach to a session on a server without the get session endpoint', async function () {
      mockServer({'/session/sess1/appium/capabilities': {capabilities: IOS_CAPS}});
      expect(await attach()).toBe(true);
      expect(getRequestedUrls()).toEqual([NEW_URL]);
      expectAttached(IOS_CAPS, {isIOS: true, isAndroid: false});
    });

    it.each([
      ['is unknown', {}],
      ['returns nothing', {'/session/sess1/appium/capabilities': null}],
      ['returns no capabilities', {'/session/sess1/appium/capabilities': {}}],
      ['returns no platform name', {'/session/sess1/appium/capabilities': {capabilities: {deviceName: 'Pixel'}}}],
    ])('should use the get session endpoint if the capabilities endpoint %s', async function (_, values) {
      const caps = {platformName: 'Android'};
      mockServer({...values, '/session/sess1': caps});
      expect(await attach()).toBe(true);
      expect(getRequestedUrls()).toEqual([NEW_URL, OLD_URL]);
      expectAttached(caps, {isIOS: false, isAndroid: true});
    });

    it('should fail with an error if neither endpoint knows the session', async function () {
      mockServer({});
      expect(await attach()).toBe(false);
      expect(getRequestedUrls()).toEqual([NEW_URL, OLD_URL]);
      expectNotRunning();
    });

    it('should not wait for a second endpoint if the server does not answer', async function () {
      vi.useFakeTimers();
      fetchMock.mockReturnValue(new Promise(() => {}));
      const result = attach();
      await vi.advanceTimersByTimeAsync(6 * 60 * 1000);
      expect(await result).toBe(false);
      expect(getRequestedUrls()).toEqual([NEW_URL]);
      expectNotRunning();
    });

    it.each([
      ['capabilities', {'/session/sess1/appium/capabilities': {capabilities: {desired: IOS_CAPS}}}],
      ['get session', {'/session/sess1': {capabilities: {desired: IOS_CAPS}}}],
    ])('should unwrap TestMu AI capabilities from the %s endpoint', async function (_, values) {
      mockServer(values);
      expect(await attach(getState([], 'lambdatest'))).toBe(true);
      expectAttached(IOS_CAPS, {isIOS: true, isAndroid: false});
    });
  });
});
