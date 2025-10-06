// functions/src/index.ts
/* eslint-disable @typescript-eslint/no-var-requires */
/* eslint-disable import/namespace */

// Strongest compatibility path on Spark: use v1 runtime via require() and light typing.
const functions: any = require("firebase-functions/v1");

// 1st-gen callable (Spark plan), pinned to europe-west1
export const availability = functions
  .region("europe-west1")
  .https.onCall(async (data: any, context: any) => {
    functions.logger.info("availability called", { data, uid: context?.auth?.uid ?? null });
    const date = (data?.date as string) || null;
    return { ok: true, message: "availability alive (v1)", date, now: Date.now() };
  });

export const clubApi = functions
  .region("europe-west1")
  .https.onCall(async (data: any, context: any) => {
    functions.logger.info("clubApi called", { data, uid: context?.auth?.uid ?? null });
    const action = (data?.action as string) ?? "none";
    return { ok: true, action, version: "v1" };
  });
