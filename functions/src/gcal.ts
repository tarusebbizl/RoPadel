import { google } from 'googleapis';

export type SlotRequest = {
  clubId: string;
  dateISO: string;      // 'YYYY-MM-DD'
  slotMinutes: number;  // e.g. 30
  durationMins: number; // e.g. 60
  openHour: number;     // e.g. 7
  closeHour: number;    // e.g. 23
};

export type CourtSlots = {
  courtId: string;
  courtNumber: number;
  courtName?: string;
  slots: { start: string; end: string; free: boolean }[];
};

const tz = 'Europe/Bucharest';

function buildTimes(dateISO: string, openHour: number, closeHour: number, slotMinutes: number) {
  const start = new Date(`${dateISO}T00:00:00`);
  start.setHours(openHour, 0, 0, 0);
  const end = new Date(`${dateISO}T00:00:00`);
  end.setHours(closeHour, 0, 0, 0);
  const out: Date[] = [];
  for (let t = +start; t < +end; t += slotMinutes * 60000) out.push(new Date(t));
  return out;
}

function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date) {
  return aStart < bEnd && bStart < aEnd;
}

export async function fetchCourtDayAvailability(
  googleCalendarIds: Array<{ courtId: string; courtNumber: number; courtName?: string; gcalId: string }>,
  req: SlotRequest
): Promise<CourtSlots[]> {
  // Auth
  const sa = JSON.parse(process.env.GCAL_SA_JSON as string);
  const jwt = new google.auth.JWT({
    email: sa.client_email,
    key: sa.private_key,
    scopes: ['https://www.googleapis.com/auth/calendar.readonly'],
  });
  const calendar = google.calendar({ version: 'v3', auth: jwt });

  const dayStart = new Date(`${req.dateISO}T00:00:00`);
  const dayEnd = new Date(`${req.dateISO}T23:59:59`);
  const starts = buildTimes(req.dateISO, req.openHour, req.closeHour, req.slotMinutes);

  const results: CourtSlots[] = [];
  for (const c of googleCalendarIds) {
    // List events
    const { data } = await calendar.events.list({
      calendarId: c.gcalId,
      timeMin: dayStart.toISOString(),
      timeMax: dayEnd.toISOString(),
      singleEvents: true,
      orderBy: 'startTime',
      timeZone: tz,
      maxResults: 250,
    });

    const evs = (data.items || []).map(e => ({
      start: new Date(e.start?.dateTime || `${req.dateISO}T00:00:00`),
      end: new Date(e.end?.dateTime || `${req.dateISO}T23:59:59`),
    }));

    const slots = starts.map(s => {
      const e = new Date(+s + req.durationMins * 60000);
      const busy = evs.some(ev => overlaps(s, e, ev.start, ev.end));
      return { start: s.toISOString(), end: e.toISOString(), free: !busy };
    });

    results.push({
      courtId: c.courtId,
      courtNumber: c.courtNumber,
      courtName: c.courtName,
      slots,
    });
  }

  return results;
}
