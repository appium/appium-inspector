import {DEFAULT_STRATEGIES, getDriverStrategies, W3C_STRATEGIES} from '../constants/locator-strategies.js';
import type {LocatorStrategy} from '../constants/locator-strategies.js';
import {NATIVE_APP} from '../constants/session-inspector.js';
import type {LocatorSearchHistoryEntry} from '../types/locator.js';

/** Get the strategies available in the current driver and context. */
export function getLocatorSearchStrategies(automationName?: string, currentContext?: string): LocatorStrategy[] {
  if (currentContext && currentContext !== NATIVE_APP) {
    return Object.values(W3C_STRATEGIES);
  }
  return Object.keys(getDriverStrategies(automationName) ?? DEFAULT_STRATEGIES) as LocatorStrategy[];
}

export const MAX_LOCATOR_SEARCH_HISTORY = 20;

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
