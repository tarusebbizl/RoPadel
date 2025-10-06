// src/firebase/config.ts
import 'react-native-get-random-values';
import { Platform } from 'react-native';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  initializeAuth,
  getReactNativePersistence,
  setPersistence,
  browserLocalPersistence,
  type Auth,
} from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
// import { getReactNativePersistence } from 'firebase/auth/react-native';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { getFunctions } from 'firebase/functions';

const firebaseConfig = {
  apiKey: "AIzaSyAp8ADxw5AefrgD64fbGXDo96PW-CgpOGc",
  authDomain: "ropadel-e9a8c.firebaseapp.com",
  projectId: "ropadel-e9a8c",
  storageBucket: "ropadel-e9a8c.firebasestorage.app",
  messagingSenderId: "118011413347",
  appId: "1:118011413347:web:abb4b63b642c4216f10956",
  measurementId: "G-5TQMJ3VPCH"
};

const app = initializeApp(firebaseConfig);

let auth: Auth;

if (Platform.OS === 'web') {
  auth = getAuth(app);
  setPersistence(auth, browserLocalPersistence);
} else {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
}
export const db = getFirestore(app);
export const storage = getStorage(app);

// ⬅️ IMPORTANT: match your CF region
export const functions = getFunctions(app, 'europe-west1');

export { app, auth };
