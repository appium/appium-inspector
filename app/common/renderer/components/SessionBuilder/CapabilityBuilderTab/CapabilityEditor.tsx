import {IconPlus, IconTrash} from '@tabler/icons-react';
import {Button, Checkbox, Col, Form, Input, Modal, Row, Select, Space, Splitter, Tooltip} from 'antd';
import type {InputRef} from 'antd';
import type {TFunction} from 'i18next';
import {useEffect, useRef} from 'react';
import {useTranslation} from 'react-i18next';

import {CAPABILITY_TYPES} from '../../../constants/session-builder.js';
import type {CapabilityType} from '../../../constants/session-builder.js';
import type {CapabilityEntry} from '../../../types/capabilities.js';
import type {SessionBuilderProps} from '../../../types/session-builder.js';
import CapabilityJSON from '../CapabilityJSON/CapabilityJSON.js';
import CapabilityControl from './CapabilityControl.js';

import builderStyles from '../SessionBuilder.module.css';
import styles from './CapabilityBuilderTab.module.css';

/** A builder row; all get an ID, except ones loaded from a `?state=` link */
type BuilderCapability = CapabilityEntry & {id: string};

const whitespaces = /^\s|\s$/;

const whitespaceMsg = (value: string, t: TFunction) => {
  const leadingSpace = /^\s/.test(value);
  const trailingSpace = /\s$/.test(value);

  if (leadingSpace || trailingSpace) {
    return t('whitespaceDetected');
  }
};

// Callback when the type of a capability is changed
const handleSetType = (
  setCapabilityParam: SessionBuilderProps['setCapabilityParam'],
  cap: BuilderCapability,
  typeVal: CapabilityType,
) => {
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
      translatedValue = parseInt(translatedValue as string, 10) || 0;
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

type CapabilityEditorProps = SessionBuilderProps & {isNarrow: boolean};

const CapabilityEditor = (props: CapabilityEditorProps) => {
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
  } = props;

  const {t} = useTranslation();
  const addLabel = t('Add');
  const deleteLabel = t('Delete');

  const latestCapFieldRef = useRef<InputRef>(null);

  const onSaveAsOk = () => saveSession({server, serverType, caps, name: saveAsText as string}, true);

  // if we have more than one cap and the most recent cap name is empty,
  // it means we've just added a new cap field, so focus that input element
  useEffect(() => {
    if (caps.length > 1 && latestCapFieldRef.current && !latestCapFieldRef.current.input?.value) {
      latestCapFieldRef.current.focus();
    }
  }, [caps.length, latestCapFieldRef]);

  return (
    <Splitter orientation={isNarrow ? 'vertical' : 'horizontal'}>
      <Splitter.Panel collapsible resizable={false}>
        <Form className={styles.newSessionForm}>
          {(caps as BuilderCapability[]).map((cap, index) => (
            <Row gutter={8} key={cap.id}>
              <Col span={7}>
                <Form.Item>
                  <Tooltip title={whitespaceMsg(cap.name as string, t)} open={whitespaces.test(cap.name as string)}>
                    <Input
                      disabled={isEditingDesiredCaps}
                      id={`desiredCapabilityName_${cap.id}`}
                      placeholder={t('Name')}
                      value={cap.name}
                      onChange={(e) => setCapabilityParam(cap.id, 'name', e.target.value)}
                      ref={index === caps.length - 1 ? latestCapFieldRef : null}
                      className={styles.capsBoxFont}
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
                  <Tooltip title={whitespaceMsg(cap.value as string, t)} open={whitespaces.test(cap.value as string)}>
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
