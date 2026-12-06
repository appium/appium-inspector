import {describe, expect, it, vi} from 'vitest';

import {DRIVERS} from '../../../app/common/renderer/constants/common.js';
import {SESSION_EXPIRED, UNKNOWN_ERROR} from '../../../app/common/renderer/constants/session-inspector.js';
import type {LocatorComparisonEntry, LocatorSearchHistoryEntry} from '../../../app/common/renderer/types/locator.js';
import {
  addComparisonEntry,
  addLocatorSearchHistoryEntry,
  clampComparisonEntriesStrategies,
  createInitialComparisonEntries,
  type FindElementsFn,
  getRunnableComparisonEntries,
  getSupportedLocatorStrategies,
  isFatalSessionError,
  MAX_LOCATOR_SEARCH_HISTORY,
  MIN_LOCATOR_COMPARISON_ENTRIES,
  removeComparisonEntry,
  runLocatorComparison,
  updateComparisonEntry,
} from '../../../app/common/renderer/utils/locator-search.js';

describe('utils/locator-search.js', () => {
  describe('#getSupportedLocatorStrategies', () => {
    it('returns W3C strategies for non-native contexts', () => {
      const strategies = getSupportedLocatorStrategies(DRIVERS.UIAUTOMATOR2, 'WEBVIEW_1');
      expect(strategies.map(([strategy]) => strategy)).toContain('css selector');
      expect(strategies.map(([strategy]) => strategy)).not.toContain('-android uiautomator');
    });

    it('returns driver-specific strategies for known native drivers', () => {
      const strategies = getSupportedLocatorStrategies(DRIVERS.XCUITEST, 'NATIVE_APP');
      expect(strategies.map(([strategy]) => strategy)).toContain('-ios class chain');
      expect(strategies.map(([strategy]) => strategy)).toContain('-ios predicate string');
    });

    it('falls back to default strategies for unknown drivers', () => {
      const strategies = getSupportedLocatorStrategies('UnknownDriver', 'NATIVE_APP');
      expect(strategies.map(([strategy]) => strategy)).toEqual([
        'id',
        'accessibility id',
        'name',
        'class name',
        'xpath',
      ]);
    });
  });

  describe('#addLocatorSearchHistoryEntry', () => {
    it('adds a new strategy and selector entry to the front of the history', () => {
      const history: LocatorSearchHistoryEntry[] = [{key: '["id","first"]', strategy: 'id', selector: 'first'}];
      expect(addLocatorSearchHistoryEntry(history, {strategy: 'xpath', selector: '//Button'})).toEqual([
        {key: '["xpath","//Button"]', strategy: 'xpath', selector: '//Button'},
        {key: '["id","first"]', strategy: 'id', selector: 'first'},
      ]);
      expect(history).toEqual([{key: '["id","first"]', strategy: 'id', selector: 'first'}]);
    });

    it('moves a duplicate strategy and selector pair to the front without duplicating it', () => {
      const history: LocatorSearchHistoryEntry[] = [
        {key: '["id","first"]', strategy: 'id', selector: 'first'},
        {key: '["xpath","//Button"]', strategy: 'xpath', selector: '//Button'},
        {key: '["accessibility id","login"]', strategy: 'accessibility id', selector: 'login'},
      ];
      expect(addLocatorSearchHistoryEntry(history, {strategy: 'xpath', selector: '//Button'})).toEqual([
        {key: '["xpath","//Button"]', strategy: 'xpath', selector: '//Button'},
        {key: '["id","first"]', strategy: 'id', selector: 'first'},
        {key: '["accessibility id","login"]', strategy: 'accessibility id', selector: 'login'},
      ]);
    });

    it('preserves entries with the same selector when the strategy differs', () => {
      const history: LocatorSearchHistoryEntry[] = [{key: '["id","login"]', strategy: 'id', selector: 'login'}];
      expect(addLocatorSearchHistoryEntry(history, {strategy: 'accessibility id', selector: 'login'})).toEqual([
        {key: '["accessibility id","login"]', strategy: 'accessibility id', selector: 'login'},
        {key: '["id","login"]', strategy: 'id', selector: 'login'},
      ]);
    });

    it('ignores entries with an empty strategy or selector', () => {
      const history: LocatorSearchHistoryEntry[] = [{key: '["id","first"]', strategy: 'id', selector: 'first'}];
      expect(addLocatorSearchHistoryEntry(history, {strategy: '', selector: 'first'})).toEqual(history);
      expect(addLocatorSearchHistoryEntry(history, {strategy: 'id', selector: ''})).toEqual(history);
      expect(addLocatorSearchHistoryEntry(history)).toEqual(history);
    });

    it('caps the history at MAX_LOCATOR_SEARCH_HISTORY entries', () => {
      const history = Array.from({length: MAX_LOCATOR_SEARCH_HISTORY}, (_, index): LocatorSearchHistoryEntry => ({
        key: JSON.stringify(['id', `item-${index}`]),
        strategy: 'id',
        selector: `item-${index}`,
      }));
      const updated = addLocatorSearchHistoryEntry(history, {strategy: 'xpath', selector: '//New'});
      expect(updated).toHaveLength(MAX_LOCATOR_SEARCH_HISTORY);
      expect(updated[0]).toEqual({key: '["xpath","//New"]', strategy: 'xpath', selector: '//New'});
      expect(updated.at(-1)).toEqual({
        key: JSON.stringify(['id', `item-${MAX_LOCATOR_SEARCH_HISTORY - 2}`]),
        strategy: 'id',
        selector: `item-${MAX_LOCATOR_SEARCH_HISTORY - 2}`,
      });
    });
  });

  describe('locator comparison helpers', () => {
    it('creates two initial rows seeded with the active search locator', () => {
      const entries = createInitialComparisonEntries('id', 'xpath', '//Button');
      expect(entries).toHaveLength(MIN_LOCATOR_COMPARISON_ENTRIES);
      expect(entries[0]).toEqual({id: 'locator-1', strategy: 'xpath', selector: '//Button'});
      expect(entries[1]).toEqual({id: 'locator-2', strategy: 'id', selector: ''});
    });

    it('adds, updates, and removes rows without going below the minimum count', () => {
      let entries = createInitialComparisonEntries('id');
      expect(removeComparisonEntry(entries, 'locator-1')).toBe(entries);

      entries = addComparisonEntry(entries, 'xpath');
      expect(entries).toHaveLength(3);
      expect(entries[2]).toEqual({id: 'locator-3', strategy: 'xpath', selector: ''});

      entries = updateComparisonEntry(entries, 'locator-3', {selector: '//Label'});
      expect(entries[2].selector).toBe('//Label');

      entries = removeComparisonEntry(entries, 'locator-2');
      expect(entries.map((e) => e.id)).toEqual(['locator-1', 'locator-3']);
    });

    it('filters out blank selectors when collecting runnable entries', () => {
      const entries: LocatorComparisonEntry[] = [
        {id: 'locator-1', strategy: 'xpath', selector: '//Button'},
        {id: 'locator-2', strategy: 'id', selector: '   '},
        {id: 'locator-3', strategy: '-ios class chain', selector: '**/XCUIElementTypeButton'},
      ];
      expect(getRunnableComparisonEntries(entries).map((e) => e.id)).toEqual(['locator-1', 'locator-3']);
    });

    it('clamps unsupported strategies when supported strategies change across contexts', () => {
      const nativeEntries: LocatorComparisonEntry[] = [
        {id: 'locator-1', strategy: '-ios class chain', selector: '**/XCUIElementTypeButton'},
        {id: 'locator-2', strategy: 'xpath', selector: '//button'},
      ];
      const webviewStrategies = getSupportedLocatorStrategies(DRIVERS.XCUITEST, 'WEBVIEW_1');
      const clamped = clampComparisonEntriesStrategies(nativeEntries, webviewStrategies, webviewStrategies[0][0]);

      expect(clamped).toEqual([
        {id: 'locator-1', strategy: webviewStrategies[0][0], selector: '**/XCUIElementTypeButton'},
        {id: 'locator-2', strategy: 'xpath', selector: '//button'},
      ]);
      // Returns original array reference when all entries are already supported
      expect(clampComparisonEntriesStrategies(clamped, webviewStrategies, webviewStrategies[0][0])).toBe(clamped);
    });

    it('identifies fatal session errors separately from per-locator selector errors', () => {
      const unknownErr = new Error('Something went wrong');
      unknownErr.name = UNKNOWN_ERROR;
      expect(isFatalSessionError(unknownErr)).toBe(true);

      const invalidSessionErr = new Error('A session is either terminated or not started');
      invalidSessionErr.name = 'invalid session id';
      expect(isFatalSessionError(invalidSessionErr)).toBe(true);

      expect(isFatalSessionError(new Error(SESSION_EXPIRED))).toBe(true);
      expect(isFatalSessionError(new Error('Failed to fetch http://localhost:4723'))).toBe(true);
      expect(isFatalSessionError(Object.assign(new Error('connect failed'), {code: 'ECONNREFUSED'}))).toBe(true);

      const invalidSelectorErr = new Error('Invalid selector');
      invalidSelectorErr.name = 'invalid selector';
      expect(isFatalSessionError(invalidSelectorErr)).toBe(false);
    });

    it('runs pre-filtered locators sequentially, sorts fastest-first, and preserves per-locator errors', async () => {
      const callOrder: string[] = [];
      const findElements = vi.fn<FindElementsFn>(async ({strategy, selector}) => {
        callOrder.push(`${strategy}:${selector}`);
        if (strategy === 'xpath') {
          return {elements: [{id: 'el-1'}, {id: 'el-2'}], executionTime: 180};
        }
        if (strategy === '-ios class chain') {
          return {elements: [{id: 'el-1'}], executionTime: 45};
        }
        throw new Error('Invalid selector');
      });

      const entries: LocatorComparisonEntry[] = [
        {id: 'locator-1', strategy: 'xpath', selector: '//Button'},
        {id: 'locator-2', strategy: 'id', selector: 'bad['},
        {id: 'locator-3', strategy: '-ios class chain', selector: '**/XCUIElementTypeButton'},
      ];

      const results = await runLocatorComparison(entries, findElements);

      expect(callOrder).toEqual(['xpath://Button', 'id:bad[', '-ios class chain:**/XCUIElementTypeButton']);
      expect(results).toEqual([
        {
          id: 'locator-3',
          strategy: '-ios class chain',
          selector: '**/XCUIElementTypeButton',
          elementIds: ['el-1'],
          executionTime: 45,
        },
        {
          id: 'locator-1',
          strategy: 'xpath',
          selector: '//Button',
          elementIds: ['el-1', 'el-2'],
          executionTime: 180,
        },
        {
          id: 'locator-2',
          strategy: 'id',
          selector: 'bad[',
          elementIds: [],
          executionTime: null,
          error: 'Invalid selector',
        },
      ]);
    });

    it('aborts immediately and rethrows fatal session errors instead of repeating per row', async () => {
      const sessionErr = new Error('A session is either terminated or not started');
      sessionErr.name = 'invalid session id';
      const findElements = vi.fn<FindElementsFn>().mockRejectedValue(sessionErr);
      const entries: LocatorComparisonEntry[] = [
        {id: 'locator-1', strategy: 'xpath', selector: '//Button'},
        {id: 'locator-2', strategy: 'id', selector: 'submit'},
      ];

      await expect(runLocatorComparison(entries, findElements)).rejects.toThrow(
        'A session is either terminated or not started',
      );
      expect(findElements).toHaveBeenCalledTimes(1);
    });
  });
});
