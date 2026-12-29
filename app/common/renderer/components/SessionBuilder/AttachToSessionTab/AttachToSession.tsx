import {Empty, Space, Spin} from 'antd';
import {useTranslation} from 'react-i18next';

import type {LoadNewSession, SessionBuilderProps} from '../../../types/session-builder.js';
import AttachToSessionInstructions from './AttachToSessionInstructions.js';
import DiscoveredSessions from './DiscoveredSessions.js';
import ManualIdInputAndRefreshBtn from './ManualIdInputAndRefreshBtn.js';

import styles from './AttachToSession.module.css';

type AttachToSessionProps = Pick<
  SessionBuilderProps,
  'serverType' | 'runningAppiumSessions' | 'gettingSessions' | 'getRunningSessions'
> & {loadNewSession: LoadNewSession};

/**
 * The full Attach to Session tab.
 */
const AttachToSession = ({
  serverType,
  runningAppiumSessions,
  gettingSessions,
  getRunningSessions,
  loadNewSession,
}: AttachToSessionProps) => {
  const {t} = useTranslation();

  return (
    <Space className={styles.spaceContainer} orientation="vertical" size="large">
      <AttachToSessionInstructions />
      <ManualIdInputAndRefreshBtn loadNewSession={loadNewSession} getRunningSessions={getRunningSessions} />
      <Spin spinning={gettingSessions}>
        {runningAppiumSessions.length !== 0 ? (
          <DiscoveredSessions
            runningAppiumSessions={runningAppiumSessions}
            serverType={serverType}
            loadNewSession={loadNewSession}
          />
        ) : (
          <Empty description={t('noRunningSessionsFound')} image={Empty.PRESENTED_IMAGE_SIMPLE} />
        )}
      </Spin>
    </Space>
  );
};

export default AttachToSession;
