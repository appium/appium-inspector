import type {LocatorStrategy} from '../constants/locator-strategies.js';

/** A previously used locator, stored in the locator search history setting */
export interface LocatorSearchHistoryEntry {
  /** JSON string of the strategy and selector pair, used for deduplication */
  key: string;
  strategy: LocatorStrategy;
  selector: string;
}

/** An editable locator row in the locator comparison view */
export interface LocatorComparisonEntry {
  id: string;
  strategy: LocatorStrategy;
  selector: string;
}

/** Timing and match results for a single compared locator */
export interface LocatorComparisonResult {
  id: string;
  strategy: LocatorStrategy;
  selector: string;
  elementIds: string[];
  executionTime: number | null;
  error?: string;
}

/** Selectors suggested for an element, keyed by locator strategy */
export type SuggestedLocators = Partial<Record<LocatorStrategy, string>>;
