import {IconTrash} from '@tabler/icons-react';
import {Button, Checkbox, Col, Form, Input, Popconfirm, Row, Space, Tooltip} from 'antd';
import {useTranslation} from 'react-i18next';

import styles from './EnvironmentVariables.module.css';

const EnvVarRow = ({envVar, isLast, isDuplicate, nameTooltip, nameRef, setEnvVarParam, removeEnvVar, onPressEnter}) => {
  const {t} = useTranslation();
  const deleteLabel = t('Delete');
  const secretLabel = t('Secret');
  const ValueInput = envVar.isSecret ? Input.Password : Input;

  return (
    <Row gutter={8}>
      <Col span={7}>
        <Form.Item>
          <Tooltip title={nameTooltip} open={Boolean(nameTooltip)}>
            <Input
              id={`envVarName_${envVar.id}`}
              placeholder={t('Name')}
              value={envVar.name}
              status={isDuplicate ? 'error' : ''}
              onChange={(e) => setEnvVarParam(envVar.id, 'name', e.target.value)}
              ref={nameRef}
              className={styles.envVarBoxFont}
            />
          </Tooltip>
        </Form.Item>
      </Col>
      <Col flex="1">
        <Form.Item>
          <ValueInput
            id={`envVarValue_${envVar.id}`}
            placeholder={t('Value')}
            value={envVar.value}
            onChange={(e) => setEnvVarParam(envVar.id, 'value', e.target.value)}
            onPressEnter={() => onPressEnter(isLast, envVar.name)}
            className={styles.envVarBoxFont}
          />
        </Form.Item>
      </Col>
      <Col>
        <Form.Item>
          <Space>
            <Tooltip title={t('secretEnvVarTooltip')} placement="right">
              <Checkbox
                aria-label={secretLabel}
                checked={Boolean(envVar.isSecret)}
                onChange={(e) => setEnvVarParam(envVar.id, 'isSecret', e.target.checked)}
              >
                {secretLabel}
              </Checkbox>
            </Tooltip>
            <Tooltip title={deleteLabel} placement="right">
              <Popconfirm
                zIndex={4}
                title={t('confirmDeletion')}
                okText={t('OK')}
                cancelText={t('Cancel')}
                onConfirm={() => removeEnvVar(envVar.id)}
              >
                <Button aria-label={deleteLabel} icon={<IconTrash size={18} />} />
              </Popconfirm>
            </Tooltip>
          </Space>
        </Form.Item>
      </Col>
    </Row>
  );
};

export default EnvVarRow;
