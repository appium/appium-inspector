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

/** Pointer actions of a recorded tap or swipe, keyed by pointer name */
export type PointerActions = Record<string, PointerAction[]>;

/** An action recorded in the Recorder tab. The params depend on the action. */
export interface RecordedAction {
  action: string;
  params: unknown[];
}
