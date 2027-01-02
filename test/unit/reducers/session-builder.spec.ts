import {describe, expect, it, vi} from 'vitest';

import {SERVER_TYPES, SESSION_BUILDER_TABS} from '../../../app/common/renderer/constants/session-builder.js';
import builder, {
  abortDesiredCapsEditor,
  abortDesiredCapsNameEditor,
  addCapability,
  changeServerType,
  deleteSavedSessionDone,
  deleteSavedSessionRequested,
  enableDesiredCapsEditor,
  enableDesiredCapsNameEditor,
  getSavedSessionsDone,
  getSavedSessionsRequested,
  getSessionsDone,
  getSessionsRequested,
  hideSaveAsModalRequested,
  isAddingCloudProvider,
  loadCapabilityTemplate,
  newSessionDone,
  newSessionLoading,
  newSessionRequested,
  removeCapability,
  saveAsModalRequested,
  saveDesiredCapsName,
  saveRawDesiredCaps,
  saveSessionDone,
  saveSessionRequested,
  sessionUploadDone,
  sessionUploadRequested,
  setAddVendorPrefixes,
  setCapabilityNameError,
  setCapabilityParam,
  setCapsAndServer,
  setDesiredCapsName,
  setProviders,
  setRawDesiredCaps,
  setSaveAsText,
  setServer,
  setServerParam,
  setStateFromFile,
  setStateFromUrl,
  showDesiredCapsJsonError,
  switchedTabs,
} from '../../../app/common/renderer/reducers/SessionBuilder.js';

vi.mock('../../../app/common/renderer/utils/logger.js', () => ({
  log: {debug: () => {}, error: () => {}, info: () => {}, warn: () => {}},
}));
vi.mock('i18next', () => ({
  default: {isInitialized: true, use: () => ({}), init: () => {}, t: (key: string) => key},
}));
vi.mock('../../../app/common/renderer/polyfills.js', () => ({
  setSetting: () => Promise.resolve(),
  getSetting: () => Promise.resolve(null),
  openLink: () => {},
  setTheme: () => {},
  updateLanguage: () => {},
  localesPath: '',
  loadSessionFileIfOpened: () => Promise.resolve(null),
}));

const initialState = builder(undefined, {type: '@@INIT'} as never);

describe('session builder reducer', function () {
  it('should replace the requested flag with the loading flag and remove both when done', function () {
    const requested = builder(initialState, newSessionRequested());
    expect(requested.newSessionRequested).toBe(true);

    const loading = builder(requested, newSessionLoading());
    expect(loading.newSessionLoading).toBe(true);
    expect(loading).not.toHaveProperty('newSessionRequested');

    const done = builder(loading, newSessionDone());
    expect(done).not.toHaveProperty('newSessionLoading');
  });

  it('should return the same state for unrelated actions', function () {
    expect(builder(initialState, {type: 'UNKNOWN'} as never)).toBe(initialState);
  });

  it('should add, update, and remove capabilities', function () {
    const added = builder(initialState, addCapability());
    expect(added.caps).toHaveLength(2);
    const targetId = added.caps[1].id as string;

    const updated = builder(added, setCapabilityParam({id: targetId, name: 'name', value: 'platformName'}));
    expect(updated.isCapsDirty).toBe(true);
    expect(updated.caps[1].name).toBe('platformName');

    const removed = builder(updated, removeCapability({id: targetId}));
    expect(removed.caps).toHaveLength(1);
    expect(removed.isCapsDirty).toBe(true);
  });

  it('should load caps and server, add cloud provider to visibleProviders, and drop isCapsDirty', function () {
    const next = builder(
      initialState,
      setCapsAndServer({
        server: {sauce: {username: 'alice', dataCenter: 'eu-central-1'}},
        serverType: SERVER_TYPES.SAUCE,
        caps: [{id: 'c1', enabled: true, type: 'text', name: 'platformName', value: 'iOS'}],
        uuid: 'uuid-1',
        name: 'My Session',
      }),
    );

    expect(next.serverType).toBe(SERVER_TYPES.SAUCE);
    expect(next.server.sauce).toEqual({username: 'alice', dataCenter: 'eu-central-1'});
    expect(next.visibleProviders).toEqual([SERVER_TYPES.SAUCE]);
    expect(next.capsUUID).toBe('uuid-1');
    expect(next.capsName).toBe('My Session');
    expect(next).not.toHaveProperty('isCapsDirty');

    const remote = builder(
      next,
      setCapsAndServer({
        server: {},
        serverType: SERVER_TYPES.REMOTE,
        caps: [],
      }),
    );
    expect(remote.visibleProviders).toEqual([SERVER_TYPES.SAUCE]);
  });

  it('should reset JSON editor flags when loading a capability template', function () {
    const dirty = {
      ...initialState,
      isEditingDesiredCaps: true,
      rawDesiredCaps: '{bad',
      isValidCapsJson: false,
      isValidatingCapsJson: true,
      invalidCapsJsonReason: 'SyntaxError',
    };
    const caps = [{id: 't1', enabled: true, type: 'text' as const, name: 'platformName', value: 'Android'}];
    const next = builder(dirty, loadCapabilityTemplate({caps}));

    expect(next.caps).toEqual(caps);
    expect(next.isCapsDirty).toBe(true);
    expect(next.isEditingDesiredCaps).toBe(false);
    expect(next.rawDesiredCaps).toBeNull();
    expect(next.isValidCapsJson).toBe(true);
    expect(next.isValidatingCapsJson).toBe(false);
    expect(next.invalidCapsJsonReason).toBeNull();
  });

  it('should handle save session, save-as modal, and duplicate name error transitions', function () {
    const modal = builder(initialState, saveAsModalRequested());
    expect(modal.showSaveAsModal).toBe(true);

    const withText = builder(modal, setSaveAsText({saveAsText: 'demo'}));
    expect(withText.saveAsText).toBe('demo');

    const dup = builder(withText, setCapabilityNameError());
    expect(dup.isDuplicateCapsName).toBe(true);

    const hidden = builder(dup, hideSaveAsModalRequested());
    expect(hidden.isDuplicateCapsName).toBe(false);
    expect(hidden).not.toHaveProperty('saveAsText');
    expect(hidden).not.toHaveProperty('showSaveAsModal');

    const requested = builder(dup, saveSessionRequested());
    expect(requested.saveSessionRequested).toBe(true);
    expect(requested).not.toHaveProperty('showSaveAsModal');

    const done = builder({...requested, isEditingDesiredCapsName: true}, saveSessionDone());
    expect(done.isEditingDesiredCapsName).toBe(false);
    expect(done.isDuplicateCapsName).toBe(false);
    expect(done).not.toHaveProperty('saveSessionRequested');
    expect(done).not.toHaveProperty('saveAsText');
  });

  it('should handle saved sessions list and deletion lifecycle', function () {
    const requested = builder(initialState, getSavedSessionsRequested());
    expect(requested.getSavedSessionsRequested).toBe(true);

    const loaded = builder(requested, getSavedSessionsDone({savedSessions: null}));
    expect(loaded.savedSessions).toEqual([]);
    expect(loaded).not.toHaveProperty('getSavedSessionsRequested');

    const deleting = builder({...loaded, capsUUID: 'u1', capsName: 'n1'}, deleteSavedSessionRequested());
    expect(deleting.deletingSession).toBe(true);

    const deleted = builder(deleting, deleteSavedSessionDone());
    expect(deleted.deletingSession).toBe(false);
    expect(deleted.capsUUID).toBeNull();
    expect(deleted.capsName).toBeNull();
  });

  it('should switch tabs and update server state and parameters', function () {
    const switched = builder(initialState, switchedTabs({key: SESSION_BUILDER_TABS.SAVED_CAPS}));
    expect(switched.tabKey).toBe(SESSION_BUILDER_TABS.SAVED_CAPS);

    const changed = builder(switched, changeServerType({serverType: SERVER_TYPES.LOCAL}));
    expect(changed.serverType).toBe(SERVER_TYPES.LOCAL);

    const paramSet = builder(changed, setServerParam({serverType: SERVER_TYPES.REMOTE, name: 'port', value: '9999'}));
    expect(paramSet.server[SERVER_TYPES.REMOTE]?.port).toBe('9999');
    expect(paramSet.isCapsDirty).toBe(true);

    const merged = builder(
      paramSet,
      setServer({
        server: {[SERVER_TYPES.REMOTE]: {hostname: 'grid.local'}},
        serverType: null,
      }),
    );
    expect(merged.server[SERVER_TYPES.REMOTE]).toEqual({hostname: 'grid.local', port: '9999'});
    expect(merged.serverType).toBe(SERVER_TYPES.LOCAL);
  });

  it('should handle running sessions fetch lifecycle and clear attachSessId when sessions are absent', function () {
    const withAttach = {...initialState, attachSessId: 'sess-1'};
    const requested = builder(withAttach, getSessionsRequested());
    expect(requested.gettingSessions).toBe(true);

    const sessions = [{id: 's1', capabilities: {platformName: 'Android'}}];
    const doneWithSessions = builder(requested, getSessionsDone({sessions}));
    expect(doneWithSessions.gettingSessions).toBe(false);
    expect(doneWithSessions.attachSessId).toBe('sess-1');
    expect(doneWithSessions.runningAppiumSessions).toEqual(sessions);

    const doneEmpty = builder(doneWithSessions, getSessionsDone({}));
    expect(doneEmpty.gettingSessions).toBe(false);
    expect(doneEmpty.attachSessId).toBeNull();
    expect(doneEmpty.runningAppiumSessions).toEqual([]);
  });

  it('should handle desired caps name editor actions', function () {
    const named = builder(initialState, saveDesiredCapsName({name: 'Initial'}));
    expect(named.capsName).toBe('Initial');

    const editing = builder(named, enableDesiredCapsNameEditor());
    expect(editing.isEditingDesiredCapsName).toBe(true);
    expect(editing.desiredCapsName).toBe('Initial');

    const renamed = builder(editing, setDesiredCapsName({desiredCapsName: 'Updated'}));
    expect(renamed.desiredCapsName).toBe('Updated');

    const aborted = builder({...renamed, isDuplicateCapsName: true}, abortDesiredCapsNameEditor());
    expect(aborted.isEditingDesiredCapsName).toBe(false);
    expect(aborted.isDuplicateCapsName).toBe(false);
    expect(aborted.desiredCapsName).toBeNull();
  });

  it('should handle raw desired caps editor actions and validation state', function () {
    const caps = [{id: '1', enabled: true, type: 'text' as const, name: 'platformName', value: 'Android'}];
    const editing = builder({...initialState, caps}, enableDesiredCapsEditor());
    expect(editing.isEditingDesiredCaps).toBe(true);
    expect(JSON.parse(editing.rawDesiredCaps as string)).toEqual({platformName: 'Android'});
    expect(editing.isValidCapsJson).toBe(true);
    expect(editing.isValidatingCapsJson).toBe(false);

    const errored = builder(editing, showDesiredCapsJsonError({message: 'bad json'}));
    expect(errored.invalidCapsJsonReason).toBe('bad json');
    expect(errored.isValidCapsJson).toBe(false);
    expect(errored.isValidatingCapsJson).toBe(true);

    const updatedRaw = builder(
      errored,
      setRawDesiredCaps({rawDesiredCaps: '{}', isValidCapsJson: true, invalidCapsJsonReason: undefined}),
    );
    expect(updatedRaw.rawDesiredCaps).toBe('{}');
    expect(updatedRaw.isValidCapsJson).toBe(true);
    expect(updatedRaw.invalidCapsJsonReason).toBeUndefined();

    const saved = builder(updatedRaw, saveRawDesiredCaps({caps}));
    expect(saved.isEditingDesiredCaps).toBe(false);
    expect(saved.caps).toEqual(caps);
    expect(saved.isCapsDirty).toBe(true);

    const aborted = builder(editing, abortDesiredCapsEditor());
    expect(aborted.isEditingDesiredCaps).toBe(false);
    expect(aborted.rawDesiredCaps).toBeNull();
  });

  it('should handle providers, vendor prefixes, file import, and upload flags', function () {
    const adding = builder(initialState, isAddingCloudProvider({isAddingProvider: true}));
    expect(adding.isAddingCloudProvider).toBe(true);

    const withProviders = builder(adding, setProviders({providers: [SERVER_TYPES.BROWSERSTACK]}));
    expect(withProviders.visibleProviders).toEqual([SERVER_TYPES.BROWSERSTACK]);

    const clearedProviders = builder(withProviders, setProviders({providers: null}));
    expect(clearedProviders.visibleProviders).toEqual([]);

    const vendorPref = builder(clearedProviders, setAddVendorPrefixes({addVendorPrefixes: false}));
    expect(vendorPref.addVendorPrefixes).toBe(false);

    const fromFile = builder(
      {...vendorPref, capsName: 'Old', visibleProviders: [SERVER_TYPES.SAUCE]},
      setStateFromFile({
        sessionJSON: {
          version: '1.0',
          name: 'Imported',
          caps: [{id: 'f1', enabled: true, type: 'text', name: 'platformName', value: 'Android'}],
          server: {[SERVER_TYPES.LOCAL]: {port: '4725'}},
          serverType: SERVER_TYPES.LOCAL,
          visibleProviders: [SERVER_TYPES.LOCAL, SERVER_TYPES.SAUCE],
        },
      }),
    );
    expect(fromFile.capsName).toBeNull();
    expect(fromFile.serverType).toBe(SERVER_TYPES.LOCAL);
    expect(fromFile.server[SERVER_TYPES.LOCAL]).toEqual({port: '4725'});
    expect(fromFile.visibleProviders).toEqual([SERVER_TYPES.SAUCE, SERVER_TYPES.LOCAL]);

    const uploading = builder(fromFile, sessionUploadRequested());
    expect(uploading.isUploadingSessionFiles).toBe(true);

    const uploaded = builder(uploading, sessionUploadDone());
    expect(uploaded.isUploadingSessionFiles).toBe(false);
  });

  it('should replace saved server state when hydrating from URL', function () {
    const withCreds = builder(
      initialState,
      setServer({
        server: {[SERVER_TYPES.SAUCE]: {username: 'alice', accessKey: 'secret'}},
        serverType: SERVER_TYPES.SAUCE,
      }),
    );
    const hydrated = builder(
      withCreds,
      setStateFromUrl({
        state: {
          serverType: SERVER_TYPES.REMOTE,
          server: {[SERVER_TYPES.REMOTE]: {hostname: 'example.com'}},
        },
      }),
    );
    expect(hydrated.serverType).toBe(SERVER_TYPES.REMOTE);
    expect(hydrated.server[SERVER_TYPES.REMOTE]).toEqual({hostname: 'example.com'});
    expect(hydrated.server[SERVER_TYPES.SAUCE]).toEqual({dataCenter: 'us-west-1'});
  });
});
