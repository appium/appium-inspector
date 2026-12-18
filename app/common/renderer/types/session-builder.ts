import type {ServerType, SessionBuilderTab} from '../constants/session-builder.js';
import type {RunningSession} from '../utils/attaching-to-session.js';
import type {UrlState} from '../utils/url-state.js';
import type {CapabilityEntry} from './capabilities.js';
import type {SavedSession, SessionFile, SessionServer} from './session.js';

/** The Redux state of the session builder. The optional fields are only present after their action. */
export interface SessionBuilderState {
  savedSessions: SavedSession[];
  tabKey: SessionBuilderTab;
  serverType: ServerType;
  visibleProviders: ServerType[];
  server: SessionServer;
  attachSessId: string | null;
  caps: CapabilityEntry[];
  /** Not set after loading a saved session */
  isCapsDirty?: boolean;
  isDuplicateCapsName: boolean;
  gettingSessions: boolean;
  runningAppiumSessions: RunningSession[];
  isEditingDesiredCapsName: boolean;
  isEditingDesiredCaps: boolean;
  isValidCapsJson: boolean;
  isValidatingCapsJson: boolean;
  isAddingCloudProvider: boolean;
  addVendorPrefixes: boolean;
  isUploadingSessionFiles: boolean;
  newSessionRequested?: boolean;
  newSessionLoading?: boolean;
  saveSessionRequested?: boolean;
  getSavedSessionsRequested?: boolean;
  deletingSession?: boolean;
  showSaveAsModal?: boolean;
  /** The name entered in the 'save as' modal */
  saveAsText?: string;
  /** The ID and name of the currently loaded saved session */
  capsUUID?: string | null;
  capsName?: string | null;
  /** The name being edited in the capability set name editor */
  desiredCapsName?: string | null;
  rawDesiredCaps?: string | null;
  invalidCapsJsonReason?: string | null;
}

/** A parsed session file, with the server type and providers that the session builder derives from it */
export interface ParsedSessionFile extends SessionFile {
  serverType: ServerType;
  visibleProviders: ServerType[];
}

/** Session builder actions, keyed by their type (`CHANGE_CAPABILITY` is not handled by the reducer) */
export interface SessionBuilderActions {
  NEW_SESSION_REQUESTED: object;
  NEW_SESSION_LOADING: object;
  NEW_SESSION_DONE: object;
  CHANGE_CAPABILITY: {key: string; value: unknown};
  SAVE_SESSION_REQUESTED: object;
  SAVE_SESSION_DONE: object;
  GET_SAVED_SESSIONS_REQUESTED: object;
  GET_SAVED_SESSIONS_DONE: {savedSessions: SavedSession[] | null};
  SET_CAPABILITY_PARAM: {id: string; name: string; value: unknown};
  ADD_CAPABILITY: object;
  REMOVE_CAPABILITY: {id: string};
  SWITCHED_TABS: {key: SessionBuilderTab};
  SET_CAPS_AND_SERVER: {
    server: SessionServer;
    serverType: ServerType;
    caps: CapabilityEntry[];
    uuid: string;
    name: string;
  };
  LOAD_CAPABILITY_TEMPLATE: {caps: CapabilityEntry[]};
  SAVE_AS_MODAL_REQUESTED: object;
  HIDE_SAVE_AS_MODAL_REQUESTED: object;
  SET_SAVE_AS_TEXT: {saveAsText: string};
  DELETE_SAVED_SESSION_REQUESTED: {uuid: string};
  DELETE_SAVED_SESSION_DONE: object;
  CHANGE_SERVER_TYPE: {serverType: ServerType};
  SET_SERVER_PARAM: {serverType: ServerType; name: string; value: unknown};
  SET_SERVER: {server: SessionServer; serverType: ServerType | null};
  GET_SESSIONS_REQUESTED: object;
  GET_SESSIONS_DONE: {sessions?: RunningSession[]};
  ENABLE_DESIRED_CAPS_NAME_EDITOR: object;
  ABORT_DESIRED_CAPS_NAME_EDITOR: object;
  SAVE_DESIRED_CAPS_NAME: {name: string};
  SET_DESIRED_CAPS_NAME: {desiredCapsName: string};
  ENABLE_DESIRED_CAPS_EDITOR: object;
  ABORT_DESIRED_CAPS_EDITOR: object;
  SAVE_RAW_DESIRED_CAPS: {caps: CapabilityEntry[]};
  SET_RAW_DESIRED_CAPS: {
    rawDesiredCaps: string;
    isValidCapsJson: boolean;
    invalidCapsJsonReason?: string;
  };
  SHOW_DESIRED_CAPS_JSON_ERROR: {message: string};
  IS_ADDING_CLOUD_PROVIDER: {isAddingProvider: boolean};
  SET_PROVIDERS: {providers: ServerType[] | null};
  SET_ADD_VENDOR_PREFIXES: {addVendorPrefixes: boolean};
  SET_CAPABILITY_NAME_ERROR: object;
  SET_STATE_FROM_URL: {state: UrlState};
  SET_STATE_FROM_FILE: {sessionJSON: ParsedSessionFile};
  SESSION_UPLOAD_REQUESTED: object;
  SESSION_UPLOAD_DONE: object;
}

export type SessionBuilderAction = {
  [T in keyof SessionBuilderActions]: {type: T} & SessionBuilderActions[T];
}[keyof SessionBuilderActions];
