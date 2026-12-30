import {describe, expect, it, vi} from 'vitest';

import {WebmateVendor} from '../../../app/common/renderer/lib/vendor/webmate.js';

// Stub the i18n wrapper so the vendor can be imported without the electron/polyfills chain
vi.mock('../../../app/common/renderer/i18next.js', () => ({default: {t: (key: string) => key}}));

describe('WebmateVendor', function () {
  function apply(seleniumHost: string) {
    return new WebmateVendor({webmate: {apiKey: 'key', useCustomHost: true, seleniumHost}}, {}).apply();
  }

  it.each([
    'selenium.example.com',
    ' selenium.example.com ',
    'selenium.example.com:443',
    'https://selenium.example.com/wd/hub',
    'HTTPS://selenium.example.com',
    'https:/selenium.example.com',
    'wss://selenium.example.com',
    'wss:/selenium.example.com',
    'selenium.example.com/a b',
    'selenium.example.com//wd/hub',
    '//selenium.example.com/wd/hub',
    'selenium.example.com/a:/b',
    'selenium.example.com:/wd/hub',
  ])('should connect to the custom host "%s"', async function (seleniumHost) {
    expect(await apply(seleniumHost)).toMatchObject({
      host: 'selenium.example.com',
      port: 443,
      path: '/wd/hub',
      https: true,
    });
  });

  it.each(['localhost', 'localhost:443', 'localhost/path', 'localhost:443/path'])(
    'should accept "%s" as a custom host without a dot',
    async function (seleniumHost) {
      expect(await apply(seleniumHost)).toMatchObject({host: 'localhost'});
    },
  );

  it.each([
    ['   ', 'missingVendorProperties'],
    ['a b', 'Invalid URL: a b'],
    ['https://', 'Invalid URL: https://'],
    ['https:/a b', 'Invalid URL: https:/a b'],
    // Node drops the tab from the host, so this one needs our own check
    ['selenium\t.example.com', 'Invalid URL: selenium\t.example.com'],
    ['https//selenium.example.com', 'Invalid URL: https//selenium.example.com'],
    ['https;//selenium.example.com', 'Invalid URL: https;//selenium.example.com'],
    ['https,//selenium.example.com', 'Invalid URL: https,//selenium.example.com'],
    ['https.//selenium.example.com', 'Invalid URL: https.//selenium.example.com'],
    ['ht-tps//selenium.example.com', 'Invalid URL: ht-tps//selenium.example.com'],
    ['wss//selenium.example.com', 'Invalid URL: wss//selenium.example.com'],
    ['htps://a b', 'Invalid URL: htps://a b'],
    ['htps//selenium.example.com', 'Invalid URL: htps//selenium.example.com'],
    ['htps:/selenium.example.com', 'Invalid URL: htps:/selenium.example.com'],
    ['s3://a b', 'Invalid URL: s3://a b'],
    ['localhost//path', 'Invalid URL: localhost//path'],
    ['grid4//path', 'Invalid URL: grid4//path'],
    ['my-host//path', 'Invalid URL: my-host//path'],
    ['/wd/hub', 'Invalid URL: /wd/hub'],
  ])('should reject the custom host "%s"', async function (seleniumHost, message) {
    await expect(apply(seleniumHost)).rejects.toThrow(message);
  });
});
