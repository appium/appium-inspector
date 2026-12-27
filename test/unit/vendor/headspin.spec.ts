import {describe, expect, it, vi} from 'vitest';

import {HeadspinVendor} from '../../../app/common/renderer/lib/vendor/headspin.js';

// Stub the i18n wrapper so the vendor can be imported without the electron/polyfills chain
vi.mock('../../../app/common/renderer/i18next.js', () => ({default: {t: (key: string) => key}}));

describe('HeadspinVendor', function () {
  function apply(webDriverUrl: string) {
    return new HeadspinVendor({headspin: {webDriverUrl}}, {}).apply();
  }

  it.each([
    ['https://headspin.example.com/v0/token/wd/hub', {path: '/v0/token/wd/hub', port: 443, https: true}],
    ['http://headspin.example.com:4723//wd/hub', {path: '//wd/hub', port: '4723', https: false}],
    ['https://headspin.example.com/a b', {path: '/a%20b', port: 443, https: true}],
  ])('should use every part of the URL "%s"', async function (url, expected) {
    expect(await apply(url)).toMatchObject({host: 'headspin.example.com', ...expected});
  });

  it('should still require a scheme', async function () {
    await expect(apply('headspin.example.com')).rejects.toThrow('Invalid URL: headspin.example.com');
  });
});
