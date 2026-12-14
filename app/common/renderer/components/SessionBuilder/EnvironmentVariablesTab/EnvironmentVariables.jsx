import {IconPlus} from '@tabler/icons-react';
import {Button, Col, Form, Row, Tooltip} from 'antd';
import {useEffect, useMemo, useRef} from 'react';
import {useTranslation} from 'react-i18next';

import {findDuplicateEnvVarNames} from '../../../utils/env-vars.js';
import EnvVarRow from './EnvVarRow.jsx';

import builderStyles from '../SessionBuilder.module.css';
import styles from './EnvironmentVariables.module.css';

const whitespaces = /^\s|\s$/;

const getNameTooltipMsg = (name, duplicateNames, t) => {
  if (typeof name === 'string' && name.trim() && duplicateNames.has(name.trim())) {
    return t('duplicateEnvVarNameError');
  }
  if (typeof name === 'string' && whitespaces.test(name)) {
    return t('whitespaceDetected');
  }
};

const EnvironmentVariables = ({envVars = [], addEnvVar, removeEnvVar, setEnvVarParam}) => {
  const {t} = useTranslation();
  const addLabel = t('Add');

  const latestEnvVarNameRef = useRef(null);
  const previousCountRef = useRef(envVars.length);

  const duplicateNames = useMemo(() => findDuplicateEnvVarNames(envVars), [envVars]);

  useEffect(() => {
    if (
      envVars.length > previousCountRef.current &&
      latestEnvVarNameRef.current &&
      !latestEnvVarNameRef.current.input?.value
    ) {
      latestEnvVarNameRef.current.focus();
    }
    previousCountRef.current = envVars.length;
  }, [envVars.length]);

  const handlePressEnter = (isLast, name) => {
    if (isLast && typeof name === 'string' && name.trim()) {
      addEnvVar();
    }
  };

  return (
    <Form className={styles.envVarsForm}>
      <p className={`${builderStyles.localDesc} ${styles.envVarsDescription}`}>
        {t('environmentVariablesDescription', {placeholder: '${VAR_NAME}'})}
      </p>
      {envVars.map((envVar, index) => {
        const isLast = index === envVars.length - 1;
        const trimmedName = typeof envVar.name === 'string' ? envVar.name.trim() : '';
        return (
          <EnvVarRow
            key={envVar.id}
            envVar={envVar}
            isLast={isLast}
            isDuplicate={Boolean(trimmedName && duplicateNames.has(trimmedName))}
            nameTooltip={getNameTooltipMsg(envVar.name, duplicateNames, t)}
            nameRef={isLast ? latestEnvVarNameRef : null}
            setEnvVarParam={setEnvVarParam}
            removeEnvVar={removeEnvVar}
            onPressEnter={handlePressEnter}
          />
        );
      })}
      <Row gutter={8}>
        <Col span={24}>
          <Tooltip title={addLabel} placement="right">
            <Button
              aria-label={addLabel}
              id="btnAddEnvVar"
              icon={<IconPlus size={18} />}
              onClick={addEnvVar}
              className={styles.addEnvVarButton}
            />
          </Tooltip>
        </Col>
      </Row>
    </Form>
  );
};

export default EnvironmentVariables;
