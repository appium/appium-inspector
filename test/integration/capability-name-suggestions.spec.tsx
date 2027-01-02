// @vitest-environment jsdom
import {act, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach, describe, expect, it, vi} from 'vitest';

import type {CapabilityEntry} from '../../app/common/renderer/types/capabilities.js';
import type {SavedSession} from '../../app/common/renderer/types/session.js';

// Minimal browser APIs that antd needs in jsdom.
(globalThis as unknown as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
if (!('ResizeObserver' in globalThis)) {
  (globalThis as unknown as {ResizeObserver: unknown}).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
if (!window.matchMedia) {
  window.matchMedia = (() => ({
    matches: false,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

vi.mock('react-i18next', () => ({useTranslation: () => ({t: (key: string) => key})}));
vi.mock('../../app/common/renderer/components/SessionBuilder/CapabilityJSON/CapabilityJSON.jsx', () => ({
  default: () => null,
}));
vi.mock('../../app/common/renderer/components/SessionBuilder/CapabilityBuilderTab/CapabilityControl.jsx', () => ({
  default: () => null,
}));

const savedSet = (caps: CapabilityEntry[], name = 'set'): SavedSession => ({
  uuid: name,
  date: 0,
  name,
  serverType: 'remote',
  server: {},
  caps,
});

const driverCaps = (platformName: string, automationName: string): CapabilityEntry[] => [
  {id: 'platform', name: 'platformName', value: platformName, type: 'text', enabled: true},
  {id: 'automation', name: 'appium:automationName', value: automationName, type: 'text', enabled: true},
];

const setNativeValue = (input: HTMLInputElement, value: string) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', {bubbles: true}));
};

const keyDown = (el: Element, key: string, keyCode: number) => {
  const event = new KeyboardEvent('keydown', {key, bubbles: true, cancelable: true});
  Object.defineProperty(event, 'keyCode', {get: () => keyCode});
  Object.defineProperty(event, 'which', {get: () => keyCode});
  el.dispatchEvent(event);
  return event;
};

const flush = async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
};

const optionElements = () => [...document.querySelectorAll<HTMLElement>('.ant-select-item-option')];
const optionLabels = () => optionElements().map((el) => el.textContent);
const activeOptionLabels = () =>
  [...document.querySelectorAll<HTMLElement>('.ant-select-item-option-active')].map((el) => el.textContent);

let container: HTMLDivElement | null = null;
let root: ReturnType<typeof createRoot> | null = null;

interface EditorOptions {
  caps: CapabilityEntry[];
  savedSessions?: SavedSession[];
  isEditingDesiredCaps?: boolean;
}

const renderEditor = async ({caps: initialCaps, savedSessions = [], isEditingDesiredCaps = false}: EditorOptions) => {
  const {default: CapabilityEditor} =
    await import('../../app/common/renderer/components/SessionBuilder/CapabilityBuilderTab/CapabilityEditor.jsx');
  const calls: [string, string, unknown][] = [];
  let latestCaps = initialCaps;
  const Harness = () => {
    const [caps, setCaps] = useState<CapabilityEntry[]>(initialCaps);
    latestCaps = caps;
    const setCapabilityParam = (id: string, name: string, value: unknown) => {
      calls.push([id, name, value]);
      setCaps((prev) => prev.map((cap) => (cap.id === id ? {...cap, [name]: value} : cap)));
    };
    return (
      <CapabilityEditor
        addCapability={() => {}}
        addVendorPrefixes={true}
        caps={caps}
        hideSaveAsModal={() => {}}
        isDuplicateCapsName={false}
        isEditingDesiredCaps={isEditingDesiredCaps}
        isNarrow={false}
        removeCapability={() => {}}
        saveAsText=""
        saveSession={() => {}}
        savedSessions={savedSessions}
        server={{}}
        serverType="remote"
        setAddVendorPrefixes={() => {}}
        setCapabilityParam={setCapabilityParam}
        setSaveAsText={() => {}}
        showSaveAsModal={false}
      />
    );
  };

  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root?.render(<Harness />);
  });

  const input = (id: string) => container?.querySelector<HTMLInputElement>(`#desiredCapabilityName_${id}`) ?? null;
  const type = async (id: string, text: string) => {
    const el = input(id);
    if (!el) {
      throw new Error(`Capability name input "${id}" not found`);
    }
    await act(async () => {
      el.focus();
      setNativeValue(el, text);
    });
    await flush();
  };
  const press = async (el: Element, key: string, keyCode: number) => {
    let event!: KeyboardEvent;
    await act(async () => {
      event = keyDown(el, key, keyCode);
    });
    await flush();
    return event;
  };
  const clickOption = async (label: string) => {
    const option = optionElements().find((el) => el.textContent === label);
    if (!option) {
      throw new Error(`Suggestion "${label}" not found`);
    }
    await act(async () => {
      option.dispatchEvent(new MouseEvent('mousedown', {bubbles: true, cancelable: true}));
      option.click();
    });
    await flush();
  };

  return {
    input,
    type,
    press,
    clickOption,
    calls,
    caps: () => latestCaps,
    capName: (id: string) => latestCaps.find((cap) => cap.id === id)?.name,
  };
};

describe('Capability name suggestions', () => {
  afterEach(async () => {
    if (root) {
      await act(async () => {
        root?.unmount();
      });
      root = null;
    }
    container?.remove();
    container = null;
  });

  it('offers saved capability names for the driver selected in the builder', async () => {
    const savedSessions = [
      savedSet(
        [...driverCaps('Android', 'UiAutomator2'), {name: 'appium:bundleId'}, {name: 'appium:updatedWDABundleId'}],
        'android',
      ),
      savedSet([...driverCaps('iOS', 'XCUITest'), {name: 'appium:bundleId'}], 'ios'),
    ];
    const editor = await renderEditor({
      caps: [...driverCaps('iOS', 'XCUITest'), {id: 'bundle', name: '', type: 'text', enabled: true}],
      savedSessions,
    });

    await editor.type('bundle', 'bun');

    expect(optionLabels()).toEqual(['appium:bundleId', 'appium:updatedWDABundleId']);
    expect(editor.input('bundle')?.value).toBe('bun');
  });

  it('offers no suggestions while fewer than 3 characters are entered', async () => {
    const savedSessions = [savedSet([{name: 'appium:bundleId'}])];
    const editor = await renderEditor({
      caps: [{id: 'bundle', name: '', type: 'text', enabled: true}],
      savedSessions,
    });

    await editor.type('bundle', 'bu');

    expect(optionLabels()).toEqual([]);
    expect(editor.input('bundle')?.value).toBe('bu');
  });

  it('offers no suggestions without saved capability sets', async () => {
    const editor = await renderEditor({caps: [{id: 'bundle', name: '', type: 'text', enabled: true}]});

    await editor.type('bundle', 'bun');

    expect(optionLabels()).toEqual([]);
  });

  it('fills the capability name when a suggestion is clicked', async () => {
    const savedSessions = [savedSet([{name: 'appium:bundleId', type: 'text'}])];
    const editor = await renderEditor({
      caps: [{id: 'bundle', name: '', type: 'text', enabled: true}],
      savedSessions,
    });

    await editor.type('bundle', 'bun');
    await editor.clickOption('appium:bundleId');

    expect(editor.capName('bundle')).toBe('appium:bundleId');
    expect(editor.input('bundle')?.value).toBe('appium:bundleId');
  });

  it('leaves out names already used by another capability row', async () => {
    const savedSessions = [savedSet([{name: 'appium:bundleId'}, {name: 'appium:noReset'}])];
    const editor = await renderEditor({
      caps: [
        {id: 'bundle', name: '', type: 'text', enabled: true},
        {id: 'used', name: 'appium:bundleId', type: 'text', enabled: true},
      ],
      savedSessions,
    });

    await editor.type('bundle', 'bun');

    expect(optionLabels()).toEqual([]);
  });

  it('disables the name fields while the raw JSON editor is active', async () => {
    const editor = await renderEditor({
      caps: [{id: 'bundle', name: 'bun', type: 'text', enabled: true}],
      isEditingDesiredCaps: true,
    });

    expect(editor.input('bundle')?.disabled).toBe(true);
  });

  it('keeps the typed name on Enter until a suggestion is navigated to', async () => {
    const savedSessions = [savedSet([{name: 'appium:appActivity'}])];
    const editor = await renderEditor({
      caps: [{id: 'target', name: '', type: 'text', enabled: true}],
      savedSessions,
    });

    await editor.type('target', 'appium:app');
    expect(optionLabels()).toEqual(['appium:appActivity']);
    // No suggestion is highlighted until the user moves to one.
    expect(activeOptionLabels()).toEqual([]);

    const input = editor.input('target');
    if (!input) {
      throw new Error('Capability name input not found');
    }
    await editor.press(input, 'Enter', 13);

    expect(editor.capName('target')).toBe('appium:app');
    expect(editor.calls).toEqual([['target', 'name', 'appium:app']]);
  });

  it('keeps the typed name on Tab and lets the browser move focus to the next field', async () => {
    const savedSessions = [savedSet([{name: 'appium:appActivity'}])];
    const editor = await renderEditor({
      caps: [{id: 'target', name: '', type: 'text', enabled: true}],
      savedSessions,
    });

    await editor.type('target', 'appium:app');
    const input = editor.input('target');
    if (!input) {
      throw new Error('Capability name input not found');
    }
    const tabEvent = await editor.press(input, 'Tab', 9);

    // A prevented default would keep focus in the name field instead of moving on.
    expect(tabEvent.defaultPrevented).toBe(false);
    expect(editor.capName('target')).toBe('appium:app');
    expect(editor.calls).toEqual([['target', 'name', 'appium:app']]);
  });

  it('commits the suggestion the user navigated to with the arrow keys and Enter', async () => {
    const savedSessions = [savedSet([{name: 'appium:appActivity'}, {name: 'appium:appPackage'}])];
    const editor = await renderEditor({
      caps: [{id: 'target', name: '', type: 'text', enabled: true}],
      savedSessions,
    });

    await editor.type('target', 'appium:app');
    const input = editor.input('target');
    if (!input) {
      throw new Error('Capability name input not found');
    }
    expect(activeOptionLabels()).toEqual([]);

    await editor.press(input, 'ArrowDown', 40);
    expect(activeOptionLabels()).toEqual(['appium:appActivity']);

    await editor.press(input, 'Enter', 13);

    expect(editor.capName('target')).toBe('appium:appActivity');
    expect(editor.input('target')?.value).toBe('appium:appActivity');
  });

  it('commits the suggestion the user navigated to with the arrow keys and Tab', async () => {
    const savedSessions = [savedSet([{name: 'appium:appActivity'}])];
    const editor = await renderEditor({
      caps: [{id: 'target', name: '', type: 'text', enabled: true}],
      savedSessions,
    });

    await editor.type('target', 'appium:app');
    const input = editor.input('target');
    if (!input) {
      throw new Error('Capability name input not found');
    }

    await editor.press(input, 'ArrowDown', 40);
    await editor.press(input, 'Tab', 9);

    expect(editor.capName('target')).toBe('appium:appActivity');
  });
});
