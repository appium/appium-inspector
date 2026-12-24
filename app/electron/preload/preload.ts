import {ipcRenderer} from 'electron';

import type {ElectronIPC} from '../../common/shared/polyfills.js';
import type {Settings} from '../../common/shared/setting-defs.js';
import type {IPCInvokeChannels, IPCSendChannels} from '../ipc.js';

const invoke = <C extends keyof IPCInvokeChannels>(channel: C, ...args: IPCInvokeChannels[C]['args']) =>
  ipcRenderer.invoke(channel, ...args) as Promise<IPCInvokeChannels[C]['result']>;

const send = <C extends keyof IPCSendChannels>(channel: C, ...args: IPCSendChannels[C]) =>
  ipcRenderer.send(channel, ...args);

window.electronIPC = {
  hasSetting: async (key) => await invoke('settings:has', key),
  setSetting: async (key, val) => await invoke('settings:set', key, val),
  getSetting: async <K extends keyof Settings>(key: K) => (await invoke('settings:get', key)) as Settings[K],
  openLink: (link) => send('electron:openLink', link),
  setTheme: (theme) => send('electron:setTheme', theme),
  updateLanguage: (lngCode) => send('electron:updateLanguage', lngCode),
  loadSessionFileIfOpened: async () => await invoke('sessionfile:loadIfOpened'),
} satisfies ElectronIPC;
