// app/(protected)/club/[clubId]/calendar-test.tsx
import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { View, Text, Pressable, ActivityIndicator, Alert, FlatList, Platform, ScrollView } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';

import Screen from '@/src/components/Screen';
import { useTheme } from '@/src/context/ThemeContext';

// Firestore
import { collection, doc, getDoc, getDocs } from 'firebase/firestore';
import { db } from '@/src/firebase/config';
import type { Court } from '@/src/types/court';
import type { Club } from '@/src/types/club';

// Cloud function client
import { fetchCourtAvailability } from '@/src/firebase/clubApi';

const DEFAULT_DURATION_MINS = 60;
const DEFAULT_SLOT_MINUTES = 30;
const DEFAULT_OPEN_HOUR = 7;
const DEFAULT_CLOSE_HOUR = 23;

const TIME_COL_WIDTH = 58;
const TIME_FONT_SIZE = 9;
const CELL_WIDTH = 96;
const CELL_HEIGHT = 34;
const CELL_GAP = 6;

const pad2 = (n: number) => String(n).padStart(2, '0');
const toHM = (d: Date) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
const ymd = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

function buildTimes(dateISO: string, openHour: number, closeHour: number, slotMinutes: number) {
  const start = new Date(`${dateISO}T00:00:00`);
  start.setHours(openHour, 0, 0, 0);
  const end = new Date(`${dateISO}T00:00:00`);
  end.setHours(closeHour, 0, 0, 0);
  const out: string[] = [];
  for (let t = +start; t < +end; t += slotMinutes * 60000) out.push(toHM(new Date(t)));
  return out;
}

export default function CalendarTestScreen() {
  const { clubId } = useLocalSearchParams<{ clubId: string }>();
  const { colors, isDark } = useTheme();

  const [date, setDate] = useState<Date>(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  });
  const [showDate, setShowDate] = useState(false);
  const dateISO = useMemo(() => ymd(date), [date]);
  const dateLabel = useMemo(
    () => new Intl.DateTimeFormat('en-GB', { year: 'numeric', month: 'long', day: '2-digit' }).format(date),
    [date]
  );

  const [rules, setRules] = useState({
    durationMins: DEFAULT_DURATION_MINS,
    slotMinutes: DEFAULT_SLOT_MINUTES,
    openHour: DEFAULT_OPEN_HOUR,
    closeHour: DEFAULT_CLOSE_HOUR,
  });

  const [courts, setCourts] = useState<Court[]>([]);
  const [loading, setLoading] = useState(false);

  const [availabilityMap, setAvailabilityMap] = useState<Record<string, Set<string>>>({});
  const [hasData, setHasData] = useState(false);

  // 🔎 NEW: keep last backend payload & error for on-screen debug
  const [lastPayload, setLastPayload] = useState<any>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  const times = useMemo(
    () => buildTimes(dateISO, rules.openHour, rules.closeHour, rules.slotMinutes),
    [dateISO, rules.openHour, rules.closeHour, rules.slotMinutes]
  );

  useEffect(() => {
    (async () => {
      try {
        const clubSnap = await getDoc(doc(db, 'clubs', String(clubId)));
        if (clubSnap.exists()) {
          const club = clubSnap.data() as Club;
          const br = club.bookingRules ?? {};
          setRules({
            durationMins: br.minDurationMins ?? DEFAULT_DURATION_MINS,
            slotMinutes: br.slotMinutes ?? DEFAULT_SLOT_MINUTES,
            openHour: DEFAULT_OPEN_HOUR,
            closeHour: DEFAULT_CLOSE_HOUR,
          });
        }
        const snap = await getDocs(collection(db, 'clubs', String(clubId), 'courts'));
        const list = snap.docs.map(d => ({ id: d.id, ...(d.data() as any) })) as Court[];
        const filtered = list
          .filter(c => c.enabled && !!c.googleCalendarId)
          .sort((a, b) => (a.courtNumber ?? 0) - (b.courtNumber ?? 0));
        setCourts(filtered);
      } catch (e: any) {
        Alert.alert('Error', e?.message || String(e));
      }
    })();
  }, [clubId]);

  const load = useCallback(async () => {
    if (!courts.length) {
      setAvailabilityMap({});
      setHasData(false);
      setLastPayload(null);
      setLastError(null);
      return;
    }
    setLoading(true);
    setLastError(null);
    try {
      const req = {
        clubId: String(clubId),
        dateISO,
        durationMins: rules.durationMins,
        slotMinutes: rules.slotMinutes,
        openHour: rules.openHour,
        closeHour: rules.closeHour,
      };

      const { results, meta } = await fetchCourtAvailability(req);

      // 🔎 keep & log raw payload for debugging
      const payload = { meta, resultsCount: results?.length ?? 0, results };
      setLastPayload(payload);
      // eslint-disable-next-line no-console
      console.log('[availability] payload', JSON.stringify(payload, null, 2));

      const map: Record<string, Set<string>> = {};
      if (Array.isArray(results)) {
        for (const r of results) {
          const set = new Set<string>();
          for (const sl of r.slots ?? []) {
            if (sl.free) {
              const d = new Date(sl.start);
              set.add(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
            }
          }
          map[r.courtId] = set;
        }
      }

      setAvailabilityMap(map);
      setHasData(true);
    } catch (e: any) {
      const msg = e?.message || String(e);
      setHasData(false);
      setLastError(msg);
      // eslint-disable-next-line no-console
      console.warn('[availability] error', msg);
      Alert.alert('Availability error', msg);
    } finally {
      setLoading(false);
    }
  }, [clubId, dateISO, rules, courts.length]);

  useEffect(() => {
    load();
  }, [load]);

  const Title = () => (
    <View style={{ marginBottom: 12 }}>
      <Text style={{ color: colors.text, fontSize: 20, fontWeight: '800' }}>Reservations</Text>
      <Text style={{ color: isDark ? '#C7CDD6' : '#6B7280' }}>Club: {String(clubId)}</Text>
    </View>
  );

  const DateField = () => (
    <>
      <Text style={{ color: colors.text, fontWeight: '600', marginBottom: 6 }}>Date</Text>
      <Pressable
        onPress={() => setShowDate(true)}
        style={{
          padding: 12,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: isDark ? '#0B0B0E' : '#fff',
          marginBottom: 8,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Text style={{ color: colors.text }}>{dateLabel}</Text>
        <Ionicons name="calendar-outline" size={18} color={colors.text} />
      </Pressable>
      {showDate && (
        <DateTimePicker
          value={date}
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'calendar'}
          minimumDate={new Date()}
          themeVariant={isDark ? 'dark' : 'light'}
          {...(Platform.OS === 'ios' ? ({ textColor: isDark ? '#FFFFFF' : '#000000' } as any) : {})}
          onChange={(_, d) => {
            setShowDate(false);
            if (d) {
              const nd = new Date(d);
              nd.setHours(0, 0, 0, 0);
              setDate(nd);
            }
          }}
        />
      )}

      {/* 🔁 Manual reload */}
      <Pressable
        onPress={load}
        style={{
          alignSelf: 'flex-start',
          marginTop: 6,
          paddingVertical: 6,
          paddingHorizontal: 10,
          borderRadius: 8,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: isDark ? '#111318' : '#F8FAFC',
        }}
      >
        <Text style={{ color: colors.text, fontWeight: '600' }}>Reload</Text>
      </Pressable>

      {/* 🔍 Debug block */}
      <View style={{ marginTop: 8, padding: 8, borderWidth: 1, borderColor: colors.border, borderRadius: 8 }}>
        <Text style={{ color: colors.text, fontWeight: '700', marginBottom: 6 }}>Debug</Text>
        <Text style={{ color: colors.text, fontSize: 12 }}>
          Req: {dateISO}, slot {rules.slotMinutes}m, dur {rules.durationMins}m, open {rules.openHour}:00, close {rules.closeHour}:00
        </Text>
        {lastError ? (
          <Text style={{ color: '#EF4444', marginTop: 4 }}>Error: {lastError}</Text>
        ) : (
          <Text style={{ color: isDark ? '#C7CDD6' : '#6B7280', marginTop: 4 }}>
            Results: {lastPayload?.resultsCount ?? 0}
          </Text>
        )}
        {!!lastPayload?.results?.length && (
          <View style={{ marginTop: 6 }}>
            {lastPayload.results.slice(0, 3).map((r: any) => (
              <Text key={r.courtId} style={{ color: colors.text, fontSize: 12 }}>
                Court {r.courtId}: events={r.slots?.filter((s: any) => !s.free).length ?? 0}, free={r.slots?.filter((s: any) => s.free).length ?? 0}
              </Text>
            ))}
            {lastPayload.results.length > 3 && (
              <Text style={{ color: isDark ? '#C7CDD6' : '#6B7280', fontSize: 12 }}>
                (+{lastPayload.results.length - 3} more courts)
              </Text>
            )}
          </View>
        )}
      </View>
    </>
  );

  const HeaderRow = () => (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
      <View style={{ width: TIME_COL_WIDTH, paddingRight: 6 }} />
      <View style={{ flexDirection: 'row', gap: CELL_GAP }}>
        {courts.map((court) => (
          <View
            key={court.id}
            style={{
              width: CELL_WIDTH,
              paddingVertical: 6,
              paddingHorizontal: 8,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: isDark ? '#0D0F14' : '#FFFFFF',
              alignItems: 'center',
            }}
          >
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>
              {court.courtNumber}
            </Text>
            <Text style={{ color: isDark ? '#C7CDD6' : '#6B7280', fontSize: 10 }} numberOfLines={1}>
              {court.type === 'indoor' ? 'Indoor' : 'Outdoor'}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );

  const GridRow = ({ timeHM }: { timeHM: string }) => (
    <View style={{ flexDirection: 'row', alignItems: 'stretch', marginBottom: 4 }}>
      <View style={{ width: TIME_COL_WIDTH, alignItems: 'flex-end', paddingRight: 6, paddingVertical: 6 }}>
        <Text style={{ color: colors.text, fontWeight: '600', fontSize: TIME_FONT_SIZE }}>{timeHM}</Text>
      </View>

      <View style={{ flexDirection: 'row', gap: CELL_GAP }}>
        {courts.map((court) => {
          const hasEntry = availabilityMap[court.id] !== undefined;
          const isFree: boolean | null =
            hasData && hasEntry ? availabilityMap[court.id]!.has(timeHM) : null;

          const bg =
            isFree === null
              ? (isDark ? '#14161C' : '#F3F4F6')
              : isFree
                ? (isDark ? '#12381F' : '#EAF7EF')
                : (isDark ? '#3B0A0A' : '#FDECEC');

          const border =
            isFree === null
              ? colors.border
              : isFree
                ? '#22C55E'
                : '#EF4444';

          return (
            <Pressable
              key={`${court.id}-${timeHM}`}
              onPress={() => {
                if (isFree !== true) return;
                Alert.alert(
                  'Selected',
                  `Court ${court.courtNumber}${court.courtName ? ` – ${court.courtName}` : ''} • ${timeHM}`
                );
              }}
              disabled={isFree !== true}
              accessibilityLabel={`${isFree === true ? 'Available' : isFree === false ? 'Busy' : 'Unknown'} at ${timeHM} for court ${court.courtNumber}`}
              style={{
                width: CELL_WIDTH,
                height: CELL_HEIGHT,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: border,
                backgroundColor: bg,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            />
          );
        })}
      </View>
    </View>
  );

  return (
    <Screen noScroll>
      <View style={{ padding: 16, paddingBottom: 8 }}>
        <Title />
        <DateField />
        {!courts.length && (
          <Text style={{ color: isDark ? '#C7CDD6' : '#6B7280', marginTop: 8 }}>
            No enabled courts with calendars found for this club.
          </Text>
        )}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16 }}
      >
        <View>
          <HeaderRow />
          <FlatList
            data={times}
            keyExtractor={(t) => t}
            renderItem={({ item }) => <GridRow timeHM={item} />}
            contentContainerStyle={{ paddingBottom: 24 }}
            keyboardShouldPersistTaps="handled"
            ListFooterComponent={
              loading ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
                  <ActivityIndicator />
                  <Text style={{ color: colors.text }}>Loading availability…</Text>
                </View>
              ) : null
            }
          />
        </View>
      </ScrollView>
    </Screen>
  );
}
