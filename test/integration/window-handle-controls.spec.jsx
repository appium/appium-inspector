import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {beforeEach, describe, expect, it, vi} from 'vitest';

import WindowHandleControlsGroup from '../../app/common/renderer/components/SessionInspector/Header/WindowHandleControlsGroup.jsx';

const {rendered} = vi.hoisted(() => ({rendered: {button: null, select: null}}));

vi.mock('antd', () => ({
  Button: (props) => {
    rendered.button = props;
    return null;
  },
  Select: (props) => {
    rendered.select = props;
    return null;
  },
  Space: {Compact: ({children}) => children},
  Tooltip: ({children}) => children,
}));
vi.mock('react-i18next', () => ({useTranslation: () => ({t: (key) => key})}));

const render = (props) => renderToStaticMarkup(createElement(WindowHandleControlsGroup, props));

describe('Window handle controls', () => {
  beforeEach(() => {
    rendered.button = null;
    rendered.select = null;
  });

  it('provides the toggle when closed without rendering the selector', () => {
    const toggleWindowHandlePicker = vi.fn();
    render({windowHandlePicker: null, toggleWindowHandlePicker});
    expect(rendered.select).toBeNull();
    expect(rendered.button['aria-expanded']).toBe(false);
    rendered.button.onClick();
    expect(toggleWindowHandlePicker).toHaveBeenCalledOnce();
  });

  it.each([
    [undefined, 'loadingWebDriverWindows', true],
    [{unavailable: true}, 'unableToListWebDriverWindows', false],
    [{handles: []}, 'noWebDriverWindows', false],
  ])('shows a disabled selector when the list is %j', (windows, placeholder, loading) => {
    render({windowHandlePicker: {windows}});
    expect(rendered.button['aria-expanded']).toBe(true);
    expect(rendered.select).toMatchObject({disabled: true, placeholder, loading});
  });

  it('preserves opaque string handles and disables the already active option', () => {
    const switchWebDriverWindow = vi.fn();
    render({
      windowHandlePicker: {windows: {handles: ['1', '123'], currentHandle: '1'}},
      switchWebDriverWindow,
    });
    expect(rendered.select).toMatchObject({
      disabled: false,
      value: '1',
      options: [
        {value: '1', disabled: true},
        {value: '123', disabled: false},
      ],
    });
    rendered.select.onChange('123');
    expect(switchWebDriverWindow).toHaveBeenCalledExactlyOnceWith('123');
  });

  it('allows closing the selector during a command while preventing another switch', () => {
    render({windowHandlePicker: {windows: {handles: ['1', '123']}}, disabled: true});
    expect(rendered.button.disabled).toBe(false);
    expect(rendered.select.disabled).toBe(true);
  });
});
