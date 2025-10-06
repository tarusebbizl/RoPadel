// src/types/booking.ts
import { Timestamp } from 'firebase/firestore';

export type BookingStatus = 'confirmed' | 'cancelled';

export type Booking = {
  id: string;
  courtId: string;
  startAt: Timestamp;
  endAt: Timestamp;
  createdBy: string;       // uid
  players: string[];       // up to 4 uids
  status: BookingStatus;
  creditsCharged: number;  // total credits charged to the booking owner
  createdAt: Timestamp;
  updatedAt: Timestamp;
};
