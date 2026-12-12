import {fileURLToPath} from 'node:url';

import {startServer} from '@appium/fake-driver';
import {afterAll, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';

const {showError} = vi.hoisted(() => ({showError: vi.fn<(...args: unknown[]) => void>()}));
vi.mock('../../app/common/renderer/polyfills.js', () => ({getSetting: async () => false}));
vi.mock('../../app/common/renderer/i18next.js', () => ({default: {t: (key: string) => key}}));
vi.mock('../../app/common/renderer/actions/SessionBuilder.js', () => ({showError, newSession: vi.fn<() => void>()}));

import * as actions from '../../app/common/renderer/actions/SessionInspector.js';
import {APP_MODE} from '../../app/common/renderer/constants/session-inspector.js';
import InspectorDriver from '../../app/common/renderer/lib/appium/inspector-driver.js';
import WDSessionStarter from '../../app/common/renderer/lib/appium/session-starter.js';
import {createInspectorStore} from '../helpers/inspector-store.js';

const port = 12133;
let server: Awaited<ReturnType<typeof startServer>>;
let driver: Awaited<ReturnType<typeof WDSessionStarter.newSession>>;

function store() {
  const {dispatch, getState} = createInspectorStore();
  dispatch({
    type: actions.SET_SESSION_DETAILS,
    driver,
    featureCaps: {automationName: 'fake'},
    appMode: APP_MODE.NATIVE,
  });
  return {dispatch, getState};
}

describe('Search tab through the FakeDriver HTTP server', () => {
  beforeAll(async () => {
    vi.stubGlobal('window', {dispatchEvent: () => true});
    server = await startServer(port, '127.0.0.1');
    driver = await WDSessionStarter.newSession(
      {hostname: '127.0.0.1', port, path: '/', connectionRetryCount: 0},
      {
        platformName: 'Fake',
        'appium:deviceName': 'Fake',
        'appium:app': fileURLToPath(new URL('../fixtures/fake-app.xml', import.meta.url)),
      },
    );
  });

  beforeEach(() => {
    InspectorDriver.clearInstance();
    showError.mockReset();
  });

  afterAll(async () => {
    try {
      await driver.cmd('deleteSession');
    } finally {
      await server.close();
      InspectorDriver.clearInstance();
      vi.unstubAllGlobals();
    }
  });

  it('searches and records an element tap using the existing array variable', async () => {
    const {dispatch, getState} = store();
    actions.startRecording()(dispatch);
    await actions.searchForElement('id', 'input')(dispatch, getState);
    const elementId = getState().inspector.locatedElements?.[0];
    expect(typeof elementId).toBe('string');
    expect(getState().inspector.locatedElementsExecutionTime).toBeGreaterThanOrEqual(0);
    await actions.applyClientMethod({methodName: 'elementClick', elementId})(dispatch, getState);
    expect(getState().inspector.recordedActions).toEqual([
      {action: 'findAndAssign', params: ['id', 'input', 'els1', true]},
      {action: 'elementClick', params: ['els1', 0]},
    ]);
    expect(showError).not.toHaveBeenCalled();
  });

  it('retains an empty result without treating it as an error', async () => {
    const {dispatch, getState} = store();
    await actions.searchForElement('xpath', '//MissingElement')(dispatch, getState);
    expect(getState().inspector.locatedElements).toEqual([]);
    expect(getState().inspector.isSearchingForElements).toBe(false);
    expect(showError).not.toHaveBeenCalled();
  });

  it('reports a selector failure once and allows a subsequent search', async () => {
    const {dispatch, getState} = store();
    await actions.searchForElement('xpath', '//*[')(dispatch, getState);
    expect(showError).toHaveBeenCalledOnce();
    expect(getState().inspector.isSearchingForElements).toBe(false);
    await actions.searchForElement('id', 'input')(dispatch, getState);
    expect(getState().inspector.locatedElements).toHaveLength(1);
    expect(getState().inspector.isSearchingForElements).toBe(false);
  });
});
