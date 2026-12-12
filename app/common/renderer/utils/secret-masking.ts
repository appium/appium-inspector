import {isEqual, isPlainObject} from './common.js';
import {
  collectEffectiveEnvVars,
  ENV_VAR_PATTERN,
  type EnvVarInput,
  interpolateEnvVarsInString,
  mapStringValues,
} from './env-vars.js';

const APPIUM_PREFIX = 'appium:';
const SHORT_SECRET_MAX_LENGTH = 2;

/**
 * Encapsulates secret environment variable lookup maps and provides consistent masking
 * for server capability responses, vendor-mutated capabilities, and free-text error messages.
 */
export class SecretMasker {
  private readonly valueToPlaceholder: Map<string, string>;
  private readonly secretByName: Map<string, string>;
  private readonly allEnvMap: Map<string, string>;
  private readonly nonSecretEnvMap: Map<string, string>;

  /**
   * @param envVars environment variable entries (first non-empty value wins for duplicate names)
   */
  constructor(envVars: readonly EnvVarInput[] = []) {
    const effectiveVars = collectEffectiveEnvVars(envVars);
    this.valueToPlaceholder = new Map();
    this.secretByName = new Map();
    this.allEnvMap = new Map();
    this.nonSecretEnvMap = new Map();

    for (const [name, {value, isSecret}] of effectiveVars) {
      if (value === '') {
        continue;
      }
      this.allEnvMap.set(name, value);
      if (isSecret) {
        this.secretByName.set(name, value);
        if (!this.valueToPlaceholder.has(value)) {
          this.valueToPlaceholder.set(value, `\${${name}}`);
        }
      } else {
        this.nonSecretEnvMap.set(name, value);
      }
    }
  }

  /** Returns `true` when at least one non-empty secret variable is configured. */
  get hasSecrets(): boolean {
    return this.secretByName.size > 0;
  }

  /**
   * Recursively masks non-empty secret values in a server response or capability object
   * without mutating the input.
   *
   * Strings corresponding to a field in `templateCaps` that referenced `${SECRET}` placeholders
   * (including across `appium:` prefix differences and the `{capabilities}` wrapper returned by
   * `getAppiumSessionCapabilities`) have those secret occurrences restored or masked. All other
   * strings only use exact whole-value matching so short/common secrets (e.g. `DEVICE_ORDER=1`)
   * cannot mangle unrelated values like `platformVersion: "15.1"`.
   *
   * @param value server response or capability structure to mask
   * @param templateCaps display-safe capability template containing original `${SECRET}` placeholders
   * @returns cloned value with secrets masked
   */
  mask<T>(value: T, templateCaps?: Record<string, unknown>): T {
    if (!this.hasSecrets) {
      return value;
    }
    return this.walkNode(value, templateCaps, undefined, true) as T;
  }

  /**
   * Produces display-safe capabilities from vendor-mutated `finalCaps`:
   * - Keeps every key added or updated by cloud vendors (e.g. `sauce:options.name`,
   *   `appium:uiautomator2ServerInstallTimeout`) while masking secret values safely.
   * - Preserves exact `${SECRET}` placeholders from `templateCaps` wherever `finalCaps`
   *   still matches `interpolatedBeforeVendor`.
   *
   * @param finalCaps capabilities object after vendor plugins have mutated it
   * @param templateCaps capabilities object with non-secrets interpolated and secret `${VAR}` placeholders kept
   * @param interpolatedBeforeVendor fully interpolated capabilities object captured before vendor mutation
   * @returns display-safe capabilities object
   */
  redact<T>(finalCaps: T, templateCaps: unknown, interpolatedBeforeVendor: unknown): T {
    if (!isPlainObject(finalCaps)) {
      return finalCaps;
    }
    return this.walkNode(finalCaps, templateCaps, interpolatedBeforeVendor, false) as T;
  }

  /**
   * Masks secret values inside a free-text error message.
   *
   * When `templateCaps` is supplied, full interpolated strings from placeholder-bearing
   * capabilities (e.g. `https://user:secret@host/app.apk`) are first replaced with their
   * redacted template forms, and then any remaining referenced secret values are masked
   * (requiring non-alphanumeric/dot boundaries for 1-2 character secrets to avoid mangling
   * numbers like `404` or `15.1`).
   *
   * @param text free-text error message or log string
   * @param templateCaps optional capability template indicating which secrets were referenced
   * @returns masked string
   */
  maskText(text: string, templateCaps?: Record<string, unknown>): string {
    if (typeof text !== 'string' || text.length === 0 || !this.hasSecrets) {
      return text;
    }

    let result = text;
    let candidateSecrets = this.valueToPlaceholder;

    if (isPlainObject(templateCaps)) {
      const resolvedToRedacted = new Map<string, string>();
      const referencedSecrets = new Map<string, string>();

      mapStringValues(templateCaps, (tpl) => {
        const secretsInTpl = this.collectReferencedSecrets(tpl);
        if (secretsInTpl.size > 0) {
          for (const [val, placeholder] of secretsInTpl) {
            if (!referencedSecrets.has(val)) {
              referencedSecrets.set(val, placeholder);
            }
          }
          const resolved = interpolateEnvVarsInString(tpl, this.allEnvMap);
          const redacted = interpolateEnvVarsInString(tpl, this.nonSecretEnvMap);
          if (resolved !== redacted && resolved.length > SHORT_SECRET_MAX_LENGTH && !resolvedToRedacted.has(resolved)) {
            resolvedToRedacted.set(resolved, redacted);
          }
        }
        return tpl;
      });

      if (resolvedToRedacted.size > 0) {
        result = replaceLongestFirst(result, resolvedToRedacted);
      }
      candidateSecrets = referencedSecrets;
    }

    if (candidateSecrets.size === 0) {
      return result;
    }

    const longSecrets = new Map<string, string>();
    const shortSecrets = new Map<string, string>();
    for (const [val, placeholder] of candidateSecrets) {
      if (val.length <= SHORT_SECRET_MAX_LENGTH) {
        shortSecrets.set(val, placeholder);
      } else {
        longSecrets.set(val, placeholder);
      }
    }

    if (longSecrets.size > 0) {
      result = replaceLongestFirst(result, longSecrets);
    }
    if (shortSecrets.size > 0) {
      const pattern = [...shortSecrets.keys()]
        .sort((a, b) => b.length - a.length)
        .map(escapeRegExp)
        .join('|');
      result = result.replace(
        new RegExp(`(?<![A-Za-z0-9.])(?:${pattern})(?![A-Za-z0-9.])`, 'g'),
        (matched) => shortSecrets.get(matched) ?? matched,
      );
    }
    return result;
  }

  /**
   * Returns a non-mutated masked copy of an error object or string before logging or
   * displaying it in `showError` (covering `message`, `code`, and string or object `data`).
   *
   * @param error caught error instance, WebDriver error payload, or string
   * @param templateCaps optional capability template indicating which secrets were referenced
   * @returns masked error suitable for logging and notifications
   */
  maskError<T>(error: T, templateCaps?: Record<string, unknown>): T {
    if (!this.hasSecrets || error == null) {
      return error;
    }
    if (typeof error === 'string') {
      return this.maskText(error, templateCaps) as T;
    }
    if (typeof error !== 'object') {
      return error;
    }

    const errObj = error as Record<string, unknown>;
    const masked: Record<string, unknown> =
      error instanceof Error
        ? Object.assign(new Error(this.maskText(error.message, templateCaps)), errObj)
        : {...errObj};

    if (error instanceof Error) {
      masked.name = error.name;
      masked.message = this.maskText(error.message, templateCaps);
      if (typeof error.stack === 'string') {
        masked.stack = this.maskText(error.stack, templateCaps);
      }
    } else if (typeof errObj.message === 'string') {
      masked.message = this.maskText(errObj.message, templateCaps);
    }

    if (typeof errObj.code === 'string') {
      masked.code = this.maskText(errObj.code, templateCaps);
    }

    if (typeof errObj.data === 'string') {
      try {
        const parsed: unknown = JSON.parse(errObj.data);
        masked.data = JSON.stringify(mapStringValues(parsed, (str) => this.maskText(str, templateCaps)));
      } catch {
        masked.data = this.maskText(errObj.data, templateCaps);
      }
    } else if (isPlainObject(errObj.data) || Array.isArray(errObj.data)) {
      masked.data = mapStringValues(errObj.data, (str) => this.maskText(str, templateCaps));
    }

    return masked as T;
  }

  private collectReferencedSecrets(templateStr: string): Map<string, string> {
    const referenced = new Map<string, string>();
    for (const match of templateStr.matchAll(ENV_VAR_PATTERN)) {
      const varName = match[1].trim();
      const secretVal = this.secretByName.get(varName);
      if (secretVal !== undefined && !referenced.has(secretVal)) {
        referenced.set(secretVal, `\${${varName}}`);
      }
    }
    return referenced;
  }

  private maskString(value: string, templateVal: unknown): string {
    if (typeof templateVal === 'string') {
      const referencedSecrets = this.collectReferencedSecrets(templateVal);
      if (referencedSecrets.size > 0) {
        const expectedResolved = interpolateEnvVarsInString(templateVal, this.allEnvMap);
        if (value === expectedResolved) {
          return interpolateEnvVarsInString(templateVal, this.nonSecretEnvMap);
        }
        return replaceLongestFirst(value, referencedSecrets);
      }
    }
    return this.valueToPlaceholder.get(value) ?? value;
  }

  private walkNode(value: unknown, templateNode: unknown, beforeNode: unknown, matchServerShape: boolean): unknown {
    if (templateNode !== undefined && beforeNode !== undefined && isEqual(value, beforeNode)) {
      return structuredClone(templateNode);
    }
    if (typeof value === 'string') {
      return this.hasSecrets ? this.maskString(value, templateNode) : value;
    }
    if (Array.isArray(value)) {
      const templateArr = Array.isArray(templateNode) ? templateNode : undefined;
      const beforeArr = Array.isArray(beforeNode) ? beforeNode : undefined;
      if (
        !matchServerShape &&
        beforeArr &&
        (value.length !== beforeArr.length || value.length !== templateArr?.length)
      ) {
        return value.map((item) => this.walkNode(item, undefined, undefined, false));
      }
      return value.map((item, idx) => this.walkNode(item, templateArr?.[idx], beforeArr?.[idx], matchServerShape));
    }
    if (isPlainObject(value)) {
      const templateObj = isPlainObject(templateNode) ? templateNode : undefined;
      const beforeObj = isPlainObject(beforeNode) ? beforeNode : undefined;
      const result: Record<string, unknown> = {};
      for (const [key, nestedValue] of Object.entries(value)) {
        let nestedTemplate: unknown;
        let nestedBefore: unknown;
        if (matchServerShape) {
          if (templateObj) {
            nestedTemplate = findMatchingTemplateValue(templateObj, key);
            // Handle `{capabilities: {...}}` wrapper from `getAppiumSessionCapabilities`
            if (nestedTemplate === undefined && key === 'capabilities' && isPlainObject(nestedValue)) {
              nestedTemplate = templateObj;
            }
          }
        } else if (templateObj && beforeObj && Object.hasOwn(templateObj, key) && Object.hasOwn(beforeObj, key)) {
          nestedTemplate = templateObj[key];
          nestedBefore = beforeObj[key];
        }
        result[key] = this.walkNode(nestedValue, nestedTemplate, nestedBefore, matchServerShape);
      }
      return result;
    }
    return value;
  }
}

/**
 * Convenience wrapper around `new SecretMasker(envVars).mask(value, templateCaps)`.
 *
 * @param value server response or capability structure to mask
 * @param envVars environment variable entries
 * @param templateCaps optional display-safe capability template containing `${SECRET}` placeholders
 * @returns cloned value with secrets masked
 */
export function maskSecretValues<T>(
  value: T,
  envVars: readonly EnvVarInput[] = [],
  templateCaps?: Record<string, unknown>,
): T {
  return new SecretMasker(envVars).mask(value, templateCaps);
}

/**
 * Convenience wrapper around `new SecretMasker(envVars).redact(finalCaps, templateCaps, interpolatedBeforeVendor)`.
 *
 * @param finalCaps capabilities object after vendor plugins have mutated it
 * @param templateCaps capabilities object with non-secrets interpolated and secret `${VAR}` placeholders kept
 * @param interpolatedBeforeVendor fully interpolated capabilities object captured before vendor mutation
 * @param envVars environment variable entries
 * @returns display-safe capabilities object
 */
export function redactSessionCaps<T>(
  finalCaps: T,
  templateCaps: unknown,
  interpolatedBeforeVendor: unknown,
  envVars: readonly EnvVarInput[] = [],
): T {
  return new SecretMasker(envVars).redact(finalCaps, templateCaps, interpolatedBeforeVendor);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function replaceLongestFirst(value: string, replacements: ReadonlyMap<string, string>): string {
  const pattern = [...replacements.keys()]
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp)
    .join('|');
  return value.replace(new RegExp(pattern, 'g'), (matched) => replacements.get(matched) ?? matched);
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
