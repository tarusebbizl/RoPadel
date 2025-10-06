// /src/utils/morningSmash.ts

// /utils/morningSmash.ts
// Pure helpers for Morning Smash — NO Firestore I/O here.
// These functions operate on the in-memory MorningSmashEvent shape.
//
// Use them in UI for enabling/disabling buttons, showing counters,
// and inside transactions to compute next state before writing.
//
// Safe to unit-test.

import type {
    MorningSmashEvent,
    MSPlayer,
    MSCourt,
    MSRound,
} from '@/src/types/morning-smash';

/* ──────────────────────────────────────────────────────────
 * Capacity & Roster
 * ────────────────────────────────────────────────────────── */

export function capacity(e: MorningSmashEvent): number {
    // Total playable slots at current court allocation
    return Math.max(0, (e?.allocatedCourts || 0) * 4);
}

export function filledSlots(e: MorningSmashEvent): number {
    return e?.players?.length ?? 0;
}

export function hasRoom(e: MorningSmashEvent): boolean {
    return filledSlots(e) < capacity(e);
}

/**
 * How many players are missing to fill CURRENT capacity to a multiple of 4.
 * Note: players list should already be a multiple of 4 in normal flow,
 * but when admin increases courts, this shows how many needed to fill the new capacity.
 */
export function nextCourtRoom(e: MorningSmashEvent): { missing: number; canFillNow: boolean } {
    const cap = capacity(e);
    const filled = filledSlots(e);
    const missing = Math.max(0, cap - filled);
    return { missing, canFillNow: missing >= 4 || (missing > 0 && e.reserves.length >= missing) };
}

/**
 * Return 0 if you can promote now, or the number of EXTRA courts
 * you need (allocatedCourts++) to make room for the next 4 promotions.
 */
export function promotionDeficit(e: MorningSmashEvent): number {
    const cap = capacity(e);
    const filled = filledSlots(e);
    if (filled + 4 <= cap) return 0; // can promote now
    const neededPlayers = filled + 4 - cap; // how many players exceed cap for next promotion block
    // players per court = 4 → courts to add:
    return Math.ceil(neededPlayers / 4);
}

/* ──────────────────────────────────────────────────────────
 * Courts (Admin control)
 * ────────────────────────────────────────────────────────── */

export function canIncreaseCourts(e: MorningSmashEvent): boolean {
    if (e.status !== 'open') return false;
    if (typeof e.maxCourtsCap === 'number' && e.allocatedCourts >= e.maxCourtsCap) return false;
    return true;
}

export function canDecreaseCourts(e: MorningSmashEvent): boolean {
    if (e.status !== 'open') return false;
    const minCourts = Math.ceil(filledSlots(e) / 4); // never strand confirmed players
    return e.allocatedCourts > minCourts;
}

/**
 * Ensure courts array matches allocatedCourts exactly (1..N).
 * - Adds missing courts with empty rounds
 * - Removes extra courts
 * - Keeps ascending order
 */
export function ensureCourts(courts: MSCourt[] = [], allocatedCourts: number): MSCourt[] {
    const map = new Map<number, MSCourt>();
    for (const c of courts) {
        if (!map.has(c.courtNumber)) map.set(c.courtNumber, c);
    }
    for (let i = 1; i <= allocatedCourts; i++) {
        if (!map.has(i)) map.set(i, { courtNumber: i, rounds: [] });
    }
    return Array.from(map.values())
        .filter((c) => c.courtNumber >= 1 && c.courtNumber <= allocatedCourts)
        .sort((a, b) => a.courtNumber - b.courtNumber);
}

/* ──────────────────────────────────────────────────────────
 * Time windows & permissions
 * ────────────────────────────────────────────────────────── */

export function isPreCutoff(e: MorningSmashEvent, now: Date): boolean {
    // Free-cancel period
    if (!e.cancelUntil) return false;
    return e.status === 'open' && now.getTime() < toMillis(e.cancelUntil);
}

export function canPlayerJoin(e: MorningSmashEvent, now: Date): boolean {
    // Allow join pre-cutoff regardless of capacity (they’ll go to reserves if full)
    return isPreCutoff(e, now);
}

export function canSelfLeaveWithAutoRefund(e: MorningSmashEvent, now: Date): boolean {
    // Leave with guaranteed refund (pre-cutoff)
    return isPreCutoff(e, now);
}

export function canSelfLeavePostCutoff(e: MorningSmashEvent, _now: Date): boolean {
    // Allowed, but refund only if replaced (handled by admin transaction)
    return e.status === 'open' || e.status === 'locked';
}

export function canAdminReplace(e: MorningSmashEvent): boolean {
    // Admin can replace up to start and even during in_progress (if you allow emergency swaps)
    return e.status === 'open' || e.status === 'locked' || e.status === 'in_progress';
}

export function countdownMs(e: MorningSmashEvent, now: Date): number {
    if (!e.cancelUntil) return 0;
    return Math.max(0, toMillis(e.cancelUntil) - now.getTime());
}

/* ──────────────────────────────────────────────────────────
 * State machine helpers
 * ────────────────────────────────────────────────────────── */

export function canLock(e: MorningSmashEvent, now: Date): boolean {
    // Optionally auto-lock at cancelUntil; also allow manual lock by admin
    if (e.status !== 'open') return false;
    const reachedCutoff = e.cancelUntil ? now.getTime() >= toMillis(e.cancelUntil) : false;
    return reachedCutoff || true; // true also allows manual lock before cutoff
}

export function canStart(e: MorningSmashEvent): boolean {
    if (!(e.status === 'open' || e.status === 'locked')) return false;
    const filled = filledSlots(e);
    return filled > 0 && filled % 4 === 0; // must be complete groups of 4
}

export function canComplete(e: MorningSmashEvent): boolean {
    return e.status === 'in_progress';
}

/* ──────────────────────────────────────────────────────────
 * Promotion gating (MANUAL promotions)
 * ────────────────────────────────────────────────────────── */

/**
 * Show the "Promote next 4" button when:
 * - status is 'open'
 * - there are at least 4 reserves
 * - AND there is room (players + 4 <= capacity)
 */
export function canPromote(e: MorningSmashEvent): boolean {
    if (e.status !== 'open') return false;
    if ((e.reserves?.length ?? 0) < 4) return false;
    return filledSlots(e) + 4 <= capacity(e);
}

/* ──────────────────────────────────────────────────────────
 * Rounds (optional, gameplay convenience)
 * ────────────────────────────────────────────────────────── */

export function scheduleEmptyRound(court: MSCourt, playerIds: [string, string, string, string], startAt?: Date): MSCourt {
    const round: MSRound = {
        players: playerIds,
        scoreTeam1: null,
        scoreTeam2: null,
        completed: false,
        startAt: startAt ? (TimestampCompat.fromDate(startAt) as any) : undefined,
    };
    return { ...court, rounds: [...(court.rounds || []), round] };
}

export function canSubmitRound(r: MSRound): boolean {
    const s1ok = typeof r.scoreTeam1 === 'number';
    const s2ok = typeof r.scoreTeam2 === 'number';
    return !r.completed && s1ok && s2ok;
}

export function applyRoundResult(r: MSRound, scoreTeam1: number, scoreTeam2: number): MSRound {
    return { ...r, scoreTeam1, scoreTeam2, completed: true };
}

/* ──────────────────────────────────────────────────────────
 * Display helpers
 * ────────────────────────────────────────────────────────── */

export function roleBadge(e: MorningSmashEvent, uid: string): 'player' | 'reserve' | 'none' {
    if (e.players.some((p) => p.uid === uid)) return 'player';
    if (e.reserves.some((p) => p.uid === uid)) return 'reserve';
    return 'none';
}

export function reservePosition(e: MorningSmashEvent, uid: string): number | null {
    const idx = e.reserves.findIndex((p) => p.uid === uid);
    return idx >= 0 ? idx + 1 : null; // 1-based
}

export function summaryCounters(e: MorningSmashEvent): { capacity: number; players: number; reserves: number } {
    return { capacity: capacity(e), players: filledSlots(e), reserves: e.reserves.length };
}

/* ──────────────────────────────────────────────────────────
 * Internal utils
 * ────────────────────────────────────────────────────────── */

function toMillis(ts: any): number {
    // Firestore Timestamp support without importing it here
    // (keeps this file pure; rely on duck-typing).
    if (!ts) return 0;
    if (typeof ts.toMillis === 'function') return ts.toMillis();
    // Accept Date for tests
    if (ts instanceof Date) return ts.getTime();
    // Accept { seconds, nanoseconds }
    if (typeof ts.seconds === 'number') return ts.seconds * 1000 + Math.floor((ts.nanoseconds || 0) / 1e6);
    return 0;
}

/**
 * Tiny compatibility shim so we can create a Timestamp-like value for startAt
 * without importing Firestore here. Replace with actual Timestamp in TX layer if desired.
 */
const TimestampCompat = {
    fromDate(d: Date) {
        return {
            toMillis: () => d.getTime(),
            // Minimal surface to behave like a Firestore Timestamp in our code
            _compatDate: d,
        };
    },
};
