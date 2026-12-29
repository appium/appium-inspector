import {IconEdit, IconFileExport, IconTrash} from '@tabler/icons-react';
import {Button, Card, Popconfirm, Space, Spin, Splitter, Table, Tooltip} from 'antd';
import type {TableProps} from 'antd';
import dayjs from 'dayjs';
import type {TFunction} from 'i18next';
import {useTranslation} from 'react-i18next';

import {
  SAVED_SESSIONS_TABLE_VALUES,
  SESSION_BUILDER_TABS,
  SESSION_FILE_EXTENSION,
} from '../../../constants/session-builder.js';
import type {SessionBuilderProps} from '../../../types/session-builder.js';
import type {SavedSession} from '../../../types/session.js';
import FileUploader from '../../FileUploader.js';
import CapabilityJSON from '../CapabilityJSON/CapabilityJSON.js';
import CapabilityTemplates from './CapabilityTemplates.js';

import styles from './SavedCapabilitySets.module.css';

interface SavedSessionRow {
  key: string;
  name: string;
  date: string;
}

const dataSource = (savedSessions: SavedSession[], t: TFunction): SavedSessionRow[] => {
  if (!savedSessions) {
    return [];
  }
  return savedSessions.map((session) => ({
    key: session.uuid,
    name: session.name || t('unnamed'),
    date: dayjs(session.date).format('YYYY-MM-DD'),
  }));
};

const getSessionById = (savedSessions: SavedSession[], id: string, t: TFunction) => {
  for (let session of savedSessions) {
    if (session.uuid === id) {
      return session;
    }
  }
  throw new Error(t('couldNotFindEntryWithId', {id}));
};

type SavedCapabilitySetsProps = SessionBuilderProps & {isNarrow: boolean};

const SavedCapabilitySets = (props: SavedCapabilitySetsProps) => {
  const {
    isNarrow,
    savedSessions,
    exportSavedSession,
    deleteSavedSession,
    capsUUID,
    switchTabs,
    importSessionFiles,
    isUploadingSessionFiles,
    loadCapabilityTemplate,
  } = props;

  const {t} = useTranslation();
  const editLabel = t('Edit');
  const deleteLabel = t('Delete');
  const exportLabel = t('Export to File');

  const handleCapsAndServer = (uuid: string) => {
    const {
      setCapsAndServer,
      server,
      serverType,
      isEditingDesiredCapsName,
      abortDesiredCapsNameEditor,
      isEditingDesiredCaps,
      abortDesiredCapsEditor,
    } = props;
    const session = getSessionById(savedSessions, uuid, t);

    // Disable any editors before changing the selected caps
    if (isEditingDesiredCapsName) {
      abortDesiredCapsNameEditor();
    }
    if (isEditingDesiredCaps) {
      abortDesiredCapsEditor();
    }

    // In case user has CAPS saved from older version of Inspector which
    // doesn't contain server and serverType within the session object
    setCapsAndServer(
      session.server || server,
      session.serverType || serverType,
      session.caps,
      session.uuid,
      session.name,
    );
  };

  const findAndExportSavedSession = (uuid: string) => {
    const session = getSessionById(savedSessions, uuid, t);
    void exportSavedSession(session);
  };

  const columns: TableProps<SavedSessionRow>['columns'] = [
    {
      title: t('Name'),
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: t('Created'),
      dataIndex: 'date',
      key: 'date',
      width: SAVED_SESSIONS_TABLE_VALUES.DATE_COLUMN_WIDTH,
    },
    {
      title: t('Actions'),
      key: 'action',
      width: SAVED_SESSIONS_TABLE_VALUES.ACTIONS_COLUMN_WIDTH,
      render: (_, record) => (
        <Space.Compact>
          <Tooltip zIndex={3} title={editLabel}>
            <Button
              aria-label={editLabel}
              icon={<IconEdit size={18} />}
              onClick={() => {
                handleCapsAndServer(record.key);
                void switchTabs(SESSION_BUILDER_TABS.CAPS_BUILDER);
              }}
            />
          </Tooltip>
          <Tooltip zIndex={3} title={exportLabel}>
            <Button
              aria-label={exportLabel}
              icon={<IconFileExport size={18} />}
              onClick={() => findAndExportSavedSession(record.key)}
            />
          </Tooltip>
          <Tooltip zIndex={3} title={deleteLabel}>
            <Popconfirm
              zIndex={4}
              title={t('confirmDeletion')}
              okText={t('OK')}
              cancelText={t('Cancel')}
              onConfirm={() => deleteSavedSession(record.key)}
            >
              <Button aria-label={deleteLabel} icon={<IconTrash size={18} />} />
            </Popconfirm>
          </Tooltip>
        </Space.Compact>
      ),
    },
  ];

  return (
    <Splitter orientation={isNarrow ? 'vertical' : 'horizontal'}>
      <Splitter.Panel min={isNarrow ? 150 : 400}>
        <Spin spinning={isUploadingSessionFiles}>
          <Card styles={{root: {height: '100%'}, body: {height: '100%', padding: '2px'}}}>
            <Table
              className={styles.capabilitySetsTable}
              styles={{
                root: {height: '100%'},
                header: {cell: {padding: '8px 16px'}},
                section: {height: 'calc(100% - 48px)'},
                body: {cell: {padding: '8px 16px'}},
                footer: {padding: '8px 8px', borderTop: '1px solid var(--ant-table-border-color)', display: 'flex'},
              }}
              pagination={false}
              dataSource={dataSource(savedSessions, t)}
              columns={columns}
              onRow={(row) => ({onClick: () => handleCapsAndServer(row.key)})}
              rowSelection={{
                selectedRowKeys: [capsUUID as string],
                hideSelectAll: true,
                columnWidth: 0,
                renderCell: () => null,
              }}
              scroll={{y: 'calc(100% - 37px)'}}
              footer={() => (
                <Space.Compact style={{overflowX: 'scroll'}}>
                  <FileUploader
                    title={t('Import from File')}
                    onUpload={importSessionFiles}
                    multiple={true}
                    type={SESSION_FILE_EXTENSION}
                  />
                  <CapabilityTemplates loadCapabilityTemplate={loadCapabilityTemplate} />
                </Space.Compact>
              )}
            />
          </Card>
        </Spin>
      </Splitter.Panel>
      <Splitter.Panel collapsible min={isNarrow ? 150 : 400}>
        <CapabilityJSON {...props} title={capsUUID ? getSessionById(savedSessions, capsUUID, t).name : null} />
      </Splitter.Panel>
    </Splitter>
  );
};

export default SavedCapabilitySets;
