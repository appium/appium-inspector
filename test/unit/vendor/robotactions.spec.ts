import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

import {RobotActionsVendor} from '../../../app/common/renderer/lib/vendor/robotactions.js';

// Stub the i18n wrapper so the vendor can be imported without the electron/polyfills chain
vi.mock('../../../app/common/renderer/i18next.js', () => ({default: {t: (key: string) => key}}));

describe('RobotActionsVendor', function () {
  beforeEach(function () {
    vi.stubEnv('ROBOTACTIONS_WEBDRIVER_URL', '');
    vi.stubEnv('ROBOTACTIONS_TOKEN', '');
  });

  afterEach(function () {
    vi.unstubAllEnvs();
  });

  function apply(host?: string, token = 'token') {
    return new RobotActionsVendor({robotactions: {host, token}}, {}).apply();
  }

  it.each([
    'acme.example.com',
    ' acme.example.com ',
    'acme.example.com:443',
    'acme.example.com/',
    'acme.example.com/wd/hub',
    'acme.example.com//wd/hub',
    '//acme.example.com/wd/hub',
    'acme.example.com/a b',
    'acme.example.com/a:/b',
    'acme.example.com:/wd/hub',
    'acme.example.com?a=:/',
    'user:password@acme.example.com',
    'http://acme.example.com',
    'https://acme.example.com:8443/wd/hub',
    'https:/acme.example.com',
    'https:acme.example.com',
    'wss:/acme.example.com',
  ])('should connect to the host of "%s"', async function (host) {
    expect(await apply(host)).toMatchObject({
      host: 'acme.example.com',
      port: 443,
      path: '/',
      https: true,
      accessKey: 'token',
      headers: {Authorization: 'Bearer token'},
    });
  });

  it.each(['ws', 'ws/wd/hub', 'https://ws'])('should accept "%s" as a host named "ws"', async function (host) {
    expect(await apply(host)).toMatchObject({host: 'ws'});
  });

  it.each(['localhost', 'localhost:443', 'localhost/path', 'localhost:443/path'])(
    'should accept "%s" as a host without a dot',
    async function (host) {
      expect(await apply(host)).toMatchObject({host: 'localhost'});
    },
  );

  it.each(['my-host', 'my-host:4444', 'my-host/wd/hub'])(
    'should accept "%s" as a host with a hyphen',
    async function (host) {
      expect(await apply(host)).toMatchObject({host: 'my-host'});
    },
  );

  it('should prefer the host from the environment', async function () {
    vi.stubEnv('ROBOTACTIONS_WEBDRIVER_URL', 'https://env.example.com/wd/hub');
    expect(await apply('acme.example.com')).toMatchObject({host: 'env.example.com'});
  });

  it.each([
    'a b',
    'https://a b',
    'https://',
    '://acme.example.com',
    'acme.example.com:port',
    'https//acme.example.com',
    'https;//acme.example.com',
    'https,//acme.example.com',
    'https.//acme.example.com',
    'ht-tps//acme.example.com',
    'wss//acme.example.com',
    'htps:///acme.example.com',
    'htps://a b',
    'htps//acme.example.com',
    'htps:/acme.example.com',
    's3://a b',
    'localhost//path',
    'grid4//path',
    'my-host//path',
    'localhost./path',
    '/',
    '/wd/hub',
    'acme\t.example.com',
  ])('should reject the host "%s"', async function (host) {
    await expect(apply(host)).rejects.toThrow(`Invalid URL: ${host}`);
  });

  it.each([
    ['host', undefined, 'token'],
    ['host', '   ', 'token'],
    ['token', 'acme.example.com', ''],
  ])('should reject a missing %s', async function (_name, host, token) {
    await expect(apply(host, token)).rejects.toThrow('missingVendorProperties');
  });
});
