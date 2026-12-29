import {Input, Space} from 'antd';
import type {TFunction} from 'i18next';
import {useTranslation} from 'react-i18next';

import type {ServerTabProps} from '../../../types/session-builder.js';

const robotQATokenPlaceholder = (t: TFunction) => {
  if (process.env.ROBOTQA_TOKEN) {
    return t('usingDataFoundIn', {environmentVariable: 'ROBOTQA_TOKEN'});
  }
  return t('Add your token');
};

const ServerTabRobotQA = ({server, setServerParam}: ServerTabProps) => {
  const {t} = useTranslation();
  return (
    <Space.Compact block>
      <Space.Addon>{t('RobotQA Token')}</Space.Addon>
      <Input
        id="robotQAToken"
        placeholder={robotQATokenPlaceholder(t)}
        value={server.roboticmobi.token}
        onChange={(e) => setServerParam('token', e.target.value)}
      />
    </Space.Compact>
  );
};

export default ServerTabRobotQA;
