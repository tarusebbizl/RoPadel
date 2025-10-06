// /types/morning-smash.ts
// Central types for the "Morning Smash" event.
// Keep these SMALL and STABLE — everything else (helpers, tx logic) should build on this.

import { Timestamp } from 'firebase/firestore';

/**
 * Morning Smash event document
 * - Admin-controlled number of courts (allocatedCourts)
 * - Players pay on join (we'll implement debits/refunds via transactions)
 * - Reserves get auto-refunded when the event is locked/started if they never got promoted
 * - Free cancel is allowed until `cancelUntil`
 */
export type MorningSmashEvent = {
  id: string;
  name: 'Morning Smash';

  // Ownership & audit
  createdBy: string;          // admin uid (creator)
  createdAt: Timestamp;
  updatedAt?: Timestamp;

  // When & where
  date: string;               // 'YYYY-MM-DD'
  startTime: string;          // 'HH:mm'
  endTime?: string;           // optional hard stop (e.g., '10:00')
  club: string;               // club name
  location: string;           // city/address text

  // Courts — MANUAL control by admin
  allocatedCourts: number;    // # courts allocated for this session (capacity = allocatedCourts * 4)
  maxCourtsCap?: number;      // optional upper bound per club/day policy

  // Roster
  players: MSPlayer[];        // confirmed roster (must be multiple of 4)
  reserves: MSPlayer[];       // FIFO waitlist
  courts: MSCourt[];          // sized to allocatedCourts (UI/rounds convenience)

  // Session config
  roundLengthMins: number;    // e.g., 15 or 20 minutes per round
  /**
   * Free cancellation deadline (typically the evening before):
   * - Before this, a player can leave and be auto-refunded.
   * - After this, leaving refunds only if they are replaced.
   * - We'll show a countdown to this in the UI.
   */
  cancelUntil: Timestamp;

  /**
   * Optional secondary cutoff to freeze roster edits (often same as cancelUntil or later).
   * After lock, players cannot self-join/leave; admin manages replacements.
   */
  lockAt?: Timestamp;

  notes?: string;

  // Payment & policy
  creditsCost: number;        // cost to participate
  /**
   * Payment mode is conceptually 'on_join' for Morning Smash.
   * Keeping the union allows future flexibility, but we will enforce 'on_join' in logic.
   */
  paymentMode: 'on_join' | 'on_promotion';
  allowAutoRefund: boolean;   // relevant when paymentMode='on_join' (true = refund reserves on lock/start)

  // State machine
  status: 'open' | 'locked' | 'in_progress' | 'completed' | 'canceled';
  started: boolean;
  finished: boolean;

  // Options
  eloEnabled: boolean;        // off initially; we can add later if needed
};

/**
 * Player record stored inside the event arrays for quick rendering.
 * We also keep payment audit fields to link with the credits ledger.
 */
export type MSPlayer = {
  uid: string;
  name: string;
  photoURL?: string;
  elo?: number;

  // Payment flags for this event
  hasPaid: boolean;           // true once credits were debited
  paidAt?: Timestamp;         // when the debit happened
  debitTxId?: string;         // id of the debit ledger entry (audit)
  lastRefundTxId?: string;    // id of the last refund ledger entry (if any)

  /** true if admin added the player without charging */
  comped?: boolean; // 👈 new
};

/**
 * Court + rounds (optional for MVP gameplay; helpful to structure matches)
 */
export type MSCourt = {
  courtNumber: number;        // 1..allocatedCourts
  rounds: MSRound[];          // rolling short rounds
};

export type MSRound = {
  // UIDs in play: [Team1 Player1, Team1 Player2, Team2 Player1, Team2 Player2]
  players: [string, string, string, string];

  // Short scores (e.g., small game/points count)
  scoreTeam1: number | null;
  scoreTeam2: number | null;

  // Status
  completed: boolean;
  startAt?: Timestamp;
};
