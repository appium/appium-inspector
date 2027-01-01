import {describe, expect, it, vi} from 'vitest';

import {
  ENABLE_DESIRED_CAPS_EDITOR,
  getCapsObject,
  saveRawDesiredCaps,
  SET_CAPS_AND_SERVER,
  SET_STATE_FROM_FILE,
  SET_STATE_FROM_URL,
} from '../../../app/common/renderer/actions/SessionBuilder.js';
import builder from '../../../app/common/renderer/reducers/SessionBuilder.js';
import type {CapabilityEntry} from '../../../app/common/renderer/types/capabilities.js';

vi.mock('../../../app/common/renderer/utils/logger.js', () => ({
  log: {debug: () => {}, error: () => {}, info: () => {}, warn: () => {}},
}));
vi.mock('i18next', () => ({
  default: {isInitialized: true, use: () => ({}), init: () => {}, t: (key: string) => key},
}));
vi.mock('../../../app/common/renderer/polyfills.js', () => ({
  setSetting: () => Promise.resolve(),
  getSetting: () => Promise.resolve(null),
  openLink: () => {},
  setTheme: () => {},
  updateLanguage: () => {},
  localesPath: '',
  loadSessionFileIfOpened: () => Promise.resolve(null),
}));

const initialState = builder(undefined, {type: '@@INIT'} as never);

// Open the JSON editor for the given capabilities
const openEditor = (caps: CapabilityEntry[]) =>
  builder({...initialState, caps}, {type: ENABLE_DESIRED_CAPS_EDITOR}).rawDesiredCaps as string;

// Save the given text in the JSON editor
const saveEditor = (currentCaps: CapabilityEntry[], rawCaps: string) => {
  let state = {...initialState, caps: currentCaps};
  const dispatch = (action: unknown) => {
    state = builder(state, action as never);
  };
  saveRawDesiredCaps(currentCaps, rawCaps)(dispatch as never, (() => ({builder: state})) as never, undefined);
  return state.caps;
};

describe('capabilities JSON editor', function () {
  it('should keep the type and value of text, number and boolean capabilities', function () {
    const rawCaps = {platformName: 'Android', 'appium:newCommandTimeout': 60, 'appium:noReset': true};
    const caps = saveEditor([], JSON.stringify(rawCaps));

    expect(caps.map(({type, name, value}) => ({type, name, value}))).toEqual([
      {type: 'text', name: 'platformName', value: 'Android'},
      {type: 'number', name: 'appium:newCommandTimeout', value: 60},
      {type: 'boolean', name: 'appium:noReset', value: true},
    ]);
    expect(JSON.parse(openEditor(caps))).toEqual(rawCaps);
  });

  // The capability builder shows and edits these values as JSON text
  describe.each([
    ['an object', {args: ['--no-sandbox']}, '{"args":["--no-sandbox"]}'],
    ['an array', ['a', 'b'], '["a","b"]'],
    ['an array of one number', [8100], '[8100]'],
    ['null', null, 'null'],
  ])('with %s as the value', function (_desc, value, text) {
    const cap = {id: 'cap-1', enabled: false, type: 'object', name: 'appium:options', value: text} as const;

    it('should show the value of the capability builder as JSON', function () {
      expect(JSON.parse(openEditor([cap]))).toEqual({'appium:options': value});
    });

    it('should save the value as text for the capability builder', function () {
      const caps = saveEditor([], JSON.stringify({'appium:options': value}));

      expect(caps).toEqual([
        {id: expect.any(String), enabled: true, type: 'object', name: 'appium:options', value: text},
      ]);
      expect(getCapsObject(caps)).toEqual({'appium:options': value});
    });

    it('should not change a capability when saving without edits', function () {
      expect(saveEditor([cap], openEditor([cap]))).toEqual([cap]);
    });
  });

  // Earlier versions saved the values of the JSON editor without converting them to text
  it.each([[{a: 1}], [['a', 'b']], [[8100]], [null]])(
    'should keep a saved value that is not text: %j',
    function (value) {
      const cap = {id: 'cap-1', enabled: true, type: 'object', name: 'appium:options', value} as const;

      expect(JSON.parse(openEditor([cap]))).toEqual({'appium:options': value});
      expect(getCapsObject([cap])).toEqual({'appium:options': value});
    },
  );

  describe('with an indented object value', function () {
    const value = '{\n  "args": ["--no-sandbox"]\n}';
    const cap = {id: 'cap-1', enabled: true, type: 'object', name: 'appium:options', value} as const;

    it('should keep the formatting when saving without edits', function () {
      expect(saveEditor([cap], openEditor([cap]))).toEqual([cap]);
    });

    it('should replace the text when the value was edited', function () {
      const [saved] = saveEditor([cap], '{"appium:options": {"args": []}}');
      expect(saved).toEqual({...cap, value: '{"args":[]}'});
    });
  });

  it('should convert a text capability that was changed to an object', function () {
    const cap = {id: 'cap-1', enabled: true, type: 'text', name: 'appium:options', value: '{ "a": 1 }'} as const;

    expect(saveEditor([cap], openEditor([cap]))).toEqual([cap]);
    expect(saveEditor([cap], '{"appium:options": {"a": 1}}')).toEqual([{...cap, type: 'object', value: '{"a":1}'}]);
  });

  describe.each([
    [
      'a saved set',
      (caps: CapabilityEntry[]) => ({type: SET_CAPS_AND_SERVER, caps, server: {}, serverType: 'remote'}),
      (id: string) => id,
    ],
    [
      'a file',
      (caps: CapabilityEntry[]) => ({type: SET_STATE_FROM_FILE, sessionJSON: {caps, serverType: 'remote'}}),
      (id: string) => id,
    ],
    ['a link', (caps: CapabilityEntry[]) => ({type: SET_STATE_FROM_URL, state: {caps}}), () => expect.any(String)],
  ])('loaded from %s', function (_desc, getAction, loadedId) {
    // a link is untrusted, so its capabilities get new IDs
    const load = (caps: CapabilityEntry[]) => builder(initialState, getAction(caps) as never).caps;

    it.each([
      [{args: ['--x']}, '{"args":["--x"]}'],
      [['a', 'b'], '["a","b"]'],
      [null, 'null'],
    ])('should convert the object value %j to text', function (value, text) {
      const cap = {id: 'cap-1', enabled: true, type: 'object', name: 'appium:options', value} as const;
      const caps = load([cap]);

      expect(caps).toEqual([{...cap, id: loadedId(cap.id), value: text}]);
      expect(getCapsObject(caps)).toEqual({'appium:options': value});
    });

    it('should not change other values', function () {
      const caps: CapabilityEntry[] = [
        {id: '1', enabled: true, type: 'object', name: 'appium:options', value: '{ "a": 1 }'},
        {id: '2', enabled: true, type: 'text', name: 'platformName', value: 'Android'},
        {id: '3', enabled: true, type: 'number', name: 'appium:newCommandTimeout', value: 60},
        {id: '4', enabled: false, type: 'boolean', name: 'appium:noReset', value: true},
      ];
      expect(load(caps)).toEqual(caps.map((cap) => ({...cap, id: loadedId(cap.id as string)})));
    });
  });

  it('should keep the current capabilities when a link has none', function () {
    const caps: CapabilityEntry[] = [{id: '1', enabled: true, type: 'text', name: 'platformName', value: 'Android'}];
    const action = {type: SET_STATE_FROM_URL, state: {serverType: 'remote'}};

    expect(builder({...initialState, caps}, action as never).caps).toEqual(caps);
  });

  it('should show an object value that is not valid JSON as it was typed', function () {
    const cap = {id: 'cap-1', enabled: true, type: 'object', name: 'appium:options', value: '{"a":'} as const;

    expect(JSON.parse(openEditor([cap]))).toEqual({'appium:options': '{"a":'});
  });
});
