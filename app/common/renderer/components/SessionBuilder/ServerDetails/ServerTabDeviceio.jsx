import {Input, Space} from 'antd';
import {useTranslation} from 'react-i18next';

import {INPUT} from '../../../constants/antd-types.js';
import {SERVER_TYPES} from '../../../constants/session-builder.js';

const deviceioApiKeyPlaceholder = (t) => {
  if (process.env.DEVICEIO_API_KEY || process.env.TVLABS_API_KEY) {
    return t('usingDataFoundIn', {
      environmentVariable: process.env.DEVICEIO_API_KEY ? 'DEVICEIO_API_KEY' : 'TVLABS_API_KEY',
    });
  }
  return t('yourApiKey');
};

const ServerTabDeviceio = ({server, setServerParam}) => {
  const {t} = useTranslation();
  return (
    <Space.Compact block>
      <Space.Addon>{t('Device.io API Key')}</Space.Addon>
      <Input
        id="deviceioApiKey"
        type={INPUT.PASSWORD}
        placeholder={deviceioApiKeyPlaceholder(t)}
        value={server[SERVER_TYPES.DEVICEIO].apiKey}
        onChange={(e) => setServerParam('apiKey', e.target.value)}
      />
    </Space.Compact>
  );
};

export default ServerTabDeviceio;
