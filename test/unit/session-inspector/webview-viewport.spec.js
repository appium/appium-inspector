import {beforeEach, describe, expect, it, vi} from 'vitest';

import InspectorDriver from '../../../app/common/renderer/lib/appium/inspector-driver.js';

// Bounds reported by a Pixel 8 (1080x2400) with Chrome 158
const STATUS_BAR_HEIGHT = 132;
const CONTENT_VIEW_RECT = {x: 0, y: 132, width: 1080, height: 2268};
const TOOLBAR_RECT = {x: 0, y: 132, width: 1080, height: 150};

const element = (rect) => ({getElementRect: vi.fn().mockResolvedValue(rect)});
const noSuchElement = () => Object.assign(new Error('no such element'), {name: 'no such element'});

describe('InspectorDriver webview viewport on Android', function () {
  let driver, inspector, elements;

  beforeEach(function () {
    elements = {webview: null, contentViews: [element(CONTENT_VIEW_RECT)], toolbars: [element(TOOLBAR_RECT)]};
    driver = {
      isAndroid: true,
      capabilities: {automationName: 'UiAutomator2'},
      switchAppiumContext: vi.fn().mockResolvedValue(undefined),
      findElement: vi.fn(async () => {
        if (!elements.webview) {
          throw noSuchElement();
        }
        return elements.webview;
      }),
      findElements: vi.fn(async (strategy) => (strategy === 'xpath' ? elements.contentViews : elements.toolbars)),
      executeScript: vi.fn(async (script) =>
        script === 'mobile:getSystemBars' ? {statusBar: {height: STATUS_BAR_HEIGHT}} : undefined,
      ),
    };
    inspector = new InspectorDriver(driver);
  });

  const appliedOffsets = () => {
    const [, args] = driver.executeScript.mock.calls.at(-1);
    return args[0];
  };

  it('uses the WebView position when Chrome exposes the WebView', async function () {
    elements.webview = element({x: 0, y: 289, width: 1080, height: 2072});

    await inspector.recalculateWebviewViewports({width: 1080, height: 2400}, 'CHROMIUM');

    expect(appliedOffsets()).toMatchObject({webviewTopOffset: 289, webviewLeftOffset: 0});
    expect(driver.findElements).not.toHaveBeenCalled();
  });

  it('starts the viewport below the Chrome toolbar when Chrome exposes no WebView', async function () {
    await inspector.recalculateWebviewViewports({width: 1080, height: 2400}, 'CHROMIUM');

    expect(appliedOffsets()).toMatchObject({webviewTopOffset: 282, webviewLeftOffset: 0});
    expect(driver.executeScript).not.toHaveBeenCalledWith('mobile:getSystemBars', []);
  });

  it('keeps the content view top when the Chrome toolbar is scrolled away', async function () {
    elements.toolbars = [element({x: 0, y: -18, width: 1080, height: 150})];

    await inspector.recalculateWebviewViewports({width: 1080, height: 2400}, 'CHROMIUM');

    expect(appliedOffsets()).toMatchObject({webviewTopOffset: 132, webviewLeftOffset: 0});
  });

  it('falls back to the status bar height when the Chrome layout is not found', async function () {
    elements.contentViews = [];

    await inspector.recalculateWebviewViewports({width: 1080, height: 2400}, 'WEBVIEW_com.example');

    expect(appliedOffsets()).toMatchObject({webviewTopOffset: STATUS_BAR_HEIGHT, webviewLeftOffset: 0});
  });

  it('falls back to the status bar height when the Chrome content view is ambiguous', async function () {
    elements.contentViews = [element(CONTENT_VIEW_RECT), element(CONTENT_VIEW_RECT)];

    await inspector.recalculateWebviewViewports({width: 1080, height: 2400}, 'CHROMIUM');

    expect(appliedOffsets()).toMatchObject({webviewTopOffset: STATUS_BAR_HEIGHT, webviewLeftOffset: 0});
  });
});
