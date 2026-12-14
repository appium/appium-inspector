import {
  CAPABILITY_TYPES,
  DEFAULT_SESSION_NAME,
  SAUCE_DATA_CENTERS,
  SERVER_ADVANCED_PARAMS,
  SERVER_TYPES,
  SESSION_FILE_VERSIONS,
} from '../constants/session-builder.js';
import type {SessionFile} from '../types/session.js';
import {isObjectValue, isPlainObject} from './common.js';
import {log} from './logger.js';

/**
 * Parses the session file contents in JSON, migrates them to the latest session file format,
 * and runs various validation checks for the JSON contents.
 *
 * @param sessionFileString session file contents
 * @returns session file in JSON format, or null if any validations failed
 */
export function parseSessionFileContents(sessionFileString: string): SessionFile | null {
  let sessionJSON: unknown;
  try {
    sessionJSON = JSON.parse(sessionFileString);
  } catch {
    return logParsingError('file is not valid JSON');
  }
  const updatedSessionJSON = migrateSessionJSON(sessionJSON);
  return validateSessionJSON(updatedSessionJSON);
}

/**
 * Validates the properties of a session file.
 *
 * @param sessionJSON session file contents in JSON
 * @returns validated JSON, or null if any validations failed
 */
export function validateSessionJSON(sessionJSON: Record<string, unknown> | null): SessionFile | null {
  if (
    !sessionJSON ||
    !isSessionNameValid(sessionJSON) ||
    !isSessionServerValid(sessionJSON) ||
    !areSessionCapsValid(sessionJSON) ||
    !areSessionEnvVarsValid(sessionJSON)
  ) {
    return null;
  }
  return sessionJSON as unknown as SessionFile;
}

/**
 * Migrates a session file to the latest version, if required.
 * The file may or may not be a fully valid session file.
 *
 * @param sessionJSON session file contents in JSON
 * @returns migrated JSON, or null if any validations failed
 */
export function migrateSessionJSON(sessionJSON: unknown): Record<string, unknown> | null {
  if (!isPlainObject(sessionJSON)) {
    return logParsingError('file is not a JSON object');
  }
  // First validate if the version field exists
  if (!('version' in sessionJSON)) {
    return logParsingError("'version' property is missing");
  }
  // If the file is already on the latest version, no need to migrate
  if (sessionJSON.version === SESSION_FILE_VERSIONS.LATEST) {
    return sessionJSON;
  }
  let updatedSessionJSON: Record<string, unknown> | null = structuredClone(sessionJSON);
  if (sessionJSON.version === SESSION_FILE_VERSIONS.V1) {
    updatedSessionJSON = migrateSessionJsonToV2(updatedSessionJSON as Record<string, unknown>);
  } else {
    return logParsingError(`unsupported 'version' value '${String(sessionJSON.version)}'`);
  }
  return updatedSessionJSON;
}

/**
 * Upgrades a session file from 1.0 to v2.
 * The file may or may not be a fully valid session file.
 *
 * @param sessionJSON session file JSON with version 1.0
 * @returns migrated JSON, or null if any validations failed
 */
function migrateSessionJsonToV2(sessionJSON: Record<string, unknown>): Record<string, unknown> | null {
  // Add name (placeholder)
  sessionJSON.name = DEFAULT_SESSION_NAME;
  // Bump version
  sessionJSON.version = SESSION_FILE_VERSIONS.V2;
  // Filter server to only the value that matches serverType (plus advanced),
  // creating it if it does not exist
  if (!('serverType' in sessionJSON)) {
    return logParsingError("'serverType' property is missing");
  }
  const serverType = String(sessionJSON.serverType);
  const oldServer = isPlainObject(sessionJSON.server) ? sessionJSON.server : undefined;
  const serverTypeValue = oldServer?.[serverType] ?? {};
  const advancedValue = oldServer?.[SERVER_TYPES.ADVANCED] ?? {};
  sessionJSON.server = {
    [serverType]: serverTypeValue,
    [SERVER_TYPES.ADVANCED]: advancedValue,
  };
  // Remove serverType and visibleProviders if they exist
  delete sessionJSON.serverType;
  delete sessionJSON.visibleProviders;
  return sessionJSON;
}

/**
 * Checks if the caps field in the session file is valid.
 *
 * @param sessionJSON session file contents in JSON
 * @returns true if the caps field is valid, otherwise false
 */
export function areSessionCapsValid(sessionJSON: Record<string, unknown>): boolean {
  if (!('caps' in sessionJSON && Array.isArray(sessionJSON.caps))) {
    return logValidationError("'caps' property is missing or not an array");
  }
  for (const cap of sessionJSON.caps) {
    if (!isPlainObject(cap)) {
      return logValidationError(`capability '${JSON.stringify(cap)}' is not an object`);
    }
    for (const capProp of ['type', 'name', 'value']) {
      if (!(capProp in cap)) {
        return logValidationError(`capability '${JSON.stringify(cap)}' must have the '${capProp}' property`);
      }
    }
    if (!isObjectValue(CAPABILITY_TYPES, cap.type)) {
      return logValidationError(`'${String(cap.type)}' is not a valid capability type`);
    }
  }
  return true;
}

/**
 * Checks if the optional envVars field in the session file is valid.
 *
 * @param sessionJSON session file contents in JSON
 * @returns true if envVars is absent or valid, otherwise false
 */
export function areSessionEnvVarsValid(sessionJSON: Record<string, unknown>): boolean {
  if (!('envVars' in sessionJSON)) {
    return true;
  }
  if (!Array.isArray(sessionJSON.envVars)) {
    return logValidationError("'envVars' property is not an array");
  }
  for (const [index, envVar] of sessionJSON.envVars.entries()) {
    if (!isPlainObject(envVar)) {
      return logValidationError(`environment variable at index ${index} is not an object`);
    }
    const label =
      typeof envVar.name === 'string' && envVar.name.trim().length > 0
        ? `'${envVar.name}' (index ${index})`
        : `at index ${index}`;
    for (const prop of ['name', 'value']) {
      if (!(prop in envVar) || typeof envVar[prop] !== 'string') {
        return logValidationError(`environment variable ${label} must have string '${prop}'`);
      }
    }
    if ('isSecret' in envVar && typeof envVar.isSecret !== 'boolean') {
      return logValidationError(`environment variable ${label} 'isSecret' property is not a boolean`);
    }
  }
  return true;
}

/**
 * Checks if the name field in the session file is valid.
 *
 * @param sessionJSON session file contents in JSON
 * @returns true if the name field is valid, otherwise false
 */
function isSessionNameValid(sessionJSON: Record<string, unknown>): boolean {
  if (!('name' in sessionJSON && typeof sessionJSON.name === 'string')) {
    return logValidationError("'name' property is missing or not a string");
  }
  if (sessionJSON.name.trim().length === 0) {
    return logValidationError("'name' property is empty or only whitespace");
  }
  return true;
}

/**
 * Checks if the server field in the session file is valid.
 *
 * @param sessionJSON session file contents in JSON
 * @returns true if the server field is valid, otherwise false
 */
function isSessionServerValid(sessionJSON: Record<string, unknown>): boolean {
  const {server} = sessionJSON;
  if (!isPlainObject(server)) {
    return logValidationError("'server' property is missing or not an object");
  }
  const serverKeys = Object.keys(server);
  const {advanced} = server;
  if (serverKeys.length !== 2 || !serverKeys.includes(SERVER_TYPES.ADVANCED) || !isPlainObject(advanced)) {
    return logValidationError(
      "'server' property must have exactly two properties, " +
        "and one of them must be 'advanced', whose value must be an object",
    );
  }

  for (const key of serverKeys) {
    if (!isObjectValue(SERVER_TYPES, key)) {
      return logValidationError(`unsupported server type '${key}'`);
    }
    if (key !== SERVER_TYPES.ADVANCED) {
      const serverConfig = server[key];
      if (!isPlainObject(serverConfig)) {
        return logValidationError(`'${key}' server property must be an object`);
      }
      // The data center becomes part of the hostname the Sauce Labs credentials are sent to,
      // so a file may only use one of the data centers the server tab offers
      if (key === SERVER_TYPES.SAUCE && 'dataCenter' in serverConfig) {
        const {dataCenter} = serverConfig;
        if (!SAUCE_DATA_CENTERS.some(({value}) => value === dataCenter)) {
          return logValidationError(`unsupported Sauce Labs data center '${String(dataCenter)}'`);
        }
      }
      continue;
    }
    for (const [advKey, advValue] of Object.entries(advanced)) {
      if (!isObjectValue(SERVER_ADVANCED_PARAMS, advKey)) {
        return logValidationError(`unsupported advanced server property '${advKey}'`);
      }
      if (
        (advKey === SERVER_ADVANCED_PARAMS.ALLOW_UNAUTHORIZED || advKey === SERVER_ADVANCED_PARAMS.USE_PROXY) &&
        typeof advValue !== 'boolean'
      ) {
        return logValidationError(`'${advKey}' property is not a boolean`);
      }
      if (advKey === SERVER_ADVANCED_PARAMS.PROXY && typeof advValue !== 'string') {
        return logValidationError(`'${SERVER_ADVANCED_PARAMS.PROXY}' property is not a string`);
      }
    }
  }
  return true;
}

function logParsingError(text: string): null {
  log.error(`Error parsing session file: ${text}`);
  return null;
}

function logValidationError(text: string): false {
  log.error(`Error validating session file: ${text}`);
  return false;
}
