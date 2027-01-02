import path from 'node:path';

import {startServer as startAppiumFakeDriverServer} from '@appium/fake-driver';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';

vi.mock('#local-polyfills', () => ({settings: {has: () => false, set: () => {}}}));
vi.mock('antd', () => ({notification: {error: vi.fn<(args: unknown) => void>()}}));

import {
  applyClientMethod,
  clearRecording,
  pauseRecording,
  SET_SESSION_DETAILS,
  startRecording,
} from '../../app/common/renderer/actions/SessionInspector.js';
import {APP_MODE, NATIVE_APP, UNKNOWN_ERROR} from '../../app/common/renderer/constants/session-inspector.js';
import InspectorDriver from '../../app/common/renderer/lib/appium/inspector-driver.js';
import type WDSessionDriver from '../../app/common/renderer/lib/appium/session-driver.js';
import WDSessionStarter from '../../app/common/renderer/lib/appium/session-starter.js';
import store from '../../app/common/renderer/store.js';
import type {InspectorRunParams} from '../../app/common/renderer/types/inspector-driver.js';

const FAKE_DRIVER_PORT = 12122;
const LIST_ITEM = {strategy: 'xpath', selector: '//MockListItem'};

const unknownError = (message: string) => Object.assign(new Error(message), {name: UNKNOWN_ERROR});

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
    vi.spyOn(driver, 'getPageSource');
    vi.spyOn(driver, 'getWindowRect');
    vi.spyOn(driver, 'switchAppiumContext');
    vi.spyOn(driver, 'takeScreenshot');
  });

  afterAll(async function () {
    InspectorDriver.clearInstance();
    vi.unstubAllGlobals();
    await server.close();
  });

  it('should show the screenshot if only the source fails', async function () {
    const error = unknownError('no root node');
    vi.mocked(driver.getPageSource).mockRejectedValueOnce(error);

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

  it('should keep the last window size if it cannot be read again', async function () {
    const {windowSize} = await refresh();
    const error = unknownError('no window');
    vi.mocked(driver.getWindowRect).mockRejectedValueOnce(error);

    const after = await refresh();

    expect(windowSize).toMatchObject({width: expect.any(Number), height: expect.any(Number)});
    expect(after).toMatchObject({windowSize, windowSizeError: error, sourceJSON: expect.anything()});
  });

  it('should record a successful action if its refresh fails', async function () {
    const {id: elementId} = await InspectorDriver.instance(driver).fetchElement(LIST_ITEM);
    vi.mocked(driver.getPageSource).mockRejectedValueOnce(unknownError('no root node'));
    vi.mocked(driver.takeScreenshot).mockRejectedValueOnce(unknownError('secure screen'));

    store.dispatch(startRecording());
    await store.dispatch(applyClientMethod({methodName: 'elementClick', elementId}));
    const {recordedActions} = store.getState().inspector;
    store.dispatch(pauseRecording());
    store.dispatch(clearRecording());

    expect(recordedActions).toMatchObject([
      {action: 'findAndAssign', params: [LIST_ITEM.strategy, LIST_ITEM.selector, 'el1', false]},
      {action: 'elementClick', params: ['el1', undefined]},
    ]);
  });

  describe('with the session reload', function () {
    const run = (params: InspectorRunParams = {}) =>
      InspectorDriver.instance(driver).run({methodName: 'getPageSource', autoSessionRestart: true, ...params});

    it.each([
      ['getPageSource', {}],
      ['getPageSource', {preferSourceFirst: true}],
      ['getWindowRect', {}],
      ['takeScreenshot', {}],
    ] as const)('should throw an unknown error of %s (%o)', async function (method, params) {
      const error = unknownError('socket hang up');
      vi.mocked(driver[method]).mockRejectedValueOnce(error);

      await expect(run(params)).rejects.toBe(error);
    });

    it('should throw an unknown error of a context switch', async function () {
      const error = unknownError('socket hang up');
      vi.mocked(driver.getAppiumContext).mockResolvedValueOnce('WEBVIEW_1');
      vi.mocked(driver.switchAppiumContext).mockRejectedValueOnce(error);

      await expect(run({appMode: APP_MODE.WEB_HYBRID})).rejects.toBe(error);
    });

    it('should throw an unknown error of the refresh after an element action', async function () {
      const {id: elementId} = await InspectorDriver.instance(driver).fetchElement(LIST_ITEM);
      const error = unknownError('socket hang up');
      vi.mocked(driver.takeScreenshot).mockRejectedValueOnce(error);

      await expect(run({methodName: 'elementClick', elementId})).rejects.toBe(error);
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
