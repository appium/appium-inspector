import {describe, expect, it, vi} from 'vitest';

import {WebmateVendor} from '../../../app/common/renderer/lib/vendor/webmate.js';

// Stub the i18n wrapper so the vendor can be imported without the electron/polyfills chain
vi.mock('../../../app/common/renderer/i18next.js', () => ({default: {t: (key: string) => key}}));

describe('WebmateVendor', function () {
  it.each([
    'selenium.example.com',
    ' selenium.example.com ',
    'selenium.example.com:443',
    'https://selenium.example.com/wd/hub',
  ])('should connect to the custom host "%s"', async function (seleniumHost) {
    const vendor = new WebmateVendor({webmate: {apiKey: 'key', useCustomHost: true, seleniumHost}}, {});
    expect(await vendor.apply()).toMatchObject({
      host: 'selenium.example.com',
      port: 443,
      path: '/wd/hub',
      https: true,
    });
  });
});
