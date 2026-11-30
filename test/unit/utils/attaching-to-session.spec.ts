import {describe, expect, it} from 'vitest';

import {SERVER_TYPES} from '../../../app/common/renderer/constants/session-builder.js';
import {formatSeleniumGridSessions, getSessionInfo} from '../../../app/common/renderer/utils/attaching-to-session.js';

describe('utils/attaching-to-session.ts', function () {
  describe('#getSessionInfo', function () {
    it('should show correct info if all expected parameters are defined', function () {
      const session = {
        id: '12345',
        created: 1738500585000,
        capabilities: {
          sessionName: 'Vitest Session',
          deviceName: 'Vitest Phone',
          platformName: 'Android',
          platformVersion: '100',
          automationName: 'UiAutomator2',
          app: 'bestapp.apk',
        },
      };
      const serverType = SERVER_TYPES.HEADSPIN;
      expect(getSessionInfo(session, serverType)).toEqual({
        id: '12345',
        timestamp: '2025-02-02T12:49:45.000Z',
        sessionName: 'Vitest Session',
        deviceId: 'Vitest Phone',
        platformInfo: 'Android 100 (UiAutomator2)',
        appId: 'bestapp.apk',
      });
    });
    it('should show correct info if some expected parameters are missing', function () {
      const session = {
        id: '12345',
        capabilities: {
          udid: 'AAAAA-BBBBB',
          platformName: 'Android',
          automationName: 'UiAutomator2',
          appPackage: 'com.best.app',
        },
      };
      const serverType = SERVER_TYPES.LOCAL;
      expect(getSessionInfo(session, serverType)).toEqual({
        id: '12345',
        timestamp: undefined,
        sessionName: undefined,
        deviceId: 'AAAAA-BBBBB',
        platformInfo: 'Android (UiAutomator2)',
        appId: 'com.best.app',
      });
    });
    it('should show correct info for TestMu AI-specific capability format', function () {
      const session = {
        id: '12345',
        capabilities: {
          capabilities: {
            desired: {
              deviceName: 'Vitest Phone',
            },
            sessionName: 'Vitest Session',
            platformName: 'Android',
            platformVersion: '100',
            automationName: 'UiAutomator2',
            app: 'bestapp.apk',
          },
        },
      };
      const serverType = SERVER_TYPES.TESTMUAI;
      expect(getSessionInfo(session, serverType)).toEqual({
        id: '12345',
        timestamp: undefined,
        sessionName: 'Vitest Session',
        deviceId: 'Vitest Phone',
        platformInfo: 'Android 100 (UiAutomator2)',
        appId: 'bestapp.apk',
      });
    });
  });

  describe('#formatSeleniumGridSessions', function () {
    it('should not find invalid sessions', function () {
      expect(formatSeleniumGridSessions({value: {}})).toEqual([]);
      expect(formatSeleniumGridSessions({value: {nodes: []}})).toEqual([]);
      expect(formatSeleniumGridSessions({value: {nodes: [{}]}})).toEqual([]);
      expect(formatSeleniumGridSessions({value: {nodes: [{slots: []}]}})).toEqual([]);
      expect(formatSeleniumGridSessions({value: {nodes: [{slots: [{}]}]}})).toEqual([]);
      expect(formatSeleniumGridSessions({value: {nodes: [{slots: [{session: {}}]}]}})).toEqual([]);
      expect(formatSeleniumGridSessions({value: {nodes: [{slots: [{session: {capabilities: {}}}]}]}})).toEqual([]);
    });
    it('should skip Appium sessions that have no session ID or desired capabilities', function () {
      const capabilities = {'appium:automationName': 'UiAutomator2', desired: {platformName: 'Android'}};
      const noId = {session: {capabilities}};
      const noDesired = {session: {sessionId: '12345', capabilities: {'appium:automationName': 'UiAutomator2'}}};
      expect(formatSeleniumGridSessions({value: {nodes: [{slots: [noId, noDesired]}]}})).toEqual([]);
    });
    it('should find and format an Appium session', function () {
      expect(
        formatSeleniumGridSessions({
          value: {
            nodes: [
              {
                slots: [
                  {
                    session: {
                      capabilities: {
                        'appium:automationName': 'UiAutomator2',
                        desired: {platformName: 'Android', app: 'bestapp.apk'},
                      },
                      sessionId: '12345',
                    },
                  },
                ],
              },
            ],
          },
        }),
      ).toEqual([
        {
          id: '12345',
          capabilities: {
            platformName: 'Android',
            app: 'bestapp.apk',
          },
        },
      ]);
    });
    it('should not find non-Appium sessions', function () {
      expect(
        formatSeleniumGridSessions({
          value: {
            nodes: [
              {
                slots: [
                  {
                    session: {
                      capabilities: {
                        browserName: 'Chrome',
                        desired: {platformName: 'macOS', browserName: 'Chrome'},
                        platformName: 'macOS',
                      },
                      sessionId: '12345',
                    },
                  },
                ],
              },
            ],
          },
        }),
      ).toEqual([]);
    });
    it('should find and format Appium sessions across multiple Grid nodes and slots', function () {
      expect(
        formatSeleniumGridSessions({
          value: {
            nodes: [
              {
                slots: [
                  {
                    session: {
                      capabilities: {
                        'appium:automationName': 'UiAutomator2',
                        desired: {platformName: 'Android', app: 'bestapp.apk'},
                      },
                      sessionId: '12345',
                    },
                  },
                  {
                    session: {
                      capabilities: {
                        'appium:automationName': 'XCUITest',
                        desired: {platformName: 'iOS', app: 'bestapp.ipa'},
                      },
                      sessionId: '54321',
                    },
                  },
                ],
              },
              {
                slots: [
                  {
                    session: {
                      capabilities: {
                        'appium:automationName': 'UiAutomator2',
                        desired: {platformName: 'Android', app: 'secondbestapp.apk'},
                      },
                      sessionId: '123456',
                    },
                  },
                  {
                    session: {
                      capabilities: {
                        'appium:automationName': 'XCUITest',
                        desired: {platformName: 'iOS', app: 'secondbestapp.ipa'},
                      },
                      sessionId: '654321',
                    },
                  },
                ],
              },
            ],
          },
        }),
      ).toEqual([
        {
          id: '12345',
          capabilities: {
            platformName: 'Android',
            app: 'bestapp.apk',
          },
        },
        {
          id: '54321',
          capabilities: {
            platformName: 'iOS',
            app: 'bestapp.ipa',
          },
        },
        {
          id: '123456',
          capabilities: {
            platformName: 'Android',
            app: 'secondbestapp.apk',
          },
        },
        {
          id: '654321',
          capabilities: {
            platformName: 'iOS',
            app: 'secondbestapp.ipa',
          },
        },
      ]);
    });
  });
});
