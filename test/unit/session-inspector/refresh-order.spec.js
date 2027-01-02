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

  describe('in web/hybrid mode', function () {
    const WEBVIEW = 'WEBVIEW_1';
    const contexts = [{id: NATIVE_APP}, {id: WEBVIEW}];
    const htmlSource = (attrs) => `<html><body><div${attrs}>Hello</div></body></html>`;
    const sourceWithPositions = htmlSource(' width="30" height="40" x="10" y="20"');

    beforeEach(function () {
      // Like in a real webview, the page only has the element positions once the position script has run
      let positions = '';
      driver.getAppiumContext = vi.fn().mockResolvedValue(WEBVIEW);
      driver.switchAppiumContext = vi.fn().mockResolvedValue(null);
      driver.executeScript = vi.fn(async (script) => {
        if (script === 'mobile:getContexts') {
          return contexts;
        }
        positions =
          ' data-appium-inspector-width="30" data-appium-inspector-height="40"' +
          ' data-appium-inspector-x="10" data-appium-inspector-y="20"';
      });
      driver.getPageSource.mockImplementation(async () => htmlSource(positions));
    });

    const refreshHybrid = async (params) => {
      const refresh = inspector.run({methodName: 'getPageSource', appMode: APP_MODE.WEB_HYBRID, ...params});
      await vi.advanceTimersByTimeAsync(REFRESH_DELAY_MILLIS);
      return await refresh;
    };

    it.each([false, true])(
      'returns the webview source with the positions set by the same refresh (source first: %s)',
      async function (preferSourceFirst) {
        expect(await refreshHybrid({preferSourceFirst})).toEqual({
          source: sourceWithPositions,
          screenshot,
          windowSize,
          contexts,
          contextsError: undefined,
          currentContext: WEBVIEW,
          commandRes: {},
        });
        expect(driver.getPageSource).toHaveBeenCalledOnce();
      },
    );

    it('keeps the screenshot and contexts if the webview source cannot be retrieved', async function () {
      const sourceError = new Error('Could not get the source');
      driver.getPageSource.mockRejectedValue(sourceError);

      expect(await refreshHybrid()).toEqual({
        sourceError,
        screenshot,
        windowSize,
        contexts,
        contextsError: undefined,
        currentContext: WEBVIEW,
        commandRes: {},
      });
    });

    it('still requests the source first in the native context', async function () {
      driver.getAppiumContext.mockResolvedValue(NATIVE_APP);
      driver.getPageSource.mockResolvedValue(source);

      const result = await refreshHybrid({preferSourceFirst: true});

      expect(result).toMatchObject({source, screenshot, windowSize, contexts, currentContext: NATIVE_APP});
      expect(driver.getPageSource).toHaveBeenCalledBefore(driver.takeScreenshot);
      expect(driver.getPageSource).toHaveBeenCalledOnce();
    });

    it('still returns the source if the driver does not support contexts', async function () {
      const currentContextError = new Error('Method is not implemented');
      driver.getAppiumContext.mockRejectedValue(currentContextError);
      driver.getPageSource.mockResolvedValue(source);

      expect(await refreshHybrid()).toEqual({source, screenshot, windowSize, currentContextError, commandRes: {}});
      expect(driver.executeScript).not.toHaveBeenCalled();
    });
  });
});
