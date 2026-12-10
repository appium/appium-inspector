import {describe, expect, it} from 'vitest';

import {
  buildEnvVarMap,
  findDuplicateEnvVarNames,
  findEmptyReferencedEnvVars,
  interpolateCapabilities,
  interpolateEnvVarsInString,
  maskSecretValues,
  normalizeEnvVars,
  prepareEnvVarsForExport,
  redactSessionCaps,
} from '../../../app/common/renderer/utils/env-vars.js';

describe('utils/env-vars.ts', function () {
  describe('#normalizeEnvVars', function () {
    it('should return an empty array for non-array inputs', function () {
      expect(normalizeEnvVars(null)).toEqual([]);
      expect(normalizeEnvVars(undefined)).toEqual([]);
      expect(normalizeEnvVars('invalid')).toEqual([]);
    });

    it('should normalize entries with default id and isSecret flag', function () {
      const result = normalizeEnvVars([
        {name: 'XCODE_ORG_ID', value: 'TEAM123'},
        {id: 'custom-id', name: 'APP_ENV', value: 'staging', isSecret: false},
        null,
        42,
      ]);

      expect(result).toHaveLength(2);
      expect(result[0]).toMatchObject({name: 'XCODE_ORG_ID', value: 'TEAM123', isSecret: true});
      expect(result[0].id).toBeTypeOf('string');
      expect(result[0].id.length).toBeGreaterThan(0);
      expect(result[1]).toEqual({id: 'custom-id', name: 'APP_ENV', value: 'staging', isSecret: false});
    });
  });

  describe('#buildEnvVarMap', function () {
    it('should map trimmed names to non-empty string values and skip blank names or empty values', function () {
      const map = buildEnvVarMap([
        {name: '  XCODE_ORG_ID  ', value: 'TEAM123', isSecret: true},
        {name: '', value: 'ignored', isSecret: false},
        {name: '   ', value: 'ignored', isSecret: false},
        {name: 'EMPTY_SECRET', value: '', isSecret: true},
        {name: 'EMPTY_PLAIN', value: '', isSecret: false},
        {name: 'PORT', value: 4723, isSecret: false},
      ]);

      expect(map.size).toBe(2);
      expect(map.get('XCODE_ORG_ID')).toBe('TEAM123');
      expect(map.get('PORT')).toBe('4723');
      expect(map.has('EMPTY_SECRET')).toBe(false);
      expect(map.has('EMPTY_PLAIN')).toBe(false);
    });

    it('should exclude secret variables when includeSecrets is false', function () {
      const map = buildEnvVarMap(
        [
          {name: 'SECRET_KEY', value: 'super-secret', isSecret: true},
          {name: 'IMPLICIT_SECRET', value: 'hidden'},
          {name: 'PLAIN_HOST', value: 'staging.example.com', isSecret: false},
        ],
        {includeSecrets: false},
      );

      expect(map.has('SECRET_KEY')).toBe(false);
      expect(map.has('IMPLICIT_SECRET')).toBe(false);
      expect(map.get('PLAIN_HOST')).toBe('staging.example.com');
    });

    it('should keep the latest value when duplicate names are present, including clearing when latest is empty', function () {
      const overridden = buildEnvVarMap([
        {name: 'TOKEN', value: 'old', isSecret: true},
        {name: 'TOKEN', value: 'new', isSecret: true},
      ]);
      expect(overridden.get('TOKEN')).toBe('new');

      const cleared = buildEnvVarMap([
        {name: 'TOKEN', value: 'old', isSecret: true},
        {name: 'TOKEN', value: '', isSecret: true},
      ]);
      expect(cleared.has('TOKEN')).toBe(false);
    });
  });

  describe('#interpolateEnvVarsInString', function () {
    it('should substitute full and embedded placeholders', function () {
      const map = new Map([
        ['HOST', 'device-farm.example'],
        ['TOKEN', 'abc-123'],
        ['EMPTY', ''],
      ]);

      expect(interpolateEnvVarsInString('${TOKEN}', map)).toBe('abc-123');
      expect(interpolateEnvVarsInString('https://${HOST}/app?token=${TOKEN}', map)).toBe(
        'https://device-farm.example/app?token=abc-123',
      );
      expect(interpolateEnvVarsInString('prefix-${EMPTY}-suffix', map)).toBe('prefix--suffix');
    });

    it('should keep unmatched placeholders and prototype keys untouched', function () {
      const map = new Map([['KNOWN', 'value']]);

      expect(interpolateEnvVarsInString('${UNKNOWN}', map)).toBe('${UNKNOWN}');
      expect(interpolateEnvVarsInString('${toString}-${__proto__}-${constructor}', map)).toBe(
        '${toString}-${__proto__}-${constructor}',
      );
      expect(interpolateEnvVarsInString('${KNOWN} and ${MISSING}', map)).toBe('value and ${MISSING}');
    });

    it('should not recursively expand placeholders produced by substitution', function () {
      const map = new Map([
        ['FIRST', '${SECOND}'],
        ['SECOND', 'expanded'],
      ]);
      expect(interpolateEnvVarsInString('${FIRST}', map)).toBe('${SECOND}');
    });
  });

  describe('#interpolateCapabilities', function () {
    const envVars = [
      {name: 'XCODE_ORG_ID', value: 'TEAM999', isSecret: true},
      {name: 'XCODE_SIGNING_ID', value: 'iPhone Developer', isSecret: true},
      {name: 'ENV_NAME', value: 'staging', isSecret: false},
      {name: 'EMPTY_SECRET', value: '', isSecret: true},
    ];

    it('should recursively interpolate strings in nested objects and arrays without mutating input', function () {
      const caps = Object.freeze({
        platformName: 'iOS',
        'appium:xcodeOrgId': '${XCODE_ORG_ID}',
        'appium:xcodeSigningId': '${XCODE_SIGNING_ID}',
        'appium:emptyPlaceholder': '${EMPTY_SECRET}',
        'appium:noReset': true,
        'appium:newCommandTimeout': 120,
        'appium:customOptions': Object.freeze({
          env: '${ENV_NAME}',
          tags: Object.freeze(['${ENV_NAME}', '${XCODE_ORG_ID}', '${UNDEFINED_VAR}', 42]),
        }),
      });

      const resolved = interpolateCapabilities(caps, envVars);

      expect(resolved).toEqual({
        platformName: 'iOS',
        'appium:xcodeOrgId': 'TEAM999',
        'appium:xcodeSigningId': 'iPhone Developer',
        'appium:emptyPlaceholder': '${EMPTY_SECRET}',
        'appium:noReset': true,
        'appium:newCommandTimeout': 120,
        'appium:customOptions': {
          env: 'staging',
          tags: ['staging', 'TEAM999', '${UNDEFINED_VAR}', 42],
        },
      });
      expect(caps['appium:xcodeOrgId']).toBe('${XCODE_ORG_ID}');
    });

    it('should preserve secret placeholders while interpolating plain variables when includeSecrets is false', function () {
      const caps = {
        platformName: 'iOS',
        'appium:xcodeOrgId': '${XCODE_ORG_ID}',
        'appium:app': 'https://${ENV_NAME}.example.com/app.ipa',
      };

      const sanitized = interpolateCapabilities(caps, envVars, {includeSecrets: false});

      expect(sanitized).toEqual({
        platformName: 'iOS',
        'appium:xcodeOrgId': '${XCODE_ORG_ID}',
        'appium:app': 'https://staging.example.com/app.ipa',
      });
    });

    it('should return non-object caps unchanged', function () {
      expect(interpolateCapabilities(null, envVars)).toBeNull();
    });
  });

  describe('#findEmptyReferencedEnvVars', function () {
    it('should return unique names of defined empty variables referenced in caps', function () {
      const envVars = [
        {name: 'XCODE_ORG_ID', value: '', isSecret: true},
        {name: 'API_TOKEN', value: '', isSecret: true},
        {name: 'UNUSED_EMPTY', value: '', isSecret: true},
        {name: 'FILLED', value: 'ok', isSecret: false},
      ];
      const caps = {
        'appium:xcodeOrgId': '${XCODE_ORG_ID}',
        'appium:nested': {
          url: 'https://example.com?token=${API_TOKEN}&org=${ XCODE_ORG_ID }',
          tags: ['${FILLED}', '${UNDECLARED}', 123],
        },
      };

      expect(findEmptyReferencedEnvVars(caps, envVars)).toEqual(['XCODE_ORG_ID', 'API_TOKEN']);
    });

    it('should respect last-wins semantics for duplicate variable names', function () {
      const caps = {'appium:a': '${A}', 'appium:b': '${B}'};
      const envVars = [
        {name: 'A', value: '', isSecret: true},
        {name: 'A', value: 'now-set', isSecret: true},
        {name: 'B', value: 'was-set', isSecret: true},
        {name: 'B', value: '', isSecret: true},
      ];

      expect(findEmptyReferencedEnvVars(caps, envVars)).toEqual(['B']);
    });

    it('should return an empty array for non-object caps or when no empty variables are referenced', function () {
      expect(findEmptyReferencedEnvVars(null, [{name: 'A', value: ''}])).toEqual([]);
      expect(findEmptyReferencedEnvVars({platformName: 'iOS'}, [{name: 'A', value: ''}])).toEqual([]);
    });
  });

  describe('#prepareEnvVarsForExport', function () {
    it('should strip ids, clear secret values, and keep plain values', function () {
      const exported = prepareEnvVarsForExport([
        {id: '1', name: 'XCODE_ORG_ID', value: 'TEAM999', isSecret: true},
        {id: '2', name: 'ENV_NAME', value: 'staging', isSecret: false},
        {id: '3', name: 'IMPLICIT_SECRET', value: 'top-secret'},
      ]);

      expect(exported).toEqual([
        {name: 'XCODE_ORG_ID', value: '', isSecret: true},
        {name: 'ENV_NAME', value: 'staging', isSecret: false},
        {name: 'IMPLICIT_SECRET', value: '', isSecret: true},
      ]);
    });

    it('should return an empty array for missing or non-array inputs', function () {
      expect(prepareEnvVarsForExport(undefined)).toEqual([]);
      expect(prepareEnvVarsForExport(null)).toEqual([]);
    });
  });

  describe('#findDuplicateEnvVarNames', function () {
    it('should detect duplicate trimmed variable names and ignore blank names', function () {
      const duplicates = findDuplicateEnvVarNames([
        {name: 'A', value: '1'},
        {name: ' A ', value: '2'},
        {name: 'B', value: '3'},
        {name: '', value: '4'},
        {name: '   ', value: '5'},
      ]);

      expect(duplicates.has('A')).toBe(true);
      expect(duplicates.has('B')).toBe(false);
      expect(duplicates.size).toBe(1);
    });
  });

  describe('#maskSecretValues', function () {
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
      // Input must not be mutated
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
      };
      const serverResponse = {
        capabilities: {
          platformVersion: '15.1',
          // Server stripped the `appium:` prefix and echoed exact resolved string (contains `v1` which must not match DEVICE_ORDER=1)
          app: 'https://staging.example.com/v1/sec+ret.$&/and/sec',
          // Server mutated a placeholder-backed field slightly
          'appium:modifiedByServer': 'prefix-sec+ret.$&-and-sec-extra-1',
          deviceOrder: '1',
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
          extraInfo: 'contains sec+ret.$& as substring without placeholder context',
        },
      });
    });
  });

  describe('#redactSessionCaps', function () {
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
});
