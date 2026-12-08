import {SERVER_TYPES} from '../constants/session-builder.js';
import type {ServerType} from '../constants/session-builder.js';
import type {CapabilityEntry} from '../types/capabilities.js';
import type {SessionServer} from '../types/session.js';
import {isPlainObject} from './common.js';
import {areSessionCapsValid} from './sessionfile-parsing.js';

// Server types a link may select, and the fields it may set on each server slice. Cloud-vendor
// slices are excluded: a vendor falls back to credentials from environment variables, so a link
// that selected a vendor and chose its host could send those credentials to a server of its own.
const URL_SERVER_TYPES: ServerType[] = [SERVER_TYPES.LOCAL, SERVER_TYPES.REMOTE];
const URL_SERVER_FIELDS = {
  [SERVER_TYPES.LOCAL]: {hostname: 'string', port: ['string', 'number'], path: 'string', ssl: 'boolean'},
  [SERVER_TYPES.REMOTE]: {hostname: 'string', port: ['string', 'number'], path: 'string', ssl: 'boolean'},
  [SERVER_TYPES.ADVANCED]: {allowUnauthorized: 'boolean', useProxy: 'boolean', proxy: 'string'},
} satisfies Partial<Record<ServerType, Record<string, string | string[]>>>;

// Own properties only, so names like `constructor` are not treated as server types
const hasUrlServerFields = (serverType: string): serverType is keyof typeof URL_SERVER_FIELDS =>
  Object.hasOwn(URL_SERVER_FIELDS, serverType);

const isUrlServerType = (value: unknown): value is ServerType => (URL_SERVER_TYPES as unknown[]).includes(value);

const hasFieldType = (fields: Record<string, string | string[]>, field: string, value: unknown) =>
  [fields[field]].flat().includes(typeof value);

/** The parts of the session builder state a link may set. */
export interface UrlState {
  caps?: CapabilityEntry[];
  attachSessId?: string;
  serverType?: ServerType;
  server?: SessionServer;
}

/**
 * Reduce session builder state supplied through the `?state=` query parameter to the parts a
 * link may set: capabilities, a session id to attach to, and a local or remote server with its
 * advanced options. The result replaces the saved server state (see SET_STATE_FROM_URL), so a
 * session started from a link never uses saved cloud credentials.
 *
 * @param state parsed `state` query parameter
 * @returns the allowed state, and the paths of everything that was removed
 */
export function sanitizeUrlState(state: unknown): {state: UrlState; dropped: string[]} {
  const allowed: UrlState = {};
  const dropped: string[] = [];
  if (!isPlainObject(state)) {
    return {state: allowed, dropped: ['(state is not an object)']};
  }

  for (const [key, value] of Object.entries(state)) {
    if (key === 'caps' && areSessionCapsValid({caps: value})) {
      allowed.caps = value as CapabilityEntry[]; // validated above
    } else if (key === 'attachSessId' && typeof value === 'string') {
      allowed.attachSessId = value;
    } else if (key === 'serverType' && isUrlServerType(value)) {
      allowed.serverType = value;
    } else if (key === 'server' && isPlainObject(value)) {
      for (const [serverType, config] of Object.entries(value)) {
        if (!hasUrlServerFields(serverType) || !isPlainObject(config)) {
          dropped.push(`server.${serverType}`);
          continue;
        }
        const fields: Record<string, string | string[]> = URL_SERVER_FIELDS[serverType];
        for (const [field, fieldValue] of Object.entries(config)) {
          if (Object.hasOwn(fields, field) && hasFieldType(fields, field, fieldValue)) {
            const server = (allowed.server ??= {});
            (server[serverType] ??= {})[field] = fieldValue;
          } else {
            dropped.push(`server.${serverType}.${field}`);
          }
        }
      }
    } else {
      dropped.push(key);
    }
  }

  return {state: allowed, dropped};
}
