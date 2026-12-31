import type {Options} from '@wdio/types';
import {isTimeoutError} from 'ky';
import sanitize from 'sanitize-filename';

import {
  SAVED_SESSIONS,
  SERVER_ARGS,
  SESSION_SERVER_PARAMS,
  SESSION_SERVER_TYPE,
  VISIBLE_PROVIDERS,
} from '../../shared/setting-defs.js';
import {CAPABILITY_TEMPLATES} from '../constants/capability-templates.js';
import {
  CAPABILITY_TYPES,
  DEFAULT_SESSION_NAME,
  SERVER_TYPES,
  SESSION_BUILDER_TABS,
  SESSION_FILE_VERSIONS,
} from '../constants/session-builder.js';
import type {CapabilityType, ServerType, SessionBuilderTab} from '../constants/session-builder.js';
import {APP_MODE} from '../constants/session-inspector.js';
import {DEFAULT_SERVER_PROPS} from '../constants/webdriver.js';
import i18n from '../i18next.js';
import type WDSessionDriver from '../lib/appium/session-driver.js';
import WDSessionStarter from '../lib/appium/session-starter.js';
import type {VendorProperties} from '../lib/vendor/base.js';
import {VENDOR_MAP} from '../lib/vendor/map.js';
import {getSetting, loadSessionFileIfOpened, setSetting} from '../polyfills.js';
import type {AppThunk} from '../store.js';
import type {CapabilityEntry} from '../types/capabilities.js';
import type {ParsedSessionFile, SessionBuilderState} from '../types/session-builder.js';
import type {ServerDetails} from '../types/session-inspector.js';
import type {SavedSession, SessionCapabilities, SessionServer} from '../types/session.js';
import {
  fetchSessionInformation,
  formatSeleniumGridSessions,
  unwrapTestMuAICaps,
} from '../utils/attaching-to-session.js';
import type {KeySessionCaps, RunningSession} from '../utils/attaching-to-session.js';
import {isEmpty, omit} from '../utils/common.js';
import {downloadFile, readTextFromUploadedFiles} from '../utils/file-handling.js';
import {log} from '../utils/logger.js';
import {notification} from '../utils/notification.js';
import {addVendorPrefixes, getCapValue, getRandomId, withTextValue} from '../utils/other.js';
import {parseSessionFileContents} from '../utils/sessionfile-parsing.js';
import {sanitizeUrlState} from '../utils/url-state.js';
import {quitSession, setSessionDetails} from './SessionInspector.js';

export const NEW_SESSION_REQUESTED = 'NEW_SESSION_REQUESTED';
export const NEW_SESSION_LOADING = 'NEW_SESSION_LOADING';
export const NEW_SESSION_DONE = 'NEW_SESSION_DONE';
export const CHANGE_CAPABILITY = 'CHANGE_CAPABILITY';
export const SAVE_SESSION_REQUESTED = 'SAVE_SESSION_REQUESTED';
export const SAVE_SESSION_DONE = 'SAVE_SESSION_DONE';
export const GET_SAVED_SESSIONS_REQUESTED = 'GET_SAVED_SESSIONS_REQUESTED';
export const GET_SAVED_SESSIONS_DONE = 'GET_SAVED_SESSIONS_DONE';
export const SET_CAPABILITY_PARAM = 'SET_CAPABILITY_PARAM';
export const ADD_CAPABILITY = 'ADD_CAPABILITY';
export const REMOVE_CAPABILITY = 'REMOVE_CAPABILITY';
export const SWITCHED_TABS = 'SWITCHED_TABS';
export const SET_CAPS_AND_SERVER = 'SET_CAPS_AND_SERVER';
export const LOAD_CAPABILITY_TEMPLATE = 'LOAD_CAPABILITY_TEMPLATE';
export const SAVE_AS_MODAL_REQUESTED = 'SAVE_AS_MODAL_REQUESTED';
export const HIDE_SAVE_AS_MODAL_REQUESTED = 'HIDE_SAVE_AS_MODAL_REQUESTED';
export const SET_SAVE_AS_TEXT = 'SET_SAVE_AS_TEXT';
export const DELETE_SAVED_SESSION_REQUESTED = 'DELETE_SAVED_SESSION_REQUESTED';
export const DELETE_SAVED_SESSION_DONE = 'DELETE_SAVED_SESSION_DONE';
export const CHANGE_SERVER_TYPE = 'CHANGE_SERVER_TYPE';
export const SET_SERVER_PARAM = 'SET_SERVER_PARAM';
export const SET_SERVER = 'SET_SERVER';

export const GET_SESSIONS_REQUESTED = 'GET_SESSIONS_REQUESTED';
export const GET_SESSIONS_DONE = 'GET_SESSIONS_DONE';

export const ENABLE_DESIRED_CAPS_NAME_EDITOR = 'ENABLE_DESIRED_CAPS_NAME_EDITOR';
export const ABORT_DESIRED_CAPS_NAME_EDITOR = 'ABORT_DESIRED_CAPS_NAME_EDITOR';
export const SAVE_DESIRED_CAPS_NAME = 'SAVE_DESIRED_CAPS_NAME';
export const SET_DESIRED_CAPS_NAME = 'SET_DESIRED_CAPS_NAME';

export const ENABLE_DESIRED_CAPS_EDITOR = 'ENABLE_DESIRED_CAPS_EDITOR';
export const ABORT_DESIRED_CAPS_EDITOR = 'ABORT_DESIRED_CAPS_EDITOR';
export const SAVE_RAW_DESIRED_CAPS = 'SAVE_RAW_DESIRED_CAPS';
export const SET_RAW_DESIRED_CAPS = 'SET_RAW_DESIRED_CAPS';
export const SHOW_DESIRED_CAPS_JSON_ERROR = 'SHOW_DESIRED_CAPS_JSON_ERROR';

export const IS_ADDING_CLOUD_PROVIDER = 'IS_ADDING_CLOUD_PROVIDER';

export const SET_PROVIDERS = 'SET_PROVIDERS';

export const SET_ADD_VENDOR_PREFIXES = 'SET_ADD_VENDOR_PREFIXES';

export const SET_CAPABILITY_NAME_ERROR = 'SET_CAPABILITY_NAME_ERROR';
export const SET_STATE_FROM_URL = 'SET_STATE_FROM_URL';
export const SET_STATE_FROM_FILE = 'SET_STATE_FROM_FILE';

export const SESSION_UPLOAD_REQUESTED = 'SESSION_UPLOAD_REQUESTED';
export const SESSION_UPLOAD_DONE = 'SESSION_UPLOAD_DONE';

const CAPS_NEW_COMMAND = 'appium:newCommandTimeout';
const CAPS_NATIVE_WEB_SCREENSHOT = 'appium:nativeWebScreenshot';
const CAPS_INCLUDE_SAFARI_IN_WEBVIEWS = 'appium:includeSafariInWebviews';

const AUTO_START_URL_PARAM = '1'; // what should be passed in to ?autoStart= to turn it on

const MJPEG_CAP = 'mjpegScreenshotUrl';
const MJPEG_PORT_CAP = 'mjpegServerPort';

// Multiple requests sometimes send a new session request
// after establishing a session.
// This situation could happen easier on cloud vendors,
// so let's set zero so far.
// TODO: increase this retry when we get issues
export const CONN_RETRIES = 0;
const CONN_TIMEOUT = 5 * 60 * 1000;

// 1 hour default newCommandTimeout
const NEW_COMMAND_TIMEOUT_SEC = 3600;

let isFirstRun = true; // we only want to auto start a session on a first run

/**
 * Build the capabilities object that is sent to the server.
 * Disabled capabilities are left out, and values go through {@link getCapValue}.
 */
export function getCapsObject(caps: CapabilityEntry[]): SessionCapabilities {
  return Object.assign({}, ...caps.filter((cap) => cap.enabled).map((cap) => ({[String(cap.name)]: getCapValue(cap)})));
}

interface ShowErrorParams {
  methodName?: string | number | null;
  secs?: number;
  url?: string | null;
}

/** The error properties that are checked to find a message to show */
export interface ErrorLike {
  message?: string;
  code?: string;
  data?: unknown;
  'jsonwire-error'?: {status: number};
}

export function showError(e: ErrorLike, params: ShowErrorParams = {methodName: null, secs: 5, url: null}) {
  const {secs, url} = params;
  let {methodName} = params;
  let errMessage: unknown;
  if (e['jsonwire-error'] && e['jsonwire-error'].status === 7) {
    // FIXME: we probably should set 'findElement' as the method name
    // if it is also number.
    if (methodName === 10) {
      methodName = 'findElements';
    }
    errMessage = i18n.t('findElementFailure', {methodName});
    if (e.message) {
      errMessage += ` Original error: '${e.message}'`;
    }
  } else if (e.data) {
    try {
      e.data = JSON.parse(e.data as string);
    } catch {}
    const {value} = e.data as {value?: {message?: string}};
    if (value?.message) {
      errMessage = value.message;
    } else {
      errMessage = e.data;
    }
  } else if (e.message) {
    errMessage = e.message;
  } else if (e.code) {
    errMessage = e.code;
  } else {
    errMessage = i18n.t('Could not start session');
  }
  if (
    typeof errMessage === 'string' &&
    (errMessage === 'ECONNREFUSED' ||
      errMessage.includes('Failed to fetch') ||
      errMessage.includes('The requested resource could not be found'))
  ) {
    errMessage = i18n.t('couldNotConnect', {url});
  }

  log.error(errMessage);
  notification.error({
    title: methodName ? i18n.t('callToMethodFailed', {methodName}) : i18n.t('Error'),
    description: errMessage as string,
    duration: secs,
  });
}

/**
 * Change the caps object, along with the server details and then go back to the new session tab
 */
export function setCapsAndServer(
  server: SessionServer,
  serverType: ServerType,
  caps: CapabilityEntry[],
  uuid?: string | null,
  name?: string | null,
): AppThunk {
  return (dispatch) => {
    dispatch({type: SET_CAPS_AND_SERVER, server, serverType, caps, uuid, name});
  };
}

/** Replace the current capabilities without changing other session details. */
export function loadCapabilityTemplate(templateId: string): AppThunk {
  return (dispatch) => {
    const template = CAPABILITY_TEMPLATES.find(({id}) => id === templateId);
    if (template) {
      const caps = Object.entries(template.caps).map(([name, value]) => ({
        id: getRandomId(),
        enabled: true,
        type: CAPABILITY_TYPES.TEXT,
        name,
        value,
      }));
      dispatch({
        type: LOAD_CAPABILITY_TEMPLATE,
        caps,
      });
    }
  };
}

/**
 * Change a single desired capability
 */
export function changeCapability(key: string, value: unknown): AppThunk {
  return (dispatch) => {
    dispatch({type: CHANGE_CAPABILITY, key, value});
  };
}

/**
 * Push a capability to the list
 */
export function addCapability(): AppThunk {
  return (dispatch) => {
    dispatch({type: ADD_CAPABILITY});
  };
}

/**
 * Update value of a capability parameter
 */
export function setCapabilityParam(id: string, name: string, value: unknown): AppThunk {
  return (dispatch) => {
    dispatch({type: SET_CAPABILITY_PARAM, id, name, value});
  };
}

/**
 * Delete a capability from the list
 */
export function removeCapability(id: string): AppThunk {
  return (dispatch) => {
    dispatch({type: REMOVE_CAPABILITY, id});
  };
}

/**
 * Start a new appium session with the given caps
 */
export function newSession(
  originalCaps: CapabilityEntry[] | null,
  attachSessId: string | null = null,
): AppThunk<Promise<boolean>> {
  return async (dispatch, getState) => {
    let session = getState().builder;

    // first add vendor prefixes to caps if requested
    let prefixedCaps = originalCaps;
    if (!attachSessId && session.addVendorPrefixes) {
      const {server, serverType, capsUUID, capsName} = session;
      prefixedCaps = addVendorPrefixes(originalCaps as CapabilityEntry[]); // only null when attaching
      setCapsAndServer(server, serverType, prefixedCaps, capsUUID, capsName)(dispatch, getState);
    }

    dispatch({type: NEW_SESSION_REQUESTED});

    let sessionCaps = prefixedCaps ? getCapsObject(prefixedCaps) : {};
    sessionCaps = addCustomCaps(sessionCaps);

    const vendorProperties = await retrieveVendorProperties({
      server: session.server,
      serverType: session.serverType,
      sessionCaps,
    });

    if (!vendorProperties) {
      return false;
    }

    dispatch({type: NEW_SESSION_LOADING});

    const {serverOpts, serverDetails} = buildServerConnection(vendorProperties);

    // If a newCommandTimeout wasn't provided, set it to 60 * 60 so that sessions don't close on users in short term.
    // I saw sometimes infinite session timeout was not so good for cloud providers.
    // So, let me define this value as NEW_COMMAND_TIMEOUT_SEC by default.
    if (sessionCaps[CAPS_NEW_COMMAND] === undefined) {
      sessionCaps[CAPS_NEW_COMMAND] = NEW_COMMAND_TIMEOUT_SEC;
    }

    let driver: Awaited<ReturnType<typeof WDSessionStarter.newSession>>;
    try {
      driver = attachSessId
        ? await attachToRunningSession(attachSessId, session, serverOpts, serverDetails)
        : await WDSessionStarter.newSession(serverOpts, sessionCaps);
    } catch (err) {
      showError(err, {secs: 0, url: serverDetails.serverUrl});
      return false;
    } finally {
      dispatch({type: NEW_SESSION_DONE});
      // Save the current server settings
      await setSetting(SESSION_SERVER_PARAMS, session.server);
    }

    const appMode = getAppMode(driver, sessionCaps, attachSessId);
    if (appMode === APP_MODE.WEB_HYBRID && !attachSessId) {
      // The homepage arg in ChromeDriver is not working with Appium. iOS can have a default url, but
      // we want to keep the process equal to prevent complexity so we launch a default url here to make
      // sure we don't start with an empty page which will not show proper HTML in the inspector
      // Don't hijack the page when attaching to an existing session.
      try {
        await driver.navigateTo('https://appium.io');
      } catch {}
    }
    const mjpegScreenshotUrl = getMjpegScreenshotUrl(driver, session.serverType, serverDetails.serverUrlParts);

    const action = setSessionDetails({
      serverDetails: {...serverDetails, mjpegScreenshotUrl},
      driver,
      sessionCaps,
      appMode,
      isUsingMjpegMode: mjpegScreenshotUrl !== null,
    });
    action(dispatch, getState);
    return true;
  };
}

interface SaveSessionParams {
  server: SessionServer;
  serverType: ServerType;
  caps: CapabilityEntry[];
  name: string;
  uuid?: string | null;
}

/**
 * Saves the caps and server details
 */
export function saveSession(sessionParams: SaveSessionParams, checkDuplicateName = false): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    const {server, serverType, caps, name, uuid: foundUUID} = sessionParams;
    const savedSessions: SavedSession[] = structuredClone(await getSetting(SAVED_SESSIONS)) || [];
    if (checkDuplicateName) {
      const duplicateSessionNameExists = savedSessions.some((session) => session.name === name);
      if (duplicateSessionNameExists) {
        dispatch({type: SET_CAPABILITY_NAME_ERROR});
        return;
      }
    }
    dispatch({type: SAVE_SESSION_REQUESTED});

    let uuid = foundUUID;
    if (!uuid) {
      // If it's a new session, add it to the list
      uuid = getRandomId();
      const newSavedSession = {
        date: Date.now(),
        name,
        uuid,
        caps,
        server,
        serverType,
      };
      savedSessions.push(newSavedSession);
    } else {
      // If it's an existing session, overwrite it
      for (const session of savedSessions) {
        if (session.uuid === uuid) {
          session.name = name;
          session.caps = caps;
          session.server = server;
          session.serverType = serverType;
          break;
        }
      }
    }
    await setSetting(SAVED_SESSIONS, savedSessions);
    await getSavedSessions()(dispatch, getState);
    dispatch({type: SET_CAPS_AND_SERVER, server, serverType, caps, uuid, name});
    dispatch({type: SAVE_SESSION_DONE});
  };
}

/**
 * Get the sessions saved by the user
 */
export function getSavedSessions(): AppThunk<Promise<void>> {
  return async (dispatch) => {
    dispatch({type: GET_SAVED_SESSIONS_REQUESTED});
    let savedSessions = await getSetting(SAVED_SESSIONS);
    dispatch({type: GET_SAVED_SESSIONS_DONE, savedSessions});
  };
}

/**
 * Switch to a different Session Builder tab
 */
export function switchTabs(key: SessionBuilderTab): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    dispatch({type: SWITCHED_TABS, key});
    // if switching to Attach to Session tab, also retrieve the running sessions
    if (key === SESSION_BUILDER_TABS.ATTACH_TO_SESSION) {
      await getRunningSessions()(dispatch, getState);
    }
  };
}

/**
 * Open a 'Save As' modal
 */
export function requestSaveAsModal(): AppThunk {
  return (dispatch) => {
    dispatch({type: SAVE_AS_MODAL_REQUESTED});
  };
}

/**
 * Hide the 'Save As' modal
 */
export function hideSaveAsModal(): AppThunk {
  return (dispatch) => {
    dispatch({type: HIDE_SAVE_AS_MODAL_REQUESTED});
  };
}

/**
 * Set the text to save capabilities as
 */
export function setSaveAsText(saveAsText: string): AppThunk {
  return (dispatch) => {
    dispatch({type: SET_SAVE_AS_TEXT, saveAsText});
  };
}

/**
 * Delete a saved session
 */
export function deleteSavedSession(uuid: string): AppThunk<Promise<void>> {
  return async (dispatch) => {
    dispatch({type: DELETE_SAVED_SESSION_REQUESTED, uuid});
    let savedSessions = await getSetting(SAVED_SESSIONS);
    let newSessions = savedSessions.filter((session) => session.uuid !== uuid);
    await setSetting(SAVED_SESSIONS, newSessions);
    dispatch({type: DELETE_SAVED_SESSION_DONE});
    dispatch({type: GET_SAVED_SESSIONS_DONE, savedSessions: newSessions});
  };
}

/**
 * Change the server type
 */
export function changeServerType(serverType: ServerType): AppThunk<Promise<void>> {
  return async (dispatch) => {
    await setSetting(SESSION_SERVER_TYPE, serverType);
    dispatch({type: CHANGE_SERVER_TYPE, serverType});
  };
}

/**
 * Set a server parameter (host, port, etc...)
 */
export function setServerParam(name: string, value: unknown, serverType?: ServerType): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    serverType = serverType || getState().builder.serverType;
    await setSetting(SESSION_SERVER_TYPE, serverType);
    dispatch({type: SET_SERVER_PARAM, serverType, name, value});
  };
}

/**
 * Set the local server hostname and port to whatever was saved in 'actions/StartServer.js' so that it
 * defaults to what the currently running appium server is
 */
export function setLocalServerParams(): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    let serverArgs = await getSetting(SERVER_ARGS);
    // Get saved server args from settings and set local server settings to it. If there are no saved args, set local
    // host and port to undefined
    if (serverArgs) {
      dispatch({
        type: SET_SERVER_PARAM,
        serverType: SERVER_TYPES.LOCAL,
        name: 'port',
        value: serverArgs.port,
      });
      dispatch({
        type: SET_SERVER_PARAM,
        serverType: SERVER_TYPES.LOCAL,
        name: 'hostname',
        value: 'localhost',
      });
    } else {
      dispatch({
        type: SET_SERVER_PARAM,
        serverType: SERVER_TYPES.LOCAL,
        name: 'port',
        value: undefined,
      });
      dispatch({
        type: SET_SERVER_PARAM,
        serverType: SERVER_TYPES.LOCAL,
        name: 'hostname',
        value: undefined,
      });
      if (getState().builder.serverType === 'local') {
        const action = changeServerType('remote');
        await action(dispatch, getState);
      }
    }
  };
}

/**
 * Set the server parameters to whatever they were last saved as.
 * Params are saved whenever there's a new session
 */
export function setSavedServerParams(): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    let server = await getSetting(SESSION_SERVER_PARAMS);
    let serverType = await getSetting(SESSION_SERVER_TYPE);
    let currentProviders = getState().builder.visibleProviders;

    if (server) {
      // if we have a cloud provider as a saved server, but for some reason the
      // cloud provider is no longer in the list, revert server type to remote
      if (serverType && Object.values(SERVER_TYPES).includes(serverType) && !currentProviders.includes(serverType)) {
        serverType = SERVER_TYPES.REMOTE;
      }
      dispatch({type: SET_SERVER, server, serverType});
    }
  };
}

/**
 * Checks if the app was launched by opening a file -
 * if yes, switch to capability builder and set the current details from the file contents
 */
export function initFromSessionFile(): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    let sessionFileString;
    try {
      sessionFileString = await loadSessionFileIfOpened();
    } catch (err) {
      log.warn(`Error loading session file on startup: ${err.message}`);
    }
    if (!sessionFileString) {
      return;
    }
    const sessionJSON = parseAndValidateSessionFileString(sessionFileString);
    if (sessionJSON) {
      dispatch({type: SET_STATE_FROM_FILE, sessionJSON});
      await switchTabs(SESSION_BUILDER_TABS.CAPS_BUILDER)(dispatch, getState);
    } else {
      notification.error({
        title: i18n.t('invalidSessionFile'),
        duration: 0,
      });
    }
  };
}

/**
 * Reads one or more .appiumsession files, then extracts, validates, and saves
 * their details as new session sets.
 * Duplicate session names are intentionally OK
 */
export function importSessionFiles(fileList: File[]): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    dispatch({type: SESSION_UPLOAD_REQUESTED});
    const sessions = await readTextFromUploadedFiles(fileList);
    const invalidSessionFiles: string[] = [];
    const parsedSessions: ParsedSessionFile[] = [];
    for (const session of sessions) {
      // Some error occurred while reading the uploaded file
      if (session.error || session.content === undefined) {
        invalidSessionFiles.push(session.fileName);
        continue;
      }
      const sessionJSON = parseAndValidateSessionFileString(session.content);
      if (!sessionJSON) {
        invalidSessionFiles.push(session.fileName);
        continue;
      }
      parsedSessions.push(sessionJSON);
    }

    for (const parsedSession of parsedSessions) {
      await saveSession(parsedSession)(dispatch, getState);
    }
    dispatch({type: SESSION_UPLOAD_DONE});

    if (!isEmpty(invalidSessionFiles)) {
      notification.error({
        title: i18n.t('unableToImportSessionFiles', {fileNames: invalidSessionFiles.join(', ')}),
        duration: 0,
      });
    }
  };
}

/**
 * Packages the current server and capability details in an .appiumsession file
 */
export function exportSavedSession(session: SavedSession): AppThunk<Promise<void>> {
  return async () => {
    const cleanedName = session.name?.trim() || DEFAULT_SESSION_NAME;
    const cleanedServer = {
      [session.serverType]: session.server[session.serverType],
      [SERVER_TYPES.ADVANCED]: session.server[SERVER_TYPES.ADVANCED],
    };
    const cleanedCaps = session.caps.map((cap) => omit(cap, 'id'));
    const sessionFileDetails = {
      version: SESSION_FILE_VERSIONS.LATEST,
      name: cleanedName,
      server: cleanedServer,
      caps: cleanedCaps,
    };
    const href = `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify(sessionFileDetails, null, 2))}`;
    const escapedName = sanitize(cleanedName, {replacement: '_'});
    const fileName = `${escapedName}.appiumsession`;
    downloadFile(href, fileName);
  };
}

/**
 * Retrieve all running sessions for the currently configured server details
 */
export function getRunningSessions(): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    const avoidServerTypes = ['sauce'];
    const state = getState().builder;
    const {server, serverType} = state;
    const vendorProperties = await retrieveVendorProperties({
      server,
      serverType,
      sessionCaps: {},
    });

    if (!vendorProperties) {
      return;
    }

    let {path, host, port, username, accessKey, https, headers} = vendorProperties;

    if (username && accessKey) {
      const authToken = btoa(`${username}:${accessKey}`);

      headers = {
        ...headers,
        Authorization: `Basic ${authToken}`,
      };
    }

    // if we have a standard remote server, fill out connection info based on placeholder defaults
    // in case the user hasn't adjusted those fields
    if (serverType === SERVER_TYPES.REMOTE) {
      host = host || DEFAULT_SERVER_PROPS.hostname;
      port = port || DEFAULT_SERVER_PROPS.port;
      path = path || DEFAULT_SERVER_PROPS.path;
    }

    // no need to get sessions if we don't have complete server info
    if (!host || !port || !path) {
      showError(new Error(i18n.t('missingServerInfo')));
      return;
    }

    dispatch({type: GET_SESSIONS_REQUESTED});
    if (avoidServerTypes.includes(serverType)) {
      dispatch({type: GET_SESSIONS_DONE});
      return;
    }

    if (serverType === SERVER_TYPES.TESTMUAI) {
      const sessions = await fetchTestMuAISessions(host, headers);
      dispatch({type: GET_SESSIONS_DONE, sessions});
      return;
    }

    const protocol = https ? 'https' : 'http';
    const adjPath = path.endsWith('/') ? path : `${path}/`;
    const baseUrl = `${protocol}://${host}:${port}${adjPath}`;
    const sessions = await fetchAllSessions(baseUrl, headers);
    dispatch({type: GET_SESSIONS_DONE, sessions});
  };
}

export function startDesiredCapsNameEditor(): AppThunk {
  return (dispatch) => {
    dispatch({type: ENABLE_DESIRED_CAPS_NAME_EDITOR});
  };
}

export function abortDesiredCapsNameEditor(): AppThunk {
  return (dispatch) => {
    dispatch({type: ABORT_DESIRED_CAPS_NAME_EDITOR});
  };
}

export function saveDesiredCapsName(): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    const {server, serverType, caps, capsUUID, desiredCapsName} = getState().builder;
    dispatch({type: SAVE_DESIRED_CAPS_NAME, name: desiredCapsName});
    await saveSession({server, serverType, caps, name: desiredCapsName as string, uuid: capsUUID}, true)(
      dispatch,
      getState,
    );
  };
}

export function setDesiredCapsName(desiredCapsName: string): AppThunk {
  return (dispatch) => {
    dispatch({type: SET_DESIRED_CAPS_NAME, desiredCapsName});
  };
}

export function startDesiredCapsEditor(): AppThunk {
  return (dispatch) => {
    dispatch({type: ENABLE_DESIRED_CAPS_EDITOR});
  };
}

export function abortDesiredCapsEditor(): AppThunk {
  return (dispatch) => {
    dispatch({type: ABORT_DESIRED_CAPS_EDITOR});
  };
}

/**
 * Overwrite the current caps array with the raw data:
 * - New caps get a new id, type, and enabled state set to true;
 * - Existing caps keep their id and enabled state, but their type is updated;
 * - Object values that did not change keep their text, including its formatting.
 */
export function saveRawDesiredCaps(currentCapsArray: CapabilityEntry[], rawDesiredCaps: string): AppThunk {
  return (dispatch) => {
    try {
      const rawCapsObj = JSON.parse(rawDesiredCaps);

      // Since the user may change the order of existing caps in the raw array,
      // we cannot use the element index - however, since the raw cap names are unique
      // (due to being JSON keys), use that as the identifier.
      // But if the user has changed the name of an existing cap, treat it as a new cap.

      // First, convert the current caps array to an object, in order to use name indexing.
      // This also removes any entries with duplicate names (the capability builder allows duplicates),
      // which is fine, since JSON only allows the latest entry anyway.
      const currentCapsObj = Object.fromEntries(currentCapsArray.map((cap) => [cap.name, omit(cap, 'name')]));

      // Translate the raw caps JSON to array format
      const newCapsArray = Object.entries(rawCapsObj).map(([name, value]) => {
        const currentCap: CapabilityEntry | undefined = currentCapsObj[name];
        const newCap = withTextValue({
          id: getRandomId(),
          enabled: true,
          ...currentCap, // overrides id and enabled, if present
          type: (typeof value === 'string' ? 'text' : typeof value) as CapabilityType,
          name,
          value,
        });
        const isSameObject =
          newCap.type === CAPABILITY_TYPES.OBJECT &&
          typeof currentCap?.value === 'string' &&
          JSON.stringify(getCapValue(currentCap)) === newCap.value;
        return isSameObject ? {...newCap, value: currentCap.value} : newCap;
      });
      dispatch({type: SAVE_RAW_DESIRED_CAPS, caps: newCapsArray});
    } catch (e) {
      dispatch({type: SHOW_DESIRED_CAPS_JSON_ERROR, message: e.message});
    }
  };
}

export function setRawDesiredCaps(rawDesiredCaps: string): AppThunk {
  return (dispatch, getState) => {
    const state = getState().builder;
    let isValidCapsJson = true;
    let invalidCapsJsonReason: string | undefined;
    if (state.isValidatingCapsJson) {
      try {
        JSON.parse(rawDesiredCaps);
      } catch (e) {
        isValidCapsJson = false;
        invalidCapsJsonReason = e.message;
      }
    }
    dispatch({type: SET_RAW_DESIRED_CAPS, rawDesiredCaps, isValidCapsJson, invalidCapsJsonReason});
  };
}

export function addCloudProvider(): AppThunk {
  return (dispatch) => {
    dispatch({type: IS_ADDING_CLOUD_PROVIDER, isAddingProvider: true});
  };
}

export function stopAddCloudProvider(): AppThunk {
  return (dispatch) => {
    dispatch({type: IS_ADDING_CLOUD_PROVIDER, isAddingProvider: false});
  };
}

export function addVisibleProvider(provider: ServerType): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    let currentProviders = getState().builder.visibleProviders;
    const providers = [...new Set([...currentProviders, provider])];
    await setSetting(VISIBLE_PROVIDERS, providers);
    dispatch({type: SET_PROVIDERS, providers});
  };
}

export function removeVisibleProvider(provider: ServerType): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    const {serverType, visibleProviders} = getState().builder;
    if (serverType === provider) {
      const action = changeServerType('remote');
      await action(dispatch, getState);
    }
    const providers = visibleProviders.filter((p) => p !== provider);
    await setSetting(VISIBLE_PROVIDERS, providers);
    dispatch({type: SET_PROVIDERS, providers});
  };
}

export function setVisibleProviders(): AppThunk<Promise<void>> {
  return async (dispatch) => {
    const providers = await getSetting(VISIBLE_PROVIDERS);
    dispatch({type: SET_PROVIDERS, providers});
  };
}

export function bindWindowClose(): AppThunk {
  return (dispatch, getState) => {
    window.addEventListener('beforeunload', async () => {
      let {driver} = getState().inspector;
      if (driver) {
        try {
          const action = quitSession();
          await action(dispatch, getState);
        } catch {}
      }
    });
  };
}

export function setAddVendorPrefixes(addVendorPrefixes: boolean): AppThunk {
  return (dispatch) => {
    dispatch({type: SET_ADD_VENDOR_PREFIXES, addVendorPrefixes});
  };
}

/**
 * Extract port from URL and set it in server state when running in browser/plugin mode
 * This is useful when the inspector is accessed via the plugin at http://localhost:PORT/inspector
 * The port from the URL takes precedence when running in plugin mode
 */
export function setPortFromUrl(): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    if (typeof window === 'undefined' || !window.location) {
      return;
    }

    try {
      const url = new URL(window.location.href);
      const port = url.port;

      if (port && (url.pathname === '/inspector' || url.pathname.startsWith('/inspector/'))) {
        const parsedPort = parseInt(port, 10);
        if (!isNaN(parsedPort) && parsedPort > 0 && parsedPort <= 65535) {
          await setServerParam('port', parsedPort.toString())(dispatch, getState);
        }
      }
    } catch (e) {
      log.debug('Could not extract port from URL:', e);
    }
  };
}

export function initFromQueryString(
  loadNewSession: (caps: CapabilityEntry[] | null, attachSessId?: string | null) => unknown,
): AppThunk<unknown> {
  return (dispatch, getState) => {
    if (!isFirstRun) {
      return;
    }

    isFirstRun = false;

    const url = new URL(window.location.href);
    const initialState = url.searchParams.get('state');
    const autoStartSession = url.searchParams.get('autoStart');

    let isStateFromUrl = false;
    if (initialState) {
      let parsedState;
      try {
        parsedState = JSON.parse(initialState);
      } catch {
        showError(new Error('Could not parse initial state from URL'), {secs: 0});
      }
      if (parsedState !== undefined) {
        // Anyone can craft this link, so only the parts that cannot reach saved or environment
        // credentials are applied, and they replace the saved server state (see the reducer)
        const {state, dropped} = sanitizeUrlState(parsedState);
        if (dropped.length) {
          log.warn(`Ignored state from URL that a link may not set: ${dropped.join(', ')}`);
        }
        dispatch({type: SET_STATE_FROM_URL, state});
        isStateFromUrl = true;
      }
    }

    // Only a session the link itself describes is started automatically: without state from the
    // URL, it would run on the saved server, which may be a cloud account with saved credentials
    if (autoStartSession === AUTO_START_URL_PARAM && isStateFromUrl) {
      // at this point these can only be set using SET_STATE_FROM_URL
      const {attachSessId, caps} = getState().builder;
      if (attachSessId) {
        return loadNewSession(null, attachSessId);
      }
      loadNewSession(caps);
    }
  };
}

/**
 * Shared helper to run requests to session endpoints with safe fallbacks and logging
 */
async function fetchSessionsWithFallback<T = {value?: RunningSession[]}>(
  url: string,
  headers: Record<string, string> | undefined,
  formatter: (res: T) => RunningSession[] = (res) => (res as {value?: RunningSession[]}).value ?? [],
): Promise<RunningSession[]> {
  try {
    const res = await fetchSessionInformation<T>({url, headers});
    const data = formatter(res);
    return Array.isArray(data) ? data : [];
  } catch (err) {
    log.error(`Failed to fetch running sessions from ${url}: ${err.message}`);
    return [];
  }
}

function parseAndValidateSessionFileString(sessionFileString: string): ParsedSessionFile | null {
  const sessionFile = parseSessionFileContents(sessionFileString);
  if (sessionFile === null) {
    return null;
  }
  const serverType = Object.keys(sessionFile.server).find((type) => type !== SERVER_TYPES.ADVANCED) as ServerType;
  return {...sessionFile, serverType, visibleProviders: serverType !== SERVER_TYPES.REMOTE ? [serverType] : []};
}

/**
 * @returns the vendor properties, or `false` if they could not be determined
 */
async function retrieveVendorProperties({
  server,
  serverType,
  sessionCaps,
}: {
  server: SessionServer;
  serverType: ServerType;
  sessionCaps: SessionCapabilities;
}): Promise<VendorProperties | false> {
  //
  // To register a new session vendor:
  // - Implement a new class inherited from BaseVendor in app/common/renderer/lib/vendor/<vendor_name>.ts
  // - Add the newly created class to the VENDOR_MAP defined in app/common/renderer/lib/vendor/map.ts
  //
  const VendorClass = VENDOR_MAP[serverType];

  if (!VendorClass) {
    log.info(`No vendor mapping is defined for the server type '${serverType}'. Using defaults`);

    return {};
  }

  log.info(`Using ${VendorClass.name}`);

  try {
    const vendor = new VendorClass(server, sessionCaps);
    return await vendor.apply();
  } catch (e) {
    showError(e);
    return false;
  }
}

/** WebDriver server options, plus the client flags that are set when attaching to a session */
type ServerOptions = Partial<Options.WebDriver> & {isMobile?: boolean; isIOS?: boolean; isAndroid?: boolean};

/**
 * Assemble server options from the vendor properties
 */
function buildServerConnection(vendorProperties: VendorProperties): {
  serverOpts: ServerOptions;
  serverDetails: ServerDetails;
} {
  let {host, port, username, accessKey, https, path, headers} = vendorProperties;
  const protocol = https ? 'https' : 'http';

  // if the server path is '' (or any other kind of falsy) set it to default
  path = path || DEFAULT_SERVER_PROPS.path;
  host = host || DEFAULT_SERVER_PROPS.hostname;
  port = port || DEFAULT_SERVER_PROPS.port;

  const serverUrl = `${protocol}://${host}:${port}${path === '/' ? '' : path}`;

  const serverOpts: ServerOptions = {
    hostname: host,
    port: parseInt(String(port), 10),
    protocol,
    path,
    headers,
    connectionRetryCount: CONN_RETRIES,
    connectionRetryTimeout: CONN_TIMEOUT,
    logLevel: DEFAULT_SERVER_PROPS.logLevel,
  };
  if (username && accessKey) {
    serverOpts.user = username;
    serverOpts.key = accessKey;
  }

  const serverDetails = {
    username,
    accessKey,
    headers,
    serverUrl,
    serverUrlParts: {
      protocol,
      host,
      port,
      path,
    },
  };
  return {serverOpts, serverDetails};
}

/**
 * Attach to an already running session
 */
async function attachToRunningSession(
  attachSessId: string,
  session: SessionBuilderState,
  serverOpts: ServerOptions,
  {serverUrl, headers}: ServerDetails,
) {
  // When attaching to a session id, webdriver does not fully populate client information, so
  // we should supplement by attaching session capabilities that we are attaching to, if they
  // exist in our cache of running appium sessions. Otherwise (in the case where we are
  // autostarting and attaching to a new session, retrieve session details via a server call)
  serverOpts.isMobile = true;
  const attachedSession = session.runningAppiumSessions.find((session) => session.id === attachSessId);
  let attachedSessionCaps: KeySessionCaps | undefined;
  if (attachedSession) {
    attachedSessionCaps = attachedSession.capabilities;
    if (session.serverType === SERVER_TYPES.TESTMUAI) {
      attachedSessionCaps = unwrapTestMuAICaps(attachedSessionCaps);
    }
  } else {
    try {
      attachedSessionCaps = await fetchSessionCaps(`${serverUrl}/session/${attachSessId}`, session.serverType, headers);
    } catch (err) {
      // rethrow the error as session not running, but first log the original error to console
      log.error(err);
      throw new Error(i18n.t('attachSessionNotRunning', {attachSessId}), {cause: err});
    }
  }
  const platformName = attachedSessionCaps?.platformName;
  if (typeof platformName !== 'string') {
    throw new Error(i18n.t('attachSessionNotRunning', {attachSessId}));
  }
  serverOpts.isIOS = Boolean(platformName.match(/iOS/i));
  serverOpts.isAndroid = Boolean(platformName.match(/Android/i));
  return WDSessionStarter.attachToSession(attachSessId, serverOpts, attachedSessionCaps);
}

/**
 * Retrieve the capabilities of a running session from the server
 */
async function fetchSessionCaps(
  sessionUrl: string,
  serverType: ServerType,
  headers?: Record<string, string>,
): Promise<KeySessionCaps | undefined> {
  const unwrapCaps = serverType === SERVER_TYPES.TESTMUAI ? unwrapTestMuAICaps : (caps?: KeySessionCaps) => caps;
  const params = {headers, timeout: CONN_TIMEOUT};
  try {
    const url = `${sessionUrl}/appium/capabilities`;
    const res = await fetchSessionInformation<{value?: {capabilities?: KeySessionCaps} | null}>({url, ...params});
    const caps = unwrapCaps(res.value?.capabilities);
    if (typeof caps?.platformName === 'string') {
      return caps;
    }
  } catch (err) {
    if (isTimeoutError(err)) {
      throw err;
    }
    log.warn(err);
  }
  // Not every server knows the endpoint above, so use the former one, which Appium 4 no longer has
  const res = await fetchSessionInformation<{value?: KeySessionCaps}>({url: sessionUrl, ...params});
  return unwrapCaps(res.value);
}

/**
 * Detect whether the session is native or web/hybrid
 */
function getAppMode(driver: WDSessionDriver, sessionCaps: SessionCapabilities, attachSessId: string | null) {
  // When attaching to an existing session, sessionCaps doesn't carry browserName,
  // so read it from driver.capabilities (populated from the running session after attach).
  const {browserName = ''} = (attachSessId ? driver.capabilities : sessionCaps) as {browserName?: string};
  return browserName.trim() !== '' ? APP_MODE.WEB_HYBRID : APP_MODE.NATIVE;
}

/**
 * Get the MJPEG screenshot URL from the session capabilities, if there is one
 */
function getMjpegScreenshotUrl(
  driver: WDSessionDriver,
  serverType: ServerType,
  {protocol, host}: ServerDetails['serverUrlParts'],
): string | null {
  let mjpegScreenshotUrl = driver.capabilities[`appium:${MJPEG_CAP}`] || driver.capabilities[MJPEG_CAP] || null;

  let mjpegScreenshotPort =
    driver.capabilities[`appium:${MJPEG_PORT_CAP}`] || driver.capabilities[MJPEG_PORT_CAP] || null;

  if (serverType === SERVER_TYPES.FIREFLINKDEVICEFARM) {
    mjpegScreenshotUrl = null;
    mjpegScreenshotPort = null;
  }

  // Build mjpegScreenshotUrl if mjpegServerPort in session capabilities
  if (!mjpegScreenshotUrl && mjpegScreenshotPort) {
    mjpegScreenshotUrl = `${protocol}://${host}:${mjpegScreenshotPort}`;
  }
  return mjpegScreenshotUrl;
}

async function fetchAllSessions(baseUrl: string, headers?: Record<string, string>) {
  const appiumSessionsEndpoint = `${baseUrl}appium/sessions`;
  const seleniumSessionsEndpoint = `${baseUrl}status`;

  const [appiumSessions, seleniumSessions] = await Promise.all([
    fetchSessionsWithFallback(appiumSessionsEndpoint, headers),
    fetchSessionsWithFallback(seleniumSessionsEndpoint, headers, formatSeleniumGridSessions),
  ]);

  return [...appiumSessions, ...seleniumSessions];
}

/**
 * Fetch running sessions for a TestMu AI server.
 *
 * Combines the provider's session-list API (derived from the hub host) with the
 * standard /wd/hub/sessions endpoint, tolerating failures from either source so
 * one unavailable endpoint doesn't hide the sessions from the other.
 */
async function fetchTestMuAISessions(host: string, headers?: Record<string, string>) {
  const sessionListHost = host
    .replace(/^mobile-hub\./, 'api.')
    .replace(/^mobile-hub-/, 'api-')
    .replace(/^hub-/, 'api-');
  const sessionListUrl = `https://${sessionListHost}/automation/api/v1/appium/inspector/sessions`;
  const hubSessionsUrl = `https://${host}/wd/hub/sessions`;

  const [webSessions, appSessions] = await Promise.all([
    fetchSessionsWithFallback(sessionListUrl, headers),
    fetchSessionsWithFallback(hubSessionsUrl, headers),
  ]);

  return [...webSessions, ...appSessions];
}

/**
 * Add custom capabilities
 */
function addCustomCaps(caps: SessionCapabilities): SessionCapabilities {
  const {platformName = ''} = caps as {platformName?: string};
  const androidCustomCaps: SessionCapabilities = {};
  // Make sure the screenshot is taken of the whole screen when the ChromeDriver is used
  androidCustomCaps[CAPS_NATIVE_WEB_SCREENSHOT] = true;

  const iosCustomCaps: SessionCapabilities = {};
  // Always add the includeSafariInWebviews for future HTML detection
  // This will ensure that if you use AD to switch between App and browser
  // that it can detect Safari as a webview
  iosCustomCaps[CAPS_INCLUDE_SAFARI_IN_WEBVIEWS] = true;

  return {
    ...caps,
    ...(platformName.toLowerCase() === 'android' ? androidCustomCaps : {}),
    ...(platformName.toLowerCase() === 'ios' ? iosCustomCaps : {}),
  };
}
