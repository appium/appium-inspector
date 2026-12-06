import {IconPlus, IconTrash} from '@tabler/icons-react';
import {Alert, Badge, Button, Input, Row, Select, Space, Table, Tag, Tooltip} from 'antd';
import {useTranslation} from 'react-i18next';

import {ALERT} from '../../../../constants/antd-types.js';
import {RENDERED_STRATEGIES} from '../../../../constants/locator-strategies.js';
import {MIN_LOCATOR_COMPARISON_ENTRIES} from '../../../../utils/locator-search.js';

import inspectorStyles from '../../SessionInspector.module.css';
import styles from './LocatorSearch.module.css';

/**
 * Input rows for comparing multiple locator strategies and selectors in one search.
 */
export const LocatorSearchComparisonForm = ({
  supportedStrategies,
  entries,
  onUpdateEntry,
  onAddEntry,
  onRemoveEntry,
}) => {
  const {t} = useTranslation();
  const strategyOptions = supportedStrategies.map(([value, label]) => ({
    value,
    label,
  }));
  const removeLabel = t('removeLocator');

  return (
    <Space className={inspectorStyles.spaceContainer} orientation="vertical" size="middle">
      {entries.map((entry, index) => (
        <Space key={entry.id} className={inspectorStyles.spaceContainer} orientation="vertical" size="small">
          <Row justify="space-between" align="middle" className={styles.comparisonRowHeader}>
            <Select
              aria-label={`${t('locatorStrategy')} ${index + 1}`}
              className={styles.comparisonStrategySelect}
              value={entry.strategy}
              options={strategyOptions}
              onChange={(strategy) => onUpdateEntry(entry.id, {strategy})}
            />
            {entries.length > MIN_LOCATOR_COMPARISON_ENTRIES && (
              <Tooltip title={removeLabel}>
                <Button
                  aria-label={removeLabel}
                  icon={<IconTrash size={16} />}
                  onClick={() => onRemoveEntry(entry.id)}
                />
              </Tooltip>
            )}
          </Row>
          <Input.TextArea
            aria-label={`${t('selector')} ${index + 1}`}
            className={styles.locatorSelectorTextArea}
            value={entry.selector}
            onChange={(e) => onUpdateEntry(entry.id, {selector: e.target.value})}
            allowClear={true}
            rows={2}
          />
        </Space>
      ))}
      <Button id="btnAddComparisonLocator" icon={<IconPlus size={16} />} onClick={onAddEntry}>
        {t('addLocator')}
      </Button>
    </Space>
  );
};

/**
 * Comparison results table showing search time and matched element IDs per locator.
 */
export const LocatorSearchComparisonResults = ({results}) => {
  const {t} = useTranslation();

  const columns = [
    {
      title: t('Find By'),
      dataIndex: 'strategy',
      key: 'strategy',
      render: (strategy) => RENDERED_STRATEGIES[strategy] ?? strategy,
    },
    {
      title: t('Selector'),
      dataIndex: 'selector',
      key: 'selector',
      className: styles.comparisonMonospaceCell,
    },
    {
      title: t('elementsCount'),
      key: 'elements',
      render: (_value, row) => {
        if (row.error) {
          return <Tag color="error">{row.error}</Tag>;
        }
        return (
          <Space orientation="vertical" size={2}>
            <Badge count={row.elementIds.length} showZero={true} />
            {row.elementIds.length > 0 && (
              <div className={styles.comparisonElementIds}>{row.elementIds.join(', ')}</div>
            )}
          </Space>
        );
      },
    },
    {
      title: t('Time'),
      dataIndex: 'executionTime',
      key: 'executionTime',
      render: (time) => (time === null ? '-' : time),
    },
  ];

  return (
    <Space className={inspectorStyles.spaceContainer} orientation="vertical" size="small">
      <Table
        pagination={false}
        size="small"
        className={styles.comparisonResultsTable}
        dataSource={results.map((result) => ({...result, key: result.id}))}
        columns={columns}
      />
      <Alert title={t('locatorComparisonTimingNote')} type={ALERT.INFO} showIcon />
    </Space>
  );
};
