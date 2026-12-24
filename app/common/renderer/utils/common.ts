/**
 * Small collection of generic helpers that used to be provided by lodash.
 * Kept minimal on purpose: only the semantics actually needed by this codebase are implemented.
 */

/**
 * Returns true if the value is a plain object (created via `{}` or `Object.create(null)`),
 * as opposed to an array, class instance, or other object type.
 */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value == null || typeof value !== 'object') {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === null || prototype === Object.prototype;
}

/** Returns true if the value is one of the values of a constants object (as const). */
export function isObjectValue<T extends Record<string, string | number>>(obj: T, value: unknown): value is T[keyof T] {
  return (Object.values(obj) as unknown[]).includes(value);
}

/**
 * Returns true when the value has no elements/properties (mirrors lodash's `isEmpty`
 * for the value types actually used in this codebase: null/undefined, strings, arrays,
 * and plain objects).
 */
export function isEmpty(value: unknown): boolean {
  if (value == null) {
    return true;
  }
  if (typeof value === 'string' || Array.isArray(value)) {
    return value.length === 0;
  }
  if (typeof value === 'object') {
    return Object.keys(value).length === 0;
  }
  return true;
}

/**
 * Performs a deep equality check between two values (objects, arrays, and primitives).
 */
export function isEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) {
    return true;
  }
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) {
    return false;
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
      return false;
    }
    return a.every((item, index) => isEqual(item, b[index]));
  }
  const aRecord = a as Record<string, unknown>;
  const bRecord = b as Record<string, unknown>;
  const aKeys = Object.keys(aRecord);
  const bKeys = Object.keys(bRecord);
  if (aKeys.length !== bKeys.length) {
    return false;
  }
  return aKeys.every((key) => Object.hasOwn(bRecord, key) && isEqual(aRecord[key], bRecord[key]));
}

/** Returns a shallow copy of `obj` with the given key(s) removed. */
export function omit<T extends object, K extends keyof T>(obj: T, keys: K | K[]): Omit<T, K> {
  const keysToOmit = new Set<PropertyKey>(Array.isArray(keys) ? keys : [keys]);
  return Object.fromEntries(Object.entries(obj).filter(([key]) => !keysToOmit.has(key))) as Omit<T, K>;
}

/**
 * Creates a debounced version of `func` that delays invoking it until `wait` milliseconds
 * have elapsed since the last time the debounced function was called. The returned function
 * exposes a `cancel()` method to cancel any pending invocation.
 */
export function debounce<A extends unknown[], R>(
  func: (...args: A) => R,
  wait = 0,
): ((...args: A) => R | undefined) & {cancel: () => void} {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  let result: R | undefined;

  function debounced(...args: A) {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => {
      timeoutId = undefined;
      result = func(...args);
    }, wait);
    return result;
  }

  debounced.cancel = () => {
    clearTimeout(timeoutId);
    timeoutId = undefined;
  };

  return debounced;
}
