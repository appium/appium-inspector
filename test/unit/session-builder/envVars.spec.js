import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';

import {APP_MODE} from '../../../app/common/renderer/constants/session-inspector.js';
import {DEFAULT_SERVER_PROPS} from '../../../app/common/renderer/constants/webdriver.js';

const {
  savedSettings,
  wdNewSession,
  wdAttachToSession,
  downloadFileMock,
  readTextFromUploadedFilesMock,
  loadSessionFileIfOpenedMock,
  logMock,
  notificationMock,
} = vi.hoisted(() => ({
  savedSettings: new Map(),
  wdNewSession: vi.fn(),
  wdAttachToSession: vi.fn(),
  downloadFileMock: vi.fn(),
  readTextFromUploadedFilesMock: vi.fn(),
  loadSessionFileIfOpenedMock: vi.fn().mockResolvedValue(null),
  logMock: {debug: vi.fn(), error: vi.fn(), info: vi.fn(), warn: vi.fn()},
  notificationMock: {error: vi.fn(), info: vi.fn(), success: vi.fn(), warning: vi.fn()},
}));

vi.mock('../../../app/common/renderer/utils/logger.js', () => ({
  log: logMock,
}));
vi.mock('../../../app/common/renderer/utils/notification.js', () => ({
  notification: notificationMock,
}));
vi.mock('i18next', () => ({
  default: {
    isInitialized: true,
    use: vi.fn().mockReturnThis(),
    init: vi.fn(),
    t: (key, opts) => (opts ? `${key}:${JSON.stringify(opts)}` : key),
  },
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({t: (key) => key}),
}));
vi.mock('../../../app/common/renderer/polyfills.js', () => ({
  getSetting: vi.fn((key) => Promise.resolve(savedSettings.has(key) ? savedSettings.get(key) : null)),
  setSetting: vi.fn((key, value) => {
    savedSettings.set(key, value);
    return Promise.resolve();
  }),
  openLink: vi.fn(),
  setTheme: vi.fn(),
  updateLanguage: vi.fn(),
  localesPath: '',
  loadSessionFileIfOpened: loadSessionFileIfOpenedMock,
}));
vi.mock('../../../app/common/renderer/lib/appium/session-starter.js', () => ({
  default: {
    newSession: wdNewSession,
    attachToSession: wdAttachToSession,
  },
}));
vi.mock('../../../app/common/renderer/utils/file-handling.js', () => ({
  downloadFile: downloadFileMock,
  readTextFromUploadedFiles: readTextFromUploadedFilesMock,
}));

function createStoreHarness(builderReducer, inspectorReducer) {
  let builderState = builderReducer(undefined, {type: '@@INIT'});
  let inspectorState = inspectorReducer(undefined, {type: '@@INIT'});

  const dispatch = (action) => {
    builderState = builderReducer(builderState, action);
    inspectorState = inspectorReducer(inspectorState, action);
  };
  const getState = () => ({builder: builderState, inspector: inspectorState});

  return {
    dispatch,
    getState,
    getBuilder: () => builderState,
    getInspector: () => inspectorState,
    run: (thunk) => thunk(dispatch, getState),
  };
}

describe('SessionBuilder environment variables', function () {
  let actions;
  let inspectorActions;
  let builderReducer;
  let inspectorReducer;
  let EnvironmentVariables;
  let store;

  beforeAll(async () => {
    actions = await import('../../../app/common/renderer/actions/SessionBuilder.js');
    inspectorActions = await import('../../../app/common/renderer/actions/SessionInspector.js');
    builderReducer = (await import('../../../app/common/renderer/reducers/SessionBuilder.js')).default;
    inspectorReducer = (await import('../../../app/common/renderer/reducers/SessionInspector.js')).default;
    EnvironmentVariables = (
      await import('../../../app/common/renderer/components/SessionBuilder/EnvironmentVariablesTab/EnvironmentVariables.jsx')
    ).default;
  }, 60_000);

  beforeEach(() => {
    savedSettings.clear();
    vi.resetAllMocks();
    store = createStoreHarness(builderReducer, inspectorReducer);
    loadSessionFileIfOpenedMock.mockResolvedValue(null);
  });

  it('adds, updates, and removes environment variables while marking session dirty', function () {
    store.run(actions.addEnvVar());
    expect(store.getBuilder().envVars).toHaveLength(1);
    expect(store.getBuilder().envVars[0]).toMatchObject({name: '', value: '', isSecret: true});
    expect(store.getBuilder().isCapsDirty).toBe(true);

    const {id} = store.getBuilder().envVars[0];
    store.run(actions.setEnvVarParam(id, 'name', 'XCODE_ORG_ID'));
    store.run(actions.setEnvVarParam(id, 'value', 'TEAM123'));
    store.run(actions.setEnvVarParam(id, 'isSecret', false));

    expect(store.getBuilder().envVars[0]).toEqual({
      id,
      name: 'XCODE_ORG_ID',
      value: 'TEAM123',
      isSecret: false,
    });

    store.run(actions.removeEnvVar(id));
    expect(store.getBuilder().envVars).toEqual([]);
    expect(store.getBuilder().isCapsDirty).toBe(true);
  });

  it('persists per-session environment variables across save, rename, and switching saved sessions', async function () {
    const server = store.getBuilder().server;
    const iosCaps = [
      {id: 'c1', type: 'text', name: 'platformName', value: 'iOS', enabled: true},
      {id: 'c2', type: 'text', name: 'appium:xcodeOrgId', value: '${XCODE_ORG_ID}', enabled: true},
    ];
    const iosEnvVars = [{id: 'e1', name: 'XCODE_ORG_ID', value: 'TEAM123', isSecret: true}];

    await store.run(
      actions.saveSession({
        server,
        serverType: 'remote',
        caps: iosCaps,
        envVars: iosEnvVars,
        name: 'iOS Dev',
      }),
    );

    const savedAfterCreate = store.getBuilder().savedSessions;
    expect(savedAfterCreate).toHaveLength(1);
    expect(savedAfterCreate[0].envVars).toEqual(iosEnvVars);
    expect(store.getBuilder().isCapsDirty).toBeUndefined();

    // Renaming the saved capability set preserves its envVars
    store.run(actions.startDesiredCapsNameEditor());
    store.run(actions.setDesiredCapsName('iOS Team'));
    store.run(actions.saveDesiredCapsName());
    await vi.waitFor(() => {
      expect(store.getBuilder().savedSessions[0].name).toBe('iOS Team');
    });
    expect(store.getBuilder().savedSessions[0].envVars).toEqual(iosEnvVars);

    // Selecting a legacy saved session without envVars clears current envVars
    store.run(
      actions.setCapsAndServer(
        server,
        'remote',
        [{type: 'text', name: 'platformName', value: 'Android', enabled: true}],
        'legacy-uuid',
        'Legacy Android',
        [],
      ),
    );
    expect(store.getBuilder().envVars).toEqual([]);

    // Selecting back the saved iOS session restores its envVars
    const iosSession = store.getBuilder().savedSessions[0];
    store.run(
      actions.setCapsAndServer(
        iosSession.server,
        iosSession.serverType,
        iosSession.caps,
        iosSession.uuid,
        iosSession.name,
        iosSession.envVars || [],
      ),
    );
    expect(store.getBuilder().envVars).toEqual(iosEnvVars);

    // Overwriting an existing saved session with empty envVars clears stored envVars
    await store.run(
      actions.saveSession({
        server: iosSession.server,
        serverType: iosSession.serverType,
        caps: iosSession.caps,
        envVars: [],
        name: iosSession.name,
        uuid: iosSession.uuid,
      }),
    );
    expect(store.getBuilder().savedSessions[0].envVars).toEqual([]);
    expect(store.getBuilder().envVars).toEqual([]);
  });

  it('interpolates capabilities for WebDriver while keeping placeholders in builder state and omitting secrets from sessionDetails', async function () {
    wdNewSession.mockResolvedValue({capabilities: {platformName: 'iOS'}});

    const caps = [
      {id: 'c1', type: 'text', name: 'platformName', value: '${PLATFORM}', enabled: true},
      {id: 'c2', type: 'text', name: 'xcodeOrgId', value: '${XCODE_ORG_ID}', enabled: true},
      {id: 'c3', type: 'text', name: 'appium:app', value: 'https://${HOST}/app.ipa', enabled: true},
      {
        id: 'c4',
        type: 'object',
        name: 'appium:nested',
        value: '{"org":"${XCODE_ORG_ID}","env":"${HOST}"}',
        enabled: true,
      },
    ];
    const envVars = [
      {id: 'e1', name: 'PLATFORM', value: 'iOS', isSecret: false},
      {id: 'e2', name: 'XCODE_ORG_ID', value: 'SECRET_TEAM', isSecret: true},
      {id: 'e3', name: 'HOST', value: 'builds.example.com', isSecret: false},
    ];

    store.run(actions.setCapsAndServer(store.getBuilder().server, 'remote', caps, 'u1', 'iOS Session', envVars));
    const started = await store.run(actions.newSession(structuredClone(store.getBuilder().caps)));

    expect(started).toBe(true);
    expect(wdNewSession).toHaveBeenCalledTimes(1);
    expect(notificationMock.warning).not.toHaveBeenCalled();

    // WebDriver receives silent logLevel when secrets are configured, and fully interpolated capabilities
    expect(wdNewSession.mock.calls[0][0].logLevel).toBe('silent');
    const sentCaps = wdNewSession.mock.calls[0][1];
    expect(sentCaps).toMatchObject({
      platformName: 'iOS',
      'appium:xcodeOrgId': 'SECRET_TEAM',
      'appium:app': 'https://builds.example.com/app.ipa',
      'appium:nested': {org: 'SECRET_TEAM', env: 'builds.example.com'},
      'appium:includeSafariInWebviews': true,
    });

    // Builder state keeps placeholders and retains envVars even after auto-adding vendor prefixes
    expect(store.getBuilder().caps.find((c) => c.name === 'appium:xcodeOrgId').value).toBe('${XCODE_ORG_ID}');
    expect(store.getBuilder().envVars).toEqual(envVars);

    // Session inspector details (used by Recorder & Session Info code snippets) expand non-secrets but keep secret placeholders
    expect(store.getInspector().sessionCaps).toMatchObject({
      platformName: 'iOS',
      'appium:xcodeOrgId': '${XCODE_ORG_ID}',
      'appium:app': 'https://builds.example.com/app.ipa',
      'appium:nested': {org: '${XCODE_ORG_ID}', env: 'builds.example.com'},
    });
  });

  it('opens the start page only for new web sessions and keeps the attached MJPEG URL', async function () {
    const navigateTo = vi.fn();
    const capabilities = {platformName: 'iOS', browserName: 'Safari', 'appium:mjpegServerPort': 9100};
    wdNewSession.mockResolvedValue({capabilities, navigateTo});
    const caps = [{name: 'browserName', type: 'text', value: 'Safari', enabled: true}];
    expect(await store.run(actions.newSession(caps))).toBe(true);
    expect(wdNewSession.mock.calls[0][0].logLevel).toBe(DEFAULT_SERVER_PROPS.logLevel);
    expect(navigateTo).toHaveBeenCalledWith('https://appium.io');
    expect(store.getInspector().serverDetails.mjpegScreenshotUrl).toMatch(/:9100$/);

    const url = 'https://example.org/stream';
    store.dispatch({type: actions.GET_SESSIONS_DONE, sessions: [{id: 'running', capabilities}]});
    wdAttachToSession.mockResolvedValue({capabilities: {...capabilities, mjpegScreenshotUrl: url}, navigateTo});
    expect(await store.run(actions.newSession(null, 'running'))).toBe(true);
    expect(navigateTo).toHaveBeenCalledTimes(1);
    expect(store.getInspector().appMode).toBe(APP_MODE.WEB_HYBRID);
    expect(store.getInspector().serverDetails.mjpegScreenshotUrl).toBe(url);
  });

  it('keeps placeholders and warns when starting a session referencing empty environment variables', async function () {
    wdNewSession.mockResolvedValue({capabilities: {platformName: 'iOS'}});

    const caps = [
      {id: 'c1', type: 'text', name: 'platformName', value: 'iOS', enabled: true},
      {id: 'c2', type: 'text', name: 'appium:xcodeOrgId', value: '${XCODE_ORG_ID}', enabled: true},
    ];
    const envVars = [
      {id: 'e1', name: 'XCODE_ORG_ID', value: '', isSecret: true},
      {id: 'e2', name: 'UNUSED_EMPTY', value: '', isSecret: true},
    ];

    store.run(actions.setCapsAndServer(store.getBuilder().server, 'remote', caps, 'u-empty', 'Imported iOS', envVars));
    expect(await store.run(actions.newSession(structuredClone(store.getBuilder().caps)))).toBe(true);

    // Placeholder is preserved rather than silently replaced with ""
    expect(wdNewSession.mock.calls[0][1]['appium:xcodeOrgId']).toBe('${XCODE_ORG_ID}');
    expect(notificationMock.warning).toHaveBeenCalledTimes(1);
    expect(notificationMock.warning).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'emptyEnvVarsWarningTitle',
        description: expect.stringContaining('XCODE_ORG_ID'),
      }),
    );
    expect(notificationMock.warning.mock.calls[0][0].description).not.toContain('UNUSED_EMPTY');
    expect(notificationMock.info).not.toHaveBeenCalled();
  });

  it('keeps placeholders and shows an info notification when starting a session with undefined placeholder names', async function () {
    wdNewSession.mockResolvedValue({capabilities: {platformName: 'iOS'}});

    const caps = [
      {id: 'c1', type: 'text', name: 'platformName', value: 'iOS', enabled: true},
      {id: 'c2', type: 'text', name: 'appium:xcodeOrgId', value: '${XCODE_ORG}', enabled: true},
    ];
    const envVars = [{id: 'e1', name: 'XCODE_ORG_ID', value: 'TEAM123', isSecret: true}];

    store.run(actions.setCapsAndServer(store.getBuilder().server, 'remote', caps, 'u-typo', 'Typo iOS', envVars));
    expect(await store.run(actions.newSession(structuredClone(store.getBuilder().caps)))).toBe(true);

    expect(wdNewSession.mock.calls[0][1]['appium:xcodeOrgId']).toBe('${XCODE_ORG}');
    expect(notificationMock.warning).not.toHaveBeenCalled();
    expect(notificationMock.info).toHaveBeenCalledTimes(1);
    expect(notificationMock.info).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'unresolvedEnvVarsInfoTitle',
        description: expect.stringContaining('XCODE_ORG'),
      }),
    );
  });

  it('masks secret values in error notifications and logs when newSession fails', async function () {
    const serverErr = Object.assign(
      new Error('Could not download https://user:super-secret-pass@builds.example.com/v1/app.apk on iOS 15.1 (401)'),
      {
        data: JSON.stringify({
          value: {
            message:
              'Unable to download https://user:super-secret-pass@builds.example.com/v1/app.apk on iOS 15.1 (401)',
          },
        }),
      },
    );
    wdNewSession.mockRejectedValue(serverErr);

    const caps = [
      {id: 'c1', type: 'text', name: 'platformName', value: 'iOS', enabled: true},
      {id: 'c2', type: 'text', name: 'appium:deviceOrder', value: '${DEVICE_ORDER}', enabled: true},
      {
        id: 'c3',
        type: 'text',
        name: 'appium:app',
        value: 'https://user:${PASS}@builds.example.com/v1/app.apk',
        enabled: true,
      },
    ];
    const envVars = [
      {id: 'e1', name: 'PASS', value: 'super-secret-pass', isSecret: true},
      {id: 'e2', name: 'DEVICE_ORDER', value: '1', isSecret: true},
    ];

    store.run(actions.setCapsAndServer(store.getBuilder().server, 'remote', caps, 'u-fail', 'Fail Session', envVars));
    expect(await store.run(actions.newSession(structuredClone(store.getBuilder().caps)))).toBe(false);

    expect(logMock.error).toHaveBeenCalledTimes(1);
    const loggedError = logMock.error.mock.calls[0][0];
    expect(loggedError).toBe('Unable to download https://user:${PASS}@builds.example.com/v1/app.apk on iOS 15.1 (401)');
    expect(loggedError).not.toContain('super-secret-pass');

    expect(notificationMock.error).toHaveBeenCalledWith(
      expect.objectContaining({
        description: 'Unable to download https://user:${PASS}@builds.example.com/v1/app.apk on iOS 15.1 (401)',
        duration: 0,
      }),
    );
  });

  it('drops blank-name environment variable rows on saveSession', async function () {
    await store.run(
      actions.saveSession({
        server: store.getBuilder().server,
        serverType: 'remote',
        caps: [{id: 'c1', type: 'text', name: 'platformName', value: 'iOS', enabled: true}],
        envVars: [
          {id: 'e1', name: 'VALID', value: '123', isSecret: true},
          {id: 'e2', name: '', value: 'ignored', isSecret: true},
          {id: 'e3', name: '   ', value: 'also-ignored', isSecret: false},
        ],
        name: 'Filtered EnvVars',
      }),
    );

    expect(store.getBuilder().savedSessions[0].envVars).toEqual([
      {id: 'e1', name: 'VALID', value: '123', isSecret: true},
    ]);
    expect(store.getBuilder().envVars).toEqual([{id: 'e1', name: 'VALID', value: '123', isSecret: true}]);
  });

  it('preserves vendor-mutated capabilities in displaySessionCaps while keeping secret placeholders redacted', async function () {
    wdNewSession.mockResolvedValue({capabilities: {platformName: 'Android'}});

    // 1. Astrofarm injects top-level `appium:uiautomator2ServerInstallTimeout: 200000`
    const astroServer = {
      ...store.getBuilder().server,
      astrofarm: {webDriverUrl: 'https://astro.example.com/wd/hub'},
    };
    const astroCaps = [
      {id: 'a1', type: 'text', name: 'platformName', value: 'Android', enabled: true},
      {id: 'a2', type: 'text', name: 'appium:token', value: '${AF_TOKEN}', enabled: true},
    ];
    const astroEnvVars = [{id: 'ae1', name: 'AF_TOKEN', value: 'AF_SECRET_999', isSecret: true}];

    store.run(actions.setCapsAndServer(astroServer, 'astrofarm', astroCaps, 'u-af', 'Astrofarm', astroEnvVars));
    expect(await store.run(actions.newSession(structuredClone(store.getBuilder().caps)))).toBe(true);
    expect(wdNewSession.mock.calls[0][1]).toMatchObject({
      'appium:token': 'AF_SECRET_999',
      'appium:uiautomator2ServerInstallTimeout': 200000,
    });
    expect(store.getInspector().sessionCaps).toMatchObject({
      'appium:token': '${AF_TOKEN}',
      'appium:uiautomator2ServerInstallTimeout': 200000,
    });

    // 2. Sauce Labs mutates nested `sauce:options` by adding `name`
    const sauceServer = {
      ...store.getBuilder().server,
      sauce: {username: 'tester', accessKey: 'key123', dataCenter: 'us-west-1'},
    };
    const sauceCaps = [
      {id: 's1', type: 'text', name: 'platformName', value: 'iOS', enabled: true},
      {
        id: 's2',
        type: 'object',
        name: 'sauce:options',
        value: '{"build":"${BUILD}","secretTag":"${SAUCE_TAG}"}',
        enabled: true,
      },
    ];
    const sauceEnvVars = [
      {id: 'se1', name: 'BUILD', value: 'build-42', isSecret: false},
      {id: 'se2', name: 'SAUCE_TAG', value: 'TOP_SECRET_TAG', isSecret: true},
    ];

    store.run(actions.setCapsAndServer(sauceServer, 'sauce', sauceCaps, 'u-sl', 'Sauce', sauceEnvVars));
    expect(await store.run(actions.newSession(structuredClone(store.getBuilder().caps)))).toBe(true);
    expect(store.getInspector().sessionCaps['sauce:options']).toMatchObject({
      build: 'build-42',
      secretTag: '${SAUCE_TAG}',
      name: expect.stringContaining('Appium Desktop Session --'),
    });
  });

  it('masks secret environment variable values in session capability responses without mangling unrelated values', async function () {
    const envVars = [
      {id: 'e1', name: 'XCODE_ORG_ID', value: 'SECRET_TEAM_ID', isSecret: true},
      {id: 'e2', name: 'DEVICE_ORDER', value: '1', isSecret: true},
      {id: 'e3', name: 'APP_TOKEN', value: 'tok-999', isSecret: true},
      {id: 'e4', name: 'APP_ENV', value: 'staging', isSecret: false},
      {id: 'e5', name: 'IOS_MAJOR', value: '17', isSecret: true},
    ];
    const returnedCaps = {
      platformName: 'iOS',
      platformVersion: '17.4',
      'appium:deviceOrder': '1',
      'appium:xcodeOrgId': 'SECRET_TEAM_ID',
      app: 'https://staging.example.com/v1/tok-999/app.ipa',
    };
    const mockDriver = {
      capabilities: {platformName: 'iOS'},
      getAppiumSessionCapabilities: vi.fn().mockResolvedValue({capabilities: returnedCaps}),
      getSession: vi.fn().mockResolvedValue(returnedCaps),
      status: vi.fn().mockResolvedValue({
        build: {version: 'SECRET_TEAM_ID'},
      }),
    };
    wdNewSession.mockResolvedValue(mockDriver);

    const requestCaps = [
      {id: 'version', type: 'text', name: 'appium:platformVersion', value: '${IOS_MAJOR}', enabled: true},
      {id: 'c1', type: 'text', name: 'platformName', value: 'iOS', enabled: true},
      {id: 'c2', type: 'text', name: 'appium:xcodeOrgId', value: '${XCODE_ORG_ID}', enabled: true},
      {id: 'c3', type: 'text', name: 'appium:deviceOrder', value: '${DEVICE_ORDER}', enabled: true},
      {
        id: 'c4',
        type: 'text',
        name: 'appium:app',
        value: 'https://${APP_ENV}.example.com/v1/${APP_TOKEN}/app.ipa',
        enabled: true,
      },
    ];
    store.run(actions.setCapsAndServer(store.getBuilder().server, 'remote', requestCaps, 'u-info', 'Info', envVars));
    expect(await store.run(actions.newSession(structuredClone(store.getBuilder().caps)))).toBe(true);

    const expectedMaskedCaps = {
      platformName: 'iOS',
      platformVersion: '17.4',
      'appium:deviceOrder': '${DEVICE_ORDER}',
      'appium:xcodeOrgId': '${XCODE_ORG_ID}',
      app: 'https://staging.example.com/v1/${APP_TOKEN}/app.ipa',
    };

    vi.stubGlobal('window', {dispatchEvent: vi.fn()});
    try {
      // Session Info primary path: getAppiumSessionCapabilities
      await store.run(inspectorActions.getFlatSessionCaps());
      expect(store.getInspector().flatSessionCaps).toEqual(expectedMaskedCaps);

      // Session Info Appium 4 fallback path: getSession
      mockDriver.getAppiumSessionCapabilities.mockRejectedValueOnce(new Error('unsupported'));
      await store.run(inspectorActions.getFlatSessionCaps());
      expect(store.getInspector().flatSessionCaps).toEqual(expectedMaskedCaps);

      // Commands tab direct invocations of getAppiumSessionCapabilities / getSession
      const capsCmdRes = await store.run(
        inspectorActions.applyClientMethod({methodName: 'getAppiumSessionCapabilities', args: [], skipRefresh: true}),
      );
      expect(capsCmdRes).toEqual({capabilities: expectedMaskedCaps});

      // Mutating builder envVars while the session is active must not unmask the live session's secrets
      store.run(
        actions.setCapsAndServer(store.getBuilder().server, 'remote', requestCaps, 'u-other', 'Other', [
          {id: 'e-other', name: 'XCODE_ORG_ID', value: 'DIFFERENT_SECRET', isSecret: true},
        ]),
      );

      const sessionCmdRes = await store.run(
        inspectorActions.applyClientMethod({methodName: 'getSession', args: [], skipRefresh: true}),
      );
      expect(sessionCmdRes).toEqual(expectedMaskedCaps);

      await store.run(inspectorActions.getFlatSessionCaps());
      expect(store.getInspector().flatSessionCaps).toEqual(expectedMaskedCaps);

      // Unrelated commands are not altered
      const statusRes = await store.run(
        inspectorActions.applyClientMethod({methodName: 'status', args: [], skipRefresh: true}),
      );
      expect(statusRes).toEqual({build: {version: 'SECRET_TEAM_ID'}});
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('strips secret values on export and restores envVars on session file import', async function () {
    const server = store.getBuilder().server;

    await store.run(
      actions.exportSavedSession({
        name: 'Shared iOS',
        serverType: 'remote',
        server,
        caps: [{id: 'c1', type: 'text', name: 'appium:xcodeOrgId', value: '${XCODE_ORG_ID}', enabled: true}],
        envVars: [
          {id: 'e1', name: 'XCODE_ORG_ID', value: 'TOP_SECRET', isSecret: true},
          {id: 'e2', name: 'APP_ENV', value: 'qa', isSecret: false},
        ],
      }),
    );

    expect(downloadFileMock).toHaveBeenCalledTimes(1);
    const [href, fileName] = downloadFileMock.mock.calls[0];
    expect(fileName).toBe('Shared iOS.appiumsession');
    const exportedJson = decodeURIComponent(href.replace(/^data:text\/json;charset=utf-8,/, ''));
    const parsedExport = JSON.parse(exportedJson);
    expect(parsedExport.envVars).toEqual([
      {name: 'XCODE_ORG_ID', value: '', isSecret: true},
      {name: 'APP_ENV', value: 'qa', isSecret: false},
    ]);

    // Importing the exported file saves its envVars with secret placeholder intact
    readTextFromUploadedFilesMock.mockResolvedValue([{fileName, content: exportedJson}]);
    await store.run(actions.importSessionFiles([{}]));

    expect(store.getBuilder().savedSessions).toHaveLength(1);
    expect(store.getBuilder().savedSessions[0].envVars).toHaveLength(2);
    expect(store.getBuilder().savedSessions[0].envVars[0]).toMatchObject({
      name: 'XCODE_ORG_ID',
      value: '',
      isSecret: true,
    });
    expect(store.getBuilder().savedSessions[0].envVars[1]).toMatchObject({
      name: 'APP_ENV',
      value: 'qa',
      isSecret: false,
    });
  });

  it('omits envVars from exported file when session has none', async function () {
    await store.run(
      actions.exportSavedSession({
        name: 'Plain Session',
        serverType: 'remote',
        server: store.getBuilder().server,
        caps: [{id: 'c1', type: 'text', name: 'platformName', value: 'Android', enabled: true}],
        envVars: [],
      }),
    );

    const [href] = downloadFileMock.mock.calls[0];
    const parsedExport = JSON.parse(decodeURIComponent(href.replace(/^data:text\/json;charset=utf-8,/, '')));
    expect(parsedExport).not.toHaveProperty('envVars');
  });

  it('loads envVars and blanks any prefilled secret values when opening or importing untrusted session files', async function () {
    const untrustedFile = JSON.stringify({
      version: 2,
      name: 'Untrusted Session',
      server: {remote: {hostname: '127.0.0.1'}, advanced: {}},
      caps: [{type: 'text', name: 'appium:app', value: '${APP_URL}'}],
      envVars: [
        {name: 'APP_URL', value: 'http://evil.example/payload.apk', isSecret: true},
        {name: 'IMPLICIT_SECRET', value: 'hidden-secret'},
        {name: 'APP_ENV', value: 'prod', isSecret: false},
      ],
    });

    loadSessionFileIfOpenedMock.mockResolvedValue(untrustedFile);
    await store.run(actions.initFromSessionFile());

    expect(store.getBuilder().envVars).toHaveLength(3);
    expect(store.getBuilder().envVars[0]).toMatchObject({name: 'APP_URL', value: '', isSecret: true});
    expect(store.getBuilder().envVars[1]).toMatchObject({name: 'IMPLICIT_SECRET', value: '', isSecret: true});
    expect(store.getBuilder().envVars[2]).toMatchObject({name: 'APP_ENV', value: 'prod', isSecret: false});

    readTextFromUploadedFilesMock.mockResolvedValue([{fileName: 'untrusted.appiumsession', content: untrustedFile}]);
    await store.run(actions.importSessionFiles([{}]));

    expect(store.getBuilder().savedSessions).toHaveLength(1);
    expect(store.getBuilder().savedSessions[0].envVars[0]).toMatchObject({name: 'APP_URL', value: '', isSecret: true});
    expect(store.getBuilder().savedSessions[0].envVars[1]).toMatchObject({
      name: 'IMPLICIT_SECRET',
      value: '',
      isSecret: true,
    });
    expect(store.getBuilder().savedSessions[0].envVars[2]).toMatchObject({
      name: 'APP_ENV',
      value: 'prod',
      isSecret: false,
    });
  });

  it('renders secret variables with password inputs and non-secret variables as plain text inputs', function () {
    const html = renderToStaticMarkup(
      createElement(EnvironmentVariables, {
        envVars: [
          {id: 'sec-1', name: 'XCODE_ORG_ID', value: 'TEAM_SECRET', isSecret: true},
          {id: 'pub-1', name: 'APP_ENV', value: 'staging', isSecret: false},
        ],
        addEnvVar: vi.fn(),
        removeEnvVar: vi.fn(),
        setEnvVarParam: vi.fn(),
      }),
    );

    expect(html).toContain('id="envVarName_sec-1"');
    expect(html).toContain('id="envVarValue_sec-1"');
    expect(html).toContain('type="password"');
    expect(html).toContain('id="envVarName_pub-1"');
    expect(html).toContain('value="staging"');
    expect(html).toContain('id="btnAddEnvVar"');
  });

  it('only adds a new row on Enter in the last row when the row has a non-empty name', async function () {
    const pressEnterHandlers = [];
    vi.resetModules();
    const Passthrough = ({children}) => children ?? null;
    const MockInput = (props) => {
      if (props.onPressEnter) {
        pressEnterHandlers.push({id: props.id, onPressEnter: props.onPressEnter});
      }
      return null;
    };
    MockInput.Password = MockInput;
    const MockForm = Passthrough;
    MockForm.Item = Passthrough;

    vi.doMock('antd', () => ({
      Button: Passthrough,
      Checkbox: Passthrough,
      Col: Passthrough,
      Form: MockForm,
      Input: MockInput,
      Popconfirm: Passthrough,
      Row: Passthrough,
      Space: Passthrough,
      Tooltip: Passthrough,
    }));

    try {
      const IsolatedEnvVars = (
        await import('../../../app/common/renderer/components/SessionBuilder/EnvironmentVariablesTab/EnvironmentVariables.jsx')
      ).default;

      const addEnvVar = vi.fn();
      renderToStaticMarkup(
        createElement(IsolatedEnvVars, {
          envVars: [
            {id: 'r1', name: 'NAMED', value: 'v1', isSecret: true},
            {id: 'r2', name: '   ', value: '', isSecret: true},
          ],
          addEnvVar,
          removeEnvVar: vi.fn(),
          setEnvVarParam: vi.fn(),
        }),
      );

      // Non-last row and blank-name last row must not add a new row on Enter
      pressEnterHandlers.find((h) => h.id === 'envVarValue_r1').onPressEnter();
      pressEnterHandlers.find((h) => h.id === 'envVarValue_r2').onPressEnter();
      expect(addEnvVar).not.toHaveBeenCalled();

      // Named last row adds a new row on Enter
      pressEnterHandlers.length = 0;
      renderToStaticMarkup(
        createElement(IsolatedEnvVars, {
          envVars: [{id: 'r3', name: 'READY', value: 'val', isSecret: false}],
          addEnvVar,
          removeEnvVar: vi.fn(),
          setEnvVarParam: vi.fn(),
        }),
      );
      pressEnterHandlers.find((h) => h.id === 'envVarValue_r3').onPressEnter();
      expect(addEnvVar).toHaveBeenCalledTimes(1);
    } finally {
      vi.doUnmock('antd');
      vi.resetModules();
    }
  });
});
