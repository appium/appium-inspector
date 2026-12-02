import type {PointerType} from '../constants/gestures.js';

/** A single action of a pointer. A new tick is empty (id only) until its type is chosen. */
export interface GestureTick {
  id: string;
  type?: PointerType;
  x?: number;
  y?: number;
  duration?: number;
  button?: number;
}

/** One pointer of a gesture and its ordered ticks. */
export interface GesturePointer {
  id: string;
  name: string;
  color: string;
  ticks: GestureTick[];
}

/** The contents of a gesture file. */
export interface Gesture {
  name: string;
  description: string;
  actions: GesturePointer[];
}

/** A gesture stored in the app settings. */
export interface SavedGesture extends Gesture {
  id: string;
  date: number;
}
