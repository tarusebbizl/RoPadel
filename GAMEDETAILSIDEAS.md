Here’s a crisp plan to redesign the Game Details screen so it feels modern, clear, and free of repetition.

Goals (what we’re optimizing for)

Clarity: One glance to know what/when/where and how many spots.

Zero duplication: Each player’s name/avatar appears once on the screen at any time.

Progressive disclosure: Only show team assignment when it’s relevant.

Fast actions: A single, sticky primary CTA (“Join”, “Leave”, “Start match”, etc.).

Delight: Minimal, airy layout; human-readable labels; subtle haptics.

Screen blueprint (single screen, sectional layout)

Hero summary (compact, above the fold)

Title chip: “Intermediate · Friendly Game” (or “Americano · 12 players”)

Club & city (“Padel Team — Timișoara”)

Date & time (“Wed, 17 Sep 2025 · 10:30–12:00”)

Status chip (“Upcoming / In progress / Completed”)

Capacity pill: “4/4” + a tiny bar/sparkline (or “2 spots left”)

(Optional) Credits cost & Organizer avatar

Participants card (single source of truth)

Grid of player chips (avatar/initial, name, small ELO pill) filling up to maxPlayers.

Empty spots shown as ghost slots (“+ Join”/“… free spot”).

Waitlist row underneath (“Reserves (2)”) with smaller chips—no repetition elsewhere.

Tapping a chip opens a tiny bottom sheet: “View profile” (later), “Remove (host only)”.

Teams card (only when needed)

Shown only when: there are exactly 4 players and (you’re one of them or you’re an Admin) and match not started.

Two side-by-side Team cards with 2 slots each.

Assignment mode:

Option A (simple): tap a player chip (gets highlighted), then tap a slot to assign.

Option B (even simpler): tap empty slot → bottom sheet lists the 4 players; pick one.

Fairness hint: tiny badge showing each team’s ELO sum/avg, with a subtle “balanced/unbalanced” indicator.

No second “players list” anywhere—the chips are the list.

“Start match” button appears inside the Teams card footer when both teams have 2 players.

Notes card

Short game notes/rules. Truncated after 2 lines with “More”.

Sticky action bar (always visible at bottom)

Primary CTA (state-based): “Join”, “Leave”, “Start match”, “Share score” (later), or disabled with reason (“Game started”).

Secondary actions (icon buttons): Share (WA/system), Directions (Maps), Add to Calendar.

If full: primary becomes “Join waitlist”.

States & behaviors (clear logic = clear UI)

Before joining, spots available: primary = “Join”.

Before joining, full: primary = “Join waitlist”.

Joined (in players or reserves): primary = “Leave” (auto-promote logic stays server-side).

Four players & not started: show Teams card; if teams complete → show “Start match”.

In progress: hide team assignment entirely; show minimal scoreboard entry point (future).

Completed: read-only; show final result summary (future).

Permissions: Admin/Organizer sees a “⋯” menu (Edit, Remove player, Cancel event).

Design choices that kill repetition

One participants source: Player chips grid is the canonical list.
Teams show slots populated by references to those players—no second text list of names.

When Teams card is visible, we don’t show a duplicated “Players:” text section.

Reserves appear once in a small, separate row (never repeated elsewhere).

Micro-interactions & polish

Subtle haptics on Join/Leave/Assign.

Avatars with initials fallback; small ELO badge (e.g., “ELO 855”) right-aligned on the chip.

Color-blind friendly indicators; don’t rely on color alone.

Localized date/time & copy via your I18nContext.

Skeleton loading for hero & chips; optimistic UI but still transactional integrity.

Americano events (future-proofing)

Hero shows “Americano · 12 players · 2h”.

Participants grid is identical.

Instead of Teams card, show an Event flow card (Phase 1 courts → Phase 2 redistribution) with a “View courts” screen. Keeps this screen consistent, simple.

What this gives us

Much cleaner layout, no repeated player info.

Clear state-driven CTAs.

Team assignment feels intentional and appears only when relevant.

A modern, premium feel suitable for RoPadel’s positioning.

Decision checklist (so I can implement next)

Assignment mode: A) tap player → tap slot (current mental model) or B) tap slot → choose player (simpler)?

Sticky footer: OK to always show Join/Leave/Start at bottom?

Fairness hint: show ELO sum/avg per team?

Participants chip size: compact grid (2 rows) vs. scrollable list?

Secondary actions: Share, Directions, Add to Calendar—keep all three?

If you’re happy with the blueprint above, tell me your picks for 1–5 (or say “go with your best default”), and I’ll turn this into the updated component structure next