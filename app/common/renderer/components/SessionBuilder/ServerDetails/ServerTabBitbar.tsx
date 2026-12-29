import {Input, Space} from 'antd';
import type {TFunction} from 'i18next';
import {useTranslation} from 'react-i18next';

import {INPUT} from '../../../constants/antd-types.js';
import type {ServerTabProps} from '../../../types/session-builder.js';

const bitbarApiKeyPlaceholder = (t: TFunction) => {
  if (process.env.BITBAR_API_KEY) {
    return t('usingDataFoundIn', {environmentVariable: 'BITBAR_API_KEY'});
  }
  return t('yourApiKey');
};

const ServerTabBitbar = ({server, setServerParam}: ServerTabProps) => {
  const {t} = useTranslation();
  return (
    <Space.Compact block>
      <Space.Addon>{t('Bitbar API Key')}</Space.Addon>
      <Input
        id="bitbarApiKey"
        type={INPUT.PASSWORD}
        placeholder={bitbarApiKeyPlaceholder(t)}
        value={server.bitbar.apiKey}
        onChange={(e) => setServerParam('apiKey', e.target.value)}
      />
    </Space.Compact>
  );
};

export default ServerTabBitbar;
