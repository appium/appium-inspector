import {describe, expect, it} from 'vitest';

import {SecretMasker} from '../../../app/common/renderer/utils/secret-masking.js';

describe('utils/secret-masking.ts', function () {
  describe('SecretMasker#mask', function () {
    it('should use whole-value masking without template context so short or common secrets do not mangle unrelated values', function () {
      const envVars = [
        {name: 'DEVICE_ORDER', value: '1', isSecret: true},
        {name: 'PLATFORM', value: 'iOS', isSecret: true},
        {name: 'EMPTY_SECRET', value: '', isSecret: true},
        {name: 'PUBLIC', value: 'staging', isSecret: false},
      ];
      const serverCaps = {
        platformName: 'iOS',
        platformVersion: '15.1',
        automationName: 'XCUITest-iOS-15',
        deviceOrder: '1',
        env: 'staging',
        nested: {list: ['1', '15.1', 42, true]},
      };

      const masked = new SecretMasker(envVars).mask(serverCaps);
      expect(masked).toEqual({
        platformName: '${PLATFORM}',
        platformVersion: '15.1',
        automationName: 'XCUITest-iOS-15',
        deviceOrder: '${DEVICE_ORDER}',
        env: 'staging',
        nested: {list: ['${DEVICE_ORDER}', '15.1', 42, true]},
      });
      expect(serverCaps.deviceOrder).toBe('1');
    });

    it('should mask embedded secrets only in fields that actually referenced placeholders while keeping other fields whole-value matched', function () {
      const envVars = [
        {name: 'DEVICE_ORDER', value: '1', isSecret: true},
        {name: 'SHORT', value: 'sec', isSecret: true},
        {name: 'LONG', value: 'sec+ret.$&', isSecret: true},
        {name: 'PUBLIC', value: 'staging', isSecret: false},
      ];
      const templateCaps = {
        'appium:app': 'https://${PUBLIC}.example.com/v1/${LONG}/and/${SHORT}',
        'appium:modifiedByServer': 'prefix-${LONG}-and-${SHORT}',
        'appium:deviceOrder': '${DEVICE_ORDER}',
        'appium:details': 'order=${DEVICE_ORDER}',
      };
      const serverResponse = {
        capabilities: {
          platformVersion: '15.1',
          app: 'https://staging.example.com/v1/sec+ret.$&/and/sec',
          'appium:modifiedByServer': 'prefix-sec+ret.$&-and-sec-extra-1',
          deviceOrder: '1',
          details: 'order=1, version=15.1',
          extraInfo: 'contains sec+ret.$& as substring without placeholder context',
        },
      };

      const masked = new SecretMasker(envVars).mask(serverResponse, templateCaps);
      expect(masked).toEqual({
        capabilities: {
          platformVersion: '15.1',
          app: 'https://staging.example.com/v1/${LONG}/and/${SHORT}',
          'appium:modifiedByServer': 'prefix-${LONG}-and-${SHORT}-extra-1',
          deviceOrder: '${DEVICE_ORDER}',
          details: 'order=${DEVICE_ORDER}, version=15.1',
          extraInfo: 'contains sec+ret.$& as substring without placeholder context',
        },
      });
    });

    it('should match server-promoted top-level capabilities against template entries inside appium:options', function () {
      const envVars = [
        {name: 'TOKEN', value: 's3cr3t-tok', isSecret: true},
        {name: 'DEVICE_ORDER', value: '1', isSecret: true},
      ];
      const templateCaps = {
        platformName: 'Android',
        'appium:options': {
          app: 'https://user:${TOKEN}@host.example/a.apk',
          deviceOrder: 'order=${DEVICE_ORDER}',
        },
      };
      const serverResponse = {
        capabilities: {
          platformName: 'Android',
          platformVersion: '15.1',
          app: 'https://user:s3cr3t-tok@host.example/a.apk',
          'appium:deviceOrder': 'order=1, version=15.1',
        },
      };

      const masked = new SecretMasker(envVars).mask(serverResponse, templateCaps);
      expect(masked).toEqual({
        capabilities: {
          platformName: 'Android',
          platformVersion: '15.1',
          app: 'https://user:${TOKEN}@host.example/a.apk',
          'appium:deviceOrder': 'order=${DEVICE_ORDER}, version=15.1',
        },
      });
    });
  });

  describe('SecretMasker#redact', function () {
    it('should retain vendor-added caps without mangling them with short secrets while restoring secret placeholders', function () {
      const envVars = [
        {name: 'SAUCE_TOKEN', value: 'tok-xyz', isSecret: true},
        {name: 'DEVICE_ORDER', value: '1', isSecret: true},
        {name: 'BUILD_NUM', value: '42', isSecret: false},
      ];
      const templateCaps = {
        platformName: 'Android',
        'sauce:options': {build: '42', token: '${SAUCE_TOKEN}', order: '${DEVICE_ORDER}'},
      };
      const beforeVendor = {
        platformName: 'Android',
        'sauce:options': {build: '42', token: 'tok-xyz', order: '1'},
      };
      const finalCaps = {
        platformName: 'Android',
        'sauce:options': {
          build: '42',
          token: 'tok-xyz',
          order: '1',
          name: 'Appium Desktop Session -- 2026-12-10',
          copiedSecret: 'tok-xyz',
        },
        'appium:uiautomator2ServerInstallTimeout': 200000,
      };

      expect(new SecretMasker(envVars).redact(finalCaps, templateCaps, beforeVendor)).toEqual({
        platformName: 'Android',
        'sauce:options': {
          build: '42',
          token: '${SAUCE_TOKEN}',
          order: '${DEVICE_ORDER}',
          name: 'Appium Desktop Session -- 2026-12-10',
          copiedSecret: '${SAUCE_TOKEN}',
        },
        'appium:uiautomator2ServerInstallTimeout': 200000,
      });
    });
  });

  describe('SecretMasker#maskText / #maskError', function () {
    it('should mask secret credentials embedded in server error URLs without mangling version numbers', function () {
      const masker = new SecretMasker([
        {name: 'PASS', value: 's3cr3t$pass', isSecret: true},
        {name: 'DEVICE_ORDER', value: '1', isSecret: true},
        {name: 'HOST', value: 'builds.example.com', isSecret: false},
      ]);
      const templateCaps = {
        'appium:app': 'https://user:${PASS}@builds.example.com/v1/app.apk',
        'appium:deviceOrder': '${DEVICE_ORDER}',
      };

      const err = Object.assign(
        new Error('Failed to download https://user:s3cr3t$pass@builds.example.com/v1/app.apk on iOS 15.1 (status 401)'),
        {
          data: JSON.stringify({
            value: {
              message: 'Invalid app URL https://user:s3cr3t$pass@builds.example.com/v1/app.apk (pass=s3cr3t$pass)',
            },
          }),
        },
      );

      const masked = masker.maskError(err, templateCaps);
      expect(masked).toBeInstanceOf(Error);
      expect(masked.message).toBe(
        'Failed to download https://user:${PASS}@builds.example.com/v1/app.apk on iOS 15.1 (status 401)',
      );
      expect(JSON.parse(masked.data)).toEqual({
        value: {
          message: 'Invalid app URL https://user:${PASS}@builds.example.com/v1/app.apk (pass=${PASS})',
        },
      });
      // Original error must not be mutated
      expect(err.message).toContain('s3cr3t$pass');
    });

    it('does not replace a secret again inside a restored placeholder', function () {
      const masker = new SecretMasker([{name: 'TOKEN', value: 'TOKEN', isSecret: true}]);
      expect(masker.maskText('key=TOKEN', {key: 'key=${TOKEN}'})).toBe('key=${TOKEN}');
    });

    it('should handle short 1-2 char secrets on token boundaries including sentence-ending periods', function () {
      const pin1Masker = new SecretMasker([{name: 'PIN', value: '1', isSecret: true}]);
      expect(pin1Masker.maskText('Failed on iOS 15.1 at v1/app with pin=1', {'appium:pin': '${PIN}'})).toBe(
        'Failed on iOS 15.1 at v1/app with pin=${PIN}',
      );

      const pin12Masker = new SecretMasker([{name: 'PIN', value: '12', isSecret: true}]);
      expect(pin12Masker.maskText('Invalid PIN 12.', {'appium:pin': '${PIN}'})).toBe('Invalid PIN ${PIN}.');
      expect(pin12Masker.maskText('code 12. and 12, and v12 and 12.5 and 15.12 and foo.12 and 12.foo')).toBe(
        'code ${PIN}. and ${PIN}, and v12 and 12.5 and 15.12 and foo.12 and 12.foo',
      );
    });

    it('should mask JSON-escaped and URI-encoded secrets containing quotes, backslashes, and newlines', function () {
      const secretPass = 'pa"ss\\word\nline2\tend';
      const masker = new SecretMasker([{name: 'PASS', value: secretPass, isSecret: true}]);
      const templateCaps = {
        'appium:password': '${PASS}',
        'appium:app': 'https://user:${PASS}@builds.example.com/app.apk',
      };

      const wdPayload = JSON.stringify({
        capabilities: {
          alwaysMatch: {
            'appium:password': secretPass,
            'appium:app': `https://user:${secretPass}@builds.example.com/app.apk`,
          },
        },
      });
      const uriEncodedPass = encodeURIComponent(secretPass);
      const err = new Error(
        `Failed to create session with method "POST" and args "${wdPayload}" (url https://user:${uriEncodedPass}@builds.example.com/app.apk)`,
      );
      err.stack = `Error: ${err.message}\n    at startWebDriverSession`;

      const masked = masker.maskError(err, templateCaps);
      expect(masked.message).not.toContain('pa\\"ss');
      expect(masked.message).not.toContain('line2');
      expect(masked.message).not.toContain(uriEncodedPass);
      expect(masked.message).toContain('"appium:password":"${PASS}"');
      expect(masked.message).toContain('"appium:app":"https://user:${PASS}@builds.example.com/app.apk"');
      expect(masked.message).toContain('(url https://user:${PASS}@builds.example.com/app.apk)');
      expect(masked.stack).not.toContain('pa\\"ss');
      expect(masked.stack).not.toContain(uriEncodedPass);
    });
  });
});
