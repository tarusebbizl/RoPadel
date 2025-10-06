// src/context/AuthContext.tsx
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  User,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { auth, db } from '@/src/firebase/config';
// import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { doc, setDoc, getDoc, serverTimestamp, WithFieldValue } from 'firebase/firestore';

import type { Player } from '@/src/types';

type AuthCtx = {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name: string, phone: string) => Promise<void>;
  signOutApp: () => Promise<void>;
};

const Ctx = createContext<AuthCtx>({
  user: null,
  loading: true,
  signIn: async () => { },
  signUp: async () => { },
  signOutApp: async () => { },
});

export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u ?? null);
      setLoading(false);
    });
    return unsub;
  }, []);

  const value = useMemo<AuthCtx>(
    () => ({
      user,
      loading,
      signIn: async (email, password) => {
        await signInWithEmailAndPassword(auth, email, password);
      },
      signUp: async (email, password, name, phone) => {
        // 1) Create Firebase Auth user
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        const { uid, photoURL } = cred.user;

        if (name) {
          await updateProfile(cred.user, { displayName: name });
        }

        // 2) Create Firestore profile if missing
        const ref = doc(db, 'players', uid);
        const snap = await getDoc(ref);

        if (!snap.exists()) {
          const player: WithFieldValue<Player> = {
            uid,
            name,
            email,
            phone,
            gender: '',
            hand: '',
            tshirtSize: '',
            elo: 1000,
            credits: 0,
            profileCompleted: false,
            createdAt: serverTimestamp(),   // ✅ allowed by WithFieldValue
            updatedAt: serverTimestamp(),
            photoURL: photoURL ?? null,
            preferredClubs: {},
            role: 'player',
            gamesWon: 0,
            gamesLost: 0,
          };
          await setDoc(ref, player);
        }
      },
      signOutApp: async () => {
        await signOut(auth);
      },
    }),
    [user, loading]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
