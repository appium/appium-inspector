import {IconArrowsDiff, IconClockX, IconHistory} from '@tabler/icons-react';
import {Button, Col, Modal, Row, Space, Tooltip} from 'antd';
import {useState} from 'react';
import {useTranslation} from 'react-i18next';

import {LOCATOR_SEARCH_HISTORY} from '../../../../../shared/setting-defs.js';
import {BUTTON} from '../../../../constants/antd-types.js';
import {getSetting, setSetting} from '../../../../polyfills.js';
import {addLocatorSearchHistoryEntry} from '../../../../utils/locator-search.js';
import {log} from '../../../../utils/logger.js';
import {LocatorSearchComparisonForm, LocatorSearchComparisonResults} from './LocatorSearchComparison.jsx';
import LocatorSearchEmptyResults from './LocatorSearchEmptyResults.jsx';
import LocatorSearchForm from './LocatorSearchForm.jsx';
import LocatorSearchFoundResults from './LocatorSearchFoundResults.jsx';
import {useLocatorComparison} from './useLocatorComparison.js';

import styles from './LocatorSearch.module.css';

let retrievedSearchHistory = await getSetting(LOCATOR_SEARCH_HISTORY);

/**
 * Footer buttons of the modal used for locator search.
 */
const LocatorSearchModalFooter = ({
  showingResults,
  isLoading,
  isSubmitDisabled,
  submitLabel,
  onBack,
  onSubmit,
  searchHistory,
  showSearchHistory,
  setShowSearchHistory,
  clearSearchHistory,
  isCompareMode,
  onToggleCompareMode,
}) => {
  const {t} = useTranslation();
  const toggleHistoryLabel = t('toggleSearchHistory');
  const clearHistoryLabel = t('clearSearchHistory');
  const compareLocatorsLabel = t('compareLocators');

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
              onBack();
            }}
          >
            {t('Back')}
          </Button>
        )}
        <Button loading={isLoading} disabled={isSubmitDisabled} onClick={onSubmit} type={BUTTON.PRIMARY}>
          {submitLabel}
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
    compareLocators,
  } = props;
  const {t} = useTranslation();

  const [searchHistory, setSearchHistory] = useState(retrievedSearchHistory);
  const [showSearchHistory, setShowSearchHistory] = useState(false);

  const updateSearchHistory = async (updatedHistory) => {
    setSearchHistory(updatedHistory);
    // New sessions remount this component without reloading the module.
    retrievedSearchHistory = updatedHistory;
    try {
      await setSetting(LOCATOR_SEARCH_HISTORY, updatedHistory);
    } catch (error) {
      log.error(error);
    }
  };

  const saveHistoryEntries = async (entries) => {
    let updatedHistory = searchHistory;
    for (const entry of entries) {
      updatedHistory = addLocatorSearchHistoryEntry(updatedHistory, {
        strategy: entry.strategy,
        selector: entry.selector,
      });
    }
    await updateSearchHistory(updatedHistory);
  };

  const clearSearchHistory = async () => {
    setShowSearchHistory(false);
    await updateSearchHistory([]);
  };

  const onCancel = () => {
    const {hideLocatorSearchModal} = props;
    setShowSearchHistory(false);
    comparison.reset();
    hideLocatorSearchModal();
    clearSearchResults();
  };

  const comparison = useLocatorComparison({
    automationName: featureCaps.automationName,
    currentContext,
    locatorSearchStrategy,
    locatorSearchValue,
    compareLocators,
    onSaveHistoryEntries: saveHistoryEntries,
    onClose: onCancel,
  });

  const handleToggleCompareMode = () => {
    if (!comparison.isCompareMode) {
      setShowSearchHistory(false);
    }
    comparison.toggleMode();
  };

  const onSingleSearchSubmit = async () => {
    const {searchForElement} = props;
    if (locatedElements) {
      onCancel();
    } else {
      await saveHistoryEntries([{strategy: locatorSearchStrategy, selector: locatorSearchValue}]);
      searchForElement(locatorSearchStrategy, locatorSearchValue);
    }
  };

  const showingResults = Boolean(comparison.isCompareMode ? comparison.results : locatedElements);
  let submitLabel = t('Search');
  if (showingResults) {
    submitLabel = t('Done');
  } else if (comparison.isCompareMode) {
    submitLabel = t('Compare');
  }

  return (
    <Modal
      open={isLocatorSearchModalVisible}
      title={comparison.isCompareMode ? t('compareLocators') : t('Search for element')}
      className={styles.searchModal}
      onCancel={onCancel}
      footer={
        <LocatorSearchModalFooter
          showingResults={showingResults}
          isLoading={comparison.isCompareMode ? comparison.isComparing : isSearchingForElements}
          isSubmitDisabled={comparison.isCompareMode && !comparison.results && !comparison.canRun}
          submitLabel={submitLabel}
          onBack={comparison.isCompareMode ? comparison.clearResults : clearSearchResults}
          onSubmit={comparison.isCompareMode ? comparison.submit : onSingleSearchSubmit}
          searchHistory={searchHistory}
          showSearchHistory={showSearchHistory}
          setShowSearchHistory={setShowSearchHistory}
          clearSearchHistory={clearSearchHistory}
          isCompareMode={comparison.isCompareMode}
          onToggleCompareMode={handleToggleCompareMode}
        />
      }
    >
      {comparison.isCompareMode ? (
        comparison.results ? (
          <LocatorSearchComparisonResults results={comparison.results} />
        ) : (
          <LocatorSearchComparisonForm
            supportedStrategies={comparison.supportedStrategies}
            entries={comparison.entries}
            onUpdateEntry={comparison.handleUpdateEntry}
            onAddEntry={comparison.handleAddEntry}
            onRemoveEntry={comparison.handleRemoveEntry}
          />
        )
      ) : locatedElements ? (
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
      ) : (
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
    </Modal>
  );
};

export default LocatorSearchModal;
