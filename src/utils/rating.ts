// src/utils/rating.ts
import { getEloSettings } from './eloSettings';

export type Experience = 'beginner' | 'intermediate' | 'advanced' | 'expert';

// Display level band we use in RoPadel
export const LEVEL_MIN = 1.0;  // top
export const LEVEL_MAX = 5.9;  // beginners
export const LEVEL_DECIMALS: 1 | 2 = 1;

// — Core mapping (settings-aware) —
// 400 → 5.9, 2400 → 1.0  (but min/max come from Firestore settings)
export function eloToLevel(elo: number, minElo: number, maxElo: number, decimals: 1 | 2 = LEVEL_DECIMALS) {
  const spanE = maxElo - minElo;
  const spanL = LEVEL_MAX - LEVEL_MIN; // 4.9
  const raw = LEVEL_MAX - spanL * ((elo - minElo) / spanE);
  const clamped = Math.min(LEVEL_MAX, Math.max(LEVEL_MIN, raw));
  const pow = decimals === 2 ? 100 : 10;
  return Math.round(clamped * pow) / pow;
}

export function levelToElo(level: number, minElo: number, maxElo: number) {
  const spanE = maxElo - minElo;
  const spanL = LEVEL_MAX - LEVEL_MIN; // 4.9
  const clamped = Math.min(LEVEL_MAX, Math.max(LEVEL_MIN, level));
  // invert linear map
  return Math.round(minElo + (LEVEL_MAX - clamped) * (spanE / spanL));
}

// Starting level per self-assessment
export function seedLevelFromChoice(choice: Experience) {
  switch (choice) {
    case 'beginner': return 5.5;
    case 'intermediate': return 4.5;
    case 'advanced': return 3.5;
    case 'expert': return 2.5;
    default: return 5.5;
  }
}

// Convenience used at sign-up:
export async function seedInitialRating(choice: Experience) {
  const { minElo, maxElo } = await getEloSettings(); // Firestore-configurable
  const level = seedLevelFromChoice(choice);
  const elo = levelToElo(level, minElo, maxElo);
  return { level, elo, minElo, maxElo };
}
