import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

const {showErrorMock, notificationMock} = vi.hoisted(() => ({
  showErrorMock: vi.fn(),
  notificationMock: {info: vi.fn(), error: vi.fn()},
}));

vi.mock('../../../app/common/renderer/utils/logger.js', () => ({
  log: {debug: vi.fn(), error: vi.fn(), info: vi.fn(), warn: vi.fn()},
}));

vi.mock('i18next', () => ({
  default: {
    isInitialized: true,
    use: vi.fn().mockReturnThis(),
    init: vi.fn(),
    t: (key) => key,
  },
}));

vi.mock('../../../app/common/renderer/polyfills.js', () => ({
  setSetting: vi.fn(() => Promise.resolve()),
  getSetting: vi.fn(() => Promise.resolve(null)),
  openLink: vi.fn(),
  setTheme: vi.fn(),
  updateLanguage: vi.fn(),
  localesPath: '',
  loadSessionFileIfOpened: vi.fn().mockResolvedValue(null),
}));

vi.mock('../../../app/common/renderer/actions/SessionBuilder.js', () => ({
  newSession: vi.fn(() => vi.fn().mockResolvedValue(undefined)),
  showError: showErrorMock,
}));

vi.mock('../../../app/common/renderer/utils/notification.js', () => ({
  notification: notificationMock,
}));

import {compareLocators, METHOD_CALL_DONE} from '../../../app/common/renderer/actions/SessionInspector.js';
import {UNKNOWN_ERROR} from '../../../app/common/renderer/constants/session-inspector.js';
import InspectorDriver from '../../../app/common/renderer/lib/appium/inspector-driver.js';

describe('SessionInspector#compareLocators', () => {
  let dispatch;
  let driver;

  beforeEach(() => {
    InspectorDriver.clearInstance();
    dispatch = vi.fn();
    driver = {
      findElements: vi.fn(),
    };
    showErrorMock.mockReset();
    notificationMock.info.mockReset();
    notificationMock.error.mockReset();
    vi.stubGlobal('window', {dispatchEvent: vi.fn()});
  });

  afterEach(() => {
    InspectorDriver.clearInstance();
    vi.unstubAllGlobals();
  });

  it('keeps per-locator errors in the result list without showing a session error toast', async () => {
    driver.findElements
      .mockResolvedValueOnce([{elementId: 'el-1'}])
      .mockRejectedValueOnce(Object.assign(new Error('Invalid selector'), {name: 'invalid selector'}));

    const getState = () => ({inspector: {driver, autoSessionRestart: false}});
    const results = await compareLocators([
      {id: 'locator-1', strategy: 'id', selector: 'ok'},
      {id: 'locator-2', strategy: 'xpath', selector: 'bad['},
    ])(dispatch, getState);

    expect(results).toHaveLength(2);
    expect(results[0]).toMatchObject({id: 'locator-1', elementIds: ['el-1']});
    expect(results[1]).toMatchObject({id: 'locator-2', error: 'Invalid selector'});
    expect(showErrorMock).not.toHaveBeenCalled();
  });

  it('aborts on dead session error, reports it once via showError, and returns null', async () => {
    const deadSessionError = Object.assign(new Error('A session is either terminated or not started'), {
      name: 'invalid session id',
    });
    driver.findElements.mockRejectedValue(deadSessionError);

    const getState = () => ({inspector: {driver, autoSessionRestart: false}});
    const results = await compareLocators([
      {id: 'locator-1', strategy: 'id', selector: 'first'},
      {id: 'locator-2', strategy: 'xpath', selector: '//second'},
    ])(dispatch, getState);

    expect(results).toBeNull();
    expect(driver.findElements).toHaveBeenCalledTimes(1);
    expect(showErrorMock).toHaveBeenCalledWith(deadSessionError, {methodName: 'findElements', secs: 10});
    expect(dispatch).toHaveBeenCalledWith({type: METHOD_CALL_DONE});
  });

  it('delegates unknown session errors to autoSessionRestart when enabled', async () => {
    const unknownErr = Object.assign(new Error('Session Expired'), {name: UNKNOWN_ERROR});
    driver.findElements.mockRejectedValue(unknownErr);
    driver.deleteSession = vi.fn().mockResolvedValue(undefined);
    driver.getPageSource = vi.fn().mockResolvedValue('<hierarchy/>');
    driver.takeScreenshot = vi.fn().mockResolvedValue('png');
    driver.getWindowRect = vi.fn().mockResolvedValue({x: 0, y: 0, width: 100, height: 100});
    driver.getSettings = vi.fn().mockResolvedValue({});
    driver.client = {capabilities: {platformName: 'iOS'}};

    const getState = () => ({
      inspector: {
        driver,
        autoSessionRestart: true,
        isSourceRefreshOn: false,
        isUsingMjpegMode: true,
      },
      builder: {caps: []},
    });

    const results = await compareLocators([
      {id: 'locator-1', strategy: 'id', selector: 'first'},
      {id: 'locator-2', strategy: 'xpath', selector: '//second'},
    ])(dispatch, getState);

    expect(results).toBeNull();
    expect(driver.findElements).toHaveBeenCalledTimes(1);
    expect(showErrorMock).toHaveBeenCalledWith(unknownErr, {methodName: 'findElements', secs: 3});
    expect(notificationMock.info).toHaveBeenCalledTimes(1);
  });
});
