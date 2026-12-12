import type {ServerType, SessionFileVersion} from '../constants/session-builder.js';
import type {CapabilityEntry} from './capabilities.js';

/** Server settings of a session, keyed by server type. The field names depend on the server type. */
export type SessionServer = Partial<Record<ServerType, Record<string, unknown>>>;

/** An environment variable entry stored in session files or saved sessions. */
export interface EnvVar {
  id?: string;
  name: string;
  value: string;
  isSecret: boolean;
}

/** The contents of a session file. */
export interface SessionFile {
  version: SessionFileVersion;
  name: string;
  server: SessionServer;
  caps: CapabilityEntry[];
  envVars?: EnvVar[];
}

/** A session stored in the app settings. */
export interface SavedSession {
  uuid: string;
  date: number;
  name: string;
  serverType: ServerType;
  server: SessionServer;
  caps: CapabilityEntry[];
  envVars?: EnvVar[];
}

/** The parts of the server URL that are used for code generation */
export interface ServerUrlParts {
  protocol: string;
  host: string;
  port: string | number;
  path: string;
}

/** Capabilities of a session */
export type SessionCapabilities = Record<string, unknown>;
