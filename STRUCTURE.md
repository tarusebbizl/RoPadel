# Minimal file structure

app/
  _layout.tsx            # wrap providers here
  (auth)/
    sign-in.tsx
    sign-up.tsx
  (protected)/
    _layout.tsx
    index.tsx            # demo protected screen
src/
  firebase/
    config.ts
  context/
    AuthContext.tsx
    I18nContext.tsx
  lib/
    makeRedirect.ts      # helper for future OAuth (kept tiny)


