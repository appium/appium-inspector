import {IconAppWindow} from '@tabler/icons-react';
import {Button, Select, Space, Tooltip} from 'antd';
import {useTranslation} from 'react-i18next';

import {BUTTON} from '../../../constants/antd-types.js';

/**
 * Toggle and selector for the active WebDriver window.
 */
const WindowHandleControlsGroup = ({windowHandlePicker, toggleWindowHandlePicker, switchWebDriverWindow, disabled}) => {
  const {t} = useTranslation();
  const visible = !!windowHandlePicker;
  const windows = windowHandlePicker?.windows;
  const switchWindowLabel = t('switchWebDriverWindow');
  const handles = windows?.handles ?? [];
  const value = handles.includes(windows?.currentHandle) ? windows.currentHandle : undefined;
  let placeholder = t('selectWebDriverWindow');
  if (!windows) {
    placeholder = t('loadingWebDriverWindows');
  } else if (windows.unavailable) {
    placeholder = t('unableToListWebDriverWindows');
  } else if (!handles.length) {
    placeholder = t('noWebDriverWindows');
  }

  return (
    <Space.Compact>
      <Tooltip title={switchWindowLabel}>
        <Button
          aria-label={switchWindowLabel}
          aria-expanded={visible}
          disabled={disabled && !visible}
          icon={<IconAppWindow size={18} />}
          onClick={toggleWindowHandlePicker}
          type={visible ? BUTTON.PRIMARY : BUTTON.DEFAULT}
        />
      </Tooltip>
      {visible && (
        <Select
          aria-label={switchWindowLabel}
          disabled={disabled || !handles.length}
          loading={!windows}
          onChange={switchWebDriverWindow}
          options={handles.map((handle) => ({value: handle, label: handle, disabled: handle === value}))}
          placeholder={placeholder}
          popupMatchSelectWidth={false}
          styles={{root: {width: 240}}}
          value={value}
        />
      )}
    </Space.Compact>
  );
};

export default WindowHandleControlsGroup;
