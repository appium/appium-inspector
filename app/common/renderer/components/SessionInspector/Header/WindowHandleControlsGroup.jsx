import {IconAppWindow} from '@tabler/icons-react';
import {Button, Select, Space, Tooltip} from 'antd';
import {useEffect, useState} from 'react';
import {useTranslation} from 'react-i18next';

import {BUTTON} from '../../../constants/antd-types.js';

/**
 * Toggle and selector for the active WebDriver window.
 */
const WindowHandleControlsGroup = ({applyClientMethod, observeWindowHandles, disabled}) => {
  const {t} = useTranslation();
  const [visible, setVisible] = useState(false);
  const [windows, setWindows] = useState(null);
  const label = t('switchWebDriverWindow');

  useEffect(() => {
    if (visible) {
      return observeWindowHandles(setWindows);
    }
  }, [observeWindowHandles, visible]);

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
      <Tooltip title={label}>
        <Button
          aria-label={label}
          aria-expanded={visible}
          disabled={disabled && !visible}
          icon={<IconAppWindow size={18} />}
          onClick={() => {
            setWindows(null);
            setVisible(!visible);
          }}
          type={visible ? BUTTON.PRIMARY : BUTTON.DEFAULT}
        />
      </Tooltip>
      {visible && (
        <Select
          aria-label={label}
          disabled={disabled || !handles.length}
          loading={!windows}
          onChange={(handle) => applyClientMethod({methodName: 'switchToWindow', args: [handle]})}
          options={handles.map((handle) => ({value: handle, label: handle}))}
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
