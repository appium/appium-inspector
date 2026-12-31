import {beforeEach, describe, expect, it, vi} from 'vitest';

import {DRIVERS} from '../../../app/common/renderer/constants/common.js';
import {UNKNOWN_ERROR} from '../../../app/common/renderer/constants/session-inspector.js';
import InspectorDriver, {
  chromeContentViewSelector as contentViewSelector,
  chromeToolbarId as toolbarId,
} from '../../../app/common/renderer/lib/appium/inspector-driver.js';

const CHROME_PACKAGE = 'com.android.chrome';
const CONTENT_VIEW_KEY = `xpath:${contentViewSelector(CHROME_PACKAGE)}`;
const TOOLBAR_KEY = `id:${toolbarId(CHROME_PACKAGE)}`;

// Bounds reported by a Pixel 8 (1080x2400) with Chrome 158
const CONTENT_VIEW_RECT = {x: 0, y: 132, width: 1080, height: 2268};
const TOP_TOOLBAR_RECT = {x: 0, y: 132, width: 1080, height: 150};
const BOTTOM_TOOLBAR_RECT = {x: 0, y: 2187, width: 1080, height: 150};
// Differs from the content view top, so that falling back to the status bar is detectable
const STATUS_BAR_HEIGHT = 120;

const element = (rect) => ({getElementRect: vi.fn().mockResolvedValue(rect)});
const failingElement = (error) => ({getElementRect: vi.fn().mockRejectedValue(error)});
const webdriverError = (name) => Object.assign(new Error(name), {name});

describe('InspectorDriver webview viewport on Android', function () {
  let driver, inspector, webview, found, currentPackage;

  beforeEach(function () {
    webview = null;
    currentPackage = CHROME_PACKAGE;
    found = {
      [CONTENT_VIEW_KEY]: [element(CONTENT_VIEW_RECT)],
      [TOOLBAR_KEY]: [element(TOP_TOOLBAR_RECT)],
    };
    driver = {
      isAndroid: true,
      switchAppiumContext: vi.fn().mockResolvedValue(undefined),
      findElement: vi.fn(async () => {
        if (!webview) {
          throw webdriverError('no such element');
        }
        return webview;
      }),
      // Only the exact selectors used for Chrome find anything
      findElements: vi.fn(async (strategy, selector) => {
        const result = found[`${strategy}:${selector}`] ?? [];
        if (result instanceof Error) {
          throw result;
        }
        return result;
      }),
      executeScript: vi.fn(async (script) => {
        switch (script) {
          case 'mobile:getSystemBars':
            return {statusBar: {height: STATUS_BAR_HEIGHT}};
          case 'mobile:getCurrentPackage':
            return currentPackage;
          default:
            return undefined;
        }
      }),
    };
    inspector = new InspectorDriver(driver);
  });

  const recalculate = (automationName = DRIVERS.UIAUTOMATOR2) =>
    inspector.recalculateWebviewViewports({width: 1080, height: 2400}, 'CHROMIUM', automationName);

  const appliedOffsets = () => {
    const [, args] = driver.executeScript.mock.calls.at(-1);
    return {top: args[0].webviewTopOffset, left: args[0].webviewLeftOffset};
  };

  it('uses the WebView position when Chrome exposes the WebView', async function () {
    webview = element({x: 0, y: 289, width: 1080, height: 2072});

    await recalculate();

    expect(appliedOffsets()).toEqual({top: 289, left: 0});
    expect(driver.findElements).not.toHaveBeenCalled();
  });

  it('starts the viewport below the Chrome toolbar when Chrome exposes no WebView', async function () {
    await recalculate();

    expect(appliedOffsets()).toEqual({top: 282, left: 0});
    expect(driver.executeScript).not.toHaveBeenCalledWith('mobile:getSystemBars', []);
    expect(driver.switchAppiumContext).toHaveBeenLastCalledWith('CHROMIUM');
  });

  it('uses the left edge of the content view', async function () {
    found[CONTENT_VIEW_KEY] = [element({...CONTENT_VIEW_RECT, x: 40, width: 1040})];
    found[TOOLBAR_KEY] = [element({...TOP_TOOLBAR_RECT, x: 40, width: 1040})];

    await recalculate();

    expect(appliedOffsets()).toEqual({top: 282, left: 40});
  });

  it('uses the Chrome layout of other Chrome channels', async function () {
    currentPackage = 'com.chrome.beta';
    found = {
      [`xpath:${contentViewSelector('com.chrome.beta')}`]: [element(CONTENT_VIEW_RECT)],
      [`id:${toolbarId('com.chrome.beta')}`]: [element(TOP_TOOLBAR_RECT)],
    };

    await recalculate();

    expect(appliedOffsets()).toEqual({top: 282, left: 0});
  });

  it('starts the viewport at the content view when the toolbar is scrolled away', async function () {
    found[TOOLBAR_KEY] = [];

    await recalculate();

    expect(appliedOffsets().top).toBe(132);
  });

  it('starts the viewport at the content view when the toolbar is partly scrolled above it', async function () {
    found[TOOLBAR_KEY] = [element({...TOP_TOOLBAR_RECT, y: -150})];

    await recalculate();

    expect(appliedOffsets().top).toBe(132);
  });

  it('starts the viewport at the content view when the address bar is at the bottom', async function () {
    found[TOOLBAR_KEY] = [element(BOTTOM_TOOLBAR_RECT)];

    await recalculate();

    expect(appliedOffsets().top).toBe(132);
  });

  it.each([UNKNOWN_ERROR, 'invalid selector'])(
    'starts the viewport at the content view when the toolbar lookup fails with %s',
    async function (errorName) {
      found[TOOLBAR_KEY] = webdriverError(errorName);

      await recalculate();

      expect(appliedOffsets().top).toBe(132);
    },
  );

  it.each([UNKNOWN_ERROR, 'stale element reference'])(
    'starts the viewport at the content view when the toolbar position fails with %s',
    async function (errorName) {
      found[TOOLBAR_KEY] = [failingElement(webdriverError(errorName))];

      await recalculate();

      expect(appliedOffsets().top).toBe(132);
      expect(driver.switchAppiumContext).toHaveBeenLastCalledWith('CHROMIUM');
    },
  );

  it('falls back to the status bar height when the Chrome layout is not found', async function () {
    found[CONTENT_VIEW_KEY] = [];

    await recalculate();

    expect(appliedOffsets()).toEqual({top: STATUS_BAR_HEIGHT, left: 0});
    expect(driver.switchAppiumContext).toHaveBeenLastCalledWith('CHROMIUM');
  });

  it('falls back to the status bar height when the Chrome content view is ambiguous', async function () {
    found[CONTENT_VIEW_KEY] = [element(CONTENT_VIEW_RECT), element(CONTENT_VIEW_RECT)];

    await recalculate();

    expect(appliedOffsets()).toEqual({top: STATUS_BAR_HEIGHT, left: 0});
    expect(driver.switchAppiumContext).toHaveBeenLastCalledWith('CHROMIUM');
  });

  it.each([UNKNOWN_ERROR, 'invalid selector'])(
    'falls back to the status bar height when the content view lookup fails with %s',
    async function (errorName) {
      found[CONTENT_VIEW_KEY] = webdriverError(errorName);

      await recalculate();

      expect(appliedOffsets()).toEqual({top: STATUS_BAR_HEIGHT, left: 0});
      expect(driver.switchAppiumContext).toHaveBeenLastCalledWith('CHROMIUM');
    },
  );

  it.each([UNKNOWN_ERROR, 'stale element reference'])(
    'falls back to the status bar height when the content view position fails with %s',
    async function (errorName) {
      found[CONTENT_VIEW_KEY] = [failingElement(webdriverError(errorName))];

      await recalculate();

      expect(appliedOffsets()).toEqual({top: STATUS_BAR_HEIGHT, left: 0});
      expect(driver.switchAppiumContext).toHaveBeenLastCalledWith('CHROMIUM');
    },
  );

  it('does not look for the Chrome layout when another app is in the foreground', async function () {
    currentPackage = 'com.example.hybrid';

    await recalculate();

    expect(appliedOffsets()).toEqual({top: STATUS_BAR_HEIGHT, left: 0});
    expect(driver.switchAppiumContext).toHaveBeenLastCalledWith('CHROMIUM');
    expect(driver.findElements).not.toHaveBeenCalled();
  });

  it('does not look for the Chrome layout with Espresso', async function () {
    await recalculate(DRIVERS.ESPRESSO);

    expect(appliedOffsets()).toEqual({top: STATUS_BAR_HEIGHT, left: 0});
    expect(driver.switchAppiumContext).toHaveBeenLastCalledWith('CHROMIUM');
    expect(driver.executeScript).not.toHaveBeenCalledWith('mobile:getCurrentPackage', []);
    expect(driver.findElements).not.toHaveBeenCalled();
  });

  it('falls back to the status bar height when mobile:getCurrentPackage fails', async function () {
    driver.executeScript.mockImplementation(async (script) => {
      if (script === 'mobile:getCurrentPackage') {
        throw webdriverError('unknown command');
      }
      if (script === 'mobile:getSystemBars') {
        return {statusBar: {height: STATUS_BAR_HEIGHT}};
      }
      return undefined;
    });

    await recalculate();

    expect(appliedOffsets()).toEqual({top: STATUS_BAR_HEIGHT, left: 0});
    expect(driver.switchAppiumContext).toHaveBeenLastCalledWith('CHROMIUM');
  });

  it('restores the webview context and applies zero offsets when a non-fatal native offset lookup fails', async function () {
    webview = failingElement(webdriverError('stale element reference'));

    await recalculate();

    expect(appliedOffsets()).toEqual({top: 0, left: 0});
    expect(driver.switchAppiumContext).toHaveBeenLastCalledWith('CHROMIUM');
  });

  it('rethrows fatal unknown errors during native offset calculation', async function () {
    found[CONTENT_VIEW_KEY] = [];
    driver.executeScript.mockImplementation(async (script) => {
      if (script === 'mobile:getCurrentPackage') {
        return 'com.example.hybrid';
      }
      if (script === 'mobile:getSystemBars') {
        throw webdriverError(UNKNOWN_ERROR);
      }
      return undefined;
    });

    await expect(recalculate()).rejects.toMatchObject({name: UNKNOWN_ERROR});
  });
});
