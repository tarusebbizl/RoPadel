// src/utils/applyEloUpdate.ts
import { doc, runTransaction, serverTimestamp, increment } from 'firebase/firestore';
import { db } from '@/src/firebase/config';
import { getEloSettings } from './eloSettings';
import type { FirestoreGame, Player, PlayerInfo } from '@/src/types';
import { updateElo } from './updateElo';

type Winner = 'team1' | 'team2' | null;

function winnerFromSets(sets: { team1: number; team2: number }[]): Winner {
  if (!Array.isArray(sets) || sets.length === 0) return null;
  let a = 0, b = 0;
  for (const s of sets) {
    if (typeof s?.team1 !== 'number' || typeof s?.team2 !== 'number') continue;
    if (s.team1 > s.team2) a++; else if (s.team2 > s.team1) b++;
  }
  if (a === b) return null;
  return a > b ? 'team1' : 'team2';
}

/**
 * Idempotent Elo application:
 * - Requires teams with 2 players each
 * - Requires scores that produce a winner (or winnerTeam already set)
 * - Requires eloApplied !== true
 * - Uses current /players elo values (fresh inside the transaction)
 * - Writes per-player elo, gamesWon/gamesLost, and sets eloApplied:true
 */
export async function applyEloForGame(gameId: string) {
  const settings = await getEloSettings(); // snapshot for audit

  await runTransaction(db, async (tx) => {
    const gref = doc(db, 'games', String(gameId));
    const gsnap = await tx.get(gref);
    if (!gsnap.exists()) throw new Error('game_not_found');

    const game = gsnap.data() as FirestoreGame;
    if (game.eloApplied === true) throw new Error('already_applied');

    const t1 = game?.teams?.team1 ?? [];
    const t2 = game?.teams?.team2 ?? [];
    if (t1.length !== 2 || t2.length !== 2) throw new Error('teams_invalid');

    const sets = Array.isArray(game?.scores) ? game.scores! : [];
    const winner: Winner = game?.winnerTeam ?? winnerFromSets(sets);
    if (winner !== 'team1' && winner !== 'team2') throw new Error('winner_missing');

    // Read fresh player ELOs
    const all = [...t1, ...t2].map(p => p.uid);
    const pDocs = await Promise.all(all.map(uid => tx.get(doc(db, 'players', uid))));

    const players: Record<string, Player & { elo: number; gamesWon?: number; gamesLost?: number }> = {};
    pDocs.forEach((snap, i) => {
      const uid = all[i];
      if (!snap.exists()) throw new Error(`player_missing:${uid}`);
      const data = snap.data() as any;
      players[uid] = data;
      if (typeof players[uid].elo !== 'number') players[uid].elo = 1000;
    });

    const avg = (team: PlayerInfo[]) =>
      team.reduce((s, p) => s + (players[p.uid]?.elo ?? p.elo ?? 1000), 0) / Math.max(1, team.length);

    const team1EloBefore = avg(t1);
    const team2EloBefore = avg(t2);

    const expected1 = 1 / (1 + Math.pow(10, (team2EloBefore - team1EloBefore) / 400));
    const expected2 = 1 - expected1;

    const actual1 = winner === 'team1' ? 1 : 0;
    const actual2 = 1 - actual1;

    // Compute per-player Elo updates
    const eloDeltas: Record<string, number> = {};
    const applyForTeam = (team: PlayerInfo[], expected: number, actual: number) => {
      for (const p of team) {
        const cur = players[p.uid].elo ?? 1000;
        const { newElo, delta } = updateElo({
          current: cur,
          expected,
          actual,
          kFactor: settings.kFactor,
          minElo: settings.minElo,
          maxElo: settings.maxElo,
        });
        eloDeltas[p.uid] = delta;

        const pref = doc(db, 'players', p.uid);
        tx.update(pref, {
          elo: newElo,
          gamesWon: increment(actual === 1 ? 1 : 0),
          gamesLost: increment(actual === 0 ? 1 : 0),
          updatedAt: serverTimestamp(),
          eloLastGameId: String(gameId), // ⬅️ tiny patch: required by rules
        });
      }
    };

    applyForTeam(t1, expected1, actual1);
    applyForTeam(t2, expected2, actual2);

    // Compute after-averages (only for audit)
    const team1EloAfter = avg(t1.map(p => ({ ...p, elo: (players[p.uid].elo ?? 1000) + (eloDeltas[p.uid] ?? 0) } as any)));
    const team2EloAfter = avg(t2.map(p => ({ ...p, elo: (players[p.uid].elo ?? 1000) + (eloDeltas[p.uid] ?? 0) } as any)));

    // Persist marker + audit (winnerTeam stored if missing)
    tx.update(gref, {
      winnerTeam: winner,
      eloApplied: true,
      eloAppliedAt: serverTimestamp(),
      eloDeltas,
      eloSettingsSnapshot: settings,
      teamEloBefore: { team1: Math.round(team1EloBefore), team2: Math.round(team2EloBefore) },
      teamEloAfter: { team1: Math.round(team1EloAfter), team2: Math.round(team2EloAfter) },
      updatedAt: serverTimestamp(),
    });
  });
}

// Simple player Elo update helper
export const applyEloUpdate = (player: Player, eloChange: number): Player => {
  return {
    ...player,
    elo: Math.max(0, (player.elo || 0) + eloChange)
  };
};