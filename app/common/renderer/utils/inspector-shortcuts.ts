/** A native keyboard event, optionally a React one (which wraps the native event) */
export type ShortcutKeyboardEvent = KeyboardEvent & {nativeEvent?: {isComposing?: boolean}};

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
