import {Input, Modal, Space} from 'antd';
import {useTranslation} from 'react-i18next';

import styles from './SessionBuilder.module.css';

const SaveAsModal = ({open, onOk, onCancel, value, onChange, isDuplicate}) => {
  const {t} = useTranslation();

  return (
    <Modal
      open={open}
      title={t('Save Capability Set As')}
      okText={t('Save')}
      cancelText={t('Cancel')}
      onCancel={onCancel}
      onOk={onOk}
    >
      <Space.Compact block>
        <Space.Addon>{t('Name')}</Space.Addon>
        <Input
          onChange={(e) => onChange(e.target.value)}
          value={value}
          onPressEnter={onOk}
          status={isDuplicate ? 'error' : ''}
        />
      </Space.Compact>
      {isDuplicate && <p className={styles.errorMessage}> {t('duplicateCapabilityNameError')}</p>}
    </Modal>
  );
};

export default SaveAsModal;
