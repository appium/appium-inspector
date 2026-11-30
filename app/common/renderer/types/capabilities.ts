import type {CapabilityType} from '../constants/session-builder.js';

/** A single row of the capability builder. Name and value are empty until filled in by the user. */
export interface CapabilityEntry {
  id?: string;
  type?: CapabilityType;
  name?: string;
  value?: unknown;
  enabled?: boolean;
}
