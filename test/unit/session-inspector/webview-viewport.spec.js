import {beforeEach, describe, expect, it, vi} from 'vitest';

import {UNKNOWN_ERROR} from '../../../app/common/renderer/constants/session-inspector.js';
import InspectorDriver from '../../../app/common/renderer/lib/appium/inspector-driver.js';

const CONTENT_VIEW_SELECTOR =
  '//*[@resource-id="com.android.chrome:id/compositor_view_holder"]/*[not(*) and not(@class="android.view.SurfaceView")]';
const TOOLBAR_ID = 'com.android.chrome:id/control_container';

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
  let driver, inspector, webview, found;

  beforeEach(function () {
    webview = null;
    found = {
      [`xpath:${CONTENT_VIEW_SELECTOR}`]: [element(CONTENT_VIEW_RECT)],
      [`id:${TOOLBAR_ID}`]: [element(TOP_TOOLBAR_RECT)],
    };
    driver = {
      isAndroid: true,
      capabilities: {automationName: 'UiAutomator2'},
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
      executeScript: vi.fn(async (script) =>
        script === 'mobile:getSystemBars' ? {statusBar: {height: STATUS_BAR_HEIGHT}} : undefined,
      ),
    };
    inspector = new InspectorDriver(driver);
  });

  const recalculate = () => inspector.recalculateWebviewViewports({width: 1080, height: 2400}, 'CHROMIUM');

  const appliedTopOffset = () => {
    const [, args] = driver.executeScript.mock.calls.at(-1);
    expect(args[0].webviewLeftOffset).toBe(0);
    return args[0].webviewTopOffset;
  };

  it('uses the WebView position when Chrome exposes the WebView', async function () {
    webview = element({x: 0, y: 289, width: 1080, height: 2072});

    await recalculate();

    expect(appliedTopOffset()).toBe(289);
    expect(driver.findElements).not.toHaveBeenCalled();
  });

  it('starts the viewport below the Chrome toolbar when Chrome exposes no WebView', async function () {
    await recalculate();

    expect(appliedTopOffset()).toBe(282);
    expect(driver.executeScript).not.toHaveBeenCalledWith('mobile:getSystemBars', []);
    expect(driver.switchAppiumContext).toHaveBeenCalledWith('CHROMIUM');
  });

  it('starts the viewport at the content view when the toolbar is scrolled away', async function () {
    found[`id:${TOOLBAR_ID}`] = [];

    await recalculate();

    expect(appliedTopOffset()).toBe(132);
  });

  it('starts the viewport at the content view when the address bar is at the bottom', async function () {
    found[`id:${TOOLBAR_ID}`] = [element(BOTTOM_TOOLBAR_RECT)];

    await recalculate();

    expect(appliedTopOffset()).toBe(132);
  });

  it('starts the viewport at the content view when the toolbar cannot be read', async function () {
    found[`id:${TOOLBAR_ID}`] = webdriverError('invalid selector');

    await recalculate();

    expect(appliedTopOffset()).toBe(132);
  });

  it('starts the viewport at the content view when the toolbar position cannot be read', async function () {
    found[`id:${TOOLBAR_ID}`] = [failingElement(webdriverError('stale element reference'))];

    await recalculate();

    expect(appliedTopOffset()).toBe(132);
    expect(driver.switchAppiumContext).toHaveBeenCalledWith('CHROMIUM');
  });

  it('falls back to the status bar height when the Chrome layout is not found', async function () {
    found[`xpath:${CONTENT_VIEW_SELECTOR}`] = [];

    await recalculate();

    expect(appliedTopOffset()).toBe(STATUS_BAR_HEIGHT);
  });

  it('falls back to the status bar height when the Chrome content view is ambiguous', async function () {
    found[`xpath:${CONTENT_VIEW_SELECTOR}`] = [element(CONTENT_VIEW_RECT), element(CONTENT_VIEW_RECT)];

    await recalculate();

    expect(appliedTopOffset()).toBe(STATUS_BAR_HEIGHT);
  });

  it('falls back to the status bar height when the content view position cannot be read', async function () {
    found[`xpath:${CONTENT_VIEW_SELECTOR}`] = [failingElement(webdriverError('stale element reference'))];

    await recalculate();

    expect(appliedTopOffset()).toBe(STATUS_BAR_HEIGHT);
  });

  it('rethrows unknown errors from the Chrome layout lookup', async function () {
    found[`xpath:${CONTENT_VIEW_SELECTOR}`] = webdriverError(UNKNOWN_ERROR);

    await expect(recalculate()).rejects.toThrow(UNKNOWN_ERROR);
  });
});
