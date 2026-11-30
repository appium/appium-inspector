import ky from 'ky';
import type {Options} from 'ky';

import {SERVER_TYPES} from '../constants/session-builder.js';
import type {ServerType} from '../constants/session-builder.js';

/** The capabilities of a running session that are used to describe it. TestMu AI nests them. */
export interface SessionCaps {
  sessionName?: string;
  deviceName?: string;
  avd?: string;
  udid?: string;
  platformName?: string;
  platformVersion?: string;
  automationName?: string;
  app?: string;
  bundleId?: string;
  appPackage?: string;
  browserName?: string;
  desired?: {deviceName?: string};
  capabilities?: SessionCaps;
}

/** A running session as listed by the server. */
export interface RunningSession {
  id: string;
  /** Not present for Selenium Grid or TestMu AI sessions */
  created?: number | string;
  capabilities: SessionCaps;
}

export interface SessionInfo {
  id: string;
  timestamp?: string;
  sessionName?: string;
  deviceId?: string;
  platformInfo?: string;
  appId?: string;
}

/** The parts of the Selenium Grid status response that contain session details. */
export interface SeleniumGridStatus {
  value?: {
    nodes?: {
      slots?: {
        session?: {
          sessionId?: string;
          capabilities?: {'appium:automationName'?: string; desired?: SessionCaps; [cap: string]: unknown};
        };
      }[];
    }[];
  };
}

class DefaultKeySessionCaps {
  protected _caps: SessionCaps;

  constructor(caps: SessionCaps) {
    this._caps = caps;
  }

  // sessionName is only populated for cloud providers
  _fetchSessionName(): string | undefined {
    return this._caps.sessionName;
  }

  _fetchDeviceIdentifier(): string | undefined {
    return this._caps.deviceName || this._caps.avd || this._caps.udid;
  }

  _fetchPlatformInfo(): string | undefined {
    if (this._caps.platformName) {
      const platformInfo = this._caps.platformVersion
        ? `${this._caps.platformName} ${this._caps.platformVersion}`
        : this._caps.platformName;
      // Capabilities may not have automationName for e.g. Selenium Grid
      return this._caps.automationName ? `${platformInfo} (${this._caps.automationName})` : platformInfo;
    }
    return this._caps.automationName;
  }

  _fetchAppIdentifier(): string | undefined {
    return this._caps.app || this._caps.bundleId || this._caps.appPackage;
  }

  assemble(): Omit<SessionInfo, 'id' | 'timestamp'> {
    return {
      sessionName: this._fetchSessionName(),
      deviceId: this._fetchDeviceIdentifier(),
      platformInfo: this._fetchPlatformInfo(),
      appId: this._fetchAppIdentifier(),
    };
  }
}

class TestMuAIKeySessionCaps extends DefaultKeySessionCaps {
  constructor(caps: SessionCaps) {
    super('capabilities' in caps ? (caps.capabilities as SessionCaps) : caps);
  }

  override _fetchDeviceIdentifier(): string | undefined {
    return 'desired' in this._caps ? this._caps.desired?.deviceName : this._caps.deviceName;
  }
}

const getKeySessionCaps = (caps: SessionCaps, serverType: ServerType) => {
  switch (serverType) {
    case SERVER_TYPES.TESTMUAI:
      return new TestMuAIKeySessionCaps(caps);
    default:
      return new DefaultKeySessionCaps(caps);
  }
};

export const getSessionInfo = (session: RunningSession, serverType: ServerType): SessionInfo => {
  let timestamp: string | undefined;
  if ('created' in session && session.created !== undefined) {
    // Add the timestamp for standard Appium sessions.
    // May not exist for Grid or TestMu AI-based sessions
    timestamp = new Date(session.created).toJSON();
  }

  const keyCaps = getKeySessionCaps(session.capabilities, serverType).assemble();

  return {
    id: session.id,
    timestamp,
    ...keyCaps,
  };
};

// Make a session-related HTTP GET request to the provided Appium server URL
export async function fetchSessionInformation<T = unknown>({
  url,
  headers,
  ...params
}: Omit<Options, 'headers'> & {url: string; headers?: Record<string, string>}): Promise<T> {
  return await ky(url, {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      ...headers,
    },
    ...params,
  }).json<T>();
}

export function formatSeleniumGridSessions(res: SeleniumGridStatus): RunningSession[] {
  // Selenium Grid returns a more complex structure than Appium:
  // it can have multiple nodes, each with multiple slots, which can then have a session.
  // We extract any session details from this structure and package it into
  // the same format returned by Appium
  const formattedGridSessions: RunningSession[] = [];
  const content = res.value ?? {};
  const nodes = content.nodes ?? [];
  for (const node of nodes) {
    const slots = node.slots ?? [];
    for (const slot of slots) {
      const sessionDetails = slot.session;
      if (sessionDetails?.capabilities?.['appium:automationName'] === undefined) {
        // not a valid Appium 2+ session
        continue;
      }
      formattedGridSessions.push({
        // present for any valid Appium 2+ session
        id: sessionDetails.sessionId as string,
        capabilities: sessionDetails.capabilities.desired as SessionCaps,
      });
    }
  }
  return formattedGridSessions;
}
