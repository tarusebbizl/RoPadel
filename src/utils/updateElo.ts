// src/utils/updateElo.ts
export type EloParams = {
  current: number;
  expected: number;  // from 0..1
  actual: number;    // 1 win, 0 loss
  kFactor: number;
  minElo: number;
  maxElo: number;
};

export function updateElo({
  current,
  expected,
  actual,
  kFactor,
  minElo,
  maxElo,
}: EloParams): { newElo: number; delta: number } {
  const raw = current + kFactor * (actual - expected);
  const clamped = Math.max(minElo, Math.min(maxElo, Math.round(raw)));
  return { newElo: clamped, delta: clamped - current };
}
