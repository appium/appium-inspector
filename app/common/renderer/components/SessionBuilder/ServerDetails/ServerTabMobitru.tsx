import {Input, Space} from 'antd';
import type {TFunction} from 'i18next';
import {useTranslation} from 'react-i18next';

import {INPUT} from '../../../constants/antd-types.js';
import type {ServerTabProps} from '../../../types/session-builder.js';

import styles from './ServerDetails.module.css';

const mobitrWebDriverUrlPlaceholder = (t: TFunction) => {
  if (process.env.MOBITRU_WEBDRIVER_URL) {
    return t('usingDataFoundIn', {environmentVariable: 'MOBITRU_WEBDRIVER_URL'});
  }
  return 'https://app.mobitru.com/wd/hub';
};

const mobitruBillingUnitPlaceholder = (t: TFunction) => {
  if (process.env.MOBITRU_BILLING_UNIT) {
    return t('usingDataFoundIn', {environmentVariable: 'MOBITRU_BILLING_UNIT'});
  }
  return 'personal';
};

const mobitruAccessKeyPlaceholder = (t: TFunction) => {
  if (process.env.MOBITRU_ACCESS_KEY) {
    return t('usingDataFoundIn', {environmentVariable: 'MOBITRU_ACCESS_KEY'});
  }
  return t('yourAccessKey');
};

const ServerTabMobitru = ({server, setServerParam}: ServerTabProps) => {
  const {t} = useTranslation();
  return (
    <div className={styles.serverDetailRow}>
      <div className={styles.serverInputField400px}>
        <Space.Compact block>
          <Space.Addon>{t('Mobitru WebDriver URL')}</Space.Addon>
          <Input
            id="mobitruWebDriverUrl"
            placeholder={mobitrWebDriverUrlPlaceholder(t)}
            value={server.mobitru.webDriverUrl}
            onChange={(e) => setServerParam('webDriverUrl', e.target.value)}
          />
        </Space.Compact>
      </div>
      <div className={styles.serverInputField250px}>
        <Space.Compact block>
          <Space.Addon>{t('Mobitru Billing Unit')}</Space.Addon>
          <Input
            id="mobitruBillingUnit"
            placeholder={mobitruBillingUnitPlaceholder(t)}
            value={server.mobitru.username}
            onChange={(e) => setServerParam('username', e.target.value)}
          />
        </Space.Compact>
      </div>
      <div className={styles.serverInputField400px}>
        <Space.Compact block>
          <Space.Addon>{t('Mobitru Access Key')}</Space.Addon>
          <Input
            id="mobitruAccessKey"
            type={INPUT.PASSWORD}
            placeholder={mobitruAccessKeyPlaceholder(t)}
            value={server.mobitru.accessKey}
            onChange={(e) => setServerParam('accessKey', e.target.value)}
          />
        </Space.Compact>
      </div>
    </div>
  );
};

export default ServerTabMobitru;
