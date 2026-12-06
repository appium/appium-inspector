import {describe, expect, it} from 'vitest';

import {SERVER_TYPES, SESSION_BUILDER_TABS} from '../../../app/common/renderer/constants/session-builder.js';
import builderReducer, {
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

describe('SessionBuilder slice reducer', function () {
  it('returns the expected initial state', function () {
    const state = builderReducer(undefined, {type: '@@INIT'});
    expect(state.tabKey).toBe(SESSION_BUILDER_TABS.CAPS_BUILDER);
    expect(state.serverType).toBe(SERVER_TYPES.REMOTE);
    expect(state.server[SERVER_TYPES.SAUCE]).toEqual({dataCenter: 'us-west-1'});
    expect(state.caps).toHaveLength(1);
    expect(state.caps[0]).toMatchObject({type: 'text', enabled: true});
    expect(state.isCapsDirty).toBe(true);
    expect(state.addVendorPrefixes).toBe(true);
  });

  it('uses slice-prefixed action types and handles session lifecycle transitions', function () {
    expect(newSessionRequested.type).toBe('builder/newSessionRequested');
    let state = builderReducer(undefined, newSessionRequested());
    expect(state.newSessionRequested).toBe(true);

    state = builderReducer(state, newSessionLoading());
    expect(state.newSessionLoading).toBe(true);
    expect('newSessionRequested' in state).toBe(false);

    state = builderReducer(state, newSessionDone());
    expect('newSessionLoading' in state).toBe(false);
  });

  it('adds, updates, and removes capabilities immutably', function () {
    const initial = builderReducer(undefined, {type: '@@INIT'});
    const firstId = initial.caps[0].id;

    let state = builderReducer(initial, setCapabilityParam({id: firstId, name: 'name', value: 'platformName'}));
    state = builderReducer(state, setCapabilityParam({id: firstId, name: 'value', value: 'Android'}));
    expect(state.caps[0]).toMatchObject({id: firstId, name: 'platformName', value: 'Android'});
    expect(initial.caps[0].name).toBeUndefined();

    state = builderReducer(state, addCapability());
    expect(state.caps).toHaveLength(2);

    const addedId = state.caps[1].id;
    state = builderReducer(state, removeCapability(addedId));
    expect(state.caps).toHaveLength(1);
    expect(state.caps[0].id).toBe(firstId);
    expect(state.isCapsDirty).toBe(true);
  });

  it('sets caps and server, clears isCapsDirty, and registers non-remote providers', function () {
    let state = builderReducer(undefined, {type: '@@INIT'});
    state = builderReducer(
      state,
      setCapsAndServer({
        server: {sauce: {username: 'alice', dataCenter: 'eu-central-1'}},
        serverType: SERVER_TYPES.SAUCE,
        caps: [{type: 'text', name: 'platformName', value: 'iOS'}],
        uuid: 'uuid-1',
        name: 'My Session',
      }),
    );

    expect(state.serverType).toBe(SERVER_TYPES.SAUCE);
    expect(state.server.sauce).toEqual({username: 'alice', dataCenter: 'eu-central-1'});
    expect(state.caps[0]).toMatchObject({type: 'text', name: 'platformName', value: 'iOS', enabled: true});
    expect(state.caps[0].id).toBeTruthy();
    expect(state.capsUUID).toBe('uuid-1');
    expect(state.capsName).toBe('My Session');
    expect(state.visibleProviders).toContain(SERVER_TYPES.SAUCE);
    expect('isCapsDirty' in state).toBe(false);
  });

  it('handles capability templates, raw JSON editor, and name editor transitions', function () {
    let state = builderReducer(undefined, {type: '@@INIT'});
    const capId = state.caps[0].id;
    state = builderReducer(state, setCapabilityParam({id: capId, name: 'name', value: 'platformName'}));
    state = builderReducer(state, setCapabilityParam({id: capId, name: 'value', value: 'Android'}));

    state = builderReducer(state, enableDesiredCapsEditor());
    expect(state.isEditingDesiredCaps).toBe(true);
    expect(JSON.parse(state.rawDesiredCaps)).toEqual({platformName: 'Android'});
    expect(state.isValidCapsJson).toBe(true);
    expect(state.isValidatingCapsJson).toBe(false);

    state = builderReducer(state, showDesiredCapsJsonError('Unexpected token'));
    expect(state.isValidCapsJson).toBe(false);
    expect(state.isValidatingCapsJson).toBe(true);
    expect(state.invalidCapsJsonReason).toBe('Unexpected token');

    state = builderReducer(
      state,
      setRawDesiredCaps({rawDesiredCaps: '{}', isValidCapsJson: true, invalidCapsJsonReason: undefined}),
    );
    expect(state.rawDesiredCaps).toBe('{}');
    expect(state.isValidCapsJson).toBe(true);

    const templateCaps = [{id: 't1', type: 'text', enabled: true, name: 'platformName', value: 'iOS'}];
    state = builderReducer(state, loadCapabilityTemplate(templateCaps));
    expect(state.caps).toEqual(templateCaps);
    expect(state.isEditingDesiredCaps).toBe(false);
    expect(state.rawDesiredCaps).toBeNull();
    expect(state.invalidCapsJsonReason).toBeNull();

    state = builderReducer(state, enableDesiredCapsEditor());
    state = builderReducer(state, saveRawDesiredCaps([{id: 'r1', type: 'text', enabled: true, name: 'a', value: 'b'}]));
    expect(state.isEditingDesiredCaps).toBe(false);
    expect(state.caps).toHaveLength(1);

    state = builderReducer(state, enableDesiredCapsEditor());
    state = builderReducer(state, abortDesiredCapsEditor());
    expect(state.isEditingDesiredCaps).toBe(false);
    expect(state.rawDesiredCaps).toBeNull();

    state = builderReducer(state, saveDesiredCapsName('Saved Name'));
    state = builderReducer(state, enableDesiredCapsNameEditor());
    expect(state.isEditingDesiredCapsName).toBe(true);
    expect(state.desiredCapsName).toBe('Saved Name');

    state = builderReducer(state, setDesiredCapsName('Edited Name'));
    expect(state.desiredCapsName).toBe('Edited Name');

    state = builderReducer(state, setCapabilityNameError());
    expect(state.isDuplicateCapsName).toBe(true);

    state = builderReducer(state, abortDesiredCapsNameEditor());
    expect(state.isEditingDesiredCapsName).toBe(false);
    expect(state.isDuplicateCapsName).toBe(false);
    expect(state.desiredCapsName).toBeNull();
  });

  it('handles saved sessions, modals, providers, tabs, and upload states', function () {
    let state = builderReducer(undefined, saveAsModalRequested());
    expect(state.showSaveAsModal).toBe(true);

    state = builderReducer(state, setSaveAsText('Draft'));
    expect(state.saveAsText).toBe('Draft');

    state = builderReducer(state, saveSessionRequested());
    expect(state.saveSessionRequested).toBe(true);
    expect('showSaveAsModal' in state).toBe(false);

    state = builderReducer(state, saveSessionDone());
    expect('saveSessionRequested' in state).toBe(false);
    expect('saveAsText' in state).toBe(false);

    state = builderReducer(state, saveAsModalRequested());
    state = builderReducer(state, setSaveAsText('Other'));
    state = builderReducer(state, setCapabilityNameError());
    state = builderReducer(state, hideSaveAsModalRequested());
    expect(state.isDuplicateCapsName).toBe(false);
    expect('saveAsText' in state).toBe(false);
    expect('showSaveAsModal' in state).toBe(false);

    state = builderReducer(state, getSavedSessionsRequested());
    expect(state.getSavedSessionsRequested).toBe(true);
    state = builderReducer(state, getSavedSessionsDone([{uuid: '1', name: 'S1'}]));
    expect(state.savedSessions).toEqual([{uuid: '1', name: 'S1'}]);
    expect('getSavedSessionsRequested' in state).toBe(false);

    state = builderReducer(state, deleteSavedSessionRequested());
    expect(state.deletingSession).toBe(true);
    state = builderReducer(state, deleteSavedSessionDone());
    expect(state.deletingSession).toBe(false);
    expect(state.capsUUID).toBeNull();
    expect(state.capsName).toBeNull();

    state = builderReducer(state, switchedTabs(SESSION_BUILDER_TABS.SAVED_CAPS));
    expect(state.tabKey).toBe(SESSION_BUILDER_TABS.SAVED_CAPS);

    state = builderReducer(state, isAddingCloudProvider(true));
    expect(state.isAddingCloudProvider).toBe(true);

    state = builderReducer(state, setProviders([SERVER_TYPES.BROWSERSTACK]));
    expect(state.visibleProviders).toEqual([SERVER_TYPES.BROWSERSTACK]);

    state = builderReducer(state, setAddVendorPrefixes(false));
    expect(state.addVendorPrefixes).toBe(false);

    state = builderReducer(state, sessionUploadRequested());
    expect(state.isUploadingSessionFiles).toBe(true);
    state = builderReducer(state, sessionUploadDone());
    expect(state.isUploadingSessionFiles).toBe(false);
  });

  it('merges server params, replaces server on URL state, and applies file state', function () {
    let state = builderReducer(undefined, changeServerType(SERVER_TYPES.SAUCE));
    state = builderReducer(
      state,
      setServerParam({serverType: SERVER_TYPES.SAUCE, name: 'username', value: 'secret-user'}),
    );
    state = builderReducer(
      state,
      setServer({server: {sauce: {accessKey: 'secret-key'}}, serverType: SERVER_TYPES.SAUCE}),
    );
    expect(state.server.sauce).toEqual({
      dataCenter: 'us-west-1',
      username: 'secret-user',
      accessKey: 'secret-key',
    });

    state = builderReducer(state, getSessionsRequested());
    expect(state.gettingSessions).toBe(true);
    state = builderReducer(state, getSessionsDone([{id: 's-1'}]));
    expect(state.gettingSessions).toBe(false);
    expect(state.runningAppiumSessions).toEqual([{id: 's-1'}]);

    state = builderReducer(
      state,
      setStateFromUrl({
        attachSessId: 'existing-1',
        serverType: SERVER_TYPES.REMOTE,
        server: {remote: {hostname: 'grid.example'}},
      }),
    );
    expect(state.serverType).toBe(SERVER_TYPES.REMOTE);
    expect(state.server.remote).toEqual({hostname: 'grid.example'});
    expect(state.server.sauce).toEqual({dataCenter: 'us-west-1'});
    expect(state.attachSessId).toBe('existing-1');

    state = builderReducer(state, getSessionsDone(undefined));
    expect(state.attachSessId).toBeNull();
    expect(state.runningAppiumSessions).toEqual([]);

    state = builderReducer(
      state,
      setStateFromFile({
        caps: [{type: 'text', name: 'platformName', value: 'Android'}],
        server: {remote: {hostname: 'file.example'}},
        serverType: SERVER_TYPES.REMOTE,
        visibleProviders: [SERVER_TYPES.HEADSPIN],
      }),
    );
    expect(state.capsName).toBeNull();
    expect(state.server.remote).toEqual({hostname: 'file.example'});
    expect(state.visibleProviders).toContain(SERVER_TYPES.HEADSPIN);
  });
});
