import {bindActionCreators} from '@reduxjs/toolkit';
import type {ActionCreatorsMapObject} from '@reduxjs/toolkit';
import {IconLink} from '@tabler/icons-react';
import {Badge, Button, Divider, Space, Spin, Tabs} from 'antd';
import {useCallback, useEffect, useMemo, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {shallowEqual} from 'react-redux';
import type {ResolveThunks} from 'react-redux';
import {registerLanguage} from 'react-refractor';
import {useNavigate} from 'react-router';
import json from 'refractor/json';

import * as SessionBuilderActions from '../../actions/SessionBuilder.js';
import {BUTTON} from '../../constants/antd-types.js';
import {LINKS} from '../../constants/common.js';
import {
  ADD_CLOUD_PROVIDER_TAB_KEY,
  SERVER_TYPES,
  SESSION_BUILDER_NARROW_LAYOUT_BREAKPOINT,
  SESSION_BUILDER_TABS,
} from '../../constants/session-builder.js';
import type {ServerType} from '../../constants/session-builder.js';
import {useAppDispatch, useAppSelector} from '../../hooks/redux.js';
import {openLink} from '../../polyfills.js';
import type {CapabilityEntry} from '../../types/capabilities.js';
import type {LoadNewSession, SessionBuilderProps} from '../../types/session-builder.js';
import {isEmpty} from '../../utils/common.js';
import {log} from '../../utils/logger.js';
import AppSettings from './AppSettings/AppSettings.js';
import AttachToSession from './AttachToSessionTab/AttachToSession.js';
import CapabilityEditor from './CapabilityBuilderTab/CapabilityEditor.js';
import SavedCapabilitySets from './SavedCapabilitySetsTab/SavedCapabilitySets.js';
import AdvancedServerParams from './ServerDetails/AdvancedServerParams.js';
import CloudProviders from './ServerDetails/CloudProviders.js';
import CloudProviderSelector from './ServerDetails/CloudProviderSelector.js';
import ServerTabCustom from './ServerDetails/ServerTabCustom.js';

import styles from './SessionBuilder.module.css';

registerLanguage(json);

// There are 3 possible cases for an empty capability set:
// * Default Inspector state, which has 1 predefined capability without name or value
// * User-modified state with all capabilities manually removed (empty list)
// * null, if attachSessId is provided
const isCapabilitySetEmpty = (caps: CapabilityEntry[] | null) =>
  isEmpty(caps) || (caps?.length === 1 && !('name' in caps[0]) && !('value' in caps[0]));

const Session = () => {
  const builder = useAppSelector((state) => state.builder, shallowEqual);
  const dispatch = useAppDispatch();
  const actions = useMemo(
    () =>
      // the module also exports constants, which `bindActionCreators` skips
      bindActionCreators(
        SessionBuilderActions as unknown as ActionCreatorsMapObject,
        dispatch,
      ) as unknown as ResolveThunks<typeof SessionBuilderActions>,
    [dispatch],
  );
  const props: SessionBuilderProps = {
    ...builder,
    ...actions,
    // the server tabs expect string and boolean settings, which the store keeps as `unknown`
    server: builder.server as SessionBuilderProps['server'],
  };

  const {
    tabKey,
    switchTabs,
    serverType,
    server,
    visibleProviders,
    caps,
    capsUUID,
    capsName,
    isCapsDirty,
    isEditingDesiredCaps,
    requestSaveAsModal,
    saveSession,
    newSession,
    savedSessions,
    newSessionLoading,
    setLocalServerParams,
    getSavedSessions,
    setSavedServerParams,
    initFromSessionFile,
    setVisibleProviders,
    bindWindowClose,
    initFromQueryString,
    setPortFromUrl,
  } = props;

  const navigate = useNavigate();
  const {t} = useTranslation();

  const [isNarrow, setIsNarrow] = useState(
    window.innerWidth > 0 && window.innerWidth < SESSION_BUILDER_NARROW_LAYOUT_BREAKPOINT,
  );

  const isAttaching = tabKey === 'attach';

  const handleSelectServerTab = async (tab: string) => {
    const {changeServerType, addCloudProvider} = props;
    if (tab === ADD_CLOUD_PROVIDER_TAB_KEY) {
      addCloudProvider();
      return;
    }
    await changeServerType(tab as ServerType);
  };

  const loadNewSession = useCallback<LoadNewSession>(
    async (caps, attachSessId = null) => {
      if (isCapabilitySetEmpty(caps) && !attachSessId) {
        // not the bound action: `showError` returns nothing that could be dispatched
        return SessionBuilderActions.showError(new Error(t('noCapsFound', {url: LINKS.ADD_CAPS_DOCS})), {secs: 0});
      }
      if (await newSession(structuredClone(caps), attachSessId)) {
        await navigate('/inspector', {replace: true});
      }
    },
    [navigate, newSession, t],
  );

  useEffect(() => {
    void (async () => {
      try {
        bindWindowClose();
        void switchTabs(SESSION_BUILDER_TABS.CAPS_BUILDER);
        await getSavedSessions();
        await setVisibleProviders();
        await setSavedServerParams();
        await setLocalServerParams();
        await setPortFromUrl();
        initFromQueryString(loadNewSession);
        await initFromSessionFile();
      } catch (e) {
        log.error(e);
      }
    })();
  }, [
    // none of these will actually change, since they are coming from Redux
    bindWindowClose,
    getSavedSessions,
    initFromQueryString,
    initFromSessionFile,
    loadNewSession,
    setLocalServerParams,
    setPortFromUrl,
    setSavedServerParams,
    setVisibleProviders,
    switchTabs,
  ]);

  useEffect(() => {
    const updateIsNarrow = () => setIsNarrow(window.innerWidth < SESSION_BUILDER_NARROW_LAYOUT_BREAKPOINT);
    window.addEventListener('resize', updateIsNarrow);
    return () => window.removeEventListener('resize', updateIsNarrow);
  }, []);

  return [
    <Spin size="large" spinning={!!newSessionLoading} key="main">
      <div className={styles.sessionContainer}>
        <Tabs
          activeKey={serverType}
          onChange={(tab) => handleSelectServerTab(tab)}
          styles={{root: {paddingBottom: '8px'}, header: {margin: '0px 0px 1em 6px'}, item: {padding: '10px 0px'}}}
          items={[
            {
              label: t('Appium Server'),
              key: SERVER_TYPES.REMOTE,
              children: <ServerTabCustom {...props} />,
            },
            ...visibleProviders.flatMap((providerName) => {
              const provider = CloudProviders[providerName];
              if (!provider) {
                return [];
              }
              return {
                label: <div>{provider.tabhead()}</div>,
                key: providerName,
                children: provider.tab(props),
              };
            }),
            {
              label: <span className="addCloudProviderTab">{t('Select Cloud Providers')}</span>,
              key: ADD_CLOUD_PROVIDER_TAB_KEY,
            },
          ]}
          tabBarExtraContent={<AppSettings />}
        />
        <AdvancedServerParams {...props} />
        <Tabs
          activeKey={tabKey}
          onChange={switchTabs}
          styles={{
            root: {marginTop: '8px', marginBottom: '1em'},
            header: {margin: '0px 0px 1em 6px'},
            item: {padding: '10px 0px'},
          }}
          className={styles.builderTabsCont}
          items={[
            {
              label: t('Capability Builder'),
              key: SESSION_BUILDER_TABS.CAPS_BUILDER,
              className: styles.scrollingTab,
              children: <CapabilityEditor {...props} isNarrow={isNarrow} />,
            },
            {
              label: (
                <span>
                  {t('Saved Capability Sets')} <Badge count={savedSessions.length} offset={[0, -3]} />
                </span>
              ),
              key: SESSION_BUILDER_TABS.SAVED_CAPS,
              className: styles.scrollingTab,
              children: <SavedCapabilitySets {...props} isNarrow={isNarrow} />,
            },
            {
              label: t('attachToSession'),
              key: SESSION_BUILDER_TABS.ATTACH_TO_SESSION,
              className: styles.scrollingTab,
              children: <AttachToSession loadNewSession={loadNewSession} {...props} />,
            },
          ]}
        />
        <Divider />
        <div className={styles.sessionFooter}>
          <Button
            type="link"
            className={styles.desiredCapsLink}
            icon={<IconLink size={16} />}
            onClick={() => openLink(LINKS.CAPS_DOCS)}
          >
            {t('desiredCapabilitiesDocumentation')}
          </Button>
          {!isAttaching && (
            <Space.Compact>
              {capsUUID && (
                <Button
                  onClick={() => saveSession({server, serverType, caps, name: capsName as string, uuid: capsUUID})}
                  disabled={!isCapsDirty || isEditingDesiredCaps}
                >
                  {t('Save')}
                </Button>
              )}
              <Button onClick={requestSaveAsModal} disabled={isEditingDesiredCaps}>
                {t('saveAs')}
              </Button>
            </Space.Compact>
          )}
          {!isAttaching && (
            <Button
              type={BUTTON.PRIMARY}
              id="btnStartSession"
              disabled={isEditingDesiredCaps}
              onClick={() => loadNewSession(caps)}
              className={styles.startSessionBtn}
            >
              {t('startSession')}
            </Button>
          )}
        </div>
      </div>
    </Spin>,
    <CloudProviderSelector key="CloudProviderSelector" {...props} />,
  ];
};

export default Session;
