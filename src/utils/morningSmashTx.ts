// Notes & tweaks you might want

// Role-based admin: replace the simple e.createdBy === adminUid check with your profile.role==='admin' logic.

// Keep reserves visible: instead of clearing, you can mark them refunded:
// nextReserves = e.reserves.map(r => r.hasPaid ? { ...r, hasPaid:false, refundedAt: serverTimestamp() } : r)
// (and keep them on the card under “Not promoted (refunded)”).

// Debit reference: If you store a debitTxId per player on join, you can add refersToTxId in the refund ledger.

// Cancellation path: Use a similar pattern for pre-cutoff leave (auto-refund) and post-cutoff replace (refund only if a replacement is committed in the same TX).



// src/utils/morningSmashTx.ts
// Firestore **transactional** operations for Morning Smash.
// - Debits/refunds credits atomically with roster updates
// - Enforces admin-only actions where needed
// - Uses pure helpers from /utils/morningSmash for gating/derivations

import {
    collection,
    doc,
    // getDoc,
    increment,
    runTransaction,
    serverTimestamp,
    Timestamp,
    // Firestore,
} from 'firebase/firestore';

import { db } from '@/src/firebase/config';
import type { MorningSmashEvent, MSPlayer } from '@/src/types/morning-smash';
import {
    capacity,
    // canPlayerJoin,
    isPreCutoff,
    canAdminReplace,
    canPromote,
    ensureCourts,
} from '@/src/utils/morningSmash';

/* ──────────────────────────────────────────────────────────
 * Assumptions (adjust paths/fields if needed):
 *  - Events at `/morningSmashEvents/{eventId}`
 *  - Players (user profiles) at `/players/{uid}`, with numeric `credits` field
 *  - Credits ledger at `/creditTx/{txId}`
 *  - Payment mode: 'on_join' (we still guard for any edge flags on players)
 *  - Manual promotions — never auto-promote in TXs unless admin calls txPromoteNext4()
 * ────────────────────────────────────────────────────────── */

const EVENT_COLL = 'morningSmashEvents';
const CREDIT_TX_COLL = 'creditTx';
const PLAYERS_COLL = 'players';

type CreditReason =
    | 'join'
    | 'leave_pre_cutoff'
    | 'replaced_post_cutoff'
    | 'admin_cancel'
    | 'reserves_auto_refund_on_lock_or_start'
    | 'admin_add_debt'                 // 👈 new: admin added a player and charged → may go negative
    | 'admin_replacement_debt';        // 👈 new: admin replacement and charged → may go negative

type CreditTx = {
    uid: string;
    eventId: string;
    type: 'debit' | 'refund';
    amount: number;
    reason: CreditReason;
    createdAt: Timestamp;
    refersToTxId?: string;
    status: 'committed';
};

function eventRef(eventId: string) {
    return doc(db, EVENT_COLL, eventId);
}

function userRef(uid: string) {
    return doc(db, PLAYERS_COLL, uid);
}

function newCreditTxRef() {
    const id = doc(collection(db, CREDIT_TX_COLL)).id; // generate ID
    return doc(db, CREDIT_TX_COLL, id);
}

function assert(condition: any, message: string): asserts condition {
    if (!condition) throw new Error(message);
}

// Check if uid already present (either as player or reserve)
function alreadyJoined(e: MorningSmashEvent, uid: string): boolean {
    return e.players.some(p => p.uid === uid) || e.reserves.some(p => p.uid === uid);
}

// Remove a uid from players or reserves (returns tuple: [removed, nextEventLike])
function removeFromRoster(e: MorningSmashEvent, uid: string): { removed: MSPlayer | null; nextPlayers: MSPlayer[]; nextReserves: MSPlayer[] } {
    const pIdx = e.players.findIndex(p => p.uid === uid);
    if (pIdx >= 0) {
        const removed = e.players[pIdx];
        const nextPlayers = [...e.players.slice(0, pIdx), ...e.players.slice(pIdx + 1)];
        return { removed, nextPlayers, nextReserves: e.reserves };
    }
    const rIdx = e.reserves.findIndex(p => p.uid === uid);
    if (rIdx >= 0) {
        const removed = e.reserves[rIdx];
        const nextReserves = [...e.reserves.slice(0, rIdx), ...e.reserves.slice(rIdx + 1)];
        return { removed, nextPlayers: e.players, nextReserves };
    }
    return { removed: null, nextPlayers: e.players, nextReserves: e.reserves };
}

/* ──────────────────────────────────────────────────────────
 * 1) Player JOIN (debit on join, place into players if room, else reserves)
 *    - Only allowed pre-cutoff, while event is 'open'
 *    - Prevent duplicate joins
 * ────────────────────────────────────────────────────────── */
export async function txJoin(params: {
    eventId: string;
    uid: string;
    name: string;
    photoURL?: string;
}) {
    const { eventId, uid, name, photoURL } = params;

    await runTransaction(db, async (tx) => {
        const eRef = eventRef(eventId);
        const eSnap = await tx.get(eRef);
        assert(eSnap.exists(), 'Event not found');
        const e = eSnap.data() as MorningSmashEvent;

        // Gate: must be open + pre-cutoff + joining allowed + payment mode on_join
        assert(e.paymentMode === 'on_join', 'This event is not configured for pay-on-join');
        const now = new Date();
        // assert(canPlayerJoin(e, now), 'Joining is closed or event is full');
        assert(e.status === 'open', 'Event is not open for joining');
        assert(isPreCutoff(e, now), 'Joining is closed (cutoff passed)');

        assert(!alreadyJoined(e, uid), 'You are already registered');

        // Debit credits
        const uRef = userRef(uid);
        const uSnap = await tx.get(uRef);
        assert(uSnap.exists(), 'Player profile not found');
        const credits: number = (uSnap.data() as any)?.credits ?? 0;
        assert(credits >= e.creditsCost, 'Insufficient credits');

        tx.update(uRef, { credits: increment(-e.creditsCost) });

        const debitRef = newCreditTxRef();
        const debit: CreditTx = {
            uid,
            eventId,
            type: 'debit',
            amount: e.creditsCost,
            reason: 'join',
            createdAt: serverTimestamp() as unknown as Timestamp,
            status: 'committed',
        };
        tx.set(debitRef, debit);

        // Place into roster
        const asPlayer = e.players.length < capacity(e);
        const msPlayer: MSPlayer = {
            uid,
            name,
            photoURL,
            hasPaid: true,
            paidAt: serverTimestamp() as unknown as Timestamp,
            debitTxId: debitRef.id,
        };

        const nextPlayers = asPlayer ? [...e.players, msPlayer] : e.players;
        const nextReserves = asPlayer ? e.reserves : [...e.reserves, msPlayer];

        // Keep courts array aligned with allocatedCourts
        const nextCourts = ensureCourts(e.courts, e.allocatedCourts);

        tx.update(eRef, {
            players: nextPlayers,
            reserves: nextReserves,
            courts: nextCourts,
            updatedAt: serverTimestamp(),
        });
    });
}

/* ──────────────────────────────────────────────────────────
 * 2) Player LEAVE pre-cutoff (auto-refund always)
 *    - Allowed only if now < cancelUntil
 * ────────────────────────────────────────────────────────── */
export async function txLeavePreCutoff(params: { eventId: string; uid: string }) {
    const { eventId, uid } = params;

    await runTransaction(db, async (tx) => {
        const eRef = eventRef(eventId);
        const eSnap = await tx.get(eRef);
        assert(eSnap.exists(), 'Event not found');
        const e = eSnap.data() as MorningSmashEvent;

        const now = new Date();
        assert(isPreCutoff(e, now), 'Free-cancel window has ended');

        // Remove from roster
        const { removed, nextPlayers, nextReserves } = removeFromRoster(e, uid);
        assert(removed, 'You are not part of this event');

        // Refund (full)
        if (removed.hasPaid) {
            const uRef = userRef(uid);
            const uSnap = await tx.get(uRef);
            if (!uSnap.exists()) {
                tx.set(uRef, { credits: 0 }, { merge: true });
            }
            tx.update(uRef, { credits: increment(e.creditsCost) });

            const refundRef = newCreditTxRef();
            const refund: CreditTx = {
                uid,
                eventId,
                type: 'refund',
                amount: e.creditsCost,
                reason: 'leave_pre_cutoff',
                refersToTxId: removed.debitTxId,
                createdAt: serverTimestamp() as unknown as Timestamp,
                status: 'committed',
            };
            tx.set(refundRef, refund);
        }

        // Keep courts aligned (no shrink here; admin handles courts)
        const nextCourts = ensureCourts(e.courts, e.allocatedCourts);

        tx.update(eRef, {
            players: nextPlayers,
            reserves: nextReserves,
            courts: nextCourts,
            updatedAt: serverTimestamp(),
        });
    });
}

/* ──────────────────────────────────────────────────────────
 * 3) LOCK or START → auto-refund all paid reserves not promoted
 *    (same as we previously drafted, included here for completeness)
 * ────────────────────────────────────────────────────────── */
type NewStatus = 'locked' | 'in_progress';

function isAllowedTransition(current: MorningSmashEvent['status'], next: NewStatus) {
    if (current === 'open' && (next === 'locked' || next === 'in_progress')) return true;
    if (current === 'locked' && next === 'in_progress') return true;
    return false;
}

export async function txSetStatusAndRefundReserves(params: {
    eventId: string;
    adminUid: string;
    newStatus: NewStatus;
}) {
    const { eventId, adminUid, newStatus } = params;

    await runTransaction(db, async (tx) => {
        const eRef = eventRef(eventId);
        const snap = await tx.get(eRef);
        assert(snap.exists(), 'Event not found');
        const e = snap.data() as MorningSmashEvent;

        // Simple permission: only creator; replace with role check if needed
        assert(e.createdBy === adminUid, 'Only the event creator can change status');

        assert(isAllowedTransition(e.status, newStatus), `Invalid transition: ${e.status} → ${newStatus}`);

        // Pick reserves to refund (paid but not promoted)
        const toRefund = (e.reserves || []).filter(r => r.hasPaid);

        for (const r of toRefund) {
            const uRef = userRef(r.uid);
            const uSnap = await tx.get(uRef);
            if (!uSnap.exists()) tx.set(uRef, { credits: 0 }, { merge: true });
            tx.update(uRef, { credits: increment(e.creditsCost) });

            const refRef = newCreditTxRef();
            const refund: CreditTx = {
                uid: r.uid,
                eventId,
                type: 'refund',
                amount: e.creditsCost,
                reason: 'reserves_auto_refund_on_lock_or_start',
                refersToTxId: r.debitTxId,
                createdAt: serverTimestamp() as unknown as Timestamp,
                status: 'committed',
            };
            tx.set(refRef, refund);
        }

        // Clear refunded reserves
        // const nextReserves = (e.reserves || []).filter(r => !r.hasPaid);
        // After processing refunds for paid reserves:
        const nextReserves: MSPlayer[] = []; // clear all reserves after lock/start

        tx.update(eRef, {
            status: newStatus,
            started: newStatus === 'in_progress' ? true : e.started,
            reserves: nextReserves,
            updatedAt: serverTimestamp(),
        });
    });
}

/* ──────────────────────────────────────────────────────────
 * 4) ADMIN REPLACE & REFUND (post-cutoff)
 *    - Replace leaver (paid player) with a replacement (reserve or manual UID)
 *    - Refund the leaver only if replacement is committed
 *    - Works in 'open' or 'locked' (and optionally 'in_progress' if you allow)
 * ────────────────────────────────────────────────────────── */
// /utils/morningSmashTx.ts  (replace the existing signature and logic)

export async function txAdminReplaceAndRefund(params: {
    eventId: string;
    adminUid: string;
    leaverUid: string;
    replacement:
    | { source: 'reserve'; uid: string } // reserve already paid on join
    | {
        source: 'manual';
        uid: string;
        name: string;
        photoURL?: string;
        payment: 'fill_paid_spot' | 'debt' | 'free';
    };
}) {
    const { eventId, adminUid, leaverUid, replacement } = params;

    await runTransaction(db, async (tx) => {
        const eRef = eventRef(eventId);
        const eSnap = await tx.get(eRef);
        assert(eSnap.exists(), 'Event not found');
        const e = eSnap.data() as MorningSmashEvent;

        assert(e.createdBy === adminUid, 'Only the event creator can replace players');
        assert(canAdminReplace(e), 'Replacing not allowed in current status');

        // Remove leaver from players
        const pIdx = e.players.findIndex((p) => p.uid === leaverUid);
        assert(pIdx >= 0, 'Leaver not found among players');
        const leaver = e.players[pIdx];
        const nextPlayers = [...e.players.slice(0, pIdx), ...e.players.slice(pIdx + 1)];
        let nextReserves = [...e.reserves];

        let newPlayer: MSPlayer | null = null;

        if (replacement.source === 'reserve') {
            // Prefer FIFO in UI, but here we just fetch by uid
            const rIdx = e.reserves.findIndex((r) => r.uid === replacement.uid);
            assert(rIdx >= 0, 'Replacement reserve not found');
            newPlayer = e.reserves[rIdx];
            nextReserves.splice(rIdx, 1);
            // reserve should already have hasPaid=true from join
        } else {
            // Manual replacement
            const { uid, name, photoURL, payment } = replacement;

            const uRef = userRef(uid);
            const uSnap = await tx.get(uRef);
            if (!uSnap.exists()) tx.set(uRef, { credits: 0 }, { merge: true });

            if (payment === 'debt') {
                // Charge replacement (balance may go negative)
                tx.update(uRef, { credits: increment(-e.creditsCost) });

                const debitRef = newCreditTxRef();
                const debit: CreditTx = {
                    uid,
                    eventId,
                    type: 'debit',
                    amount: e.creditsCost,
                    reason: 'admin_replacement_debt',
                    createdAt: serverTimestamp() as unknown as Timestamp,
                    status: 'committed',
                };
                tx.set(debitRef, debit);

                newPlayer = {
                    uid,
                    name,
                    photoURL,
                    hasPaid: true,
                    paidAt: serverTimestamp() as unknown as Timestamp,
                    debitTxId: debitRef.id,
                    comped: false,
                };
            } else if (payment === 'free') {
                // Comped
                newPlayer = {
                    uid,
                    name,
                    photoURL,
                    hasPaid: false,
                    comped: true,
                };
            } else {
                // fill_paid_spot → do not charge; the spot is already paid by the leaver
                newPlayer = {
                    uid,
                    name,
                    photoURL,
                    hasPaid: false, // the slot is covered by leaver's fee; this player is effectively comped
                    comped: true,
                };
            }
        }

        // Add replacement to players
        assert(newPlayer, 'Invalid replacement');
        const finalPlayers = [...nextPlayers, newPlayer];

        // Refund leaver (because there IS a replacement)
        if (leaver.hasPaid) {
            const uRef = userRef(leaver.uid);
            const uSnap = await tx.get(uRef);
            if (!uSnap.exists()) tx.set(uRef, { credits: 0 }, { merge: true });
            tx.update(uRef, { credits: increment(e.creditsCost) });

            const refRef = newCreditTxRef();
            const refund: CreditTx = {
                uid: leaver.uid,
                eventId,
                type: 'refund',
                amount: e.creditsCost,
                reason: 'replaced_post_cutoff',
                refersToTxId: leaver.debitTxId,
                createdAt: serverTimestamp() as unknown as Timestamp,
                status: 'committed',
            };
            tx.set(refRef, refund);
        }

        const nextCourts = ensureCourts(e.courts, e.allocatedCourts);

        tx.update(eRef, {
            players: finalPlayers,
            reserves: nextReserves,
            courts: nextCourts,
            updatedAt: serverTimestamp(),
        });
    });
}


/* ──────────────────────────────────────────────────────────
 * 5) ADMIN PROMOTE NEXT 4 (manual promotion)
 *    - Only allowed if canPromote(e) (status open, reserves >= 4, capacity for +4)
 *    - If your policy is to charge on promotion, you would debit here.
 *      For Morning Smash we pay on join, so reserves should already be paid.
 * ────────────────────────────────────────────────────────── */
export async function txPromoteNext4(params: {
    eventId: string;
    adminUid: string;
}) {
    const { eventId, adminUid } = params;

    await runTransaction(db, async (tx) => {
        const eRef = eventRef(eventId);
        const eSnap = await tx.get(eRef);
        assert(eSnap.exists(), 'Event not found');
        const e = eSnap.data() as MorningSmashEvent;

        // Permission
        assert(e.createdBy === adminUid, 'Only the event creator can promote reserves');
        assert(canPromote(e), 'Cannot promote now (need 4 reserves and free capacity)');

        // Move first 4 reserves → players (FIFO)
        const promoteCount = 4;
        const toPromote = e.reserves.slice(0, promoteCount);
        assert(toPromote.length === 4, 'Not enough reserves to promote');

        const remainingRes = e.reserves.slice(promoteCount);
        const finalPlayers = [...e.players, ...toPromote];

        // Courts aligned
        const nextCourts = ensureCourts(e.courts, e.allocatedCourts);

        tx.update(eRef, {
            players: finalPlayers,
            reserves: remainingRes,
            courts: nextCourts,
            updatedAt: serverTimestamp(),
        });
    });
}

/* ──────────────────────────────────────────────────────────
 * 6) ADMIN UPDATE ALLOCATED COURTS
 *    - Increase or decrease (guardrails in place)
 *    - Never allow going below ceil(players/4)
 * ────────────────────────────────────────────────────────── */
export async function txUpdateAllocatedCourts(params: {
    eventId: string;
    adminUid: string;
    newAllocatedCourts: number;
}) {
    const { eventId, adminUid, newAllocatedCourts } = params;

    await runTransaction(db, async (tx) => {
        const eRef = eventRef(eventId);
        const eSnap = await tx.get(eRef);
        assert(eSnap.exists(), 'Event not found');
        const e = eSnap.data() as MorningSmashEvent;

        assert(e.createdBy === adminUid, 'Only the event creator can change courts');
        assert(e.status === 'open', 'Courts can only be changed while event is open');
        assert(Number.isInteger(newAllocatedCourts) && newAllocatedCourts > 0, 'Invalid courts number');

        if (typeof e.maxCourtsCap === 'number') {
            assert(newAllocatedCourts <= e.maxCourtsCap, 'Exceeds club/day courts cap');
        }

        const minCourts = Math.ceil(e.players.length / 4);
        assert(newAllocatedCourts >= minCourts, `Cannot go below ${minCourts} courts (would strand players)`);

        const nextCourts = ensureCourts(e.courts, newAllocatedCourts);

        tx.update(eRef, {
            allocatedCourts: newAllocatedCourts,
            courts: nextCourts,
            updatedAt: serverTimestamp(),
        });
    });
}

// /utils/morningSmashTx.ts
export async function txAdminAddPlayer(params: {
    eventId: string;
    adminUid: string;
    player: { uid: string; name: string; photoURL?: string };
    mode: 'debt' | 'free';
}) {
    const { eventId, adminUid, player, mode } = params;

    await runTransaction(db, async (tx) => {
        const eRef = eventRef(eventId);
        const eSnap = await tx.get(eRef);
        assert(eSnap.exists(), 'Event not found');
        const e = eSnap.data() as MorningSmashEvent;

        // Permission: creator (or replace with role check)
        assert(e.createdBy === adminUid, 'Only the event creator can add players');

        // Prevent duplicates
        assert(
            !e.players.some((p) => p.uid === player.uid) && !e.reserves.some((p) => p.uid === player.uid),
            'Player already in roster'
        );

        const uRef = userRef(player.uid);
        const uSnap = await tx.get(uRef);
        if (!uSnap.exists()) {
            // create a stub if needed
            tx.set(uRef, { credits: 0 }, { merge: true });
        }

        let msPlayer: MSPlayer = {
            uid: player.uid,
            name: player.name,
            photoURL: player.photoURL,
            hasPaid: false,
        };

        if (mode === 'debt') {
            // Charge even if result becomes negative → this is the "debt" behavior.
            tx.update(uRef, { credits: increment(-e.creditsCost) });

            const debitRef = newCreditTxRef();
            const debit: CreditTx = {
                uid: player.uid,
                eventId,
                type: 'debit',
                amount: e.creditsCost,
                reason: 'admin_add_debt',
                createdAt: serverTimestamp() as unknown as Timestamp,
                status: 'committed',
            };
            tx.set(debitRef, debit);

            msPlayer = {
                ...msPlayer,
                hasPaid: true,
                paidAt: serverTimestamp() as unknown as Timestamp,
                debitTxId: debitRef.id,
                comped: false,
            };
        } else {
            // free / comped
            msPlayer = {
                ...msPlayer,
                hasPaid: false,
                comped: true,
            };
        }

        // Place into players if capacity allows, else reserves
        const cap = capacity(e);
        const nextPlayers =
            e.players.length < cap ? [...e.players, msPlayer] : e.players;
        const nextReserves =
            e.players.length < cap ? e.reserves : [...e.reserves, msPlayer];

        const nextCourts = ensureCourts(e.courts, e.allocatedCourts);

        tx.update(eRef, {
            players: nextPlayers,
            reserves: nextReserves,
            courts: nextCourts,
            updatedAt: serverTimestamp(),
        });
    });
}

// ───────────────────────────────────────────────────────────
// 7) PLAYER → POST-CUTOFF Replacement Request
//    - Adds/removes the current user's request under event.leaveRequests[]
//    - Admin can later use txAdminReplaceAndRefund to fulfill it
// ───────────────────────────────────────────────────────────

/**
 * Player requests a replacement (post-cutoff).
 * Preconditions:
 *  - event.status ∈ {'open','locked','in_progress'} (not completed/canceled)
 *  - now >= cancelUntil (post-cutoff)
 *  - uid is in players or reserves
 *  - request not already present
 */
export async function txRequestReplacement(params: {
  eventId: string;
  uid: string;
}) {
  const { eventId, uid } = params;

  await runTransaction(db, async (tx) => {
    const eRef = eventRef(eventId);
    const snap = await tx.get(eRef);
    assert(snap.exists(), 'Event not found');
    const e = snap.data() as MorningSmashEvent;

    // Not allowed on finished/canceled events
    assert(e.status !== 'completed' && e.status !== 'canceled', 'Event is no longer active');

    // Must be post-cutoff (pre-cutoff use Leave & refund)
    const now = new Date();
    assert(!isPreCutoff(e, now), 'Use Leave & refund before the cutoff');

    // Must be in roster
    const inPlayers = e.players?.some((p) => p.uid === uid) ?? false;
    const inRes = e.reserves?.some((p) => p.uid === uid) ?? false;
    assert(inPlayers || inRes, 'You are not part of this event');

    // Get existing leaveRequests (treat as optional array)
    const requests: Array<{ uid: string; requestedAt?: any }> =
      ((snap.data() as any).leaveRequests ?? []) as Array<{ uid: string; requestedAt?: any }>;

    // Prevent duplicates
    const already = requests.some((r) => r.uid === uid);
    assert(!already, 'Replacement already requested');

    const nextRequests = [
      ...requests,
      { uid, requestedAt: serverTimestamp() as unknown as Timestamp },
    ];

    tx.update(eRef, {
      leaveRequests: nextRequests,
      updatedAt: serverTimestamp(),
    });
  });
}

/**
 * Player cancels their replacement request.
 * Preconditions:
 *  - request must exist
 *  - event not completed/canceled
 */
export async function txCancelReplacementRequest(params: {
  eventId: string;
  uid: string;
}) {
  const { eventId, uid } = params;

  await runTransaction(db, async (tx) => {
    const eRef = eventRef(eventId);
    const snap = await tx.get(eRef);
    assert(snap.exists(), 'Event not found');
    const e = snap.data() as MorningSmashEvent;

    assert(e.status !== 'completed' && e.status !== 'canceled', 'Event is no longer active');

    const requests: Array<{ uid: string; requestedAt?: any }> =
      ((snap.data() as any).leaveRequests ?? []) as Array<{ uid: string; requestedAt?: any }>;

    const exists = requests.some((r) => r.uid === uid);
    assert(exists, 'No replacement request to cancel');

    const nextRequests = requests.filter((r) => r.uid !== uid);

    tx.update(eRef, {
      leaveRequests: nextRequests,
      updatedAt: serverTimestamp(),
    });
  });
}
