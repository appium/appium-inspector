import type {Driver, Platform} from '../constants/common.js';
import type {PointerType} from '../constants/gestures.js';

/** A single pointer action of a recorded tap or swipe */
export interface PointerAction {
  type: PointerType;
  duration?: number;
  x?: number;
  y?: number;
  button?: number;
  origin?: string;
}

/** A pointer move action, which always has coordinates */
export type PointerMoveAction = PointerAction & {x: number; y: number};

/** Pointer actions of a recorded tap or swipe, keyed by pointer name */
export type PointerActions = Record<string, PointerAction[]>;

/** An action recorded in the Recorder tab. The params depend on the action. */
export interface RecordedAction {
  action: string;
  params: unknown[];
}

/** Package/namespace and driver class names of a client library */
export type PkgAndClass = readonly [pkg: string, cls: string];

/** Client library package and class, keyed by platform/driver group */
export type PkgAndClassMap = Record<string, PkgAndClass>;

/** Client library package and class, keyed by 'automationName' */
export type AutomationNameMap = Map<Driver, PkgAndClass>;

/** Client library package and class, keyed by 'platformName' */
export type PlatformNameMap = Map<Platform, PkgAndClass>;
