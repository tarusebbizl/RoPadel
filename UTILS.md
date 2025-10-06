# See folder structure except folders:
tree -I "node_modules|assets|expo"

# Force \Delete
rm -rf node_modules
# f you also want to clean up the lock file so dependencies can be freshly installed:
rm -rf node_modules package-lock.json yarn.lock

# To verify the configuration:
npx tsc --noEmit

# Check TypeScript errors
npx tsc --noEmit

# Restart your development server
npx expo start --clear

# Start
npx expo start -c --tunnel

###
BKP Rules: 
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    
    match /games/{gameId} {
      allow read: if request.auth != null;

      allow create: if request.auth != null && request.resource.data.createdBy == request.auth.uid;

      allow update: if request.auth != null && (
        request.auth.token.role == 'admin' ||
        resource.data.createdBy == request.auth.uid ||
        request.resource.data.players != null || request.resource.data.reserves != null
      );

      allow delete: if request.auth != null && (
        request.auth.token.role == 'admin' ||
        resource.data.createdBy == request.auth.uid
      );
    }
    
    match /config/{docId} {
      allow read: if request.auth != null;            // let signed-in users read eloSettings
      allow write: if request.auth.token.role == 'admin'; // only admins can change it
    }

    match /players/{playerId} {
      allow read: if request.auth != null;
      // allow the user to create ONLY their own player doc
      allow create: if request.auth != null && request.auth.uid == playerId;
      // allow user (or admin) to update their own doc
      allow update: if request.auth != null && (
        request.auth.token.role == 'admin' || request.auth.uid == playerId
      );
    }

    match /clubs/{clubId} {
      allow read: if request.auth != null;
      allow write: if request.auth.token.role == 'admin';
    }
    
    match /americanoEvents/{eventId} {
      allow read: if request.auth != null;

      // creator can create their own event
      allow create: if request.auth != null && request.resource.data.createdBy == request.auth.uid;

      // allow update/delete for admin OR the creator of this event
      allow update, delete: if request.auth != null && (
        request.auth.token.role == 'admin' ||
        resource.data.createdBy == request.auth.uid
      );
    }
  }
}
