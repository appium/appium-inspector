import type {EnvVar} from '../types/session.js';
import {isEqual, isPlainObject, omit} from './common.js';
import {getRandomId} from './other.js';

export type {EnvVar};

// Matches `${VAR_NAME}` placeholders without nested braces
const ENV_VAR_PATTERN = /\$\{([^{}]+)\}/g;
const APPIUM_PREFIX = 'appium:';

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

export interface InterpolateOptions {
  includeSecrets?: boolean;
}

interface EffectiveEnvVar {
  value: string;
  isSecret: boolean;
}

interface SecretMasker {
  valueToPlaceholder: Map<string, string>;
  secretByName: Map<string, string>;
  allEnvMap: Map<string, string>;
  nonSecretEnvMap: Map<string, string>;
}

/**
 * Normalizes raw environment variable entries into a consistent array shape
 * with unique ids and explicit string/boolean fields.
 */
export function normalizeEnvVars(envVars: unknown = []): NormalizedEnvVar[] {
  if (!Array.isArray(envVars)) {
    return [];
  }
  return envVars
    .filter((envVar): envVar is Record<string, unknown> => isPlainObject(envVar))
    .map((envVar) => ({
      id: typeof envVar.id === 'string' && envVar.id.length > 0 ? envVar.id : getRandomId(),
      name: typeof envVar.name === 'string' ? envVar.name : '',
      value: stringifyEnvVarValue(envVar.value),
      isSecret: typeof envVar.isSecret === 'boolean' ? envVar.isSecret : true,
    }));
}

/**
 * Builds a lookup map of trimmed variable names to their non-empty string values.
 * Empty values are skipped so placeholders (e.g. cleared secrets from imported
 * `.appiumsession` files) stay visible instead of silently resolving to `""`.
 * Using a Map avoids prototype property collisions (e.g. `toString`, `__proto__`).
 */
export function buildEnvVarMap(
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
 * Replaces `${VAR_NAME}` placeholders in a single string using a pre-built Map.
 * Unmatched placeholders are kept verbatim, and substituted values are not re-evaluated.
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
 * Recursively interpolates `${VAR_NAME}` placeholders across a capabilities object
 * without mutating the input object.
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
  return interpolateValue(caps, envMap) as T;
}

/**
 * Returns the unique trimmed names of defined environment variables whose effective
 * value is empty (`""`) and that are referenced via `${VAR_NAME}` in `caps`.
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
  collectEmptyReferencedVars(caps, emptyVarNames, referenced);
  return [...referenced];
}

/**
 * Prepares environment variables for `.appiumsession` export.
 * Strips internal UI ids and clears values of secret variables so secrets are
 * never written to exported files while preserving their names as placeholders.
 */
export function prepareEnvVarsForExport(envVars: unknown = []): Omit<EnvVar, 'id'>[] {
  if (!Array.isArray(envVars)) {
    return [];
  }
  return envVars
    .filter((envVar): envVar is Record<string, unknown> => isPlainObject(envVar))
    .map((envVar) => {
      const cleaned = omit(envVar, 'id');
      const isSecret = typeof cleaned.isSecret === 'boolean' ? cleaned.isSecret : true;
      return {
        name: typeof cleaned.name === 'string' ? cleaned.name : '',
        value: isSecret ? '' : stringifyEnvVarValue(cleaned.value),
        isSecret,
      };
    });
}

/**
 * Returns the set of trimmed environment variable names that appear more than once.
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

/**
 * Recursively masks non-empty secret environment variable values in a response
 * or capability object without mutating the input.
 *
 * When `templateCaps` is provided, strings corresponding to a capability that
 * actually referenced `${SECRET}` placeholders have those secret occurrences
 * restored/masked. For all other strings (such as server-echoed capabilities
 * without placeholder context), only exact whole-string matches are masked so
 * short or common secret values (e.g. `DEVICE_ORDER=1`) cannot mangle unrelated
 * values like `platformVersion: "15.1"`.
 */
export function maskSecretValues<T>(
  value: T,
  envVars: readonly EnvVarInput[] = [],
  templateCaps?: Record<string, unknown>,
): T {
  const masker = buildSecretMasker(envVars);
  if (!masker) {
    return value;
  }
  return maskWithTemplate(value, templateCaps, masker) as T;
}

/**
 * Produces display-safe capabilities from the vendor-mutated `finalCaps`:
 * - Keeps every key added or updated by cloud vendors (e.g. `sauce:options.name`,
 *   `appium:uiautomator2ServerInstallTimeout`) while masking secret values safely.
 * - Preserves exact `${SECRET}` placeholders from `templateCaps` wherever `finalCaps`
 *   still matches `interpolatedBeforeVendor`.
 */
export function redactSessionCaps<T>(
  finalCaps: T,
  templateCaps: unknown,
  interpolatedBeforeVendor: unknown,
  envVars: readonly EnvVarInput[] = [],
): T {
  if (!isPlainObject(finalCaps)) {
    return finalCaps;
  }
  const masker = buildSecretMasker(envVars);
  return redactNode(finalCaps, templateCaps, interpolatedBeforeVendor, masker) as T;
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

function collectEffectiveEnvVars(envVars: readonly EnvVarInput[] = []): Map<string, EffectiveEnvVar> {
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
    effective.set(trimmedName, {value, isSecret});
  }
  return effective;
}

function interpolateValue(value: unknown, envMap: ReadonlyMap<string, string>): unknown {
  if (typeof value === 'string') {
    return interpolateEnvVarsInString(value, envMap);
  }
  if (Array.isArray(value)) {
    return value.map((item) => interpolateValue(item, envMap));
  }
  if (isPlainObject(value)) {
    const result: Record<string, unknown> = {};
    for (const [key, nestedValue] of Object.entries(value)) {
      result[key] = interpolateValue(nestedValue, envMap);
    }
    return result;
  }
  return value;
}

function collectEmptyReferencedVars(value: unknown, emptyVarNames: ReadonlySet<string>, referenced: Set<string>): void {
  if (typeof value === 'string') {
    for (const match of value.matchAll(ENV_VAR_PATTERN)) {
      const trimmedName = match[1].trim();
      if (emptyVarNames.has(trimmedName)) {
        referenced.add(trimmedName);
      }
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      collectEmptyReferencedVars(item, emptyVarNames, referenced);
    }
    return;
  }
  if (isPlainObject(value)) {
    for (const nestedValue of Object.values(value)) {
      collectEmptyReferencedVars(nestedValue, emptyVarNames, referenced);
    }
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildSecretMasker(envVars: readonly EnvVarInput[] = []): SecretMasker | null {
  const effectiveVars = collectEffectiveEnvVars(envVars);
  const valueToPlaceholder = new Map<string, string>();
  const secretByName = new Map<string, string>();
  const allEnvMap = new Map<string, string>();
  const nonSecretEnvMap = new Map<string, string>();

  for (const [name, {value, isSecret}] of effectiveVars) {
    if (value === '') {
      continue;
    }
    allEnvMap.set(name, value);
    if (isSecret) {
      secretByName.set(name, value);
      if (!valueToPlaceholder.has(value)) {
        valueToPlaceholder.set(value, `\${${name}}`);
      }
    } else {
      nonSecretEnvMap.set(name, value);
    }
  }

  if (secretByName.size === 0) {
    return null;
  }

  return {
    valueToPlaceholder,
    secretByName,
    allEnvMap,
    nonSecretEnvMap,
  };
}

function findMatchingTemplateValue(templateObj: Record<string, unknown>, key: string): unknown {
  if (Object.hasOwn(templateObj, key)) {
    return templateObj[key];
  }
  if (key.startsWith(APPIUM_PREFIX)) {
    const unprefixed = key.slice(APPIUM_PREFIX.length);
    if (Object.hasOwn(templateObj, unprefixed)) {
      return templateObj[unprefixed];
    }
  } else {
    const prefixed = `${APPIUM_PREFIX}${key}`;
    if (Object.hasOwn(templateObj, prefixed)) {
      return templateObj[prefixed];
    }
  }
  return undefined;
}

function maskStringWithTemplate(value: string, templateVal: unknown, masker: SecretMasker): string {
  if (typeof templateVal === 'string') {
    const referencedSecrets = new Map<string, string>();
    for (const match of templateVal.matchAll(ENV_VAR_PATTERN)) {
      const varName = match[1].trim();
      const secretVal = masker.secretByName.get(varName);
      if (secretVal !== undefined && !referencedSecrets.has(secretVal)) {
        referencedSecrets.set(secretVal, `\${${varName}}`);
      }
    }
    if (referencedSecrets.size > 0) {
      const expectedResolved = interpolateEnvVarsInString(templateVal, masker.allEnvMap);
      if (value === expectedResolved) {
        return interpolateEnvVarsInString(templateVal, masker.nonSecretEnvMap);
      }
      const pattern = [...referencedSecrets.keys()]
        .sort((a, b) => b.length - a.length)
        .map(escapeRegExp)
        .join('|');
      return value.replace(new RegExp(pattern, 'g'), (matched) => referencedSecrets.get(matched) ?? matched);
    }
  }
  return masker.valueToPlaceholder.get(value) ?? value;
}

function maskWithTemplate(value: unknown, templateNode: unknown, masker: SecretMasker | null): unknown {
  if (!masker) {
    return value;
  }
  if (typeof value === 'string') {
    return maskStringWithTemplate(value, templateNode, masker);
  }
  if (Array.isArray(value)) {
    const templateArr = Array.isArray(templateNode) ? templateNode : undefined;
    return value.map((item, idx) => maskWithTemplate(item, templateArr?.[idx], masker));
  }
  if (isPlainObject(value)) {
    const templateObj = isPlainObject(templateNode) ? templateNode : undefined;
    const result: Record<string, unknown> = {};
    for (const [key, nestedValue] of Object.entries(value)) {
      let nestedTemplate: unknown;
      if (templateObj) {
        nestedTemplate = findMatchingTemplateValue(templateObj, key);
        // Handle `{capabilities: {...}}` wrapper from `getAppiumSessionCapabilities`
        if (nestedTemplate === undefined && key === 'capabilities' && isPlainObject(nestedValue)) {
          nestedTemplate = templateObj;
        }
      }
      result[key] = maskWithTemplate(nestedValue, nestedTemplate, masker);
    }
    return result;
  }
  return value;
}

function redactNode(finalVal: unknown, templateVal: unknown, beforeVal: unknown, masker: SecretMasker | null): unknown {
  if (templateVal !== undefined && beforeVal !== undefined && isEqual(finalVal, beforeVal)) {
    return structuredClone(templateVal);
  }
  if (isPlainObject(finalVal) && isPlainObject(templateVal) && isPlainObject(beforeVal)) {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(finalVal)) {
      if (Object.hasOwn(templateVal, key) && Object.hasOwn(beforeVal, key)) {
        result[key] = redactNode(val, templateVal[key], beforeVal[key], masker);
      } else {
        result[key] = maskWithTemplate(val, undefined, masker);
      }
    }
    return result;
  }
  if (
    Array.isArray(finalVal) &&
    Array.isArray(templateVal) &&
    Array.isArray(beforeVal) &&
    finalVal.length === templateVal.length &&
    finalVal.length === beforeVal.length
  ) {
    return finalVal.map((item, idx) => redactNode(item, templateVal[idx], beforeVal[idx], masker));
  }
  return maskWithTemplate(finalVal, templateVal, masker);
}
