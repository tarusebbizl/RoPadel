Nice! That’s a huge win. Let’s turn “interested” into “integrated” with a focused Club Admin module that plugs into your current Expo Router + Firebase setup.

Here’s a concrete, build-ready plan (no fluff, only what we need to ship).

What the club needs (feature set)

1. Courts & schedule

Add/rename/disable courts; set surface & notes.

Weekly timetable: repeating slots (e.g., Mon–Fri 07:00–23:00).

Block-out dates (maintenance, holidays).

Public “Book a court” view for players.

2. Events & programs

Quick events (Americano / Friendly mixers / Morning Smash).

Recurring programs (e.g., “Tues & Thu 18:00–20:00, 6 weeks”).

Participant caps, waitlist, credits cost, WhatsApp share link.

Check-in & attendance; auto-refund if event canceled.

3. Bookings & payments

Player self-book, admin override booking.

Credits payment (uses your existing credits model); reserve-if-credits ≥ cost, deduct on confirmation, refund on cancel window.

Cancellation rules (e.g., free ≥24h; charge <24h).

4. Players & membership

Club membership list; notes (level/hand/phone).

Invite to club by link or email.

Optional membership status (Active/Past due).

5. Messaging & announcements

Post announcement to club feed; push/Expo push eligible users.

Share-to-WhatsApp deep link for events.

6. Reports

Court utilization by hour/day.

Revenue in credits per event / period.

Attendance & no-shows