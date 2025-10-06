// src/services/calendar.ts
import { Platform } from 'react-native';
import * as Calendar from 'expo-calendar';

const APP_CAL_TITLE = 'RoPadel Reservations';

async function ensureCalendarPermissions() {
  const avail = await Calendar.isAvailableAsync();
  if (!avail) return { ok: false, reason: 'Calendar not available' as const };

  const { status } = await Calendar.getCalendarPermissionsAsync();
  if (status !== 'granted') {
    const req = await Calendar.requestCalendarPermissionsAsync();
    if (req.status !== 'granted') {
      return { ok: false, reason: 'Permission denied' as const };
    }
  }
  return { ok: true as const };
}

async function getDefaultSource() {
  if (Platform.OS === 'ios') {
    const defaultCal = await Calendar.getDefaultCalendarAsync();
    return defaultCal.source;
  }
  // Android: local account source descriptor
  return { isLocalAccount: true, name: APP_CAL_TITLE } as any;
}

async function getOrCreateAppCalendar(): Promise<string | null> {
  const ok = await ensureCalendarPermissions();
  if (!ok.ok) return null;

  const cals = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  const existing = cals.find(c => c.title === APP_CAL_TITLE);
  if (existing) return existing.id;

  const source = await getDefaultSource();
  const base: Calendar.Calendar = {
    title: APP_CAL_TITLE,
    color: '#1E90FF',
    entityType: Calendar.EntityTypes.EVENT,
    source,
    name: 'ropadel_internal_calendar',
    ownerAccount: 'personal',
    accessLevel: Calendar.CalendarAccessLevel.OWNER,
    timeZone: 'Europe/Bucharest',
  } as any;

  // Only include sourceId if present (iOS). On Android local sources, it’s undefined.
  const details = (source as any)?.id ? { ...base, sourceId: (source as any).id } : base;

  const id = await Calendar.createCalendarAsync(details);
  return id;
}

export type ReservationToEvent = {
  id: string;                // your Firestore reservation id
  title: string;             // e.g. "Court 2 – RoPadel"
  location?: string;         // club address/name
  notes?: string;            // any details / link to app
  startDate: Date;           // local Date
  endDate: Date;             // local Date
  alarmsMinsBefore?: number; // e.g. 30
};

export async function addReservationToDeviceCalendar(res: ReservationToEvent) {
  const calendarId = await getOrCreateAppCalendar();
  if (!calendarId) throw new Error('No calendar available/permission denied');

  const eventId = await Calendar.createEventAsync(calendarId, {
    title: res.title,
    location: res.location ?? null,
    notes: res.notes ?? '',
    startDate: res.startDate,
    endDate: res.endDate,
    timeZone: 'Europe/Bucharest',
    alarms: res.alarmsMinsBefore
      ? [{ relativeOffset: -Math.abs(res.alarmsMinsBefore) }]
      : [],
    availability: Calendar.Availability.BUSY,
  });

  return { eventId, calendarId };
}

export async function openEventInSystemCalendar(eventId: string) {
  try {
    // params (first arg) = CalendarDialogParams
    // presentationOptions (second arg) = OpenEventPresentationOptions
    await Calendar.openEventInCalendarAsync(
      { id: eventId },
      { allowsEditing: true } // <- goes here
    );
  } catch {
    // Fallback older API (Android legacy)
    // @ts-ignore
    Calendar.openEventInCalendar?.(eventId);
  }
}

export async function updateReservationEvent(eventId: string, patch: Partial<ReservationToEvent>) {
  const details: any = {};
  if (patch.title) details.title = patch.title;
  if (patch.location) details.location = patch.location;
  if (patch.notes) details.notes = patch.notes;
  if (patch.startDate) details.startDate = patch.startDate;
  if (patch.endDate) details.endDate = patch.endDate;
  if (patch.alarmsMinsBefore !== undefined) {
    details.alarms = [{ relativeOffset: -Math.abs(patch.alarmsMinsBefore || 0) }];
  }
  await Calendar.updateEventAsync(eventId, details);
}

export async function deleteReservationEvent(eventId: string) {
  await Calendar.deleteEventAsync(eventId);
}
