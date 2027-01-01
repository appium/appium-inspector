import {Col, Row} from 'antd';

import type {ServerType} from '../../../constants/session-builder.js';
import type {LoadNewSession} from '../../../types/session-builder.js';
import type {RunningSession} from '../../../utils/attaching-to-session.js';
import DiscoveredSessionCard from './DiscoveredSessionCard.js';

interface DiscoveredSessionsProps {
  runningAppiumSessions: RunningSession[];
  serverType: ServerType;
  loadNewSession: LoadNewSession;
}

/**
 * Grid container for all discovered sessions.
 */
const DiscoveredSessions = ({runningAppiumSessions, serverType, loadNewSession}: DiscoveredSessionsProps) => {
  // list is reversed in order to place the most recent sessions at the top
  const sortedRunningSessions = [...runningAppiumSessions].reverse();

  return (
    <Row gutter={[12, 12]} style={{marginInline: '0px'}}>
      {sortedRunningSessions.map((session) => (
        <Col xs={24} sm={24} md={12} lg={12} xl={8} xxl={6} key={session.id}>
          <DiscoveredSessionCard session={session} serverType={serverType} loadNewSession={loadNewSession} />
        </Col>
      ))}
    </Row>
  );
};

export default DiscoveredSessions;
