// src/utils/seedCourts.ts (you can also paste in a screen or a one-off function)
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/src/firebase/config";

export async function seedPadelTeamCourts() {
  const clubId = "padel-team";
  const now = serverTimestamp();

  const courts = [
    {
      id: "court1",
      courtNumber: 1,
      courtName: "Arena 1", // 👈 edit later
      type: "indoor",
      enabled: true,
      googleCalendarId: "6a30cf4e37bd0b6a18179e1094ed20942b80c37b07167959ec8e3747d462b457@group.calendar.google.com",
    },
    {
      id: "court2",
      courtNumber: 2,
      courtName: "Arena 2", // 👈 edit later
      type: "indoor",
      enabled: true,
      googleCalendarId: "789795d97971813c7a6a2dd5c2432f81c83e1b3fb722bc42fc890456e7d835ca@group.calendar.google.com",
    },
    {
      id: "court3",
      courtNumber: 3,
      courtName: "Arena 3", // 👈 edit later
      type: "outdoor",
      enabled: true,
      googleCalendarId: "8129115f56ec46d85047aecd1b61ef67e3fd04e052ef0dba282695baa4389db5@group.calendar.google.com",
    },
  ];

  for (const court of courts) {
    await setDoc(doc(db, "clubs", clubId, "courts", court.id), {
      ...court,
      createdAt: now,
      updatedAt: now,
    });
  }

  console.log("✅ Courts created for Padel Team");
}
