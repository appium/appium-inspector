import {IconArrowsDiff, IconClockX, IconHistory} from '@tabler/icons-react';
import {Button, Col, Modal, Row, Space, Tooltip} from 'antd';
import {useState} from 'react';
import {useTranslation} from 'react-i18next';

import {LOCATOR_SEARCH_HISTORY} from '../../../../../shared/setting-defs.js';
import {BUTTON} from '../../../../constants/antd-types.js';
import {getSetting, setSetting} from '../../../../polyfills.js';
import {
  addComparisonEntry,
  addLocatorSearchHistoryEntry,
  createInitialComparisonEntries,
  getRunnableComparisonEntries,
  getSupportedLocatorStrategies,
  MIN_LOCATOR_COMPARISON_ENTRIES,
  removeComparisonEntry,
  runLocatorComparison,
  updateComparisonEntry,
} from '../../../../utils/locator-search.js';
import {LocatorSearchComparisonForm, LocatorSearchComparisonResults} from './LocatorSearchComparison.jsx';
import LocatorSearchEmptyResults from './LocatorSearchEmptyResults.jsx';
import LocatorSearchForm from './LocatorSearchForm.jsx';
import LocatorSearchFoundResults from './LocatorSearchFoundResults.jsx';

import styles from './LocatorSearch.module.css';

let retrievedSearchHistory = await getSetting(LOCATOR_SEARCH_HISTORY);

/**
 * Footer buttons of the modal used for locator search.
 */
const LocatorSearchModalFooter = ({
  locatedElements,
  isSearchingForElements,
  clearSearchResults,
  onSubmit,
  searchHistory,
  showSearchHistory,
  setShowSearchHistory,
  clearSearchHistory,
  isCompareMode,
  onToggleCompareMode,
  comparisonResults,
  clearComparisonResults,
  isComparingLocators,
  canRunComparison,
}) => {
  const {t} = useTranslation();
  const toggleHistoryLabel = t('toggleSearchHistory');
  const clearHistoryLabel = t('clearSearchHistory');
  const compareLocatorsLabel = t('compareLocators');
  const showingResults = Boolean(locatedElements || comparisonResults);

  return (
    <Row>
      <Col span={12}>
        {!showingResults && (
          <Space size="small">
            {!isCompareMode && (
              <Space.Compact>
                <Tooltip title={toggleHistoryLabel}>
                  <Button
                    aria-label={toggleHistoryLabel}
                    id="btnToggleSearchHistory"
                    icon={<IconHistory size={18} />}
                    disabled={!searchHistory.length}
                    type={showSearchHistory ? BUTTON.PRIMARY : BUTTON.DEFAULT}
                    onClick={() => setShowSearchHistory(!showSearchHistory)}
                  />
                </Tooltip>
                <Tooltip title={clearHistoryLabel}>
                  <Button
                    aria-label={clearHistoryLabel}
                    id="btnClearSearchHistory"
                    icon={<IconClockX size={18} />}
                    disabled={!searchHistory.length}
                    onClick={clearSearchHistory}
                  />
                </Tooltip>
              </Space.Compact>
            )}
            <Tooltip title={compareLocatorsLabel}>
              <Button
                aria-label={compareLocatorsLabel}
                id="btnToggleCompareLocators"
                icon={<IconArrowsDiff size={18} />}
                type={isCompareMode ? BUTTON.PRIMARY : BUTTON.DEFAULT}
                onClick={onToggleCompareMode}
              />
            </Tooltip>
          </Space>
        )}
      </Col>
      <Col span={12} className={styles.searchModalFooterRightCol}>
        {showingResults && (
          <Button
            onClick={(e) => {
              e.preventDefault();
              if (comparisonResults) {
                clearComparisonResults();
              } else {
                clearSearchResults();
              }
            }}
          >
            {t('Back')}
          </Button>
        )}
        <Button
          loading={isCompareMode ? isComparingLocators : isSearchingForElements}
          disabled={isCompareMode && !comparisonResults && !canRunComparison}
          onClick={onSubmit}
          type={BUTTON.PRIMARY}
        >
          {showingResults ? t('Done') : isCompareMode ? t('Compare') : t('Search')}
        </Button>
      </Col>
    </Row>
  );
};

/**
 * Modal container used for locator search.
 */
const LocatorSearchModal = (props) => {
  const {
    isLocatorSearchModalVisible,
    isSearchingForElements,
    clearSearchResults,
    setLocatorSearchStrategy,
    setLocatorSearchValue,
    locatedElements,
    locatorSearchStrategy,
    locatorSearchValue,
    featureCaps,
    sessionSettings,
    currentContext,
    executeDriverCommand,
  } = props;
  const {t} = useTranslation();

  const supportedStrategies = getSupportedLocatorStrategies(featureCaps.automationName, currentContext);
  const defaultStrategy = supportedStrategies[0]?.[0] ?? 'id';

  const [searchHistory, setSearchHistory] = useState(retrievedSearchHistory);
  const [showSearchHistory, setShowSearchHistory] = useState(false);
  const [isCompareMode, setIsCompareMode] = useState(false);
  const [comparisonEntries, setComparisonEntries] = useState(() =>
    createInitialComparisonEntries(defaultStrategy, locatorSearchStrategy, locatorSearchValue),
  );
  const [comparisonResults, setComparisonResults] = useState(null);
  const [isComparingLocators, setIsComparingLocators] = useState(false);

  const updateSearchHistory = async (updatedHistory) => {
    setSearchHistory(updatedHistory);
    // New sessions remount this component without reloading the module.
    retrievedSearchHistory = updatedHistory;
    await setSetting(LOCATOR_SEARCH_HISTORY, updatedHistory);
  };

  const clearSearchHistory = async () => {
    setShowSearchHistory(false);
    await updateSearchHistory([]);
  };

  const toggleCompareMode = () => {
    if (!isCompareMode) {
      setShowSearchHistory(false);
      setComparisonResults(null);
      setComparisonEntries((entries) => {
        const hasAnySelector = entries.some((entry) => entry.selector.trim().length > 0);
        if (!hasAnySelector && (locatorSearchStrategy || locatorSearchValue)) {
          return createInitialComparisonEntries(defaultStrategy, locatorSearchStrategy, locatorSearchValue);
        }
        return entries;
      });
    } else {
      setComparisonResults(null);
    }
    setIsCompareMode(!isCompareMode);
  };

  const onCancel = () => {
    const {hideLocatorSearchModal} = props;
    setShowSearchHistory(false);
    setComparisonResults(null);
    setIsCompareMode(false);
    hideLocatorSearchModal();
    clearSearchResults();
  };

  const onSubmit = async () => {
    const {searchForElement} = props;
    if (isCompareMode) {
      if (comparisonResults) {
        onCancel();
        return;
      }
      setIsComparingLocators(true);
      try {
        const runnableEntries = getRunnableComparisonEntries(comparisonEntries);
        let updatedHistory = searchHistory;
        for (const entry of runnableEntries) {
          updatedHistory = addLocatorSearchHistoryEntry(updatedHistory, {
            strategy: entry.strategy,
            selector: entry.selector,
          });
        }
        await updateSearchHistory(updatedHistory);
        const results = await runLocatorComparison(runnableEntries, ({strategy, selector}) =>
          executeDriverCommand({strategy, selector, fetchArray: true}),
        );
        setComparisonResults(results);
      } finally {
        setIsComparingLocators(false);
      }
      return;
    }

    if (locatedElements) {
      onCancel();
    } else {
      const updatedHistory = addLocatorSearchHistoryEntry(searchHistory, {
        strategy: locatorSearchStrategy,
        selector: locatorSearchValue,
      });
      await updateSearchHistory(updatedHistory);
      searchForElement(locatorSearchStrategy, locatorSearchValue);
    }
  };

  const canRunComparison = getRunnableComparisonEntries(comparisonEntries).length >= MIN_LOCATOR_COMPARISON_ENTRIES;

  return (
    <Modal
      open={isLocatorSearchModalVisible}
      title={isCompareMode ? t('compareLocators') : t('Search for element')}
      className={styles.searchModal}
      onCancel={onCancel}
      footer={
        <LocatorSearchModalFooter
          locatedElements={locatedElements}
          isSearchingForElements={isSearchingForElements}
          clearSearchResults={clearSearchResults}
          onSubmit={onSubmit}
          searchHistory={searchHistory}
          showSearchHistory={showSearchHistory}
          setShowSearchHistory={setShowSearchHistory}
          clearSearchHistory={clearSearchHistory}
          isCompareMode={isCompareMode}
          onToggleCompareMode={toggleCompareMode}
          comparisonResults={comparisonResults}
          clearComparisonResults={() => setComparisonResults(null)}
          isComparingLocators={isComparingLocators}
          canRunComparison={canRunComparison}
        />
      }
    >
      {isCompareMode && !comparisonResults && (
        <LocatorSearchComparisonForm
          automationName={featureCaps.automationName}
          currentContext={currentContext}
          entries={comparisonEntries}
          onUpdateEntry={(id, patch) => setComparisonEntries((entries) => updateComparisonEntry(entries, id, patch))}
          onAddEntry={() => setComparisonEntries((entries) => addComparisonEntry(entries, defaultStrategy))}
          onRemoveEntry={(id) => setComparisonEntries((entries) => removeComparisonEntry(entries, id))}
        />
      )}
      {isCompareMode && comparisonResults && <LocatorSearchComparisonResults results={comparisonResults} />}
      {!isCompareMode && !locatedElements && (
        <LocatorSearchForm
          setLocatorSearchValue={setLocatorSearchValue}
          locatorSearchValue={locatorSearchValue}
          setLocatorSearchStrategy={setLocatorSearchStrategy}
          locatorSearchStrategy={locatorSearchStrategy}
          automationName={featureCaps.automationName}
          currentContext={currentContext}
          searchHistory={searchHistory}
          showSearchHistory={showSearchHistory}
        />
      )}
      {!isCompareMode && locatedElements && (
        <>
          {locatedElements.length === 0 && (
            <LocatorSearchEmptyResults
              locatorSearchStrategy={locatorSearchStrategy}
              locatorSearchValue={locatorSearchValue}
              automationName={featureCaps.automationName}
              sessionSettings={sessionSettings}
            />
          )}
          {locatedElements.length > 0 && <LocatorSearchFoundResults {...props} />}
        </>
      )}
    </Modal>
  );
};

export default LocatorSearchModal;
