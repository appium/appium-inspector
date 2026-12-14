import {
  ABORT_DESIRED_CAPS_EDITOR,
  ABORT_DESIRED_CAPS_NAME_EDITOR,
  ADD_CAPABILITY,
  ADD_ENV_VAR,
  CHANGE_SERVER_TYPE,
  DELETE_SAVED_SESSION_DONE,
  DELETE_SAVED_SESSION_REQUESTED,
  ENABLE_DESIRED_CAPS_EDITOR,
  ENABLE_DESIRED_CAPS_NAME_EDITOR,
  GET_SAVED_SESSIONS_DONE,
  GET_SAVED_SESSIONS_REQUESTED,
  GET_SESSIONS_DONE,
  GET_SESSIONS_REQUESTED,
  HIDE_SAVE_AS_MODAL_REQUESTED,
  IS_ADDING_CLOUD_PROVIDER,
  LOAD_CAPABILITY_TEMPLATE,
  NEW_SESSION_DONE,
  NEW_SESSION_LOADING,
  NEW_SESSION_REQUESTED,
  REMOVE_CAPABILITY,
  REMOVE_ENV_VAR,
  SAVE_AS_MODAL_REQUESTED,
  SAVE_DESIRED_CAPS_NAME,
  SAVE_RAW_DESIRED_CAPS,
  SAVE_SESSION_DONE,
  SAVE_SESSION_REQUESTED,
  SESSION_UPLOAD_DONE,
  SESSION_UPLOAD_REQUESTED,
  SET_ADD_VENDOR_PREFIXES,
  SET_CAPABILITY_NAME_ERROR,
  SET_CAPABILITY_PARAM,
  SET_CAPS_AND_SERVER,
  SET_DESIRED_CAPS_NAME,
  SET_ENV_VAR_PARAM,
  SET_PROVIDERS,
  SET_RAW_DESIRED_CAPS,
  SET_SAVE_AS_TEXT,
  SET_SERVER,
  SET_SERVER_PARAM,
  SET_STATE_FROM_FILE,
  SET_STATE_FROM_URL,
  SHOW_DESIRED_CAPS_JSON_ERROR,
  SWITCHED_TABS,
} from '../actions/SessionBuilder.js';
import {SERVER_TYPES, SESSION_BUILDER_TABS} from '../constants/session-builder.js';
import {isPlainObject, omit} from '../utils/common.js';
import {normalizeEnvVars} from '../utils/env-vars.js';
import {getRandomId} from '../utils/other.js';

const visibleProviders = []; // Pull this from the VISIBLE_PROVIDERS setting

const server = {};
for (const serverType of Object.values(SERVER_TYPES)) {
  server[serverType] = serverType === SERVER_TYPES.SAUCE ? {dataCenter: 'us-west-1'} : {};
}

// Make sure there's always at least one cap
const INITIAL_STATE = {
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
  envVars: [],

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

let nextState;

export default function builder(state = INITIAL_STATE, action) {
  switch (action.type) {
    case NEW_SESSION_REQUESTED:
      return {
        ...state,
        newSessionRequested: true,
      };

    case NEW_SESSION_LOADING:
      nextState = {
        ...state,
        newSessionLoading: true,
      };
      return omit(nextState, 'newSessionRequested');

    case NEW_SESSION_DONE:
      return omit(state, 'newSessionLoading');

    case ADD_CAPABILITY:
      return {
        ...state,
        caps: [...state.caps, {id: getRandomId(), type: 'text', enabled: true}],
      };

    case REMOVE_CAPABILITY:
      return {
        ...state,
        caps: state.caps.filter((cap) => cap.id !== action.id),
        isCapsDirty: true,
      };

    case SET_CAPABILITY_PARAM:
      return {
        ...state,
        isCapsDirty: true,
        caps: state.caps.map((cap) =>
          cap.id !== action.id
            ? cap
            : {
                ...cap,
                [action.name]: action.value,
              },
        ),
      };

    case ADD_ENV_VAR:
      return {
        ...state,
        isCapsDirty: true,
        envVars: [...state.envVars, {id: getRandomId(), name: '', value: '', isSecret: true}],
      };

    case REMOVE_ENV_VAR:
      return {
        ...state,
        envVars: state.envVars.filter((envVar) => envVar.id !== action.id),
        isCapsDirty: true,
      };

    case SET_ENV_VAR_PARAM:
      return {
        ...state,
        isCapsDirty: true,
        envVars: state.envVars.map((envVar) =>
          envVar.id !== action.id
            ? envVar
            : {
                ...envVar,
                [action.name]: action.value,
              },
        ),
      };

    case SET_CAPS_AND_SERVER:
      nextState = {
        ...state,
        server: {...state.server, ...action.server},
        serverType: action.serverType,
        caps: action.caps.map((cap) => ({
          id: getRandomId(),
          enabled: true,
          ...cap,
        })),
        ...(action.envVars !== undefined ? {envVars: normalizeEnvVars(action.envVars)} : {}),
        capsUUID: action.uuid,
        capsName: action.name,
        visibleProviders:
          action.serverType !== SERVER_TYPES.REMOTE
            ? [...new Set([...state.visibleProviders, action.serverType])]
            : state.visibleProviders,
      };
      return omit(nextState, 'isCapsDirty');

    case LOAD_CAPABILITY_TEMPLATE:
      return {
        ...state,
        caps: action.caps,
        isCapsDirty: true,
        isEditingDesiredCaps: false,
        rawDesiredCaps: null,
        isValidCapsJson: true,
        isValidatingCapsJson: false,
        invalidCapsJsonReason: null,
      };

    case SAVE_SESSION_REQUESTED:
      nextState = {
        ...state,
        saveSessionRequested: true,
      };
      return omit(nextState, 'showSaveAsModal');

    case SAVE_SESSION_DONE:
      nextState = {
        ...state,
        isEditingDesiredCapsName: false,
        isDuplicateCapsName: false,
      };
      return omit(nextState, ['saveSessionRequested', 'saveAsText']);

    case GET_SAVED_SESSIONS_REQUESTED:
      return {
        ...state,
        getSavedSessionsRequested: true,
      };

    case GET_SAVED_SESSIONS_DONE:
      nextState = {
        ...state,
        savedSessions: action.savedSessions || [],
      };
      return omit(nextState, 'getSavedSessionsRequested');

    case DELETE_SAVED_SESSION_REQUESTED:
      return {
        ...state,
        deletingSession: true,
      };

    case DELETE_SAVED_SESSION_DONE:
      return {
        ...state,
        deletingSession: false,
        capsUUID: null,
        capsName: null,
      };

    case SWITCHED_TABS:
      return {
        ...state,
        tabKey: action.key,
      };

    case SAVE_AS_MODAL_REQUESTED:
      return {
        ...state,
        showSaveAsModal: true,
      };

    case HIDE_SAVE_AS_MODAL_REQUESTED:
      nextState = {
        ...state,
        isDuplicateCapsName: false,
      };
      return omit(nextState, ['saveAsText', 'showSaveAsModal']);

    case SET_SAVE_AS_TEXT:
      return {
        ...state,
        saveAsText: action.saveAsText,
      };

    case CHANGE_SERVER_TYPE:
      return {
        ...state,
        serverType: action.serverType,
      };

    case SET_SERVER_PARAM:
      return {
        ...state,
        server: {
          ...state.server,
          [action.serverType]: {
            ...state.server[action.serverType],
            [action.name]: action.value,
          },
        },
        isCapsDirty: true,
      };

    case SET_SERVER:
      return {
        ...state,
        server: {
          ...(function extendCurrentServerStateWithNewServerState(currentServerState, newServerState) {
            // Copy current server state and extend it with new server state
            const nextServerState = structuredClone(currentServerState || {});

            // Extend each server (sauce, remote, kobiton, etc...)
            for (let serverName of Object.keys(nextServerState)) {
              nextServerState[serverName] = {
                ...(nextServerState[serverName] || {}),
                ...(newServerState[serverName] || {}),
              };
            }
            return nextServerState;
          })(state.server, action.server),
        },
        serverType: action.serverType || SERVER_TYPES.LOCAL,
      };

    case GET_SESSIONS_REQUESTED:
      return {
        ...state,
        gettingSessions: true,
      };

    case GET_SESSIONS_DONE: {
      return {
        ...state,
        gettingSessions: false,
        attachSessId: action.sessions ? state.attachSessId : null,
        runningAppiumSessions: action.sessions || [],
      };
    }

    case ENABLE_DESIRED_CAPS_NAME_EDITOR:
      return {
        ...state,
        isEditingDesiredCapsName: true,
        desiredCapsName: state.capsName,
      };

    case ABORT_DESIRED_CAPS_NAME_EDITOR:
      return {
        ...state,
        isEditingDesiredCapsName: false,
        isDuplicateCapsName: false,
        desiredCapsName: null,
      };

    case SAVE_DESIRED_CAPS_NAME:
      return {
        ...state,
        capsName: action.name,
      };

    case SET_DESIRED_CAPS_NAME:
      return {
        ...state,
        desiredCapsName: action.desiredCapsName,
      };

    case ENABLE_DESIRED_CAPS_EDITOR:
      return {
        ...state,
        isEditingDesiredCaps: true,
        rawDesiredCaps: JSON.stringify(
          // Translate the caps definition to a proper capabilities JS Object
          state.caps.reduce(
            (result, obj) => ({
              ...result,
              [obj.name]: obj.value,
            }),
            {},
          ),
          null,
          2,
        ),
        isValidCapsJson: true,
        isValidatingCapsJson: false, // Don't start validating JSON until the user has attempted to save the JSON
      };

    case ABORT_DESIRED_CAPS_EDITOR:
      return {
        ...state,
        isEditingDesiredCaps: false,
        rawDesiredCaps: null,
      };

    case SAVE_RAW_DESIRED_CAPS:
      return {
        ...state,
        isEditingDesiredCaps: false,
        caps: action.caps,
        isCapsDirty: true,
      };

    case SHOW_DESIRED_CAPS_JSON_ERROR:
      return {
        ...state,
        invalidCapsJsonReason: action.message,
        isValidCapsJson: false,
        isValidatingCapsJson: true,
      };

    case SET_RAW_DESIRED_CAPS:
      return {
        ...state,
        rawDesiredCaps: action.rawDesiredCaps,
        isValidCapsJson: action.isValidCapsJson,
        invalidCapsJsonReason: action.invalidCapsJsonReason,
      };

    case IS_ADDING_CLOUD_PROVIDER:
      return {
        ...state,
        isAddingCloudProvider: action.isAddingProvider,
      };

    case SET_PROVIDERS:
      return {
        ...state,
        visibleProviders: action.providers || [],
      };

    case SET_ADD_VENDOR_PREFIXES:
      return {
        ...state,
        addVendorPrefixes: action.addVendorPrefixes,
      };

    case SET_STATE_FROM_URL:
      // The (sanitized) state from a link replaces the saved server state instead of merging into
      // it, so a session started from the link only uses the server the link itself describes and
      // never inherits saved cloud credentials or session environment variables
      return {
        ...state,
        ...omit(action.state, ['server']),
        envVars: [],
        server: mergeServerState(INITIAL_STATE.server, action.state.server || {}),
        serverType: action.state.serverType || INITIAL_STATE.serverType,
      };

    case SET_CAPABILITY_NAME_ERROR:
      return {
        ...state,
        isDuplicateCapsName: true,
      };

    case SET_STATE_FROM_FILE:
      return {
        ...state,
        // caps will always be defined as per parseSessionFileContents
        caps: action.sessionJSON.caps.map((cap) => ({
          id: getRandomId(),
          enabled: true,
          ...cap,
        })),
        envVars: normalizeEnvVars(action.sessionJSON.envVars || [], {clearSecretValues: true}),
        // reset capsName since we now have an unnamed session
        capsName: null,
        server: {
          ...state.server,
          ...action.sessionJSON.server,
        },
        serverType: action.sessionJSON.serverType,
        visibleProviders: [...new Set([...state.visibleProviders, ...(action.sessionJSON.visibleProviders || [])])],
      };

    case SESSION_UPLOAD_REQUESTED:
      return {
        ...state,
        isUploadingSessionFiles: true,
      };

    case SESSION_UPLOAD_DONE:
      return {
        ...state,
        isUploadingSessionFiles: false,
      };

    default:
      return {...state};
  }
}

// `server` is always exactly two levels deep (serverType -> flat scalar config), so merging
// each serverType's config one level deep is equivalent to a full recursive deep merge here.
function mergeServerState(currentServer, incomingServer) {
  const nextServer = {...currentServer};
  for (const [serverType, config] of Object.entries(incomingServer)) {
    nextServer[serverType] = isPlainObject(config) ? {...(nextServer[serverType] || {}), ...config} : config;
  }
  return nextServer;
}
