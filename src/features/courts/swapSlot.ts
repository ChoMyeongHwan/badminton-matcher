import type { SwapSlot } from '@/types';

export function isSameSwapSlot(a: SwapSlot | null, b: SwapSlot): boolean {
  if (!a || a.source !== b.source) {
    return false;
  }
  if (a.source === 'waiting' && b.source === 'waiting') {
    return a.memberId === b.memberId;
  }
  if (a.source === 'court' && b.source === 'court') {
    return a.courtId === b.courtId && a.team === b.team && a.slotIndex === b.slotIndex;
  }
  if (a.source === 'queue' && b.source === 'queue') {
    return (
      a.queueMatchId === b.queueMatchId && a.team === b.team && a.slotIndex === b.slotIndex
    );
  }
  return false;
}
