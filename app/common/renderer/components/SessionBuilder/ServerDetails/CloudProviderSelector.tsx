import {Button, Col, Modal, Row} from 'antd';
import type {CSSProperties} from 'react';
import {useTranslation} from 'react-i18next';

import {BUTTON} from '../../../constants/antd-types.js';
import type {ServerType} from '../../../constants/session-builder.js';
import type {SessionBuilderProps} from '../../../types/session-builder.js';
import CloudProviders from './CloudProviders.js';

import styles from './ServerDetails.module.css';

type CloudProviderSelectorProps = Pick<
  SessionBuilderProps,
  'visibleProviders' | 'isAddingCloudProvider' | 'stopAddCloudProvider' | 'addVisibleProvider' | 'removeVisibleProvider'
>;

const CloudProviderSelector = (props: CloudProviderSelectorProps) => {
  const {visibleProviders, isAddingCloudProvider, stopAddCloudProvider} = props;
  const {t} = useTranslation();

  const footer = (
    <Button key="back" type={BUTTON.PRIMARY} onClick={stopAddCloudProvider}>
      {t('Done')}
    </Button>
  );
  // Converts list of providers into list of pairs of providers
  const keys = Object.keys(CloudProviders) as ServerType[];
  const providersGrid = keys.reduce<ServerType[][]>((rows, key, i) => {
    if (i % 3 === 0) {
      rows.push([key]);
    } else {
      rows[rows.length - 1].push(key);
    }
    return rows;
  }, []);

  const toggleVisibleProvider = (providerName: ServerType) => {
    const {addVisibleProvider, removeVisibleProvider} = props;
    if (visibleProviders.includes(providerName)) {
      void removeVisibleProvider(providerName);
    } else {
      void addVisibleProvider(providerName);
    }
  };

  return (
    <Modal
      key="modal"
      width={{md: '80%', lg: '70%', xl: '60%', xxl: '50%'}}
      className={styles.cloudProviderModal}
      open={isAddingCloudProvider}
      onCancel={stopAddCloudProvider}
      footer={footer}
      title={t('Select Cloud Providers')}
      centered
    >
      {providersGrid.map((row) => (
        <Row gutter={16} key={row.join(',')}>
          {row.map((providerName) => {
            const providerIsVisible = visibleProviders.includes(providerName);
            const style: CSSProperties = {};
            if (providerIsVisible) {
              style.borderColor = '#40a9ff';
            }
            const provider = CloudProviders[providerName];
            return (
              provider && (
                <Col span={8} key={providerName}>
                  <Button
                    aria-label={providerName}
                    role="checkbox"
                    style={style}
                    onClick={() => toggleVisibleProvider(providerName)}
                  >
                    {provider.logo}
                  </Button>
                </Col>
              )
            );
          })}
        </Row>
      ))}
    </Modal>
  );
};

export default CloudProviderSelector;
