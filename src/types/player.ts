// src/types/player.ts
import { Timestamp } from 'firebase/firestore';

export type Player = {
  uid: string;
  name: string;
  email: string;
  phone: string;
  gender: string;
  hand: string;
  tshirtSize: string;
  elo: number; // ✅ Elo only
  credits: number; // ✅ For future rewards or tournament entries
  profileCompleted: boolean;
  createdAt: Timestamp;
   updatedAt: Timestamp;
  photoURL?: string | null;
  preferredClubs: Record<string, string[]>; // ✅ Important for clubs screen
  role: 'player' | 'admin'; // ✅ NEW FIELD
  gamesWon?: number;
  gamesLost?: number;
};
