// src/firebase/clubApi.ts
import { getApp } from 'firebase/app';
import { httpsCallableFromURL, httpsCallable } from 'firebase/functions';
import { functions } from './config';

type Req = {
  clubId: string;
  dateISO: string;
  durationMins: number;
  slotMinutes: number;
  openHour: number;
  closeHour: number;
};

type Resp = {
  results: Array<{
    courtId: string;
    courtNumber: number;
    courtName?: string;
    slots: Array<{ start: string; end: string; free: boolean }>;
  }>;
  meta: any;
};

// Build the fully-qualified URL for the callable (avoids region/name mismatch).
function callableUrl(name: string) {
  const opts: any = (getApp() as any)?.options;
  const projectId: string = opts?.projectId;
  if (!projectId) {
    // Very unlikely, but if it happens we’ll fall back to SDK callable
    return null;
  }
  const region = 'europe-west1'; // ⬅️ match your deployed region exactly
  return `https://${region}-${projectId}.cloudfunctions.net/${name}`;
}

export async function fetchCourtAvailability(req: Req): Promise<Resp> {
  const url = callableUrl('getCourtAvailability');

  try {
    if (url) {
      // Prefer URL form to avoid “not-found” when region differs
      const fnUrl = httpsCallableFromURL(functions, url);
      const res: any = await fnUrl(req);
      return res.data as Resp;
    }
  } catch (e: any) {
    // If URL form fails for any reason, we fall back to SDK callable
    // but keep the original error around for debugging.
    // eslint-disable-next-line no-console
    console.warn('[clubApi] URL callable failed, falling back to SDK:', e?.code || e?.message || e);
  }

  // Fallback: SDK callable (requires functions to be initialized with same region)
  try {
    const fn = httpsCallable(functions, 'getCourtAvailability');
    const res: any = await fn(req);
    return res.data as Resp;
  } catch (e: any) {
    // Surface exact error up to the screen
    const code = e?.code || e?.details || e?.message || String(e);
    throw new Error(code);
  }
}
