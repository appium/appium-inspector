import {POINTER_TYPES} from '../constants/gestures.js';
import type {Gesture} from '../types/gesture.js';
import {isPlainObject} from './common.js';
import {log} from './logger.js';

/**
 * Parses the gesture file contents in JSON and runs validation checks for the JSON contents.
 *
 * @param gestureFileString Gesture file contents as a string
 * @returns Gesture file in JSON format, or null if any validations failed
 */
export function parseGestureFileContents(gestureFileString: string): Gesture | null {
  let gestureJSON: unknown;
  try {
    gestureJSON = JSON.parse(gestureFileString);
  } catch {
    log.error(`Error parsing gesture file: file is not valid JSON`);
    return null;
  }
  return validateGestureJSON(gestureJSON);
}

/**
 * Validates the properties of a gesture file JSON object.
 *
 * @param gestureJSON Gesture file contents in JSON
 * @returns Validated JSON, or null if any validations failed
 */
export function validateGestureJSON(gestureJSON: unknown): Gesture | null {
  if (
    !isPlainObject(gestureJSON) ||
    !objectHasStringProperty(gestureJSON, 'name') ||
    // the gesture editor saves a cleared description as is, so it may be empty
    !objectHasStringProperty(gestureJSON, 'description', '', true) ||
    !areGestureActionsValid(gestureJSON)
  ) {
    return null;
  }
  return gestureJSON as unknown as Gesture;
}

/**
 * Checks if the actions field in the gesture file is valid.
 *
 * @param gestureJSON Gesture file contents in JSON
 * @returns True if the actions field is valid, otherwise false
 */
function areGestureActionsValid(gestureJSON: Record<string, unknown>): boolean {
  if (!('actions' in gestureJSON && Array.isArray(gestureJSON.actions))) {
    return logValidationError("'actions' property is missing or not an array");
  }
  for (const action of gestureJSON.actions) {
    if (!isPlainObject(action)) {
      return logValidationError(`action '${JSON.stringify(action)}' is not an object`);
    }
    for (const actionProp of ['name', 'color', 'id']) {
      if (!objectHasStringProperty(action, actionProp, `action '${JSON.stringify(action)}' `)) {
        return false;
      }
    }
    const color = action.color as string; // validated above
    if (!/^#[0-9A-F]{6}$/i.test(color)) {
      return logValidationError(`action '${JSON.stringify(action)}' color '${color}' is not a valid hex color`);
    }
    if (!('ticks' in action && Array.isArray(action.ticks))) {
      return logValidationError(`action '${JSON.stringify(action)}' 'ticks' property is missing or not an array`);
    }
    for (const tick of action.ticks) {
      if (!isActionTickValid(tick)) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Checks if a tick object in an action is valid.
 *
 * @param tickJSON Tick object in the gesture file
 * @returns True if the tick is valid, otherwise false
 */
function isActionTickValid(tickJSON: unknown): boolean {
  if (!isPlainObject(tickJSON)) {
    return logValidationError(`tick '${JSON.stringify(tickJSON)}' is not an object`);
  }
  if (!objectHasStringProperty(tickJSON, 'id', `tick '${JSON.stringify(tickJSON)}' `)) {
    return false;
  }
  // allow empty ticks
  if (!tickJSON.type) {
    return true;
  }
  switch (tickJSON.type) {
    case POINTER_TYPES.POINTER_MOVE:
      return arePointerPropertiesValid(tickJSON, ['x', 'y', 'duration']);
    case POINTER_TYPES.POINTER_UP:
    case POINTER_TYPES.POINTER_DOWN:
      return arePointerPropertiesValid(tickJSON, ['button']);
    case POINTER_TYPES.PAUSE:
      return arePointerPropertiesValid(tickJSON, ['duration']);
    default:
      return logValidationError(`tick '${JSON.stringify(tickJSON)}' has unsupported type '${tickJSON.type as string}'`);
  }
}

/**
 * Checks if the required pointer properties exist and are numbers in a tick object.
 *
 * @param tickJSON Tick object in the gesture file
 * @param propsArray Array of required property names
 * @returns True if all properties are valid, otherwise false
 */
function arePointerPropertiesValid(tickJSON: Record<string, unknown>, propsArray: string[]): boolean {
  for (const tickProp of propsArray) {
    if (!(tickProp in tickJSON && typeof tickJSON[tickProp] === 'number')) {
      return logValidationError(`tick '${JSON.stringify(tickJSON)}' property '${tickProp}' is missing or not a number`);
    }
  }
  return true;
}

/**
 * Checks if an object has a property that is a non-empty string.
 *
 * @param object The object to check
 * @param propName The property name to check
 * @param prefix Optional prefix for error messages
 * @param allowEmpty Whether an empty or whitespace-only string is also valid
 * @returns True if the property exists and is a non-empty string (or any string if `allowEmpty`), otherwise false
 */
function objectHasStringProperty(
  object: Record<string, unknown>,
  propName: string,
  prefix = '',
  allowEmpty = false,
): boolean {
  const value = object[propName];
  if (!(propName in object && typeof value === 'string')) {
    return logValidationError(`${prefix}'${propName}' property is missing or not a string`);
  }
  if (!allowEmpty && value.trim().length === 0) {
    return logValidationError(`${prefix}'${propName}' property is empty or only whitespace`);
  }
  return true;
}

function logValidationError(text: string): false {
  log.error(`Error validating gesture file: ${text}`);
  return false;
}
