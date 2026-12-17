// =====================================================================
//  hintsave.ts — the save shape of the first-time hints (task 52): the ids
//  and the check migrate() runs. Apart from hints.ts, whose rules need economy.
// =====================================================================
import type { GameState, HintId } from './types';

/** The order is the priority: the first one whose moment it is comes up. */
export const HINT_IDS: readonly HintId[] = ['payment', 'stolen', 'broken', 'evening', 'device'];

const isHintId = (value: unknown): value is HintId => (HINT_IDS as readonly unknown[]).includes(value);

/** `hn` as this build understands it, or null for garbage. Unknown ids are dropped. */
export function readHints(value: unknown): GameState['hn'] | null {
  if (typeof value !== 'object' || value === null || !Array.isArray((value as { seen?: unknown }).seen)) {
    return null;
  }
  const { seen, now } = value as { seen: unknown[]; now?: unknown };
  const known = seen.filter(isHintId);
  return isHintId(now) ? { seen: known, now } : { seen: known };
}
