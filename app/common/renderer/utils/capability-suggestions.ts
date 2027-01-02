import type {CapabilityEntry} from '../types/capabilities.js';
import type {SavedSession} from '../types/session.js';

/** Minimum length of the typed search text (without any vendor prefix) before suggestions are shown. */
export const MIN_CAPABILITY_NAME_QUERY_LENGTH = 3;

/**
 * Get capability name suggestions for a capability name field in the Capability Builder.
 *
 * The suggestions are the capability names saved in the user's Saved Capability Sets. Of the saved
 * capabilities, only the automationName and platformName values are read, to rank the sets by
 * driver; all other capability values are ignored. Names from saved sets used with the automationName
 * entered in the builder are listed first, then names from sets with the same platformName, then
 * all remaining saved names. Names containing the typed text anywhere are suggested, ignoring case
 * and vendor prefixes. Names already used by another capability row are left out; names that are
 * equal up to case or an `appium:` prefix are merged into the stored form from the highest ranked
 * set, while other vendor prefixes stay distinct, so `sauce:options`, `bstack:options` and
 * `appium:options` are separate capabilities.
 *
 * @param query - text currently entered in the capability name field
 * @param caps - capabilities in the current Capability Builder
 * @param savedSessions - saved capability sets
 * @param currentCapId - id of the capability being edited, whose own name is not excluded
 * @returns suggested capability names, in display order
 */
export function getCapabilityNameSuggestions(
  query: string | undefined,
  caps: readonly CapabilityEntry[] = [],
  savedSessions: readonly SavedSession[] = [],
  currentCapId?: string,
): string[] {
  const search = typeof query === 'string' ? normalizeForSearch(query) : '';
  if (search.length < MIN_CAPABILITY_NAME_QUERY_LENGTH) {
    return [];
  }

  const automationName = getDriverCapabilityValue(caps, AUTOMATION_NAME_CAP);
  const platformName = getDriverCapabilityValue(caps, PLATFORM_NAME_CAP);
  const usedNames = new Set<string>();
  for (const cap of caps) {
    if (cap.id !== currentCapId && typeof cap.name === 'string') {
      usedNames.add(getNameKey(cap.name));
    }
  }

  const candidates = new Map<string, CapabilityNameCandidate>();
  for (const session of savedSessions ?? []) {
    const sessionCaps = Array.isArray(session?.caps) ? session.caps : [];
    const rank = getSavedSetRank(sessionCaps, automationName, platformName);
    for (const cap of sessionCaps) {
      if (typeof cap?.name !== 'string') {
        continue;
      }
      const name = cap.name.trim();
      const key = getNameKey(name);
      if (!normalizeForSearch(name).includes(search) || usedNames.has(key)) {
        continue;
      }
      const existing = candidates.get(key);
      if (!existing || rank < existing.rank) {
        candidates.set(key, {name, rank});
      }
    }
  }

  return [...candidates.values()]
    .sort(
      (a, b) =>
        a.rank - b.rank || a.name.localeCompare(b.name, 'en', {sensitivity: 'base'}) || a.name.localeCompare(b.name),
    )
    .map(({name}) => name);
}

// Normalized capability names (lower case, without a vendor prefix) that identify the driver of a set.
const AUTOMATION_NAME_CAP = 'automationname';
const PLATFORM_NAME_CAP = 'platformname';

// Vendor prefix whose presence or absence does not make a different capability name.
const APPIUM_PREFIX = 'appium:';

interface CapabilityNameCandidate {
  name: string;
  rank: number;
}

/**
 * Remove a vendor prefix, such as `appium:` or `goog:`, from a capability name or typed text.
 */
function stripVendorPrefix(value: string): string {
  const prefixEnd = value.indexOf(':');
  return prefixEnd >= 0 ? value.slice(prefixEnd + 1) : value;
}

/**
 * Normalize a value for search matching: trimmed, vendor prefix removed and lower case.
 */
function normalizeForSearch(value: string): string {
  return stripVendorPrefix(value.trim()).toLowerCase();
}

/**
 * Key used to merge names and to leave out names already used by another capability row.
 * Only the `appium:` prefix is dropped, so names with other vendor prefixes stay distinct.
 */
function getNameKey(value: string): string {
  const normalized = value.trim().toLowerCase();
  return normalized.startsWith(APPIUM_PREFIX) ? normalized.slice(APPIUM_PREFIX.length) : normalized;
}

/**
 * Value of the enabled capability with the given normalized name, trimmed and lower case.
 * Returns an empty string if the capability is missing or its value is not text.
 */
function getDriverCapabilityValue(caps: readonly CapabilityEntry[], normalizedName: string): string {
  const cap = caps.find(
    ({name, enabled}) => enabled !== false && typeof name === 'string' && normalizeForSearch(name) === normalizedName,
  );
  return typeof cap?.value === 'string' ? cap.value.trim().toLowerCase() : '';
}

/**
 * Rank a saved capability set by how well it matches the driver selected in the builder.
 * Lower ranks come first: the same automationName, then the same platformName, then any other set.
 */
function getSavedSetRank(caps: readonly CapabilityEntry[], automationName: string, platformName: string): number {
  if (automationName && getDriverCapabilityValue(caps, AUTOMATION_NAME_CAP) === automationName) {
    return 0;
  }
  if (platformName && getDriverCapabilityValue(caps, PLATFORM_NAME_CAP) === platformName) {
    return 1;
  }
  return 2;
}
