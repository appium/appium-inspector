import {IconClockX, IconHistory} from '@tabler/icons-react';
import {Button, Divider, Space, Tooltip} from 'antd';
import {useEffect, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';

import {LOCATOR_SEARCH_HISTORY} from '../../../../shared/setting-defs.js';
import type {LocatorStrategy} from '../../../constants/locator-strategies.js';
import {INSPECTOR_TABS} from '../../../constants/session-inspector.js';
import type {InspectorTab} from '../../../constants/session-inspector.js';
import {getSetting, setSetting} from '../../../polyfills.js';
import type {LocatorSearchHistoryEntry} from '../../../types/locator.js';
import type {EmptySource, SourceNode} from '../../../types/source.js';
import {addLocatorSearchHistoryEntry, getLocatorSearchStrategies} from '../../../utils/locator-search.js';
import {log} from '../../../utils/logger.js';
import LocatorSearchEmptyResults from './LocatorSearchEmptyResults.jsx';
import LocatorSearchForm from './LocatorSearchForm.jsx';
import LocatorSearchFoundResults from './LocatorSearchFoundResults.jsx';

import styles from './LocatorSearch.module.css';

let retrievedSearchHistory = await getSetting(LOCATOR_SEARCH_HISTORY);

interface LocatedElementBounds {
  location: {x: number; y: number};
  size: {width: number; height: number};
}

interface LocatorSearchProps {
  locatorSearchStrategy: LocatorStrategy;
  locatorSearchValue: string;
  setLocatorSearchStrategy: (strategy: LocatorStrategy) => void;
  setLocatorSearchValue: (selector: string) => void;
  searchForElement: (strategy: LocatorStrategy, selector: string) => Promise<void>;
  isSearchingForElements: boolean;
  methodCallInProgress?: boolean;
  selectedInspectorTab: InspectorTab;
  showScreenshot: boolean;
  locatorSearchFocus: number;
  featureCaps: {automationName?: string};
  currentContext?: string;
  sessionSettings: Record<string, unknown>;
  locatedElements?: string[] | null;
  locatedElementsExecutionTime?: number | null;
  locatedElement?: string | null;
  isFindingLocatedElementInSource: boolean;
  sourceJSON: SourceNode | EmptySource;
  sourceXML: string;
  searchedForElementBounds?: LocatedElementBounds | null;
  selectLocatedElement: (elementId: string) => Promise<void>;
  findLocatedElementInSource: (
    source: SourceNode | EmptySource,
    xml: string,
    bounds: LocatedElementBounds | null | undefined,
    elementId: string,
  ) => Promise<void>;
  applyClientMethod: (params: {methodName: string; elementId?: string; args?: string[]}) => Promise<unknown>;
}

/** Search the current application while keeping the rest of Inspector available. */
export default function LocatorSearch(props: LocatorSearchProps) {
  const {
    locatorSearchStrategy,
    locatorSearchValue,
    setLocatorSearchStrategy,
    setLocatorSearchValue,
    searchForElement,
    locatedElements,
    isSearchingForElements,
    methodCallInProgress = false,
    featureCaps,
    currentContext,
    sessionSettings,
    selectedInspectorTab,
    locatorSearchFocus,
  } = props;
  const {t} = useTranslation();
  const inputRef = useRef<{focus: () => void}>(null);
  const [searchHistory, setSearchHistory] = useState(retrievedSearchHistory);
  const [showSearchHistory, setShowSearchHistory] = useState(false);
  const isSearchBusy = isSearchingForElements || methodCallInProgress;
  const supportedStrategies = getLocatorSearchStrategies(featureCaps.automationName, currentContext);
  const visibleSearchHistory = searchHistory.filter(({strategy}) => supportedStrategies.includes(strategy));

  useEffect(() => {
    if (selectedInspectorTab === INSPECTOR_TABS.SEARCH) {
      const frame = requestAnimationFrame(() => inputRef.current?.focus());
      return () => cancelAnimationFrame(frame);
    }
  }, [selectedInspectorTab, locatorSearchFocus]);

  const updateSearchHistory = async (updatedHistory: LocatorSearchHistoryEntry[]) => {
    setSearchHistory(updatedHistory);
    retrievedSearchHistory = updatedHistory;
    try {
      await setSetting(LOCATOR_SEARCH_HISTORY, updatedHistory);
    } catch (error) {
      log.warn(error);
    }
  };

  const clearSearchHistory = () => {
    setShowSearchHistory(false);
    void updateSearchHistory([]);
  };

  const onSubmit = () => {
    if (isSearchBusy) {
      return;
    }
    void updateSearchHistory(
      addLocatorSearchHistoryEntry(searchHistory, {
        strategy: locatorSearchStrategy,
        selector: locatorSearchValue,
      }),
    );
    void searchForElement(locatorSearchStrategy, locatorSearchValue);
  };

  return (
    <div className={styles.searchTab}>
      <LocatorSearchForm
        setLocatorSearchValue={setLocatorSearchValue}
        locatorSearchValue={locatorSearchValue}
        setLocatorSearchStrategy={setLocatorSearchStrategy}
        locatorSearchStrategy={locatorSearchStrategy}
        automationName={featureCaps.automationName}
        currentContext={currentContext}
        searchHistory={visibleSearchHistory}
        showSearchHistory={showSearchHistory && visibleSearchHistory.length > 0}
        inputRef={inputRef}
        disabled={isSearchBusy}
      />
      <div className={styles.searchActions}>
        <Space.Compact>
          <Tooltip title={t('toggleSearchHistory')}>
            <Button
              id="btnToggleSearchHistory"
              aria-label={t('toggleSearchHistory')}
              icon={<IconHistory size={18} />}
              disabled={!visibleSearchHistory.length || isSearchBusy}
              type={showSearchHistory ? 'primary' : 'default'}
              onClick={() => setShowSearchHistory(!showSearchHistory)}
            />
          </Tooltip>
          <Tooltip title={t('clearSearchHistory')}>
            <Button
              id="btnClearSearchHistory"
              aria-label={t('clearSearchHistory')}
              icon={<IconClockX size={18} />}
              disabled={!visibleSearchHistory.length || isSearchBusy}
              onClick={clearSearchHistory}
            />
          </Tooltip>
        </Space.Compact>
        <Button
          aria-label={t('Search')}
          aria-busy={isSearchingForElements}
          type="primary"
          loading={isSearchingForElements}
          disabled={!locatorSearchValue || methodCallInProgress}
          onClick={onSubmit}
        >
          {t('Search')}
        </Button>
      </div>
      {locatedElements && (
        <>
          <Divider />
          {locatedElements.length === 0 ? (
            <LocatorSearchEmptyResults
              locatorSearchStrategy={locatorSearchStrategy}
              locatorSearchValue={locatorSearchValue}
              automationName={featureCaps.automationName}
              sessionSettings={sessionSettings}
            />
          ) : (
            <LocatorSearchFoundResults {...props} />
          )}
        </>
      )}
    </div>
  );
}
