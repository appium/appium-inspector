import {IconDeviceFloppy, IconEdit, IconX} from '@tabler/icons-react';
import {Alert, Button, Card, Input, Row, Tooltip} from 'antd';
import {useTranslation} from 'react-i18next';
import {Refractor} from 'react-refractor';

import {getCapsObject} from '../../../actions/SessionBuilder.js';
import {ALERT} from '../../../constants/antd-types.js';
import type {CapabilityEntry} from '../../../types/capabilities.js';
import type {SessionBuilderProps} from '../../../types/session-builder.js';

import builderStyles from '../SessionBuilder.module.css';
import styles from './CapabilityJSON.module.css';

type CapabilityJSONProps = SessionBuilderProps & {
  /** The name of the loaded capability set; without it the generic heading is shown */
  title?: string | null;
};

const CapabilityJSON = (props: CapabilityJSONProps) => {
  const {
    caps,
    title,
    desiredCapsName,
    isEditingDesiredCapsName,
    isEditingDesiredCaps,
    startDesiredCapsEditor,
    abortDesiredCapsEditor,
    saveRawDesiredCaps,
    setRawDesiredCaps,
    rawDesiredCaps,
    isValidCapsJson,
    invalidCapsJsonReason,
    isDuplicateCapsName,
  } = props;

  const {t} = useTranslation();
  const editLabel = t('Edit');
  const cancelLabel = t('Cancel');
  const saveLabel = t('Save');
  const editRawLabel = t('Edit Raw JSON');

  const getHighlightedCaps = (caps: CapabilityEntry[]) => {
    const formattedJson = JSON.stringify(getCapsObject(caps), null, 2);
    return (
      <Refractor
        className={`refractor ${builderStyles.formattedCapabilitiesJson}`}
        language="json"
        value={formattedJson}
      />
    );
  };

  const setCapsTitle = () => {
    const {setDesiredCapsName, saveDesiredCapsName} = props;
    if (!title) {
      return t('JSON Representation');
    } else if (!isEditingDesiredCapsName) {
      return title;
    } else {
      return (
        <Row className={styles.capsEditorTitle}>
          <Input
            onChange={(e) => setDesiredCapsName(e.target.value)}
            value={desiredCapsName ?? undefined}
            className={styles.capsEditorTitleInput}
            onPressEnter={saveDesiredCapsName}
            status={isDuplicateCapsName ? 'error' : ''}
          />
          {isDuplicateCapsName && <p className={builderStyles.errorMessage}> {t('duplicateCapabilityNameError')}</p>}
        </Row>
      );
    }
  };

  const setCapsTitleButtons = () => {
    const {startDesiredCapsNameEditor, abortDesiredCapsNameEditor, saveDesiredCapsName} = props;
    if (!title) {
      return null;
    } else if (!isEditingDesiredCapsName) {
      return (
        <Tooltip title={editLabel}>
          <Button
            aria-label={editLabel}
            size="small"
            onClick={startDesiredCapsNameEditor}
            icon={<IconEdit size={14} />}
            className={styles.capsNameEditorButton}
          />
        </Tooltip>
      );
    } else {
      return (
        <>
          <Tooltip title={cancelLabel}>
            <Button
              aria-label={cancelLabel}
              size="small"
              color="danger"
              variant="outlined"
              onClick={abortDesiredCapsNameEditor}
              icon={<IconX size={14} />}
              className={styles.capsNameEditorButton}
            />
          </Tooltip>
          <Tooltip title={saveLabel}>
            <Button
              aria-label={saveLabel}
              size="small"
              color="primary"
              variant="outlined"
              onClick={saveDesiredCapsName}
              icon={<IconDeviceFloppy size={14} />}
              className={styles.capsNameEditorButton}
            />
          </Tooltip>
        </>
      );
    }
  };

  return (
    caps && (
      <Card className={styles.formattedCaps} title={setCapsTitle()} extra={setCapsTitleButtons()}>
        <div className={styles.capsEditorControls}>
          {isEditingDesiredCaps && (
            <Tooltip title={cancelLabel}>
              <Button
                aria-label={cancelLabel}
                color="danger"
                variant="outlined"
                onClick={abortDesiredCapsEditor}
                icon={<IconX size={20} />}
                className={styles.capsEditorButton}
              />
            </Tooltip>
          )}
          {isEditingDesiredCaps && (
            <Tooltip title={saveLabel}>
              <Button
                aria-label={saveLabel}
                color="primary"
                variant="outlined"
                onClick={() => saveRawDesiredCaps(caps, rawDesiredCaps as string)}
                icon={<IconDeviceFloppy size={20} />}
                className={styles.capsEditorButton}
              />
            </Tooltip>
          )}
          {!isEditingDesiredCaps && (
            <Tooltip title={editRawLabel} placement="topRight">
              <Button aria-label={editRawLabel} onClick={startDesiredCapsEditor} icon={<IconEdit size={18} />} />
            </Tooltip>
          )}
        </div>
        {isEditingDesiredCaps && (
          <div className={styles.capsEditor}>
            <Input.TextArea
              onChange={(e) => setRawDesiredCaps(e.target.value)}
              value={rawDesiredCaps ?? undefined}
              className={`${styles.capsEditorBody} ${
                isValidCapsJson ? styles.capsEditorBodyFull : styles.capsEditorBodyResized
              }`}
            />
            {!isValidCapsJson && <Alert title={invalidCapsJsonReason} type={ALERT.ERROR} />}
          </div>
        )}
        {!isEditingDesiredCaps && <div className={styles.formattedCapsBody}>{getHighlightedCaps(caps)}</div>}
      </Card>
    )
  );
};

export default CapabilityJSON;
