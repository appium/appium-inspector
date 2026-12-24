import type {LocatorStrategy} from '../constants/locator-strategies.js';

/** A previously used locator, stored in the locator search history setting */
export interface LocatorSearchHistoryEntry {
  /** JSON string of the strategy and selector pair, used for deduplication */
  key: string;
  strategy: LocatorStrategy;
  selector: string;
}

/** Selectors suggested for an element, keyed by locator strategy */
export type SuggestedLocators = Partial<Record<LocatorStrategy, string>>;

/** Ordered locator strategy and selector pairs */
export type SuggestedLocatorList = [LocatorStrategy, string][];
