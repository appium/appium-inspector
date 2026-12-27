import path from 'node:path';

import {startServer as startAppiumFakeDriverServer} from '@appium/fake-driver';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';

vi.mock('#local-polyfills', () => ({settings: {has: () => false, set: () => {}}}));
vi.mock('antd', () => ({notification: {error: vi.fn()}}));

import {applyClientMethod, SET_SESSION_DETAILS} from '../../app/common/renderer/actions/SessionInspector.js';
import {APP_MODE, NATIVE_APP, UNKNOWN_ERROR} from '../../app/common/renderer/constants/session-inspector.js';
import InspectorDriver from '../../app/common/renderer/lib/appium/inspector-driver.js';
import type WDSessionDriver from '../../app/common/renderer/lib/appium/session-driver.js';
import WDSessionStarter from '../../app/common/renderer/lib/appium/session-starter.js';
import store from '../../app/common/renderer/store.js';

const FAKE_DRIVER_PORT = 12122;

// The webview position fails in the webview for Fake, and in the native context for XCUITest
describe.each(['Fake', 'XCUITest'])('Refresh with failing requests (%s)', function (automationName) {
  let driver: WDSessionDriver;
  let server: Awaited<ReturnType<typeof startAppiumFakeDriverServer>>;

  const refresh = async (appMode: string = APP_MODE.NATIVE) => {
    store.dispatch({type: SET_SESSION_DETAILS, driver, appMode});
    await store.dispatch(applyClientMethod({methodName: 'getPageSource'}));
    return store.getState().inspector;
  };

  beforeAll(async function () {
    vi.stubGlobal('window', new EventTarget());
    server = await startAppiumFakeDriverServer(FAKE_DRIVER_PORT, '127.0.0.1');
    driver = await WDSessionStarter.newSession(
      {hostname: '127.0.0.1', port: FAKE_DRIVER_PORT, path: '/', connectionRetryCount: 0},
      {
        platformName: 'Fake',
        'appium:automationName': automationName,
        'appium:deviceName': 'Fake',
        'appium:app': path.resolve(__dirname, '..', 'fixtures', 'fake-app.xml'),
      },
    );
    vi.spyOn(driver, 'getAppiumContext');
  });

  afterAll(async function () {
    InspectorDriver.clearInstance();
    vi.unstubAllGlobals();
    await server.close();
  });

  it('should show the screenshot if only the source fails', async function () {
    const error = Object.assign(new Error('no root node'), {name: UNKNOWN_ERROR});
    vi.spyOn(driver, 'getPageSource').mockRejectedValueOnce(error);

    const {screenshot, sourceJSON, sourceError} = await refresh();

    expect(screenshot).toBeTruthy();
    expect(sourceJSON).toBeUndefined();
    expect(sourceError).toBe(error);
  });

  it('should show the screenshot if the webview elements cannot be positioned', async function () {
    await driver.switchAppiumContext('WEBVIEW_1');
    const {contexts, currentContext, screenshot, sourceJSON, sourceError} = await refresh(APP_MODE.WEB_HYBRID);
    const driverContext = await driver.getAppiumContext();
    await driver.switchAppiumContext(NATIVE_APP);

    expect(contexts).toHaveLength(3);
    expect(currentContext).toBe('WEBVIEW_1');
    expect(driverContext).toBe('WEBVIEW_1');
    expect(screenshot).toBeTruthy();
    expect(sourceJSON).toBeUndefined();
    expect(sourceError).toMatchObject({message: expect.stringContaining('execute/sync')});
  });

  it('should show the native context if the webview was closed', async function () {
    vi.mocked(driver.getAppiumContext).mockResolvedValueOnce('WEBVIEW_2');

    const {currentContext, sourceError} = await refresh(APP_MODE.WEB_HYBRID);

    expect(currentContext).toBe(NATIVE_APP);
    expect(sourceError).toBeTruthy();
    expect(await refresh(APP_MODE.WEB_HYBRID)).toMatchObject({
      currentContext: NATIVE_APP,
      sourceJSON: expect.anything(),
      sourceError: undefined,
    });
  });

  it('should replace the source and the screenshot with errors if the session has ended', async function () {
    const before = await refresh();
    expect(before).toMatchObject({sourceJSON: expect.anything(), screenshot: expect.anything()});

    await fetch(`http://127.0.0.1:${FAKE_DRIVER_PORT}/session/${driver.sessionId}`, {method: 'DELETE'});
    const after = await refresh();

    expect(after).toMatchObject({
      sourceJSON: undefined,
      sourceError: {name: 'invalid session id'},
      screenshot: undefined,
      screenshotError: {name: 'invalid session id'},
    });
  });
});
