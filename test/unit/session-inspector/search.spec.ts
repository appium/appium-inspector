import {beforeEach, describe, expect, it, vi} from 'vitest';

const {runDriver, getSetting, showError} = vi.hoisted(() => ({
  runDriver: vi.fn<(params: Record<string, unknown>) => Promise<Record<string, unknown>>>(),
  getSetting: vi.fn<(key: string) => Promise<unknown>>(),
  showError: vi.fn<(...args: unknown[]) => void>(),
}));

vi.mock('../../../app/common/renderer/lib/appium/inspector-driver.js', () => ({
  default: {instance: () => ({run: runDriver}), clearInstance: vi.fn<() => void>()},
}));
vi.mock('../../../app/common/renderer/polyfills.js', () => ({getSetting}));
vi.mock('../../../app/common/renderer/i18next.js', () => ({default: {t: (key: string) => key}}));
vi.mock('../../../app/common/renderer/actions/SessionBuilder.js', () => ({showError, newSession: vi.fn<() => void>()}));
vi.mock('../../../app/common/renderer/utils/logger.js', () => ({
  log: {
    debug: vi.fn<(...args: unknown[]) => void>(),
    info: vi.fn<(...args: unknown[]) => void>(),
    warn: vi.fn<(...args: unknown[]) => void>(),
    error: vi.fn<(...args: unknown[]) => void>(),
  },
}));

import * as actions from '../../../app/common/renderer/actions/SessionInspector.js';
import {APP_MODE, INSPECTOR_TABS, NATIVE_APP} from '../../../app/common/renderer/constants/session-inspector.js';
import {createInspectorStore} from '../../helpers/inspector-store.js';

function store(initializeContext = true) {
  const {dispatch, getState} = createInspectorStore();
  const setDriver = () =>
    dispatch({
      type: actions.SET_SESSION_DETAILS,
      driver: {},
      featureCaps: {automationName: 'xcuitest'},
      appMode: APP_MODE.NATIVE,
    });
  setDriver();
  if (initializeContext) {
    actions.setContext(NATIVE_APP)(dispatch);
  }
  return {dispatch, getState, setDriver};
}

function pendingResponse() {
  let resolve!: (response: Record<string, unknown>) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<Record<string, unknown>>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return {promise, resolve, reject};
}

const found = (id: string) => ({elements: [{id}], executionTime: 17, variableName: 'els1'});

describe('Search tab command lifecycle', () => {
  beforeEach(() => {
    runDriver.mockReset();
    getSetting.mockReset().mockResolvedValue(false);
    showError.mockReset();
  });

  it('selects Search and requests focus again when it is already selected', () => {
    const {dispatch, getState} = store();
    actions.setLocatorSearchValue('login')(dispatch);
    actions.showLocatorSearch()(dispatch);
    const focus = getState().inspector.locatorSearchFocus;
    actions.showLocatorSearch()(dispatch);
    expect(getState().inspector.selectedInspectorTab).toBe(INSPECTOR_TABS.SEARCH);
    expect(getState().inspector.locatorSearchFocus).toBe(focus + 1);
    expect(getState().inspector.locatorSearchValue).toBe('login');
  });

  it('uses the existing command path and publishes its IDs and measured time', async () => {
    const {dispatch, getState} = store();
    runDriver.mockResolvedValue(found('login'));
    await actions.searchForElement('id', 'login')(dispatch, getState);
    expect(runDriver).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({strategy: 'id', selector: 'login', fetchArray: true}),
    );
    expect(getState().inspector.locatedElements).toEqual(['login']);
    expect(getState().inspector.locatedElementsExecutionTime).toBe(17);
    expect(getState().inspector.isSearchingForElements).toBe(false);
  });

  it('retains results when the strategy and selector are unchanged', async () => {
    const {dispatch, getState} = store();
    actions.setLocatorSearchValue('login')(dispatch);
    runDriver.mockResolvedValue(found('login'));
    await actions.searchForElement('id', 'login')(dispatch, getState);
    actions.setLocatorSearchStrategy('id')(dispatch);
    actions.setLocatorSearchValue('login')(dispatch);
    expect(getState().inspector.locatedElements).toEqual(['login']);
  });

  it('keeps a search while the first native source refresh finishes', async () => {
    const {dispatch, getState} = store(false);
    const response = pendingResponse();
    runDriver.mockReturnValue(response.promise);
    const search = actions.searchForElement('id', 'login')(dispatch, getState);
    await vi.waitFor(() => expect(runDriver).toHaveBeenCalledOnce());
    dispatch({type: actions.SET_SOURCE_AND_SCREENSHOT, currentContext: NATIVE_APP});
    response.resolve(found('login'));
    await search;
    expect(getState().inspector.locatedElements).toEqual(['login']);
  });

  it.each(['context', 'context round trip', 'session', 'expired session', 'query', 'clear'])(
    'discards a pending result after a %s change',
    async (change) => {
      const {dispatch, getState, setDriver} = store();
      const response = pendingResponse();
      runDriver.mockReturnValue(response.promise);
      const search = actions.searchForElement('id', 'login')(dispatch, getState);
      await vi.waitFor(() => expect(runDriver).toHaveBeenCalledOnce());
      if (change.startsWith('context')) {
        actions.setContext('WEBVIEW_1')(dispatch);
        if (change === 'context round trip') {
          actions.setContext(NATIVE_APP)(dispatch);
        }
      } else if (change === 'session') {
        setDriver();
      } else if (change === 'expired session') {
        dispatch({type: actions.SESSION_DONE});
      } else if (change === 'query') {
        actions.setLocatorSearchValue('different')(dispatch);
      } else {
        actions.clearSearchResults()(dispatch);
      }
      response.resolve(found('old'));
      await search;
      expect(getState().inspector.locatedElements).toBeNull();
      expect(getState().inspector.isSearchingForElements).toBe(false);
    },
  );

  it('keeps a newer result when an older request finishes afterwards', async () => {
    const {dispatch, getState} = store();
    const oldResponse = pendingResponse();
    runDriver.mockReturnValueOnce(oldResponse.promise).mockResolvedValueOnce(found('new'));
    const oldSearch = actions.searchForElement('id', 'old')(dispatch, getState);
    await vi.waitFor(() => expect(runDriver).toHaveBeenCalledOnce());
    await actions.searchForElement('id', 'new')(dispatch, getState);
    oldResponse.resolve(found('old'));
    await oldSearch;
    expect(getState().inspector.locatedElements).toEqual(['new']);
  });

  it('finishes a background search without changing the selected tab', async () => {
    const {dispatch, getState} = store();
    const response = pendingResponse();
    runDriver.mockReturnValue(response.promise);
    actions.showLocatorSearch()(dispatch);
    const search = actions.searchForElement('id', 'login')(dispatch, getState);
    await vi.waitFor(() => expect(runDriver).toHaveBeenCalledOnce());
    actions.selectInspectorTab(INSPECTOR_TABS.SOURCE)(dispatch);
    response.resolve(found('login'));
    await search;
    expect(getState().inspector.locatedElements).toEqual(['login']);
    expect(getState().inspector.selectedInspectorTab).toBe(INSPECTOR_TABS.SOURCE);
  });

  it('does not issue a lookup if context changes while settings load', async () => {
    const {dispatch, getState} = store();
    let resolve!: (value: boolean) => void;
    getSetting.mockReturnValueOnce(
      new Promise<boolean>((res) => {
        resolve = res;
      }),
    );
    const search = actions.searchForElement('id', 'login')(dispatch, getState);
    actions.setContext('WEBVIEW_1')(dispatch);
    resolve(false);
    await search;
    expect(runDriver).not.toHaveBeenCalled();
    expect(getState().inspector.isSearchingForElements).toBe(false);
  });

  it('clears busy state after the shared command handler reports an error', async () => {
    const {dispatch, getState} = store();
    runDriver.mockRejectedValue(new Error('Invalid XPath'));
    await actions.searchForElement('xpath', '//*[')(dispatch, getState);
    expect(showError).toHaveBeenCalledOnce();
    expect(getState().inspector.isSearchingForElements).toBe(false);
  });

  it.each(['getPageSource', 'elementClick'])(
    'finishes a failed %s without a secondary exception or recorder entry',
    async (methodName) => {
      const {dispatch, getState} = store();
      actions.startRecording()(dispatch);
      runDriver.mockRejectedValue(new Error('Command failed'));
      await expect(
        actions.applyClientMethod({methodName, elementId: 'missing'})(dispatch, getState),
      ).resolves.toBeUndefined();
      expect(showError).toHaveBeenCalledOnce();
      expect(getState().inspector.methodCallInProgress).toBe(false);
      expect(getState().inspector.recordedActions).toEqual([]);
    },
  );

  it('suppresses an obsolete error after switching contexts', async () => {
    const {dispatch, getState} = store();
    const response = pendingResponse();
    runDriver.mockReturnValue(response.promise);
    const search = actions.searchForElement('id', 'login')(dispatch, getState);
    await vi.waitFor(() => expect(runDriver).toHaveBeenCalledOnce());
    actions.setContext('WEBVIEW_1')(dispatch);
    response.reject(new Error('Old context error'));
    await search;
    expect(showError).not.toHaveBeenCalled();
  });

  it('clears stale element bounds when context changes during retrieval', async () => {
    const {dispatch, getState} = store();
    const response = pendingResponse();
    runDriver.mockReturnValue(response.promise);
    const selection = actions.selectLocatedElement('old')(dispatch, getState);
    await vi.waitFor(() => expect(runDriver).toHaveBeenCalledOnce());
    actions.setContext('WEBVIEW_1')(dispatch);
    response.resolve({commandRes: {x: 1, y: 2, width: 3, height: 4}});
    await selection;
    expect(getState().inspector.locatedElement).toBeNull();
    expect(getState().inspector.searchedForElementBounds).toBeNull();
  });

  it('clamps native-only strategies in a webview and preserves supported ones', () => {
    const {dispatch, getState} = store();
    actions.setLocatorSearchStrategy('-ios class chain')(dispatch);
    actions.setContext('WEBVIEW_1')(dispatch);
    expect(getState().inspector.locatorSearchStrategy).toBe('css selector');
    actions.setLocatorSearchStrategy('xpath')(dispatch);
    actions.setContext(NATIVE_APP)(dispatch);
    expect(getState().inspector.locatorSearchStrategy).toBe('xpath');
  });
});
