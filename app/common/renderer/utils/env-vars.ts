import type {EnvVar} from '../types/session.js';
import {isPlainObject, omit} from './common.js';
import {getRandomId} from './other.js';

/** Matches `${VAR_NAME}` placeholders without nested braces. */
export const ENV_VAR_PATTERN = /\$\{([^{}]+)\}/g;

/** A normalized environment variable entry in the Session Builder state, always having a UI id. */
export interface NormalizedEnvVar extends EnvVar {
  id: string;
}

/** Loose input shape accepted by runtime helpers that validate/normalize raw entries. */
export interface EnvVarInput {
  id?: unknown;
  name?: unknown;
  value?: unknown;
  isSecret?: unknown;
}

/**
 * Options controlling capability placeholder interpolation.
 */
export interface InterpolateOptions {
  /**
   * When `true` (default), both secret and non-secret variable placeholders are substituted
   * with their resolved values. When `false`, secret `${VAR_NAME}` placeholders are left
   * intact while non-secret variables are still substituted (used for display-safe templates).
   */
  includeSecrets?: boolean;
}

/** Options controlling environment variable normalization. */
export interface NormalizeEnvVarsOptions {
  /**
   * When `true`, clears `value` to `""` on every secret entry (`isSecret !== false`).
   * Used when importing or opening external `.appiumsession` files so untrusted files
   * cannot smuggle hidden capability values behind masked secret fields.
   */
  clearSecretValues?: boolean;
}

/** Resolved effective value and secret flag for a single environment variable name. */
interface EffectiveEnvVar {
  value: string;
  isSecret: boolean;
}

/**
 * Normalizes raw environment variable entries into a consistent array shape with unique UI ids
 * and explicit string/boolean fields. Entries with empty or whitespace-only names are dropped.
 *
 * @param envVars raw environment variable entries (e.g. from settings, session files, or UI state)
 * @param options normalization options (`clearSecretValues` clears values of secret entries)
 * @returns normalized environment variable entries with non-empty names
 */
export function normalizeEnvVars(
  envVars: unknown = [],
  {clearSecretValues = false}: NormalizeEnvVarsOptions = {},
): NormalizedEnvVar[] {
  if (!Array.isArray(envVars)) {
    return [];
  }
  return envVars
    .filter((envVar): envVar is Record<string, unknown> => isPlainObject(envVar))
    .filter((envVar) => typeof envVar.name === 'string' && envVar.name.trim().length > 0)
    .map((envVar) => {
      const isSecret = typeof envVar.isSecret === 'boolean' ? envVar.isSecret : true;
      return {
        id: typeof envVar.id === 'string' && envVar.id.length > 0 ? envVar.id : getRandomId(),
        name: envVar.name as string,
        value: clearSecretValues && isSecret ? '' : stringifyEnvVarValue(envVar.value),
        isSecret,
      };
    });
}

/**
 * Collects the effective value and secret flag for each trimmed variable name.
 * When duplicate names exist, the first non-empty value wins so a trailing blank row
 * (such as an added row or cleared secret entry) cannot silently blank out a defined value.
 *
 * @param envVars environment variable entries to resolve
 * @returns map from trimmed variable name to its effective value and secret flag
 */
export function collectEffectiveEnvVars(envVars: readonly EnvVarInput[] = []): Map<string, EffectiveEnvVar> {
  const effective = new Map<string, EffectiveEnvVar>();
  if (!Array.isArray(envVars)) {
    return effective;
  }
  for (const envVar of envVars) {
    if (!isPlainObject(envVar) || typeof envVar.name !== 'string') {
      continue;
    }
    const trimmedName = envVar.name.trim();
    if (!trimmedName) {
      continue;
    }
    const value = stringifyEnvVarValue(envVar.value);
    const isSecret = envVar.isSecret !== false;
    const existing = effective.get(trimmedName);
    if (!existing || (existing.value === '' && value !== '')) {
      effective.set(trimmedName, {value, isSecret});
    }
  }
  return effective;
}

/**
 * Builds a lookup map of trimmed variable names to their non-empty string values.
 * Empty values are skipped so placeholders (e.g. cleared secrets from imported
 * `.appiumsession` files) stay visible instead of silently resolving to `""`.
 * Using a `Map` avoids prototype property collisions (e.g. `toString`, `__proto__`).
 *
 * @param envVars environment variable entries
 * @param options interpolation options (`includeSecrets` controls whether secret values are included)
 * @returns map from trimmed variable name to non-empty string value
 */
function buildEnvVarMap(
  envVars: readonly EnvVarInput[] = [],
  {includeSecrets = true}: InterpolateOptions = {},
): Map<string, string> {
  const envMap = new Map<string, string>();
  const effectiveVars = collectEffectiveEnvVars(envVars);
  for (const [name, {value, isSecret}] of effectiveVars) {
    if (!includeSecrets && isSecret) {
      continue;
    }
    if (value === '') {
      continue;
    }
    envMap.set(name, value);
  }
  return envMap;
}

/**
 * Replaces `${VAR_NAME}` placeholders in a single string using a pre-built lookup map.
 * Unmatched placeholders are kept verbatim, and substituted values are not re-evaluated.
 *
 * @param value input string that may contain `${VAR_NAME}` placeholders
 * @param envMap lookup map from trimmed variable name to replacement value
 * @returns interpolated string
 */
export function interpolateEnvVarsInString(value: string, envMap: ReadonlyMap<string, string>): string {
  if (typeof value !== 'string' || envMap.size === 0) {
    return value;
  }
  return value.replace(ENV_VAR_PATTERN, (match, rawName: string) => {
    const trimmedName = rawName.trim();
    return envMap.has(trimmedName) ? (envMap.get(trimmedName) as string) : match;
  });
}

/**
 * Recursively transforms all string leaves inside plain objects and arrays without
 * mutating the input value. Non-string primitives and non-plain objects are returned as-is.
 *
 * @param value arbitrary capability or JSON-like value to traverse
 * @param mapper transformation applied to every string leaf
 * @returns cloned structure with mapped string leaves
 */
export function mapStringValues<T>(value: T, mapper: (str: string) => string): T {
  if (typeof value === 'string') {
    return mapper(value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => mapStringValues(item, mapper)) as T;
  }
  if (isPlainObject(value)) {
    const result: Record<string, unknown> = {};
    for (const [key, nestedValue] of Object.entries(value)) {
      result[key] = mapStringValues(nestedValue, mapper);
    }
    return result as T;
  }
  return value;
}

/**
 * Recursively interpolates `${VAR_NAME}` placeholders across a capabilities object
 * without mutating the input object.
 *
 * @param caps capabilities object (non-plain-object inputs are returned unchanged)
 * @param envVars environment variable entries
 * @param options interpolation options (`includeSecrets` defaults to `true`)
 * @returns new capabilities object with resolved string values
 */
export function interpolateCapabilities<T>(
  caps: T,
  envVars: readonly EnvVarInput[] = [],
  {includeSecrets = true}: InterpolateOptions = {},
): T {
  if (!isPlainObject(caps)) {
    return caps;
  }
  const envMap = buildEnvVarMap(envVars, {includeSecrets});
  return mapStringValues(caps, (str) => interpolateEnvVarsInString(str, envMap));
}

/**
 * Returns the unique trimmed names of defined environment variables whose effective
 * value is empty (`""`) and that are referenced via `${VAR_NAME}` in `caps`.
 *
 * @param caps raw capabilities object to inspect for `${VAR_NAME}` placeholders
 * @param envVars environment variable entries
 * @returns unique variable names in first-seen order
 */
export function findEmptyReferencedEnvVars(caps: unknown, envVars: readonly EnvVarInput[] = []): string[] {
  if (!isPlainObject(caps)) {
    return [];
  }
  const emptyVarNames = new Set<string>();
  for (const [name, {value}] of collectEffectiveEnvVars(envVars)) {
    if (value === '') {
      emptyVarNames.add(name);
    }
  }
  if (emptyVarNames.size === 0) {
    return [];
  }
  const referenced = new Set<string>();
  mapStringValues(caps, (str) => {
    for (const match of str.matchAll(ENV_VAR_PATTERN)) {
      const trimmedName = match[1].trim();
      if (emptyVarNames.has(trimmedName)) {
        referenced.add(trimmedName);
      }
    }
    return str;
  });
  return [...referenced];
}

/**
 * Prepares environment variables for `.appiumsession` export.
 * Drops blank-name rows, strips internal UI ids, and clears values of secret variables
 * so secrets are never written to exported files while preserving their names as placeholders.
 *
 * @param envVars environment variable entries to serialize
 * @returns sanitized environment variable entries without `id`
 */
export function prepareEnvVarsForExport(envVars: unknown = []): Omit<EnvVar, 'id'>[] {
  if (!Array.isArray(envVars)) {
    return [];
  }
  return envVars
    .filter((envVar): envVar is Record<string, unknown> => isPlainObject(envVar))
    .filter((envVar) => typeof envVar.name === 'string' && envVar.name.trim().length > 0)
    .map((envVar) => {
      const cleaned = omit(envVar, 'id');
      const isSecret = typeof cleaned.isSecret === 'boolean' ? cleaned.isSecret : true;
      return {
        name: cleaned.name as string,
        value: isSecret ? '' : stringifyEnvVarValue(cleaned.value),
        isSecret,
      };
    });
}

/**
 * Returns the set of trimmed environment variable names that appear more than once.
 *
 * @param envVars environment variable entries to check
 * @returns set of duplicated trimmed variable names
 */
export function findDuplicateEnvVarNames(envVars: readonly EnvVarInput[] = []): Set<string> {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  if (!Array.isArray(envVars)) {
    return duplicates;
  }
  for (const envVar of envVars) {
    if (!isPlainObject(envVar) || typeof envVar.name !== 'string') {
      continue;
    }
    const trimmedName = envVar.name.trim();
    if (!trimmedName) {
      continue;
    }
    if (seen.has(trimmedName)) {
      duplicates.add(trimmedName);
    } else {
      seen.add(trimmedName);
    }
  }
  return duplicates;
}

function stringifyEnvVarValue(value: unknown): string {
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
    return String(value);
  }
  return '';
}
