import {readFile} from 'node:fs/promises';

import {ipcMain, nativeTheme, shell} from 'electron';
import type {IpcMainEvent, IpcMainInvokeEvent} from 'electron';
import settings from 'electron-settings';
import type {TOptions} from 'i18next';

import type {IPCInvokeChannels, IPCSendChannels} from '../../common/shared/ipc.js';
import type {SettingKey, Settings} from '../../common/shared/setting-defs.js';
import i18n from './i18next.js';

type SettingsValue = Parameters<typeof settings.set>[1];

export const isDev = process.env.NODE_ENV === 'development';

export const handleIPC = <C extends keyof IPCInvokeChannels>(
  channel: C,
  listener: (
    evt: IpcMainInvokeEvent,
    ...args: IPCInvokeChannels[C]['args']
  ) => IPCInvokeChannels[C]['result'] | Promise<IPCInvokeChannels[C]['result']>,
) => ipcMain.handle(channel, listener as Parameters<typeof ipcMain.handle>[1]);

export const onIPC = <C extends keyof IPCSendChannels>(
  channel: C,
  listener: (evt: IpcMainEvent, ...args: IPCSendChannels[C]) => void,
) => ipcMain.on(channel, listener as Parameters<typeof ipcMain.on>[1]);

export function setupIPCListeners(getOpenFilePath: () => string | null | undefined) {
  handleIPC('settings:has', async (_evt, key) => await settings.has(key));
  handleIPC('settings:set', async (_evt, key, value) => await settings.set(key, value as SettingsValue));
  handleIPC('settings:get', async (_evt, key) => (await settings.get(key)) as Settings[SettingKey]);
  onIPC('electron:openLink', (_evt, link) => void shell.openExternal(link));
  onIPC('electron:setTheme', (_evt, theme) => (nativeTheme.themeSource = theme));
  handleIPC('sessionfile:loadIfOpened', async () => {
    const openFilePath = getOpenFilePath();
    if (!openFilePath) {
      return null;
    }
    return await readFile(openFilePath, 'utf8');
  });
}

export const t = (key: string, params: TOptions = {}) => i18n.t(key, params);
