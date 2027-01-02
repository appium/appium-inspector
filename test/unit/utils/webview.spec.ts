import {promises as fs} from 'node:fs';
import {join} from 'node:path';

import {afterEach, describe, expect, it, vi} from 'vitest';

import {parseHtmlSource, setHtmlElementAttributes} from '../../../app/common/renderer/utils/webview.js';

describe('webview-helpers.js', function () {
  describe('#setHtmlElementAttributes', function () {
    afterEach(function () {
      vi.unstubAllGlobals();
    });

    it.each([
      {platform: 'Android', isAndroid: true, expected: {width: 200, height: 100, x: 50, y: 380}},
      {platform: 'iOS', isAndroid: false, expected: {width: 100, height: 50, x: 30, y: 240}},
    ])('should use the position in the viewport of a scrolled page on $platform', function ({isAndroid, expected}) {
      // What the browser reports for an element at (80, 840) of a page that is scrolled by (60, 700)
      const attrs: Record<string, string> = {};
      const element = {
        getBoundingClientRect: () => ({left: 20, top: 140, width: 100, height: 50}),
        setAttribute: (name: string, value: string) => (attrs[name] = value),
      };
      vi.stubGlobal('window', {devicePixelRatio: 2, scrollX: 60, scrollY: 700});
      vi.stubGlobal('document', {body: {getElementsByTagName: () => [element]}});

      setHtmlElementAttributes({isAndroid, webviewTopOffset: 100, webviewLeftOffset: 10});

      expect(attrs).toEqual(
        Object.fromEntries(
          Object.entries(expected).map(([name, value]) => [`data-appium-inspector-${name}`, String(value)]),
        ),
      );
    });
  });

  describe('#parseHtmlSource', function () {
    it('should parse html to proper xml', async function () {
      const original = await fs.readFile(join(__dirname, 'mocks', 'appium.page.original.html'), 'utf8');
      const parsed = await fs.readFile(join(__dirname, 'mocks', 'appium.page.parsed.html'), 'utf8');
      expect(parseHtmlSource(original)).toEqual(parsed);
    });

    it('should do nothing if the source is already xml', function () {
      const basicXmlSource = `<hierarchy>
        <root>
          <firstA>
            <secondA/>
            <secondB/>
          </firstA>
          <firstB>
            <secondC/>
            <secondD/>
          </firstB>
        </root>
      </hierarchy>`;
      expect(parseHtmlSource(basicXmlSource)).toEqual(basicXmlSource);
    });
  });
});
