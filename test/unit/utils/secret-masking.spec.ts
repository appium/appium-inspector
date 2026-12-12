import {describe, expect, it} from 'vitest';

import {maskSecretValues, redactSessionCaps, SecretMasker} from '../../../app/common/renderer/utils/secret-masking.js';

describe('utils/secret-masking.ts', function () {
  describe('SecretMasker#mask / maskSecretValues', function () {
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

      const masked = maskSecretValues(serverCaps, envVars);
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

      const masked = maskSecretValues(serverResponse, envVars, templateCaps);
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
  });

  describe('SecretMasker#redact / redactSessionCaps', function () {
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

      expect(redactSessionCaps(finalCaps, templateCaps, beforeVendor, envVars)).toEqual({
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

    it('should handle short 1-2 char secrets on token boundaries without mangling numbers like 15.1 or v1', function () {
      const masker = new SecretMasker([{name: 'PIN', value: '1', isSecret: true}]);
      const templateCaps = {'appium:pin': '${PIN}'};

      expect(masker.maskText('Failed on iOS 15.1 at v1/app with pin=1', templateCaps)).toBe(
        'Failed on iOS 15.1 at v1/app with pin=${PIN}',
      );
    });
  });
});
