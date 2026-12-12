import {Button, Input, Row, Space, Table} from 'antd';
import {useTranslation} from 'react-i18next';

import {BUTTON} from '../../../constants/antd-types.js';
import {RENDERED_STRATEGIES} from '../../../constants/locator-strategies.js';
import {getLocatorSearchStrategies} from '../../../utils/locator-search.js';

import inspectorStyles from '../SessionInspector.module.css';
import styles from './LocatorSearch.module.css';

const locatorStrategies = (automationName, currentContext) =>
  getLocatorSearchStrategies(automationName, currentContext).map((s) => [s, RENDERED_STRATEGIES[s]]);

/**
 * Locator strategy selector for locator search.
 */
const LocatorSearchFormStrategySelector = ({
  automationName,
  currentContext,
  locatorSearchStrategy,
  setLocatorSearchStrategy,
  disabled,
}) => (
  <Row className={styles.locatorStrategies}>
    {locatorStrategies(automationName, currentContext).map(([strategyValue, strategyName]) => (
      <Button
        type={strategyValue === locatorSearchStrategy ? BUTTON.PRIMARY : BUTTON.DEFAULT}
        className={styles.locatorStrategyBtn}
        onClick={() => setLocatorSearchStrategy(strategyValue)}
        disabled={disabled}
        aria-pressed={strategyValue === locatorSearchStrategy}
        key={strategyValue}
      >
        {strategyName}
      </Button>
    ))}
  </Row>
);

/**
 * Selector input field for locator search.
 */
const LocatorSearchFormValueInputField = ({locatorSearchValue, setLocatorSearchValue, inputRef, disabled}) => (
  <Input.TextArea
    ref={inputRef}
    id="locator-search-selector"
    disabled={disabled}
    className={styles.locatorSelectorTextArea}
    onChange={(e) => setLocatorSearchValue(e.target.value)}
    value={locatorSearchValue}
    allowClear={true}
    rows={3}
  />
);

/**
 * Table listing previous locator strategy and selector searches.
 */
const LocatorSearchFormHistoryTable = ({
  searchHistory,
  locatorSearchStrategy,
  locatorSearchValue,
  setLocatorSearchStrategy,
  setLocatorSearchValue,
  disabled,
}) => {
  const selectedKey = JSON.stringify([locatorSearchStrategy, locatorSearchValue]);
  const columns = [
    {
      dataIndex: 'strategy',
    },
    {
      dataIndex: 'selector',
    },
  ];

  return (
    <Row>
      <Table
        pagination={false}
        className={styles.searchResultsList}
        dataSource={searchHistory}
        columns={columns}
        showHeader={false}
        onRow={(row) => ({
          onClick: () => {
            if (disabled) {
              return;
            }
            setLocatorSearchStrategy(row.strategy);
            setLocatorSearchValue(row.selector);
          },
        })}
        rowSelection={{
          selectedRowKeys: [selectedKey],
          hideSelectAll: true,
          columnWidth: 0,
          renderCell: () => null,
        }}
      />
    </Row>
  );
};

/**
 * Input form for locator search related data.
 */
const LocatorSearchForm = ({
  setLocatorSearchValue,
  locatorSearchValue,
  setLocatorSearchStrategy,
  locatorSearchStrategy,
  automationName,
  currentContext,
  searchHistory,
  showSearchHistory,
  inputRef,
  disabled,
}) => {
  const {t} = useTranslation();

  return (
    <Space className={inspectorStyles.spaceContainer} orientation="vertical" size="small">
      {t('locatorStrategy')}
      <LocatorSearchFormStrategySelector
        automationName={automationName}
        currentContext={currentContext}
        locatorSearchStrategy={locatorSearchStrategy}
        setLocatorSearchStrategy={setLocatorSearchStrategy}
        disabled={disabled}
      />
      <label htmlFor="locator-search-selector">{t('selector')}</label>
      <LocatorSearchFormValueInputField
        locatorSearchValue={locatorSearchValue}
        setLocatorSearchValue={setLocatorSearchValue}
        inputRef={inputRef}
        disabled={disabled}
      />
      {showSearchHistory && (
        <>
          {t('searchHistory')}
          <LocatorSearchFormHistoryTable
            searchHistory={searchHistory}
            locatorSearchStrategy={locatorSearchStrategy}
            locatorSearchValue={locatorSearchValue}
            setLocatorSearchStrategy={setLocatorSearchStrategy}
            setLocatorSearchValue={setLocatorSearchValue}
            disabled={disabled}
          />
        </>
      )}
    </Space>
  );
};

export default LocatorSearchForm;
