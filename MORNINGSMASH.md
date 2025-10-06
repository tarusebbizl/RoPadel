Here’s a clean, no-bloat file plan. I’ll split it into Core (MVP) and Nice-to-have so you can ship fast and add polish later.

# Core (MVP) — 9 files

1. /types/morning-smash.ts
The event/player/court/round types (we already drafted).

2. /utils/morningSmash.ts
Pure helpers (no I/O): capacity, hasRoom, canPromote, canIncreaseCourts, canDecreaseCourts, ensureCourts, isPreCutoff, canPlayerJoin, countdownMs, etc.

3. /utils/morningSmashTx.ts
Firestore transactions:

txSetStatusAndRefundReserves(eventId, adminUid, 'locked' | 'in_progress')

txJoin(eventId, uid) (debit credits + add as player/reserve)

txLeavePreCutoff(eventId, uid) (auto-refund)

txAdminReplaceAndRefund(eventId, leaverUid, replacementUid) (swap + refund)

txPromoteNext4(eventId, adminUid) (if you want a single-click promote)

txUpdateAllocatedCourts(eventId, adminUid, newCount)

4. /components/morningSmash/Countdown.tsx
Shows “Free cancel until …” with a live timer; hides Join after 0.

5. /components/morningSmash/JoinButton.tsx
Handles join UX + calls txJoin. Disabled when not allowed.

6. /components/morningSmash/LeaveButton.tsx
If pre-cutoff → calls txLeavePreCutoff. Post-cutoff → shows info “Contact admin” (or triggers a leave request if you want that flow).

7. /components/morningSmash/AdminPanel.tsx
Admin-only controls (visible on event screen):

Allocated Courts stepper

Promote Next 4

Replace & Refund (picker for leaver + replacement)

Lock / Start

8. /app/(protected)/morning-smash/create.tsx
Create form (Admins only): date/time, club/location, creditsCost, cancelUntil, allocatedCourts, roundLengthMins, notes.

9. /app/(protected)/morning-smash/[id].tsx
Event screen (shared): header stats, players/reserves lists, Countdown, Join/Leave buttons, and AdminPanel if admin.

# Nice-to-have (Phase 2) — 4–7 files

10. /components/morningSmash/PlayerList.tsx
Renders players (4-per-row groupings), badges, and reserves with positions.

11. /components/morningSmash/ReplaceDialog.tsx
Modal to pick leaver + replacement (reserve or manual add by uid).

12. /utils/credits.ts
Small helpers for the ledger payloads (build debit/refund docs, reason enums).

13. /services/roles.ts
isAdmin(uid) read from profile; centralizes admin checks.

14. /components/morningSmash/CapacityBadge.tsx
“Capacity 12 • Players 12 • Reserves 3” compact component.

15. /hooks/useMorningSmashEvent.ts
Subscribe to one event + derived state (capacity, countdown, permissions).

16. /hooks/useCredits.ts
If you want a central place to fetch/update user credits & recent ledger.

# Minimal edits to existing files (already in your repo)

/app/(protected)/index.tsx or Account screen:
Show “Create Morning Smash” button only if role==='admin'.

Firestore Rules (not a file in the repo, but important):
Allow only admins to create/update MS events; restrict credit updates to transaction paths (or Cloud Functions if you prefer).

# TL;DR counts

Core MVP: 9 files

With polish: 13–16 files total

If you’re happy with this structure, I’ll start by implementing the Core 9 (types, utils, txs, components, screens) so you can test end-to-end: join → leave (pre-cutoff) → lock/start (auto-refund reserves) → admin replace/refund → promote next 4 → adjust courts.