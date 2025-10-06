// src/types/court.ts
import { Timestamp } from 'firebase/firestore';

export type Court = {
  id: string;
  clubId: string;            // Reference to parent club
  courtNumber: number;
  courtName?: string;
  enabled: boolean;
  type: 'indoor' | 'outdoor';
  googleCalendarId?: string;  // Google Calendar ID for syncing bookings
  createdAt: Timestamp;
  updatedAt: Timestamp;
  
  bookingOverrides?: {      // Court-specific booking rules
    pricePerHour?: number;
    disabled?: boolean;
  };
};

// Padel team 
// 6a30cf4e37bd0b6a18179e1094ed20942b80c37b07167959ec8e3747d462b457@group.calendar.google.com
// 789795d97971813c7a6a2dd5c2432f81c83e1b3fb722bc42fc890456e7d835ca@group.calendar.google.com
// 8129115f56ec46d85047aecd1b61ef67e3fd04e052ef0dba282695baa4389db5@group.calendar.google.com
