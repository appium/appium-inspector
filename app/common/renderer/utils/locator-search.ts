import {
  DEFAULT_STRATEGIES,
  DRIVER_STRATEGIES,
  RENDERED_STRATEGIES,
  W3C_STRATEGIES,
  type LocatorStrategy,
} from '../constants/locator-strategies.js';
import {NATIVE_APP} from '../constants/session-inspector.js';
import type {LocatorComparisonEntry, LocatorComparisonResult, LocatorSearchHistoryEntry} from '../types/locator.js';

export const MAX_LOCATOR_SEARCH_HISTORY = 20;
export const MIN_LOCATOR_COMPARISON_ENTRIES = 2;

export type FindElementsFn = (params: {
  strategy: LocatorStrategy;
  selector: string;
}) => Promise<{elements?: Array<{id: string}>; executionTime?: number} | undefined>;

/**
 * Returns the supported `[strategyValue, renderedName]` pairs for the active driver and context.
 */
export function getSupportedLocatorStrategies(
  automationName?: string,
  currentContext?: string | null,
): Array<[LocatorStrategy, string]> {
  let supportedStrategies: LocatorStrategy[];
  if (currentContext && currentContext !== NATIVE_APP) {
    supportedStrategies = Object.values(W3C_STRATEGIES);
  } else if (automationName && automationName in DRIVER_STRATEGIES) {
    supportedStrategies = Object.keys(
      DRIVER_STRATEGIES[automationName as keyof typeof DRIVER_STRATEGIES] ?? DEFAULT_STRATEGIES,
    ) as LocatorStrategy[];
  } else {
    supportedStrategies = Object.keys(DEFAULT_STRATEGIES) as LocatorStrategy[];
  }
  return supportedStrategies.map((strategy) => [strategy, RENDERED_STRATEGIES[strategy]]);
}

/**
 * Prepends a strategy and selector pair to the search history,
 * deduplicating matching entries and capping the list length.
 */
export function addLocatorSearchHistoryEntry(
  searchHistory: LocatorSearchHistoryEntry[] = [],
  {strategy, selector}: {strategy?: LocatorSearchHistoryEntry['strategy'] | ''; selector?: string} = {},
  maxEntries = MAX_LOCATOR_SEARCH_HISTORY,
): LocatorSearchHistoryEntry[] {
  const currentHistory = Array.isArray(searchHistory) ? searchHistory : [];
  if (!strategy || !selector) {
    return currentHistory;
  }
  const key = JSON.stringify([strategy, selector]);
  const filteredHistory = currentHistory.filter((entry) => entry.key !== key);
  return [{key, strategy, selector}, ...filteredHistory].slice(0, maxEntries);
}

/**
 * Builds the initial set of locator rows for side-by-side comparison.
 */
export function createInitialComparisonEntries(
  defaultStrategy: LocatorStrategy,
  initialStrategy?: LocatorStrategy | '',
  initialSelector = '',
): LocatorComparisonEntry[] {
  const firstStrategy = initialStrategy || defaultStrategy;
  return [
    {id: 'locator-1', strategy: firstStrategy, selector: initialSelector},
    {id: 'locator-2', strategy: defaultStrategy, selector: ''},
  ];
}

/**
 * Appends a new locator row with a unique id.
 */
export function addComparisonEntry(
  entries: LocatorComparisonEntry[],
  defaultStrategy: LocatorStrategy,
): LocatorComparisonEntry[] {
  const maxIndex = entries.reduce((max, entry) => {
    const match = /^locator-(\d+)$/.exec(entry.id);
    return match ? Math.max(max, Number.parseInt(match[1], 10)) : max;
  }, 0);
  return [...entries, {id: `locator-${maxIndex + 1}`, strategy: defaultStrategy, selector: ''}];
}

/**
 * Removes a locator row while keeping at least `MIN_LOCATOR_COMPARISON_ENTRIES` rows.
 */
export function removeComparisonEntry(entries: LocatorComparisonEntry[], id: string): LocatorComparisonEntry[] {
  if (entries.length <= MIN_LOCATOR_COMPARISON_ENTRIES) {
    return entries;
  }
  return entries.filter((entry) => entry.id !== id);
}

/**
 * Updates strategy and/or selector on a single comparison row.
 */
export function updateComparisonEntry(
  entries: LocatorComparisonEntry[],
  id: string,
  patch: Partial<Pick<LocatorComparisonEntry, 'strategy' | 'selector'>>,
): LocatorComparisonEntry[] {
  return entries.map((entry) => (entry.id === id ? {...entry, ...patch} : entry));
}

/**
 * Returns entries that have both a strategy and a non-empty selector.
 */
export function getRunnableComparisonEntries(entries: LocatorComparisonEntry[]): LocatorComparisonEntry[] {
  return entries.filter((entry) => Boolean(entry.strategy) && entry.selector.trim().length > 0);
}

/**
 * Runs each non-empty locator sequentially (matching Appium's sequential command execution)
 * and sorts successful results from fastest to slowest, with errored lookups last.
 */
export async function runLocatorComparison(
  entries: LocatorComparisonEntry[],
  findElements: FindElementsFn,
): Promise<LocatorComparisonResult[]> {
  const runnableEntries = getRunnableComparisonEntries(entries);
  const results: LocatorComparisonResult[] = [];

  for (const entry of runnableEntries) {
    try {
      const response = await findElements({strategy: entry.strategy, selector: entry.selector});
      const elementIds = Array.isArray(response?.elements) ? response.elements.map((el) => el.id) : [];
      const executionTime = typeof response?.executionTime === 'number' ? response.executionTime : null;
      results.push({
        id: entry.id,
        strategy: entry.strategy,
        selector: entry.selector,
        elementIds,
        executionTime,
      });
    } catch (err) {
      results.push({
        id: entry.id,
        strategy: entry.strategy,
        selector: entry.selector,
        elementIds: [],
        executionTime: null,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return results.toSorted((a, b) => {
    const aHasTime = !a.error && a.executionTime !== null;
    const bHasTime = !b.error && b.executionTime !== null;
    if (aHasTime && bHasTime) {
      return (a.executionTime as number) - (b.executionTime as number);
    }
    if (aHasTime) {
      return -1;
    }
    if (bHasTime) {
      return 1;
    }
    return 0;
  });
}
