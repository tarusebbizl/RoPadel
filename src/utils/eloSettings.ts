// src/utils/eloSettings.ts
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/src/firebase/config';

export type EloSettings = { kFactor: number; minElo: number; maxElo: number };

export const DEFAULT_ELO_SETTINGS: EloSettings = {
  kFactor: 32,
  minElo: 400,
  maxElo: 2400,
};

export async function getEloSettings(): Promise<EloSettings> {
  try {
    const ref = doc(db, 'config', 'eloSettings');
    const snap = await getDoc(ref);
    const data = snap.exists() ? snap.data()! : {};
    return {
      kFactor: data.kFactor ?? DEFAULT_ELO_SETTINGS.kFactor,
      minElo: data.minElo ?? DEFAULT_ELO_SETTINGS.minElo,
      maxElo: data.maxElo ?? DEFAULT_ELO_SETTINGS.maxElo,
    };
  } catch {
    return DEFAULT_ELO_SETTINGS;
  }
}
