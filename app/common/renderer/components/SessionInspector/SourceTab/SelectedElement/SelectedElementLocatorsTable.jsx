import {Spin} from 'antd';
import {useTranslation} from 'react-i18next';

import {DRIVER_STRATEGIES} from '../../../../constants/locator-strategies.js';
import {openLink} from '../../../../polyfills.js';
import SelectedElementTable from './SelectedElementTable.jsx';
import SelectedElementTableCell from './SelectedElementTableCell.jsx';

const locatorStrategyDocsLink = (name, docsLink) => (
  <span>
    {name}
    <strong>
      <a onClick={(e) => e.preventDefault() || openLink(docsLink)}>
        <br />
        (docs)
      </a>
    </strong>
  </span>
);

const modifySuggestedLocatorsData = (automationName, suggestedLocatorsData) => {
  const suggestedLocsDataCopy = structuredClone(suggestedLocatorsData);
  for (const locator of suggestedLocsDataCopy) {
    if (automationName in DRIVER_STRATEGIES) {
      // Only drivers defined in the strategy map can have a docs link
      // Since map is only used for native strategies, if the driver supports hybrid mode,
      // webview strategies won't have any entries
      const driverStrategyDocs = DRIVER_STRATEGIES[automationName]?.[locator.key]?.docs;
      if (driverStrategyDocs) {
        locator.find = locatorStrategyDocsLink(locator.key, driverStrategyDocs);
      }
    }
  }
  return suggestedLocsDataCopy;
};

/**
 * Table listing the selected element's suggested locators.
 */
const SelectedElementLocatorsTable = ({
  findElementsExecutionTimes,
  isFindingElementsTimes,
  elementLocatorsData,
  automationName,
}) => {
  const {t} = useTranslation();

  const executionTimesExist = findElementsExecutionTimes.length > 0;

  const elementLocatorsCols = [
    {
      title: t('Find By'),
      dataIndex: 'find',
      key: 'find',
      fixed: 'start',
      render: (text) => <SelectedElementTableCell text={text} isCopyable={false} />,
    },
    {
      title: t('Selector'),
      dataIndex: 'selector',
      key: 'selector',
      render: (text) => <SelectedElementTableCell text={text} isCopyable={true} />,
    },
  ];

  if (executionTimesExist) {
    elementLocatorsCols.push({
      title: t('Time'),
      dataIndex: 'time',
      key: 'time',
      fixed: 'end',
      render: (text) => <SelectedElementTableCell text={text} isCopyable={false} />,
    });
  }

  const suggestedLocsData = modifySuggestedLocatorsData(
    automationName,
    executionTimesExist ? findElementsExecutionTimes : elementLocatorsData,
  );

  return (
    <Spin spinning={isFindingElementsTimes}>
      <SelectedElementTable columns={elementLocatorsCols} dataSource={suggestedLocsData} />
    </Spin>
  );
};

export default SelectedElementLocatorsTable;
