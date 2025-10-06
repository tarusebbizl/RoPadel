// src/firebase/clubQueries.ts
import { doc, getDoc, collection, getDocs } from 'firebase/firestore';
import { db } from '@/src/firebase/config';
import type { Club } from '@/src/types/club';

export async function getClubsByIds(clubIds: string[]): Promise<Club[]> {
  const list: Club[] = [];
  for (const id of clubIds) {
    const snap = await getDoc(doc(db, 'clubs', id));
    if (snap.exists()) list.push({ id, ...(snap.data() as any) });
  }
  return list;
}

export async function getCourts(clubId: string) {
  const snap = await getDocs(collection(db, 'clubs', clubId, 'courts'));
  return snap.docs.map(d => ({ id: d.id, ...(d.data() as any) }));
}
