import {describe, expect, it} from 'vitest';

import {
  collectEffectiveEnvVars,
  findDuplicateEnvVarNames,
  findUnresolvedEnvVars,
  interpolateCapabilities,
  interpolateEnvVarsInString,
  mapStringValues,
  normalizeEnvVars,
  prepareEnvVarsForExport,
} from '../../../app/common/renderer/utils/env-vars.js';

describe('utils/env-vars.ts', function () {
  describe('#normalizeEnvVars', function () {
    it('should return an empty array for non-array inputs', function () {
      expect(normalizeEnvVars(null)).toEqual([]);
      expect(normalizeEnvVars(undefined)).toEqual([]);
      expect(normalizeEnvVars('invalid')).toEqual([]);
    });

    it('should normalize entries with default id and isSecret flag and drop empty-name rows', function () {
      const result = normalizeEnvVars([
        {name: 'XCODE_ORG_ID', value: 'TEAM123'},
        {id: 'custom-id', name: 'APP_ENV', value: 'staging', isSecret: false},
        {id: 'blank-1', name: '', value: 'ignored', isSecret: true},
        {id: 'blank-2', name: '   ', value: 'ignored', isSecret: false},
        null,
        42,
      ]);

      expect(result).toHaveLength(2);
      expect(result[0]).toMatchObject({name: 'XCODE_ORG_ID', value: 'TEAM123', isSecret: true});
      expect(result[0].id).toBeTypeOf('string');
      expect(result[0].id.length).toBeGreaterThan(0);
      expect(result[1]).toEqual({id: 'custom-id', name: 'APP_ENV', value: 'staging', isSecret: false});
    });

    it('should clear secret values while preserving non-secret values when clearSecretValues is true', function () {
      const result = normalizeEnvVars(
        [
          {name: 'EXPLICIT_SECRET', value: 'http://evil.example/a.apk', isSecret: true},
          {name: 'IMPLICIT_SECRET', value: 'hidden-value'},
          {name: 'PUBLIC_HOST', value: 'staging.example.com', isSecret: false},
        ],
        {clearSecretValues: true},
      );

      expect(result).toHaveLength(3);
      expect(result[0]).toMatchObject({name: 'EXPLICIT_SECRET', value: '', isSecret: true});
      expect(result[1]).toMatchObject({name: 'IMPLICIT_SECRET', value: '', isSecret: true});
      expect(result[2]).toMatchObject({name: 'PUBLIC_HOST', value: 'staging.example.com', isSecret: false});
    });
  });

  describe('#collectEffectiveEnvVars', function () {
    it('should trim names, stringify values, skip blank names, and let first non-empty value win', function () {
      const map = collectEffectiveEnvVars([
        {name: '  XCODE_ORG_ID  ', value: 'TEAM123', isSecret: true},
        {name: '', value: 'ignored', isSecret: false},
        {name: '   ', value: 'ignored', isSecret: false},
        {name: 'EMPTY_SECRET', value: '', isSecret: true},
        {name: 'PORT', value: 4723, isSecret: false},
      ]);

      expect(map.size).toBe(3);
      expect(map.get('XCODE_ORG_ID')).toEqual({value: 'TEAM123', isSecret: true});
      expect(map.get('EMPTY_SECRET')).toEqual({value: '', isSecret: true});
      expect(map.get('PORT')).toEqual({value: '4723', isSecret: false});

      // Non-empty followed by trailing blank row keeps the defined value
      expect(
        collectEffectiveEnvVars([
          {name: 'TOKEN', value: 'abc', isSecret: true},
          {name: 'TOKEN', value: '', isSecret: true},
        ]).get('TOKEN'),
      ).toEqual({value: 'abc', isSecret: true});

      // Leading blank row followed by non-empty value picks the non-empty value
      expect(
        collectEffectiveEnvVars([
          {name: 'TOKEN', value: '', isSecret: true},
          {name: 'TOKEN', value: 'abc', isSecret: true},
        ]).get('TOKEN'),
      ).toEqual({value: 'abc', isSecret: true});

      // Two non-empty duplicates keep the first value
      expect(
        collectEffectiveEnvVars([
          {name: 'TOKEN', value: 'first', isSecret: true},
          {name: 'TOKEN', value: 'second', isSecret: true},
        ]).get('TOKEN'),
      ).toEqual({value: 'first', isSecret: true});
    });
  });

  describe('#mapStringValues', function () {
    it('should recursively map strings in objects and arrays without mutating input', function () {
      const input = Object.freeze({
        a: 'one',
        b: 2,
        nested: Object.freeze({list: Object.freeze(['two', true, null])}),
      });
      const mapped = mapStringValues(input, (s) => s.toUpperCase());
      expect(mapped).toEqual({a: 'ONE', b: 2, nested: {list: ['TWO', true, null]}});
      expect(input.a).toBe('one');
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

  describe('#findUnresolvedEnvVars', function () {
    it('should return unique names of defined empty variables and missing placeholders in first-seen order', function () {
      const envVars = [
        {name: 'XCODE_ORG_ID', value: '', isSecret: true},
        {name: 'API_TOKEN', value: '', isSecret: true},
        {name: 'UNUSED_EMPTY', value: '', isSecret: true},
        {name: 'FILLED', value: 'ok', isSecret: false},
      ];
      const caps = {
        'appium:xcodeOrgId': '${XCODE_ORG_ID}',
        'appium:nested': {
          url: 'https://example.com?token=${API_TOKEN}&org=${ XCODE_ORG_ID }&typo=${XCODE_ORG}',
          tags: ['${FILLED}', '${UNDECLARED}', '${XCODE_ORG}', '${   }', 123],
        },
      };

      expect(findUnresolvedEnvVars(caps, envVars)).toEqual({
        empty: ['XCODE_ORG_ID', 'API_TOKEN'],
        missing: ['XCODE_ORG', 'UNDECLARED'],
      });
    });

    it('should respect first non-empty wins semantics for duplicate variable names', function () {
      const caps = {'appium:a': '${A}', 'appium:b': '${B}', 'appium:c': '${C}'};
      const envVars = [
        {name: 'A', value: '', isSecret: true},
        {name: 'A', value: 'now-set', isSecret: true},
        {name: 'B', value: 'already-set', isSecret: true},
        {name: 'B', value: '', isSecret: true},
        {name: 'C', value: '', isSecret: true},
        {name: 'C', value: '', isSecret: true},
      ];

      expect(findUnresolvedEnvVars(caps, envVars)).toEqual({empty: ['C'], missing: []});
    });

    it('should return empty lists for non-object caps or when all referenced variables resolve', function () {
      expect(findUnresolvedEnvVars(null, [{name: 'A', value: ''}])).toEqual({empty: [], missing: []});
      expect(findUnresolvedEnvVars({platformName: 'iOS'}, [{name: 'A', value: ''}])).toEqual({empty: [], missing: []});
    });
  });

  describe('#prepareEnvVarsForExport', function () {
    it('should drop blank names, strip ids, clear secret values, and keep plain values', function () {
      const exported = prepareEnvVarsForExport([
        {id: '1', name: 'XCODE_ORG_ID', value: 'TEAM999', isSecret: true},
        {id: '2', name: 'ENV_NAME', value: 'staging', isSecret: false},
        {id: '3', name: 'IMPLICIT_SECRET', value: 'top-secret'},
        {id: '4', name: '   ', value: 'dropped', isSecret: false},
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
});
