import {Input, Space} from 'antd';
import {useTranslation} from 'react-i18next';

import {INPUT} from '../../../constants/antd-types.js';

const tvlabsApiKeyPlaceholder = (t) => {
  if ((process.env.DEVICEIO_API_KEY || process.env.TVLABS_API_KEY)) {
    return t('usingDataFoundIn', {environmentVariable: process.env.DEVICEIO_API_KEY ? 'DEVICEIO_API_KEY' : 'TVLABS_API_KEY'});
  }
  return t('yourApiKey');
};

const ServerTabTVLabs = ({server, setServerParam}) => {
  const {t} = useTranslation();
  return (
    <Space.Compact block>
      <Space.Addon>{t('Device.io API Key')}</Space.Addon>
      <Input
        id="tvlabsApiKey"
        type={INPUT.PASSWORD}
        placeholder={tvlabsApiKeyPlaceholder(t)}
        value={server.tvlabs.apiKey}
        onChange={(e) => setServerParam('apiKey', e.target.value)}
      />
    </Space.Compact>
  );
};

export default ServerTabTVLabs;
