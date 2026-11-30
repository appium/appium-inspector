/** The parts of a (React or native) keyboard event used to detect shortcuts */
export type ShortcutKeyboardEvent = Pick<
  KeyboardEvent,
  | 'code'
  | 'defaultPrevented'
  | 'repeat'
  | 'isComposing'
  | 'ctrlKey'
  | 'shiftKey'
  | 'altKey'
  | 'metaKey'
  | 'preventDefault'
> & {nativeEvent?: {isComposing?: boolean}};

/**
 * Handle an Inspector shortcut using its physical key code.
 */
export function handleInspectorShortcut(event: ShortcutKeyboardEvent, actions: Record<string, () => void>): void {
  if (
    event.defaultPrevented ||
    event.repeat ||
    event.isComposing ||
    event.nativeEvent?.isComposing ||
    !event.ctrlKey ||
    !event.shiftKey ||
    event.altKey ||
    event.metaKey
  ) {
    return;
  }

  const action = Object.hasOwn(actions, event.code) && actions[event.code];
  if (typeof action !== 'function') {
    return;
  }

  event.preventDefault();
  action();
}
