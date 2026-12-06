import {useMemo, useState} from 'react';

import {
  addComparisonEntry,
  clampComparisonEntriesStrategies,
  createInitialComparisonEntries,
  getRunnableComparisonEntries,
  getSupportedLocatorStrategies,
  MIN_LOCATOR_COMPARISON_ENTRIES,
  removeComparisonEntry,
  updateComparisonEntry,
} from '../../../../utils/locator-search.js';

/**
 * Manages state, context-aware strategy clamping, and submission for locator comparison mode.
 */
export function useLocatorComparison({
  automationName,
  currentContext,
  locatorSearchStrategy,
  locatorSearchValue,
  compareLocators,
  onSaveHistoryEntries,
  onClose,
}) {
  const supportedStrategies = useMemo(
    () => getSupportedLocatorStrategies(automationName, currentContext),
    [automationName, currentContext],
  );
  const defaultStrategy = supportedStrategies[0]?.[0] ?? 'id';

  const [isCompareMode, setIsCompareMode] = useState(false);
  const [comparisonEntries, setComparisonEntries] = useState(() =>
    clampComparisonEntriesStrategies(
      createInitialComparisonEntries(defaultStrategy, locatorSearchStrategy, locatorSearchValue),
      supportedStrategies,
      defaultStrategy,
    ),
  );
  const [comparisonResults, setComparisonResults] = useState(null);
  const [isComparingLocators, setIsComparingLocators] = useState(false);

  const entries = useMemo(
    () => clampComparisonEntriesStrategies(comparisonEntries, supportedStrategies, defaultStrategy),
    [comparisonEntries, supportedStrategies, defaultStrategy],
  );

  const canRun = getRunnableComparisonEntries(entries).length >= MIN_LOCATOR_COMPARISON_ENTRIES;

  const toggleMode = () => {
    if (!isCompareMode) {
      setComparisonResults(null);
      setComparisonEntries((currentEntries) => {
        const clamped = clampComparisonEntriesStrategies(currentEntries, supportedStrategies, defaultStrategy);
        const hasAnySelector = clamped.some((entry) => entry.selector.trim().length > 0);
        if (!hasAnySelector && (locatorSearchStrategy || locatorSearchValue)) {
          return clampComparisonEntriesStrategies(
            createInitialComparisonEntries(defaultStrategy, locatorSearchStrategy, locatorSearchValue),
            supportedStrategies,
            defaultStrategy,
          );
        }
        return clamped;
      });
    } else {
      setComparisonResults(null);
    }
    setIsCompareMode((prev) => !prev);
  };

  const reset = () => {
    setComparisonResults(null);
    setIsCompareMode(false);
  };

  const clearResults = () => setComparisonResults(null);

  const handleUpdateEntry = (id, patch) =>
    setComparisonEntries((current) =>
      updateComparisonEntry(clampComparisonEntriesStrategies(current, supportedStrategies, defaultStrategy), id, patch),
    );

  const handleAddEntry = () =>
    setComparisonEntries((current) =>
      addComparisonEntry(
        clampComparisonEntriesStrategies(current, supportedStrategies, defaultStrategy),
        defaultStrategy,
      ),
    );

  const handleRemoveEntry = (id) =>
    setComparisonEntries((current) =>
      removeComparisonEntry(clampComparisonEntriesStrategies(current, supportedStrategies, defaultStrategy), id),
    );

  const submit = async () => {
    if (comparisonResults) {
      onClose();
      return;
    }
    const runnableEntries = getRunnableComparisonEntries(entries);
    setIsComparingLocators(true);
    try {
      await onSaveHistoryEntries(runnableEntries);
      const results = await compareLocators(runnableEntries);
      if (results) {
        setComparisonResults(results);
      }
    } finally {
      setIsComparingLocators(false);
    }
  };

  return {
    isCompareMode,
    supportedStrategies,
    entries,
    results: comparisonResults,
    isComparing: isComparingLocators,
    canRun,
    toggleMode,
    reset,
    clearResults,
    handleUpdateEntry,
    handleAddEntry,
    handleRemoveEntry,
    submit,
  };
}
