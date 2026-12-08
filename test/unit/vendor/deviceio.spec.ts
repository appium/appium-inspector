import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

import {DeviceioVendor} from '../../../app/common/renderer/lib/vendor/deviceio.js';

// Stub the i18n wrapper so the vendor can be imported without the electron/polyfills chain
vi.mock('../../../app/common/renderer/i18next.js', () => ({default: {t: (key: string) => key}}));

// Device.io settings are still stored under the legacy 'tvlabs' key
function apply(deviceio: Record<string, unknown>) {
  return new DeviceioVendor({tvlabs: deviceio}, {}).apply();
}

describe('DeviceioVendor', function () {
  // Isolate from any Device.io/TV Labs variables set in the shell running the tests
  beforeEach(function () {
    for (const name of ['DEVICEIO_API_KEY', 'TVLABS_API_KEY', 'DEVICEIO_WEBDRIVER_URL', 'TVLABS_WEBDRIVER_URL']) {
      vi.stubEnv(name, '');
    }
  });

  afterEach(function () {
    vi.unstubAllEnvs();
  });

  it('should connect to the Device.io WebDriver endpoint over HTTPS by default', async function () {
    expect(await apply({apiKey: 'key'})).toMatchObject({
      host: 'webdriver.device.io',
      port: 4723,
      path: '/',
      https: true,
      accessKey: 'key',
      headers: {Authorization: 'Bearer key'},
    });
  });

  it('should keep using HTTPS for the legacy TV Labs host', async function () {
    expect(await apply({apiKey: 'key', host: 'appium.tvlabs.ai'})).toMatchObject({
      host: 'appium.tvlabs.ai',
      https: true,
    });
  });

  it('should not enable HTTPS for a custom host unless SSL is set', async function () {
    expect(await apply({apiKey: 'key', host: 'localhost'})).toMatchObject({host: 'localhost', https: false});
    expect(await apply({apiKey: 'key', host: 'localhost', ssl: true})).toMatchObject({https: true});
  });

  it('should prefer DEVICEIO_* environment variables over the legacy TVLABS_* ones', async function () {
    vi.stubEnv('DEVICEIO_API_KEY', 'new-key');
    vi.stubEnv('TVLABS_API_KEY', 'old-key');
    vi.stubEnv('DEVICEIO_WEBDRIVER_URL', 'new.example');
    vi.stubEnv('TVLABS_WEBDRIVER_URL', 'old.example');
    expect(await apply({})).toMatchObject({accessKey: 'new-key', host: 'new.example'});
  });

  it('should fall back to the legacy TVLABS_* environment variables', async function () {
    vi.stubEnv('TVLABS_API_KEY', 'old-key');
    vi.stubEnv('TVLABS_WEBDRIVER_URL', 'old.example');
    expect(await apply({})).toMatchObject({accessKey: 'old-key', host: 'old.example'});
  });

  it('should prefer an API key entered in the UI over environment variables', async function () {
    vi.stubEnv('DEVICEIO_API_KEY', 'env-key');
    expect(await apply({apiKey: 'ui-key'})).toMatchObject({accessKey: 'ui-key'});
  });

  it('should fail when no API key is available', async function () {
    await expect(apply({})).rejects.toThrow('missingVendorProperties');
  });
});
