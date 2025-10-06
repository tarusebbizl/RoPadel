// src/types/club.ts
import { Timestamp } from 'firebase/firestore';
export type Club = {
  id: string;
  name: string;
  location: string;
  address?: string;
  isActive: boolean;
  createdAt: Timestamp;
  clubLogo?: string;
  
  calendarSettings?: {
    enabled: boolean;
    mainCalendarEmail?: string;
    timeZone?: string;
  };

  bookingRules?: {
    slotMinutes?: number;
    creditPricePerHour?: number;
    cancelFreeHours?: number;
    minDurationMins?: number;
  };
};

