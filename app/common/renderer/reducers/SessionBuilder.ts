import {createSlice} from '@reduxjs/toolkit';
import type {PayloadAction} from '@reduxjs/toolkit';

import {SERVER_TYPES, SESSION_BUILDER_TABS} from '../constants/session-builder.js';
import type {ServerType, SessionBuilderTab} from '../constants/session-builder.js';
import type {CapabilityEntry} from '../types/capabilities.js';
import type {ParsedSessionFile, SessionBuilderState} from '../types/session-builder.js';
import type {SavedSession, SessionServer} from '../types/session.js';
import type {RunningSession} from '../utils/attaching-to-session.js';
import {isPlainObject, omit} from '../utils/common.js';
import {getCapValue, getRandomId, withTextValue} from '../utils/other.js';
import type {UrlState} from '../utils/url-state.js';

const visibleProviders: ServerType[] = []; // Pull this from the VISIBLE_PROVIDERS setting

const server: SessionServer = {};
for (const serverType of Object.values(SERVER_TYPES)) {
  server[serverType] = serverType === SERVER_TYPES.SAUCE ? {dataCenter: 'us-west-1'} : {};
}

// Make sure there's always at least one cap
const INITIAL_STATE: SessionBuilderState = {
  savedSessions: [],
  tabKey: SESSION_BUILDER_TABS.CAPS_BUILDER,
  serverType: SERVER_TYPES.REMOTE,
  visibleProviders,
  server,
  attachSessId: null,

  // Make sure there's always at least one cap
  caps: [
    {
      id: getRandomId(),
      type: 'text',
      enabled: true,
    },
  ],

  isCapsDirty: true,
  isDuplicateCapsName: false,
  gettingSessions: false,
  runningAppiumSessions: [],
  isEditingDesiredCapsName: false,
  isEditingDesiredCaps: false,
  isValidCapsJson: true,
  isValidatingCapsJson: false,
  isAddingCloudProvider: false,
  addVendorPrefixes: true,
  isUploadingSessionFiles: false,
};

const sessionBuilderSlice = createSlice({
  name: 'builder',
  initialState: INITIAL_STATE,
  reducers: {
    newSessionRequested(state) {
      state.newSessionRequested = true;
    },

    newSessionLoading(state) {
      state.newSessionLoading = true;
      delete state.newSessionRequested;
    },

    newSessionDone(state) {
      delete state.newSessionLoading;
    },

    addCapability(state) {
      state.caps.push({id: getRandomId(), type: 'text', enabled: true});
    },

    removeCapability(state, action: PayloadAction<{id: string}>) {
      state.caps = state.caps.filter((cap) => cap.id !== action.payload.id);
      state.isCapsDirty = true;
    },

    setCapabilityParam(state, action: PayloadAction<{id: string; name: string; value: unknown}>) {
      const {id, name, value} = action.payload;
      state.isCapsDirty = true;
      const cap = state.caps.find((entry) => entry.id === id);
      if (cap) {
        (cap as Record<string, unknown>)[name] = value;
      }
    },

    setCapsAndServer(
      state,
      action: PayloadAction<{
        server: SessionServer;
        serverType: ServerType;
        caps: CapabilityEntry[];
        uuid?: string | null;
        name?: string | null;
      }>,
    ) {
      const {server: nextServer, serverType, caps, uuid, name} = action.payload;
      state.server = {...state.server, ...nextServer};
      state.serverType = serverType;
      state.caps = caps.map((cap) => ({
        id: getRandomId(),
        enabled: true,
        ...withTextValue(cap),
      }));
      state.capsUUID = uuid;
      state.capsName = name;
      if (serverType !== SERVER_TYPES.REMOTE && !state.visibleProviders.includes(serverType)) {
        state.visibleProviders.push(serverType);
      }
      delete state.isCapsDirty;
    },

    loadCapabilityTemplate(state, action: PayloadAction<{caps: CapabilityEntry[]}>) {
      state.caps = action.payload.caps;
      state.isCapsDirty = true;
      state.isEditingDesiredCaps = false;
      state.rawDesiredCaps = null;
      state.isValidCapsJson = true;
      state.isValidatingCapsJson = false;
      state.invalidCapsJsonReason = null;
    },

    saveSessionRequested(state) {
      state.saveSessionRequested = true;
      delete state.showSaveAsModal;
    },

    saveSessionDone(state) {
      state.isEditingDesiredCapsName = false;
      state.isDuplicateCapsName = false;
      delete state.saveSessionRequested;
      delete state.saveAsText;
    },

    getSavedSessionsRequested(state) {
      state.getSavedSessionsRequested = true;
    },

    getSavedSessionsDone(state, action: PayloadAction<{savedSessions: SavedSession[] | null}>) {
      state.savedSessions = action.payload.savedSessions || [];
      delete state.getSavedSessionsRequested;
    },

    deleteSavedSessionRequested(state) {
      state.deletingSession = true;
    },

    deleteSavedSessionDone(state) {
      state.deletingSession = false;
      state.capsUUID = null;
      state.capsName = null;
    },

    switchedTabs(state, action: PayloadAction<{key: SessionBuilderTab}>) {
      state.tabKey = action.payload.key;
    },

    saveAsModalRequested(state) {
      state.showSaveAsModal = true;
    },

    hideSaveAsModalRequested(state) {
      state.isDuplicateCapsName = false;
      delete state.saveAsText;
      delete state.showSaveAsModal;
    },

    setSaveAsText(state, action: PayloadAction<{saveAsText: string}>) {
      state.saveAsText = action.payload.saveAsText;
    },

    changeServerType(state, action: PayloadAction<{serverType: ServerType}>) {
      state.serverType = action.payload.serverType;
    },

    setServerParam(state, action: PayloadAction<{serverType: ServerType; name: string; value: unknown}>) {
      const {serverType, name, value} = action.payload;
      state.server[serverType] = {
        ...state.server[serverType],
        [name]: value,
      };
      state.isCapsDirty = true;
    },

    setServer(state, action: PayloadAction<{server: SessionServer; serverType: ServerType | null}>) {
      const {server: newServerState, serverType} = action.payload;
      for (const serverName of Object.keys(state.server) as ServerType[]) {
        state.server[serverName] = {
          ...state.server[serverName],
          ...newServerState[serverName],
        };
      }
      state.serverType = serverType || SERVER_TYPES.LOCAL;
    },

    getSessionsRequested(state) {
      state.gettingSessions = true;
    },

    getSessionsDone(state, action: PayloadAction<{sessions?: RunningSession[]}>) {
      const {sessions} = action.payload;
      state.gettingSessions = false;
      if (!sessions) {
        state.attachSessId = null;
      }
      state.runningAppiumSessions = sessions || [];
    },

    enableDesiredCapsNameEditor(state) {
      state.isEditingDesiredCapsName = true;
      state.desiredCapsName = state.capsName;
    },

    abortDesiredCapsNameEditor(state) {
      state.isEditingDesiredCapsName = false;
      state.isDuplicateCapsName = false;
      state.desiredCapsName = null;
    },

    saveDesiredCapsName(state, action: PayloadAction<{name: string | null | undefined}>) {
      state.capsName = action.payload.name;
    },

    setDesiredCapsName(state, action: PayloadAction<{desiredCapsName: string}>) {
      state.desiredCapsName = action.payload.desiredCapsName;
    },

    enableDesiredCapsEditor(state) {
      state.isEditingDesiredCaps = true;
      state.rawDesiredCaps = JSON.stringify(
        // Translate the caps definition to a proper capabilities JS Object
        state.caps.reduce(
          (result, obj) => ({
            ...result,
            [String(obj.name)]: getCapValue(obj),
          }),
          {},
        ),
        null,
        2,
      );
      state.isValidCapsJson = true;
      state.isValidatingCapsJson = false; // Don't start validating JSON until the user has attempted to save the JSON
    },

    abortDesiredCapsEditor(state) {
      state.isEditingDesiredCaps = false;
      state.rawDesiredCaps = null;
    },

    saveRawDesiredCaps(state, action: PayloadAction<{caps: CapabilityEntry[]}>) {
      state.isEditingDesiredCaps = false;
      state.caps = action.payload.caps;
      state.isCapsDirty = true;
    },

    showDesiredCapsJsonError(state, action: PayloadAction<{message: string}>) {
      state.invalidCapsJsonReason = action.payload.message;
      state.isValidCapsJson = false;
      state.isValidatingCapsJson = true;
    },

    setRawDesiredCaps(
      state,
      action: PayloadAction<{
        rawDesiredCaps: string;
        isValidCapsJson: boolean;
        invalidCapsJsonReason?: string;
      }>,
    ) {
      state.rawDesiredCaps = action.payload.rawDesiredCaps;
      state.isValidCapsJson = action.payload.isValidCapsJson;
      state.invalidCapsJsonReason = action.payload.invalidCapsJsonReason;
    },

    isAddingCloudProvider(state, action: PayloadAction<{isAddingProvider: boolean}>) {
      state.isAddingCloudProvider = action.payload.isAddingProvider;
    },

    setProviders(state, action: PayloadAction<{providers: ServerType[] | null}>) {
      state.visibleProviders = action.payload.providers || [];
    },

    setAddVendorPrefixes(state, action: PayloadAction<{addVendorPrefixes: boolean}>) {
      state.addVendorPrefixes = action.payload.addVendorPrefixes;
    },

    setStateFromUrl(state, action: PayloadAction<{state: UrlState}>) {
      const incomingState = action.payload.state;
      // The (sanitized) state from a link replaces the saved server state instead of merging into
      // it, so a session started from the link only uses the server the link itself describes and
      // never inherits saved cloud credentials
      return {
        ...state,
        ...omit(incomingState, ['server']),
        ...(incomingState.caps && {caps: incomingState.caps.map(withTextValue)}),
        server: mergeServerState(INITIAL_STATE.server, incomingState.server || {}),
        serverType: incomingState.serverType || INITIAL_STATE.serverType,
      };
    },

    setCapabilityNameError(state) {
      state.isDuplicateCapsName = true;
    },

    setStateFromFile(state, action: PayloadAction<{sessionJSON: ParsedSessionFile}>) {
      const {sessionJSON} = action.payload;
      // caps will always be defined as per parseSessionFileContents
      state.caps = sessionJSON.caps.map((cap) => ({
        id: getRandomId(),
        enabled: true,
        ...withTextValue(cap),
      }));
      // reset capsName since we now have an unnamed session
      state.capsName = null;
      state.server = {
        ...state.server,
        ...sessionJSON.server,
      };
      state.serverType = sessionJSON.serverType;
      state.visibleProviders = [...new Set([...state.visibleProviders, ...(sessionJSON.visibleProviders || [])])];
    },

    sessionUploadRequested(state) {
      state.isUploadingSessionFiles = true;
    },

    sessionUploadDone(state) {
      state.isUploadingSessionFiles = false;
    },
  },
});

export const {
  newSessionRequested,
  newSessionLoading,
  newSessionDone,
  addCapability,
  removeCapability,
  setCapabilityParam,
  setCapsAndServer,
  loadCapabilityTemplate,
  saveSessionRequested,
  saveSessionDone,
  getSavedSessionsRequested,
  getSavedSessionsDone,
  deleteSavedSessionRequested,
  deleteSavedSessionDone,
  switchedTabs,
  saveAsModalRequested,
  hideSaveAsModalRequested,
  setSaveAsText,
  changeServerType,
  setServerParam,
  setServer,
  getSessionsRequested,
  getSessionsDone,
  enableDesiredCapsNameEditor,
  abortDesiredCapsNameEditor,
  saveDesiredCapsName,
  setDesiredCapsName,
  enableDesiredCapsEditor,
  abortDesiredCapsEditor,
  saveRawDesiredCaps,
  showDesiredCapsJsonError,
  setRawDesiredCaps,
  isAddingCloudProvider,
  setProviders,
  setAddVendorPrefixes,
  setStateFromUrl,
  setCapabilityNameError,
  setStateFromFile,
  sessionUploadRequested,
  sessionUploadDone,
} = sessionBuilderSlice.actions;

export default sessionBuilderSlice.reducer;

// `server` is always exactly two levels deep (serverType -> flat scalar config), so merging
// each serverType's config one level deep is equivalent to a full recursive deep merge here.
function mergeServerState(currentServer: SessionServer, incomingServer: SessionServer) {
  const nextServer: SessionServer = {...currentServer};
  for (const [serverType, config] of Object.entries(incomingServer) as [ServerType, Record<string, unknown>][]) {
    nextServer[serverType] = isPlainObject(config) ? {...nextServer[serverType], ...config} : config;
  }
  return nextServer;
}
