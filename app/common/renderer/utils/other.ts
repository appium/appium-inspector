import {STANDARD_W3C_CAPS} from '../constants/session-builder.js';
import type {CapabilityEntry} from '../types/capabilities.js';

export const copyToClipboard = (text: string) => navigator.clipboard.writeText(text);

/**
 * Generates a random ID string for persistent data like session details or gestures.
 * Uses `crypto.getRandomValues` instead of `crypto.randomUUID` to support insecure contexts,
 * such as the plugin version when accessed over HTTP.
 * @returns random ID string (5-32 symbols)
 */
export const getRandomId = () => crypto.getRandomValues(new Uint32Array(3)).join('-');

export function addVendorPrefixes(caps: CapabilityEntry[]): CapabilityEntry[] {
  return caps.map((cap) => {
    // if we don't have a valid unprefixed cap or a cap with an existing prefix, update it
    if (typeof cap.name === 'string' && !STANDARD_W3C_CAPS.includes(cap.name) && !cap.name.includes(':')) {
      cap.name = `appium:${cap.name}`;
    }
    return cap;
  });
}

export function pixelsToPercentage(px: number, maxPixels: number): number | undefined {
  if (!isNaN(px)) {
    return parseFloat(((px / maxPixels) * 100).toFixed(1));
  }
}

export function percentageToPixels(pct: number, maxPixels: number): number | undefined {
  if (!isNaN(pct)) {
    return Math.round(maxPixels * (pct / 100));
  }
}

export interface Coordinates {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

// Extracts element coordinates from its properties.
// Depending on the platform, this is contained either in the 'bounds' property,
// or the 'x'/'y'/'width'/'height' properties
export function parseCoordinates(element: {attributes?: Record<string, string>}): Coordinates | Record<string, never> {
  const {bounds, x, y, width, height} = element.attributes || {};

  if (bounds) {
    const boundsArray = bounds.split(/\[|\]|,/).filter((str) => str !== '');
    const [x1, y1, x2, y2] = boundsArray.map((val) => parseInt(val, 10));
    return {x1, y1, x2, y2};
  } else if (x) {
    const originsArray = [x, y, width, height];
    const [xInt, yInt, widthInt, heightInt] = originsArray.map((val) => parseInt(val, 10));
    return {x1: xInt, y1: yInt, x2: xInt + widthInt, y2: yInt + heightInt};
  } else {
    return {};
  }
}
