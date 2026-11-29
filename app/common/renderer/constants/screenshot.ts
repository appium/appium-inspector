import type {ValueOf} from '../types/utility.js';

// Screenshot interaction modes
// TAP_SWIPE refers to both TAP and SWIPE
// TAP_ELEMENT refers to tapping an element highlighter to both select and tap it in one action
// GESTURE refers to playback via gesture editor
export const SCREENSHOT_INTERACTION_MODE = {
  SELECT: 'select',
  SWIPE: 'swipe',
  TAP: 'tap',
  TAP_SWIPE: 'tap_swipe',
  TAP_ELEMENT: 'tap_element',
  GESTURE: 'gesture',
} as const;

export type ScreenshotInteractionMode = ValueOf<typeof SCREENSHOT_INTERACTION_MODE>;

// Default parameters when executing coordinate-based swipe over app screenshot
export const DEFAULT_SWIPE = {
  POINTER_NAME: 'finger1',
  DURATION_1: 0,
  DURATION_2: 750,
  BUTTON: 0,
  ORIGIN: 'viewport',
} as const;

// Default parameters when executing coordinate-based tap over app screenshot
export const DEFAULT_TAP = {
  POINTER_NAME: 'finger1',
  DURATION_1: 0,
  DURATION_2: 100,
  BUTTON: 0,
} as const;

// 3 Types of centroids:
// CENTROID is the circle/square for an individual element
// EXPAND is the +/- circle for a group of overlapping elements
// OVERLAP is the circle for an individual element, shown in a circle around an EXPAND centroid
export const RENDER_CENTROID_AS = {
  CENTROID: 'centroid',
  EXPAND: 'expand',
  OVERLAP: 'overlap',
} as const;

export type RenderCentroidAs = ValueOf<typeof RENDER_CENTROID_AS>;

export const CENTROID_STYLES = {
  VISIBLE: 'visible',
  HIDDEN: 'hidden',
  CONTAINER: '50%',
  NON_CONTAINER: '0%',
} as const;
