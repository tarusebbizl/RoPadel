// /types/americano-event.ts
import { Timestamp } from 'firebase/firestore';

export type AmericanoEvent = {
  id: string;
  createdBy: string;
  location: string;
  club: string;
  date: string;
  startTime: string;
  players: AmericanoPlayer[];
  reserves: AmericanoPlayer[];
  courts: Court[];
  // ✅ per-phase snapshots used for standings / final Elo
  _phase1Courts?: Court[];
  _phase2Courts?: Court[];
  _phase3Courts?: Court[];
  _finalCourts?: Court[];
  phase: number;
  phaseStatus: 'not_started' | 'in_progress' | 'completed';
  maxPlayers: number;
  started: boolean;
  finished: boolean;
  createdAt: Timestamp;
  name: string;
};

export type AmericanoPlayer = {
  uid: string;
  name: string;
  elo: number;
  gamesWon: number; // Cumulative games won
  gamesLost: number; // Cumulative games lost
  courtHistory: number[]; // Court numbers played at
};

export type Court = {
  courtNumber: number;
  matches: Match[];
};

export type Match = {
  players: [string, string, string, string]; // UIDs of players: [Team1Player1, Team1Player2, Team2Player1, Team2Player2]
  scoreTeam1: number | null; // Games won by Team 1
  scoreTeam2: number | null; // Games won by Team 2
};
