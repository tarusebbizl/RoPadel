rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    /* ------------ Helpers ------------ */
    function isSignedIn() { return request.auth != null; }
    function isAdmin() { return isSignedIn() && request.auth.token.role == 'admin'; }
    function isOwner(uid) { return isSignedIn() && request.auth.uid == uid; }

    // "exactly these keys changed"
    function keysExactly(allowed) {
      return request.resource.data.diff(resource.data).changedKeys().hasOnly(allowed);
    }

    /* ------------ Game helpers ------------ */
    // Is uid one of the final 4 players of this game document?
    function uidInGameFinalFour(g, uid) {
      return g.data.players.size() == 4 && (
        uid == g.data.players[0].uid ||
        uid == g.data.players[1].uid ||
        uid == g.data.players[2].uid ||
        uid == g.data.players[3].uid
      );
    }

    // Caller is one of the final 4 players (checks existing resource)
    function callerInFinalFour() {
      return uidInGameFinalFour(resource, request.auth.uid);
    }

    // Join/leave: allow only before start/completed; respect maxPlayers (default 4)
    function joinLeavePayloadIsValid() {
      return keysExactly(['players','reserves','updatedAt']) &&
             !(resource.data.started == true) &&
             !(resource.data.status == 'completed') &&
             request.resource.data.players.size()
               <= (resource.data.maxPlayers != null ? resource.data.maxPlayers : 4);
    }

    // Start: set teams (2+2), status -> in_progress, distinct 4 UIDs
    function startPayloadIsValid() {
      return keysExactly(['started','status','teams','updatedAt']) &&
             (resource.data.status != 'completed') &&
             (request.resource.data.started == true) &&
             (request.resource.data.status == 'in_progress') &&
             (request.resource.data.teams is map) &&
             (request.resource.data.teams.team1 is list) &&
             (request.resource.data.teams.team2 is list) &&
             (request.resource.data.teams.team1.size() == 2) &&
             (request.resource.data.teams.team2.size() == 2) &&
             (request.resource.data.teams.team1[0].uid != request.resource.data.teams.team1[1].uid) &&
             (request.resource.data.teams.team1[0].uid != request.resource.data.teams.team2[0].uid) &&
             (request.resource.data.teams.team1[0].uid != request.resource.data.teams.team2[1].uid) &&
             (request.resource.data.teams.team1[1].uid != request.resource.data.teams.team2[0].uid) &&
             (request.resource.data.teams.team1[1].uid != request.resource.data.teams.team2[1].uid) &&
             (request.resource.data.teams.team2[0].uid != request.resource.data.teams.team2[1].uid);
    }

    // Finish (score): in_progress -> completed
    function scorePayloadIsValid() {
      return keysExactly(['score','status','updatedAt']) &&
             resource.data.status == 'in_progress' &&
             request.resource.data.status == 'completed';
    }

    /* ------------ Minimal ELO-settlement helper ------------ */
    // Can the caller update {playerId}'s ELO based on the referenced game?
    function canSettleEloForGame(playerId) {
      // must provide the game id
      if (!(request.resource.data.lastEloFromGame is string)) { return false; }

      let gid = request.resource.data.lastEloFromGame;
      let g = get(/databases/$(database)/documents/games/$(gid));

      return g.exists()
             && g.data.status == 'completed'
             && uidInGameFinalFour(g, playerId)
             && uidInGameFinalFour(g, request.auth.uid)
             // Only the minimal fields may change in this path
             && keysExactly(['elo','gamesWon','gamesLost','updatedAt','lastEloFromGame']);
    }

    /* ------------ GAMES ------------ */
    match /games/{gameId} {
      allow read: if isSignedIn();

      // Any signed-in user can create a game they own
      allow create: if isSignedIn() && request.resource.data.createdBy == request.auth.uid;

      // Update / delete scenarios
      allow update, delete: if
        // Admin or creator: full control
        (isAdmin() || (isSignedIn() && resource.data.createdBy == request.auth.uid))
        ||
        // Join / leave while open
        (isSignedIn() && joinLeavePayloadIsValid())
        ||
        // Start: only one of the final 4 can start
        (isSignedIn() && callerInFinalFour() && startPayloadIsValid())
        ||
        // Submit score: only one of the final 4 can finish
        (isSignedIn() && callerInFinalFour() && scorePayloadIsValid());
    }

    /* ------------ PLAYERS ------------ */
    match /players/{playerId} {
      allow read: if isSignedIn();

      // Owner can create/update their full profile (simple)
      allow create, update: if isOwner(playerId);

      // Minimal ELO/W–L settlement path (lets regular players commit the batch)
      allow update: if isSignedIn() && canSettleEloForGame(playerId);

      // Admin can write anything on any player
      allow write: if isAdmin();
    }

    /* ------------ Config (ELO settings etc.) ------------ */
    match /config/{docId} {
      allow read: if isSignedIn();
      allow write: if isAdmin();
    }

    /* ------------ Clubs ------------ */
    match /clubs/{clubId} {
      allow read: if isSignedIn();
      allow write: if isAdmin();
    }

    /* ------------ Americano Events ------------ */
    match /americanoEvents/{eventId} {
      allow read: if isSignedIn();
      allow create: if isSignedIn() && request.resource.data.createdBy == request.auth.uid;
      allow update, delete: if isAdmin()
                            || (isSignedIn() && resource.data.createdBy == request.auth.uid);
    }
  }
}
