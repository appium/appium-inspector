import {Input, Switch} from 'antd';
import {useTranslation} from 'react-i18next';

import {INPUT} from '../../../constants/antd-types.js';
import {CAPABILITY_TYPES} from '../../../constants/session-builder.js';
import type {CapabilityEntry} from '../../../types/capabilities.js';

import styles from './CapabilityBuilderTab.module.css';

interface CapabilityControlProps {
  cap: CapabilityEntry;
  id: string;
  isEditingDesiredCaps: boolean;
  onSetCapabilityParam: (value: unknown) => void;
  onPressEnter: () => void;
}

const CapabilityControl = ({
  cap,
  onSetCapabilityParam,
  onPressEnter,
  isEditingDesiredCaps,
  id,
}: CapabilityControlProps) => {
  const {t} = useTranslation();

  switch (cap.type) {
    case CAPABILITY_TYPES.TEXT:
    case CAPABILITY_TYPES.FILE:
      return (
        <Input
          disabled={isEditingDesiredCaps}
          id={id}
          placeholder={t('Value')}
          value={cap.value as string}
          onChange={(e) => onSetCapabilityParam(e.target.value)}
          onPressEnter={onPressEnter}
          className={styles.capsBoxFont}
        />
      );
    case CAPABILITY_TYPES.BOOL:
      return (
        <Switch
          disabled={isEditingDesiredCaps}
          id={id}
          checkedChildren="true"
          unCheckedChildren="false"
          checked={cap.value as boolean}
          onChange={(value) => onSetCapabilityParam(value)}
        />
      );
    case CAPABILITY_TYPES.NUM:
      return (
        <Input
          disabled={isEditingDesiredCaps}
          id={id}
          placeholder={t('Value')}
          value={cap.value as string}
          onChange={(e) =>
            !isNaN(parseInt(e.target.value, 10))
              ? onSetCapabilityParam(parseInt(e.target.value, 10))
              : onSetCapabilityParam(undefined)
          }
          onPressEnter={onPressEnter}
          className={styles.capsBoxFont}
        />
      );
    case CAPABILITY_TYPES.OBJECT:
    case CAPABILITY_TYPES.JSON_OBJECT:
      return (
        <Input
          disabled={isEditingDesiredCaps}
          id={id}
          type={INPUT.TEXTAREA}
          placeholder={t('Value')}
          value={cap.value as string}
          onChange={(e) => onSetCapabilityParam(e.target.value)}
          className={styles.capsBoxFont}
        />
      );
    default:
      throw new Error(t('invalidCapType', {type: cap.type}));
  }
};

export default CapabilityControl;
