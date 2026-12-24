import ky from 'ky';
import type {Options} from 'ky';

import {SERVER_TYPES} from '../constants/session-builder.js';
import type {ServerType} from '../constants/session-builder.js';

/** The capabilities of a running session that are used to describe it. TestMu AI nests them. */
export interface KeySessionCaps {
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
  capabilities?: KeySessionCaps;
}

/** A running session as listed by the server. */
export interface RunningSession {
  id: string;
  /** Not present for Selenium Grid or TestMu AI sessions */
  created?: number | string;
  capabilities: KeySessionCaps;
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
          capabilities?: {'appium:automationName'?: string; desired?: KeySessionCaps; [cap: string]: unknown};
        };
      }[];
    }[];
  };
}

/**
 * Unwraps nested capability structures returned by the TestMu AI server.
 * The server may wrap capabilities under a 'capabilities' key and/or a 'desired' key.
 */
export function unwrapTestMuAICaps(caps: KeySessionCaps | undefined): KeySessionCaps | undefined {
  if (!caps) {
    return caps;
  }
  if (caps.capabilities) {
    caps = caps.capabilities;
  }
  if (caps.desired) {
    caps = caps.desired;
  }
  return caps;
}

class DefaultKeySessionCaps {
  protected readonly caps: KeySessionCaps;

  constructor(caps: KeySessionCaps) {
    this.caps = caps;
  }

  assemble(): Omit<SessionInfo, 'id' | 'timestamp'> {
    return {
      sessionName: this.fetchSessionName(),
      deviceId: this.fetchDeviceIdentifier(),
      platformInfo: this.fetchPlatformInfo(),
      appId: this.fetchAppIdentifier(),
    };
  }

  protected fetchDeviceIdentifier(): string | undefined {
    return this.caps.deviceName || this.caps.avd || this.caps.udid;
  }

  // sessionName is only populated for cloud providers
  private fetchSessionName(): string | undefined {
    return this.caps.sessionName;
  }

  private fetchPlatformInfo(): string | undefined {
    if (this.caps.platformName) {
      const platformInfo = this.caps.platformVersion
        ? `${this.caps.platformName} ${this.caps.platformVersion}`
        : this.caps.platformName;
      // Capabilities may not have automationName for e.g. Selenium Grid
      return this.caps.automationName ? `${platformInfo} (${this.caps.automationName})` : platformInfo;
    }
    return this.caps.automationName;
  }

  private fetchAppIdentifier(): string | undefined {
    return this.caps.app || this.caps.bundleId || this.caps.appPackage;
  }
}

class TestMuAIKeySessionCaps extends DefaultKeySessionCaps {
  constructor(caps: KeySessionCaps) {
    super('capabilities' in caps ? (caps.capabilities as KeySessionCaps) : caps);
  }

  protected override fetchDeviceIdentifier(): string | undefined {
    return 'desired' in this.caps ? this.caps.desired?.deviceName : this.caps.deviceName;
  }
}

const getKeySessionCaps = (caps: KeySessionCaps, serverType: ServerType) => {
  switch (serverType) {
    case SERVER_TYPES.TESTMUAI:
      return new TestMuAIKeySessionCaps(caps);
    default:
      return new DefaultKeySessionCaps(caps);
  }
};

export const getSessionInfo = (session: RunningSession, serverType: ServerType): SessionInfo => {
  let timestamp: string | undefined;
  if (session.created !== undefined) {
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
      const {sessionId, capabilities} = slot.session ?? {};
      if (capabilities?.['appium:automationName'] === undefined || !sessionId || !capabilities.desired) {
        // not a valid Appium 2+ session
        continue;
      }
      formattedGridSessions.push({id: sessionId, capabilities: capabilities.desired});
    }
  }
  return formattedGridSessions;
}
