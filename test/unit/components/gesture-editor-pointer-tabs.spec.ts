import {describe, expect, it, vi} from 'vitest';

import {deletePointer} from '../../../app/common/renderer/components/SessionInspector/GesturesTab/GestureEditor/GestureEditorPointerTabs.jsx';
import {POINTER_COLORS} from '../../../app/common/renderer/constants/gestures.js';

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    Object.freeze(value);
    for (const key of Object.keys(value as Record<string, unknown>)) {
      deepFreeze((value as Record<string, unknown>)[key]);
    }
  }
  return value;
}

describe('deletePointer', () => {
  it('deletes and renumbers pointers without mutating frozen input state', () => {
    const frozenPointers = deepFreeze([
      {
        id: '1',
        name: 'pointer1',
        color: POINTER_COLORS[0],
        ticks: [{id: '1.1', type: 'pause', duration: 100}],
      },
      {
        id: '2',
        name: 'pointer2',
        color: POINTER_COLORS[1],
        ticks: [{id: '2.1', type: 'pointerDown', button: 0}],
      },
      {
        id: '3',
        name: 'pointer3',
        color: POINTER_COLORS[2],
        ticks: [
          {id: '3.1', type: 'pointerMove', x: 10, y: 20},
          {id: '3.2', type: 'pointerUp', button: 0},
        ],
      },
    ]);
    const unselectTick = vi.fn<() => void>();

    const [newPointers, newActivePointerId] = deletePointer('2', frozenPointers, unselectTick);

    expect(newActivePointerId).toBe('1');
    expect(unselectTick).toHaveBeenCalledOnce();
    expect(newPointers).toEqual([
      frozenPointers[0],
      {
        id: '2',
        name: 'pointer3',
        color: POINTER_COLORS[1],
        ticks: [
          {id: '2.1', type: 'pointerMove', x: 10, y: 20},
          {id: '2.2', type: 'pointerUp', button: 0},
        ],
      },
    ]);
    expect(frozenPointers[2].id).toBe('3');
    expect(frozenPointers[2].ticks[0].id).toBe('3.1');
  });
});
