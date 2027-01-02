import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {beforeEach, describe, expect, it, vi} from 'vitest';

import type {CapabilityEntry} from '../../app/common/renderer/types/capabilities.js';
import type {SavedSession} from '../../app/common/renderer/types/session.js';

interface RenderedAutoComplete {
  children?: unknown;
  disabled?: boolean;
  notFoundContent?: unknown;
  onSelect: (value: string) => void;
  options: {label: string; value: string}[];
  value?: string;
}

const {rendered} = vi.hoisted(() => ({rendered: {autoCompletes: [] as RenderedAutoComplete[]}}));

const Passthrough = ({children}: {children?: unknown}) => children ?? null;

vi.mock('antd', () => {
  const Splitter = Object.assign(Passthrough, {Panel: Passthrough});
  const Space = Object.assign(Passthrough, {Compact: Passthrough, Addon: Passthrough});
  return {
    AutoComplete: (props: RenderedAutoComplete) => {
      rendered.autoCompletes.push(props);
      return props.children ?? null;
    },
    Button: () => null,
    Checkbox: () => null,
    Col: Passthrough,
    Form: Object.assign(Passthrough, {Item: Passthrough}),
    Input: () => null,
    Modal: () => null,
    Row: Passthrough,
    Select: () => null,
    Space,
    Splitter,
    Tooltip: Passthrough,
  };
});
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

const renderEditor = async (props: {
  caps: CapabilityEntry[];
  isEditingDesiredCaps?: boolean;
  savedSessions?: SavedSession[];
}) => {
  const {default: CapabilityEditor} =
    await import('../../app/common/renderer/components/SessionBuilder/CapabilityBuilderTab/CapabilityEditor.jsx');
  const setCapabilityParam = vi.fn<(id: string, name: string, value: unknown) => void>();
  renderToStaticMarkup(
    createElement(CapabilityEditor, {
      addCapability: () => {},
      addVendorPrefixes: true,
      hideSaveAsModal: () => {},
      isDuplicateCapsName: false,
      isEditingDesiredCaps: false,
      isNarrow: false,
      removeCapability: () => {},
      saveAsText: '',
      saveSession: () => {},
      server: {},
      serverType: 'remote',
      setAddVendorPrefixes: () => {},
      setCapabilityParam,
      setSaveAsText: () => {},
      showSaveAsModal: false,
      ...props,
    }),
  );
  return setCapabilityParam;
};

const optionValues = (autoComplete: RenderedAutoComplete) => autoComplete.options.map(({value}) => value);

describe('Capability name suggestions', () => {
  beforeEach(() => {
    rendered.autoCompletes = [];
  });

  it('offers saved capability names for the driver selected in the builder', async () => {
    const savedSessions = [
      savedSet(
        [...driverCaps('Android', 'UiAutomator2'), {name: 'appium:bundleId'}, {name: 'appium:updatedWDABundleId'}],
        'android',
      ),
      savedSet([...driverCaps('iOS', 'XCUITest'), {name: 'appium:bundleId'}], 'ios'),
    ];
    await renderEditor({
      caps: [
        {id: 'platform', name: 'platformName', value: 'iOS', type: 'text', enabled: true},
        {id: 'automation', name: 'appium:automationName', value: 'XCUITest', type: 'text', enabled: true},
        {id: 'bundle', name: 'bun', type: 'text', enabled: true},
      ],
      savedSessions,
    });

    expect(rendered.autoCompletes).toHaveLength(3);
    expect(rendered.autoCompletes[2].value).toBe('bun');
    expect(optionValues(rendered.autoCompletes[2])).toEqual(['appium:bundleId', 'appium:updatedWDABundleId']);
  });

  it('offers no suggestions while fewer than 3 characters are entered', async () => {
    const savedSessions = [savedSet([{name: 'appium:bundleId'}])];
    await renderEditor({
      caps: [{id: 'bundle', name: 'bu', type: 'text', enabled: true}],
      savedSessions,
    });

    expect(optionValues(rendered.autoCompletes[0])).toEqual([]);
    expect(rendered.autoCompletes[0].notFoundContent).toBeNull();
  });

  it('offers no suggestions without saved capability sets', async () => {
    await renderEditor({caps: [{id: 'bundle', name: 'bun', type: 'text', enabled: true}]});

    expect(optionValues(rendered.autoCompletes[0])).toEqual([]);
  });

  it('fills the capability name when a suggestion is selected', async () => {
    const savedSessions = [savedSet([{name: 'appium:bundleId', type: 'text'}])];
    const setCapabilityParam = await renderEditor({
      caps: [{id: 'bundle', name: 'bun', type: 'text', enabled: true}],
      savedSessions,
    });

    const {onSelect} = rendered.autoCompletes[0];
    onSelect('appium:bundleId');

    expect(setCapabilityParam.mock.calls).toEqual([['bundle', 'name', 'appium:bundleId']]);
  });

  it('leaves out names already used by another capability row', async () => {
    const savedSessions = [savedSet([{name: 'appium:bundleId'}, {name: 'appium:noReset'}])];
    await renderEditor({
      caps: [
        {id: 'bundle', name: 'bun', type: 'text', enabled: true},
        {id: 'used', name: 'appium:bundleId', type: 'text', enabled: true},
      ],
      savedSessions,
    });

    expect(optionValues(rendered.autoCompletes[0])).toEqual([]);
    expect(optionValues(rendered.autoCompletes[1])).toEqual(['appium:bundleId']);
  });

  it('disables the name fields while the raw JSON editor is active', async () => {
    await renderEditor({
      caps: [{id: 'bundle', name: 'bun', type: 'text', enabled: true}],
      isEditingDesiredCaps: true,
    });

    expect(rendered.autoCompletes[0].disabled).toBe(true);
  });
});
