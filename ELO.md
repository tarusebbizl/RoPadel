Why 5.5 as default

Room both ways:

If someone registers as a beginner (but wins a lot), they can quickly climb to 5.4, 5.3…

If they overestimated themselves, they can still drop to 5.6–5.9.

Psychology: people don’t like starting at “the very bottom” (5.9). Giving them 5.5 makes them feel like they’re “in the middle of beginners” and can move either direction.

Registration flow

When a new player signs up, you can ask them to self-assess:

0 = Beginner → set level 5.5 (≈ Elo ~1400 with our mapping).

Intermediate → maybe level 4.5.

Advanced → level 3.5.

Expert → level 2.5 (or even 2.0 if they are competition-ready).

From there, Elo updates take over.

Mapping (Elo ↔ Level)

Using our scale (400 Elo = 5.9, 2400 Elo = 1.0):

Each 1.0 level ≈ 408 Elo.

So:

5.5 ≈ 1400 Elo.

4.5 ≈ 1810 Elo.

3.5 ≈ 2220 Elo.

2.5 ≈ 2630 Elo (but cap at 2400 → 1.0).

Implementation idea

When a player registers:

function seedLevelFromChoice(choice: 'beginner' | 'intermediate' | 'advanced' | 'expert') {
  switch (choice) {
    case 'beginner': return 5.5;
    case 'intermediate': return 4.5;
    case 'advanced': return 3.5;
    case 'expert': return 2.5;
    default: return 5.5;
  }
}


Then store:

const level = seedLevelFromChoice(userChoice);
const elo = levelToElo(level); // use helper we wrote earlier


💡 This way you’re always Elo-driven (math stays solid), but users experience it as levels with decimals.
And players start from 5.5, giving them natural upward or downward movement right away.

👉 Do you want me to prepare a ready-made sign-up form update (based on your current sign-up.tsx) that includes the self-assessment dropdown/radio (Beginner, Intermediate, Advanced, Expert) and sets the right starting level + Elo in Firestore?