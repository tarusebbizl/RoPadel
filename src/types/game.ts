// src/types/game.ts
import { Timestamp } from 'firebase/firestore';

export type PlayerInfo = {
  photoURL?: string | null;  // Make photoURL optional
  uid: string;
  name: string;
  elo?: number;
};

export type TeamAssignment = {
  team1: PlayerInfo[];
  team2: PlayerInfo[];
};

export type GameScore = {
  team1: number[]; // e.g., [6,3] etc.
  team2: number[];
};

export type Game = {
  id: string;
  createdBy: string;
  location: string;
  club: string;
  date: string;        // YYYY-MM-DD
  startTime: string;   // HH:mm
  endTime: string;     // HH:mm
  players: PlayerInfo[];
  reserves: PlayerInfo[];
  maxPlayers: number;
  notes?: string;
  level?: 'beginner' | 'intermediate' | 'advanced';
  createdAt: Timestamp;
  updatedAt: Timestamp;
  name?: string;
  started?: boolean;
  teams?: TeamAssignment;
  status?: 'pending' | 'in_progress' | 'completed';

  // ⬇️ scores + Elo fields
  score?: GameScore; // (legacy—keep)
  scores?: { team1: number; team2: number }[]; // scores?: GameScore[];
  winnerTeam?: 'team1' | 'team2';
  eloApplied?: boolean;
  eloAppliedAt?: Timestamp;
  eloDeltas?: Record<string, number>;
  eloSettingsSnapshot?: { kFactor: number; minElo: number; maxElo: number };
  teamEloBefore?: { team1: number; team2: number };
  teamEloAfter?: { team1: number; team2: number };
};

// Firestore doc (no id on the stored object)
export type FirestoreGame = Omit<Game, 'id'>;
