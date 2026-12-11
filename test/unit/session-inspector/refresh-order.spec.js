import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

import {APP_MODE, NATIVE_APP, REFRESH_DELAY_MILLIS} from '../../../app/common/renderer/constants/session-inspector.js';
import InspectorDriver from '../../../app/common/renderer/lib/appium/inspector-driver.js';

describe('InspectorDriver refresh order', function () {
  const source = '<hierarchy/>';
  const screenshot = 'screenshot';
  const windowSize = {x: 0, y: 0, width: 320, height: 640};
  let driver, inspector;

  beforeEach(function () {
    vi.useFakeTimers();
    driver = {
      client: {capabilities: {platformName: 'iOS'}},
      getPageSource: vi.fn().mockResolvedValue(source),
      takeScreenshot: vi.fn().mockResolvedValue(screenshot),
      getWindowRect: vi.fn().mockResolvedValue(windowSize),
      getWindowHandles: vi.fn().mockResolvedValue(['123']),
      getWindowHandle: vi.fn().mockResolvedValue('123'),
      switchToWindow: vi.fn().mockResolvedValue(null),
    };
    inspector = new InspectorDriver(driver);
  });

  afterEach(function () {
    vi.useRealTimers();
  });

  it('requests the screenshot first and starts the source without waiting for the screenshot by default', async function () {
    const pendingScreenshot = Promise.withResolvers();
    driver.takeScreenshot.mockReturnValue(pendingScreenshot.promise);
    const refresh = inspector.run({methodName: 'getPageSource'});
    await vi.advanceTimersByTimeAsync(REFRESH_DELAY_MILLIS);

    expect(driver.takeScreenshot).toHaveBeenCalledBefore(driver.getPageSource);
    expect(driver.getPageSource).toHaveBeenCalledOnce();
    pendingScreenshot.resolve(screenshot);
    expect(await refresh).toEqual({source, screenshot, windowSize, commandRes: {}});
  });

  it('requests the source first and starts the screenshot and window requests while it is pending', async function () {
    const pendingSource = Promise.withResolvers();
    driver.getPageSource.mockReturnValue(pendingSource.promise);
    const refresh = inspector.run({methodName: 'getPageSource', preferSourceFirst: true});
    await vi.advanceTimersByTimeAsync(REFRESH_DELAY_MILLIS);

    expect(driver.getPageSource).toHaveBeenCalledBefore(driver.takeScreenshot);
    expect(driver.getWindowRect).toHaveBeenCalledOnce();
    expect(driver.takeScreenshot).toHaveBeenCalledOnce();
    pendingSource.resolve(source);
    expect(await refresh).toEqual({source, screenshot, windowSize, commandRes: {}});
    expect(driver.getPageSource).toHaveBeenCalledOnce();
  });

  it('starts the source before the window size when source-first mode skips screenshots', async function () {
    const pendingSource = Promise.withResolvers();
    driver.getPageSource.mockReturnValue(pendingSource.promise);
    const refresh = inspector.run({methodName: 'getPageSource', skipScreenshot: true, preferSourceFirst: true});
    await vi.advanceTimersByTimeAsync(REFRESH_DELAY_MILLIS);

    expect(driver.getPageSource).toHaveBeenCalledBefore(driver.getWindowRect);
    expect(driver.getPageSource).toHaveBeenCalledOnce();
    expect(driver.getWindowRect).toHaveBeenCalledOnce();
    pendingSource.resolve(source);
    expect(await refresh).toEqual({source, windowSize, commandRes: {}});
    expect(driver.takeScreenshot).not.toHaveBeenCalled();
  });

  it('still returns the screenshot if the source request reports an error in source-first mode', async function () {
    const sourceError = new Error('Page source unavailable');
    driver.getPageSource.mockRejectedValue(sourceError);
    const refresh = inspector.run({methodName: 'getPageSource', preferSourceFirst: true});
    await vi.advanceTimersByTimeAsync(REFRESH_DELAY_MILLIS);

    expect(await refresh).toEqual({sourceError, screenshot, windowSize, commandRes: {}});
    expect(driver.getPageSource).toHaveBeenCalledOnce();
  });

  it('skips the handle commands unless they are requested', async function () {
    const pending = inspector.run({methodName: 'getPageSource'});
    await vi.advanceTimersByTimeAsync(REFRESH_DELAY_MILLIS);
    expect(await pending).not.toHaveProperty('windowHandleUpdate');
    expect(driver.getWindowHandles).not.toHaveBeenCalled();
    expect(driver.getWindowHandle).not.toHaveBeenCalled();
  });

  it('returns the normal refresh while the window handle requests are pending', async function () {
    const pendingHandles = Promise.withResolvers();
    driver.getWindowHandles.mockReturnValue(pendingHandles.promise);
    const pending = inspector.run({methodName: 'getPageSource', includeWindowHandles: true});
    await vi.advanceTimersByTimeAsync(REFRESH_DELAY_MILLIS);
    expect(driver.getWindowHandles).toHaveBeenCalledOnce();
    expect(driver.getWindowHandle).toHaveBeenCalledOnce();
    const {windowHandleUpdate, ...result} = await pending;
    expect(result).toEqual({source, screenshot, windowSize, commandRes: {}});
    pendingHandles.resolve(['123', '456']);
    expect(await windowHandleUpdate).toEqual({handles: ['123', '456'], currentHandle: '123'});
  });

  it('waits for the webview context to be restored before requesting window handles', async function () {
    driver.capabilities = {automationName: 'Mac2'};
    driver.getAppiumContext = vi.fn().mockResolvedValue('WEBVIEW_1');
    const restored = Promise.withResolvers();
    driver.switchAppiumContext = vi.fn().mockResolvedValueOnce(undefined).mockReturnValueOnce(restored.promise);
    driver.executeScript = vi.fn().mockResolvedValue([{id: NATIVE_APP}, {id: 'WEBVIEW_1'}]);

    const pending = inspector.run({
      methodName: 'getPageSource',
      appMode: APP_MODE.WEB_HYBRID,
      includeWindowHandles: true,
    });
    await vi.advanceTimersByTimeAsync(REFRESH_DELAY_MILLIS);
    expect(driver.executeScript).toHaveBeenCalledWith('macos:getContexts', []);
    expect(driver.switchAppiumContext).toHaveBeenNthCalledWith(1, NATIVE_APP);
    expect(driver.switchAppiumContext).toHaveBeenNthCalledWith(2, 'WEBVIEW_1');
    expect(driver.getWindowHandles).not.toHaveBeenCalled();
    expect(driver.getWindowHandle).not.toHaveBeenCalled();

    restored.resolve();
    const {windowHandleUpdate} = await pending;
    expect(await windowHandleUpdate).toEqual({handles: ['123'], currentHandle: '123'});
  });

  it('returns the handle list when the driver cannot report the current window', async function () {
    driver.getWindowHandle.mockRejectedValue(new Error('No active window'));
    expect(await inspector.getWindowHandlesUpdate()).toEqual({handles: ['123'], currentHandle: undefined});
  });

  it('reports an unsupported window command even when the current handle request is pending', async function () {
    driver.getWindowHandles.mockRejectedValue(Object.assign(new Error('Not implemented'), {name: 'unknown command'}));
    const pendingCurrent = Promise.withResolvers();
    driver.getWindowHandle.mockReturnValue(pendingCurrent.promise);
    expect(await inspector.getWindowHandlesUpdate()).toEqual({unavailable: true, unsupported: true});
    pendingCurrent.resolve('123');
  });
});
