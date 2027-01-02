import {IconPlus, IconTrash} from '@tabler/icons-react';
import {AutoComplete, Button, Checkbox, Col, Form, Input, Modal, Row, Select, Space, Splitter, Tooltip} from 'antd';
import {useEffect, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';

import {CAPABILITY_TYPES} from '../../../constants/session-builder.js';
import {getCapabilityNameSuggestions} from '../../../utils/capability-suggestions.js';
import CapabilityJSON from '../CapabilityJSON/CapabilityJSON.jsx';
import CapabilityControl from './CapabilityControl.jsx';

import builderStyles from '../SessionBuilder.module.css';
import styles from './CapabilityBuilderTab.module.css';

const whitespaces = /^\s|\s$/;

const whitespaceMsg = (value, t) => {
  const leadingSpace = /^\s/.test(value);
  const trailingSpace = /\s$/.test(value);

  if (leadingSpace || trailingSpace) {
    return t('whitespaceDetected');
  }
};

// Callback when the type of a capability is changed
const handleSetType = (setCapabilityParam, cap, typeVal) => {
  setCapabilityParam(cap.id, 'type', typeVal);

  // Translate the current value to the new type
  let translatedValue = cap.value;
  switch (typeVal) {
    case CAPABILITY_TYPES.BOOL:
      if (translatedValue === 'true') {
        translatedValue = true;
      } else if (translatedValue === 'false') {
        translatedValue = false;
      } else {
        translatedValue = !!translatedValue;
      }
      break;
    case CAPABILITY_TYPES.NUM:
      translatedValue = parseInt(translatedValue, 10) || 0;
      break;
    case CAPABILITY_TYPES.TEXT:
    case CAPABILITY_TYPES.OBJECT:
      translatedValue = translatedValue + '';
      break;
    default:
      break;
  }
  setCapabilityParam(cap.id, 'value', translatedValue);
};

const getSuggestionOptions = (cap, caps, savedSessions) =>
  getCapabilityNameSuggestions(cap.name, caps, savedSessions, cap.id).map((name) => ({value: name, label: name}));

const NO_OPTIONS = [];

const CapabilityNameInput = ({
  cap,
  caps,
  savedSessions,
  setCapabilityParam,
  isEditingDesiredCaps,
  isFocused,
  onFocus,
  onBlur,
  inputRef,
  t,
}) => {
  // Enter and Tab may only commit a suggestion the user moved to with the arrow keys; a mouse
  // click is handled by AutoComplete itself. Otherwise rc-select would select a suggestion on its
  // own, or with none active still swallow Tab and keep focus in the name field, so the key is
  // stopped before it reaches AutoComplete.
  const navigatedRef = useRef(false);
  const popupOpenRef = useRef(false);

  const handlePopupOpenChange = (open) => {
    popupOpenRef.current = open;
    navigatedRef.current = false;
  };

  const handleNameChange = (e) => {
    navigatedRef.current = false;
    setCapabilityParam(cap.id, 'name', e.target.value);
  };

  const handleNameSelect = (name) => {
    navigatedRef.current = false;
    setCapabilityParam(cap.id, 'name', name);
  };

  const handleKeyDownCapture = (e) => {
    if (!popupOpenRef.current) {
      return;
    }
    if (e.key === 'ArrowDown') {
      // The popup is only open when it lists at least one suggestion, so ArrowDown always moves
      // to a suggestion; further ArrowUp/ArrowDown presses keep the navigation active.
      navigatedRef.current = true;
    } else if ((e.key === 'Enter' || e.key === 'Tab') && !navigatedRef.current) {
      // Keep the typed name as is. Tab still moves focus to the next field.
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
      }
    }
  };

  return (
    <div onKeyDownCapture={handleKeyDownCapture}>
      <AutoComplete
        disabled={isEditingDesiredCaps}
        // The name text is controlled through the child Input. AutoComplete itself stays without a
        // value, so rc-select does not treat the typed text as a selected value and does not
        // activate a suggestion on its own; only the arrow keys and the mouse do.
        value={null}
        defaultActiveFirstOption={false}
        options={isFocused ? getSuggestionOptions(cap, caps, savedSessions) : NO_OPTIONS}
        onSelect={handleNameSelect}
        onOpenChange={handlePopupOpenChange}
        notFoundContent={null}
        popupMatchSelectWidth={false}
        className={styles.capsBoxFont}
        classNames={{popup: {root: styles.capsBoxFont}}}
      >
        <Input
          id={`desiredCapabilityName_${cap.id}`}
          className={styles.capsBoxFont}
          placeholder={t('Name')}
          value={cap.name ?? ''}
          onChange={handleNameChange}
          onFocus={onFocus}
          onBlur={onBlur}
          ref={inputRef}
        />
      </AutoComplete>
    </div>
  );
};

const CapabilityEditor = (props) => {
  const {
    isNarrow,
    setCapabilityParam,
    caps,
    addCapability,
    removeCapability,
    saveSession,
    hideSaveAsModal,
    saveAsText,
    showSaveAsModal,
    setSaveAsText,
    isEditingDesiredCaps,
    setAddVendorPrefixes,
    addVendorPrefixes,
    server,
    serverType,
    isDuplicateCapsName,
    savedSessions,
  } = props;

  const {t} = useTranslation();
  const addLabel = t('Add');
  const deleteLabel = t('Delete');

  const latestCapFieldRef = useRef(null);
  const [focusedCapId, setFocusedCapId] = useState(null);

  const onSaveAsOk = () => saveSession({server, serverType, caps, name: saveAsText}, true);

  // if we have more than one cap and the most recent cap name is empty,
  // it means we've just added a new cap field, so focus that input element
  useEffect(() => {
    if (caps.length > 1 && latestCapFieldRef.current && !latestCapFieldRef.current.input.value) {
      latestCapFieldRef.current.focus();
    }
  }, [caps.length, latestCapFieldRef]);

  return (
    <Splitter orientation={isNarrow ? 'vertical' : 'horizontal'}>
      <Splitter.Panel collapsible resizable={false}>
        <Form className={styles.newSessionForm}>
          {caps.map((cap, index) => (
            <Row gutter={8} key={cap.id}>
              <Col span={7}>
                <Form.Item>
                  <Tooltip title={whitespaceMsg(cap.name, t)} open={whitespaces.test(cap.name)}>
                    <CapabilityNameInput
                      cap={cap}
                      caps={caps}
                      savedSessions={savedSessions}
                      setCapabilityParam={setCapabilityParam}
                      isEditingDesiredCaps={isEditingDesiredCaps}
                      isFocused={focusedCapId === cap.id}
                      onFocus={() => setFocusedCapId(cap.id)}
                      onBlur={() => setFocusedCapId((focusedId) => (focusedId === cap.id ? null : focusedId))}
                      inputRef={index === caps.length - 1 ? latestCapFieldRef : null}
                      t={t}
                    />
                  </Tooltip>
                </Form.Item>
              </Col>
              <Col span={5}>
                <Form.Item>
                  <Select
                    disabled={isEditingDesiredCaps}
                    value={cap.type}
                    onChange={(val) => handleSetType(setCapabilityParam, cap, val)}
                    options={[
                      {value: CAPABILITY_TYPES.TEXT, label: t('text')},
                      {value: CAPABILITY_TYPES.BOOL, label: t('boolean')},
                      {value: CAPABILITY_TYPES.NUM, label: t('number')},
                      {value: CAPABILITY_TYPES.OBJECT, label: t('JSON object')},
                    ]}
                  />
                </Form.Item>
              </Col>
              <Col flex="1">
                <Form.Item>
                  <Tooltip title={whitespaceMsg(cap.value, t)} open={whitespaces.test(cap.value)}>
                    <CapabilityControl
                      {...props}
                      cap={cap}
                      id={`desiredCapabilityValue_${cap.id}`}
                      onSetCapabilityParam={(value) => setCapabilityParam(cap.id, 'value', value)}
                      onPressEnter={index === caps.length - 1 ? addCapability : () => {}}
                    />
                  </Tooltip>
                </Form.Item>
              </Col>
              <Col>
                <Form.Item>
                  <Space>
                    <Tooltip title={t('Enable')} placement="right">
                      <Checkbox
                        disabled={isEditingDesiredCaps}
                        checked={cap.enabled}
                        onChange={(e) => setCapabilityParam(cap.id, 'enabled', e.target.checked)}
                      />
                    </Tooltip>
                    <Tooltip title={deleteLabel} placement="right">
                      <Button
                        aria-label={deleteLabel}
                        {...{disabled: caps.length <= 1 || isEditingDesiredCaps}}
                        icon={<IconTrash size={18} />}
                        onClick={() => removeCapability(cap.id)}
                      />
                    </Tooltip>
                  </Space>
                </Form.Item>
              </Col>
            </Row>
          ))}
          <Row gutter={8}>
            <Col span={21}>
              <Checkbox
                styles={{root: {minHeight: '32px', alignItems: 'center'}}}
                checked={addVendorPrefixes}
                onChange={(e) => setAddVendorPrefixes(e.target.checked)}
              >
                {t('autoAddPrefixes')}
              </Checkbox>
            </Col>
            <Col span={3}>
              <Tooltip title={addLabel} placement="right">
                <Button
                  aria-label={addLabel}
                  disabled={isEditingDesiredCaps}
                  id="btnAddDesiredCapability"
                  icon={<IconPlus size={18} />}
                  onClick={addCapability}
                  className={styles.addCapabilityButton}
                />
              </Tooltip>
            </Col>
          </Row>
        </Form>
      </Splitter.Panel>
      <Splitter.Panel collapsible>
        <CapabilityJSON {...props} />
        <Modal
          open={showSaveAsModal}
          title={t('Save Capability Set As')}
          okText={t('Save')}
          cancelText={t('Cancel')}
          onCancel={hideSaveAsModal}
          onOk={onSaveAsOk}
        >
          <Space.Compact block>
            <Space.Addon>{t('Name')}</Space.Addon>
            <Input
              onChange={(e) => setSaveAsText(e.target.value)}
              value={saveAsText}
              onPressEnter={onSaveAsOk}
              status={isDuplicateCapsName ? 'error' : ''}
            />
          </Space.Compact>
          {isDuplicateCapsName && <p className={builderStyles.errorMessage}> {t('duplicateCapabilityNameError')}</p>}
        </Modal>
      </Splitter.Panel>
    </Splitter>
  );
};

export default CapabilityEditor;
