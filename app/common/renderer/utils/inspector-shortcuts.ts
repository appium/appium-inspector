/** The parts of a (React or native) keyboard event used to detect shortcuts */
export interface ShortcutKeyboardEvent {
  code: string;
  defaultPrevented: boolean;
  repeat: boolean;
  isComposing: boolean;
  nativeEvent?: {isComposing?: boolean};
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  metaKey: boolean;
  preventDefault: () => void;
}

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
