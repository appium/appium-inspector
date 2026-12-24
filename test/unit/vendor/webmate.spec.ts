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
  ])('should connect to the custom host "%s"', async function (seleniumHost) {
    expect(await apply(seleniumHost)).toMatchObject({
      host: 'selenium.example.com',
      port: 443,
      path: '/wd/hub',
      https: true,
    });
  });

  it('should not take a host with a port for a scheme', async function () {
    expect(await apply('http:8080')).toMatchObject({host: 'http', port: 443});
  });

  it.each([
    ['   ', 'missingVendorProperties'],
    ['a b', 'Invalid URL:'],
  ])('should reject the custom host "%s"', async function (seleniumHost, message) {
    await expect(apply(seleniumHost)).rejects.toThrow(message);
  });
});
