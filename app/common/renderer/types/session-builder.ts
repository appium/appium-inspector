import type {ServerType, SessionBuilderTab} from '../constants/session-builder.js';
import type {RunningSession} from '../utils/attaching-to-session.js';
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
