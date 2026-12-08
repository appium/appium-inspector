/** Union of all property value types of an object type (use with `as const` objects) */
export type ValueOf<T> = T[keyof T];
