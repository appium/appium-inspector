import {describe, expect, it} from 'vitest';

import type {CapabilityEntry} from '../../../app/common/renderer/types/capabilities.js';
import type {SavedSession} from '../../../app/common/renderer/types/session.js';
import {
  getCapabilityNameSuggestions,
  MIN_CAPABILITY_NAME_QUERY_LENGTH,
} from '../../../app/common/renderer/utils/capability-suggestions.js';

const savedSet = (caps: CapabilityEntry[], name = 'set'): SavedSession => ({
  uuid: name,
  date: 0,
  name,
  serverType: 'remote',
  server: {},
  caps,
});

const driverCaps = (platformName?: string, automationName?: string): CapabilityEntry[] => [
  {id: 'platform', name: 'platformName', value: platformName, type: 'text', enabled: true},
  {id: 'automation', name: 'appium:automationName', value: automationName, type: 'text', enabled: true},
];

describe('utils/capability-suggestions.ts', function () {
  describe('#getCapabilityNameSuggestions', function () {
    it('should return no suggestions while the search text is too short', function () {
      const saved = [savedSet([{name: 'appium:noReset'}])];

      expect(MIN_CAPABILITY_NAME_QUERY_LENGTH).toBe(3);
      expect(getCapabilityNameSuggestions(undefined, [], saved)).toEqual([]);
      expect(getCapabilityNameSuggestions('', [], saved)).toEqual([]);
      expect(getCapabilityNameSuggestions('  ', [], saved)).toEqual([]);
      expect(getCapabilityNameSuggestions('no', [], saved)).toEqual([]);
      expect(getCapabilityNameSuggestions('  no  ', [], saved)).toEqual([]);
      // the vendor prefix does not count towards the minimum length
      expect(getCapabilityNameSuggestions('appium:no', [], saved)).toEqual([]);
      expect(getCapabilityNameSuggestions('appium:nor', [], saved)).toEqual(['appium:noReset']);
    });

    it('should return no suggestions without saved capability sets', function () {
      expect(getCapabilityNameSuggestions('reset', [], [])).toEqual([]);
      expect(getCapabilityNameSuggestions('reset', [], undefined)).toEqual([]);
      expect(getCapabilityNameSuggestions('reset', [])).toEqual([]);
    });

    it('should match any part of the name, ignoring case and vendor prefixes', function () {
      const saved = [
        savedSet([
          {name: 'appium:noReset'},
          {name: 'appium:udid'},
          {name: 'goog:chromeOptions'},
          {name: 'browserName'},
        ]),
      ];

      expect(getCapabilityNameSuggestions('RESET', [], saved)).toEqual(['appium:noReset']);
      expect(getCapabilityNameSuggestions('noreset', [], saved)).toEqual(['appium:noReset']);
      expect(getCapabilityNameSuggestions('appium:noR', [], saved)).toEqual(['appium:noReset']);
      expect(getCapabilityNameSuggestions('chrome', [], saved)).toEqual(['goog:chromeOptions']);
      expect(getCapabilityNameSuggestions('goog:chr', [], saved)).toEqual(['goog:chromeOptions']);
      expect(getCapabilityNameSuggestions('udid', [], saved)).toEqual(['appium:udid']);
      expect(getCapabilityNameSuggestions('appium:udid', [], saved)).toEqual(['appium:udid']);
      expect(getCapabilityNameSuggestions('nam', [], saved)).toEqual(['browserName']);
    });

    it('should not read capability values', function () {
      const value = {
        get secret() {
          throw new Error('capability values must not be read');
        },
      };
      const saved = [savedSet([{name: 'appium:noReset', value}])];

      expect(getCapabilityNameSuggestions('reset', [], saved)).toEqual(['appium:noReset']);
    });

    it('should merge names that differ only in case or an appium: prefix', function () {
      const saved = [
        savedSet([{name: 'appium:noReset'}, {name: 'appium:NORESET'}, {name: 'noreset'}], 'a'),
        savedSet([{name: 'noReset'}], 'b'),
      ];

      expect(getCapabilityNameSuggestions('reset', [], saved)).toEqual(['appium:noReset']);
    });

    it('should keep names with different vendor prefixes apart', function () {
      const saved = [
        savedSet([{name: 'bstack:options'}, {name: 'sauce:options'}, {name: 'appium:options'}, {name: 'options'}], 'a'),
      ];

      expect(getCapabilityNameSuggestions('opt', [], saved)).toEqual([
        'appium:options',
        'bstack:options',
        'sauce:options',
      ]);
      // the search text stays vendor prefix insensitive
      expect(getCapabilityNameSuggestions('bstack:opt', [], saved)).toEqual([
        'appium:options',
        'bstack:options',
        'sauce:options',
      ]);
    });

    it('should exclude a name already used by another row only with the same vendor prefix or bare appium: form', function () {
      const saved = [
        savedSet([{name: 'bstack:options'}, {name: 'sauce:options'}, {name: 'appium:options'}, {name: 'options'}]),
      ];
      const appiumRow: CapabilityEntry[] = [{id: 'used', name: 'appium:options', type: 'object', enabled: true}];
      const bareRow: CapabilityEntry[] = [{id: 'used', name: 'options', type: 'object', enabled: true}];
      const bubbleRow: CapabilityEntry[] = [{id: 'used', name: 'sauce:options', type: 'object', enabled: true}];

      expect(getCapabilityNameSuggestions('opt', appiumRow, saved, 'edited')).toEqual([
        'bstack:options',
        'sauce:options',
      ]);
      expect(getCapabilityNameSuggestions('opt', bareRow, saved, 'edited')).toEqual([
        'bstack:options',
        'sauce:options',
      ]);
      expect(getCapabilityNameSuggestions('opt', bubbleRow, saved, 'edited')).toEqual([
        'appium:options',
        'bstack:options',
      ]);
    });

    it('should return no suggestions when the query is not a string', function () {
      const saved = [savedSet([{name: 'appium:noReset'}])];

      expect(getCapabilityNameSuggestions(1 as unknown as string, [], saved)).toEqual([]);
      expect(getCapabilityNameSuggestions({} as unknown as string, [], saved)).toEqual([]);
      expect(getCapabilityNameSuggestions(['noR'] as unknown as string, [], saved)).toEqual([]);
    });

    it('should show the stored form from the highest ranked set', function () {
      const caps = driverCaps('iOS', 'XCUITest');
      const saved = [
        savedSet([{name: 'noReset'}], 'other'),
        savedSet([...driverCaps('iOS'), {name: 'appium:noReset'}], 'same platform'),
        savedSet([...driverCaps('iOS', 'XCUITest'), {name: 'appium:NoReset'}], 'same driver'),
      ];

      expect(getCapabilityNameSuggestions('nores', caps, saved)).toEqual(['appium:NoReset']);
    });

    it('should list names for the automationName first, then platformName, then the rest', function () {
      const caps = driverCaps('iOS', 'XCUITest');
      const saved = [
        savedSet([...driverCaps('Android', 'UiAutomator2'), {name: 'appium:rankOther'}], 'other'),
        savedSet([...driverCaps('iOS'), {name: 'appium:rankPlatform'}], 'platform'),
        savedSet([...driverCaps('iOS', 'XCUITest'), {name: 'appium:rankDriver'}], 'driver'),
      ];

      expect(getCapabilityNameSuggestions('rank', caps, saved)).toEqual([
        'appium:rankDriver',
        'appium:rankPlatform',
        'appium:rankOther',
      ]);
    });

    it('should sort names of the same rank alphabetically', function () {
      const caps = driverCaps('iOS', 'XCUITest');
      const saved = [
        savedSet([...driverCaps('iOS', 'XCUITest'), {name: 'appium:rankB'}, {name: 'appium:rankA'}], 'a'),
        savedSet([...driverCaps('Android'), {name: 'appium:rankD'}, {name: 'appium:rankC'}], 'b'),
      ];

      expect(getCapabilityNameSuggestions('rank', caps, saved)).toEqual([
        'appium:rankA',
        'appium:rankB',
        'appium:rankC',
        'appium:rankD',
      ]);
    });

    it('should list all saved names when no driver is entered in the builder', function () {
      const saved = [
        savedSet([...driverCaps('Android', 'UiAutomator2'), {name: 'appium:capB'}], 'a'),
        savedSet([...driverCaps('iOS', 'XCUITest'), {name: 'appium:capA'}], 'b'),
      ];

      expect(getCapabilityNameSuggestions('cap', [], saved)).toEqual(['appium:capA', 'appium:capB']);
      expect(getCapabilityNameSuggestions('cap', [{id: 'empty'}], saved)).toEqual(['appium:capA', 'appium:capB']);
    });

    it('should rank sets by platformName when the builder has no automationName', function () {
      const caps = driverCaps('iOS');
      const saved = [
        savedSet([...driverCaps('Android', 'UiAutomator2'), {name: 'appium:rankOther'}], 'other'),
        savedSet([...driverCaps('iOS', 'XCUITest'), {name: 'appium:rankPlatform'}], 'platform'),
      ];

      expect(getCapabilityNameSuggestions('rank', caps, saved)).toEqual(['appium:rankPlatform', 'appium:rankOther']);
    });

    it('should compare driver names case-insensitively', function () {
      const caps = [{id: 'automation', name: 'automationName', value: ' xcuitest '}];
      const saved = [
        savedSet([...driverCaps('iOS', 'XCUITest'), {name: 'appium:rankDriver'}], 'driver'),
        savedSet([{name: 'appium:rankOther'}], 'other'),
      ];

      expect(getCapabilityNameSuggestions('rank', caps, saved)).toEqual(['appium:rankDriver', 'appium:rankOther']);
    });

    it('should ignore disabled driver capabilities of the builder and saved sets', function () {
      const caps: CapabilityEntry[] = [
        {id: 'platform', name: 'platformName', value: 'iOS', type: 'text', enabled: false},
        {id: 'automation', name: 'appium:automationName', value: 'XCUITest', type: 'text', enabled: false},
      ];
      const saved = [
        savedSet(
          [{id: 'platform', name: 'platformName', value: 'iOS', type: 'text', enabled: false}, {name: 'appium:rankA'}],
          'a',
        ),
        savedSet(
          [
            {id: 'automation', name: 'appium:automationName', value: 'XCUITest', type: 'text', enabled: true},
            {name: 'appium:rankZ'},
          ],
          'z',
        ),
      ];

      expect(getCapabilityNameSuggestions('rank', caps, saved)).toEqual(['appium:rankA', 'appium:rankZ']);
    });

    it('should exclude names used by another capability row and keep the edited row own name', function () {
      const saved = [savedSet([{name: 'appium:deviceName'}, {name: 'appium:noReset'}])];
      const caps: CapabilityEntry[] = [
        {id: 'used', name: 'deviceName', type: 'text', enabled: true},
        {id: 'edited', name: 'device', type: 'text', enabled: true},
      ];

      expect(getCapabilityNameSuggestions('device', caps, saved, 'edited')).toEqual([]);
      expect(getCapabilityNameSuggestions('device', caps, saved, 'other')).toEqual([]);
      expect(getCapabilityNameSuggestions('device', [{id: 'edited', name: 'device'}], saved, 'edited')).toEqual([
        'appium:deviceName',
      ]);
      expect(getCapabilityNameSuggestions('reset', caps, saved, 'edited')).toEqual(['appium:noReset']);
    });

    it('should ignore saved entries without a usable name', function () {
      const saved = [
        savedSet([{}, {name: ''}, {name: '   '}, {name: 'appium:noReset'}, {name: 'appium:noReset'}], 'a'),
        {uuid: 'b', date: 0, name: 'b', serverType: 'remote', server: {}} as SavedSession,
      ];

      expect(getCapabilityNameSuggestions('noR', [], saved)).toEqual(['appium:noReset']);
    });

    it('should suggest names of disabled capability rows in saved sets', function () {
      const saved = [savedSet([{name: 'appium:noReset', enabled: false}])];

      expect(getCapabilityNameSuggestions('noR', [], saved)).toEqual(['appium:noReset']);
    });

    it('should handle malformed saved sets without throwing', function () {
      const saved = [
        {uuid: 'a', date: 0, name: 'a', serverType: 'remote', server: {}, caps: null},
        null,
      ] as unknown as SavedSession[];

      expect(getCapabilityNameSuggestions('noR', [], saved)).toEqual([]);
    });
  });
});
