import type {GesturePointer} from '../types/gesture.js';

/** Move one action within its pointer and keep the position-based tick IDs consistent. */
export function moveGestureTick(
  pointers: GesturePointer[],
  pointerId: string,
  tickId: string,
  tickIndexOffset: number,
): GesturePointer[] {
  const pointer = pointers.find(({id}) => id === pointerId);
  const tickIndex = pointer?.ticks.findIndex(({id}) => id === tickId) ?? -1;
  const targetTickIndex = tickIndex + tickIndexOffset;
  if (
    !pointer ||
    tickIndex < 0 ||
    !Number.isInteger(tickIndexOffset) ||
    tickIndexOffset === 0 ||
    targetTickIndex < 0 ||
    targetTickIndex >= pointer.ticks.length
  ) {
    return pointers;
  }

  const newTicks = [...pointer.ticks];
  const [movedTick] = newTicks.splice(tickIndex, 1);
  newTicks.splice(targetTickIndex, 0, movedTick);

  return pointers.map((currentPointer) =>
    currentPointer.id === pointerId
      ? {
          ...currentPointer,
          ticks: newTicks.map((currentTick, position) => ({
            ...currentTick,
            id: `${pointerId}.${position + 1}`,
          })),
        }
      : currentPointer,
  );
}
