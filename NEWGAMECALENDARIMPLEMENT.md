2) New Game: club selector → conditional UI

In your app/(protected)/(tabs)/new-game.tsx (or wherever you create games):

Load the user.

Read preferredClubs keys → fetch those clubs.

When a club is picked, fetch its courts.

If there are courts with googleCalendarId, render the availability UI; else fall back to your old inputs.



// app/(protected)/(tabs)/new-game.tsx (additions)
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, ActivityIndicator, Alert, FlatList } from 'react-native';
import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
import { getClubsByIds, getCourts } from '@/src/firebase/clubQueries';
import { fetchCourtAvailability, createCourtBooking } from '@/src/firebase/clubApi'; // from earlier step
import type { Club } from '@/src/types/club';
import { toLocalHM } from '@/src/utils/slots';

export default function NewGameScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();

  const [clubs, setClubs] = useState<Club[]>([]);
  const [selectedClub, setSelectedClub] = useState<Club | null>(null);
  const [courts, setCourts] = useState<any[]>([]);
  const [selectedCourtId, setSelectedCourtId] = useState<string | null>(null);
  const [dateISO, setDateISO] = useState(() => new Date().toISOString().slice(0,10));
  const [durationMins, setDurationMins] = useState(60);
  const [slots, setSlots] = useState<{ start: string; end: string }[]>([]);
  const [loading, setLoading] = useState(false);

  // 1) Load preferred clubs
  useEffect(() => {
    (async () => {
      if (!user) return;
      const playerSnap = await (await import('firebase/firestore')).getDoc(
        (await import('firebase/firestore')).doc(
          (await import('@/src/firebase/config')).db,
          'players',
          user.uid
        )
      );
      const player = playerSnap.data() as any;
      const preferred = player?.preferredClubs ? Object.keys(player.preferredClubs) : [];
      if (!preferred.length) return setClubs([]); // show empty state or your old flow
      const list = await getClubsByIds(preferred);
      setClubs(list);
    })();
  }, [user]);

  // 2) When club chosen, load courts
  useEffect(() => {
    (async () => {
      if (!selectedClub?.id) { setCourts([]); setSelectedCourtId(null); return; }
      const cts = await getCourts(selectedClub.id);
      setCourts(cts);
      const firstEnabled = cts.find((c:any) => c.enabled);
      setSelectedCourtId(firstEnabled?.id ?? null);
    })();
  }, [selectedClub]);

  // 3) If club has calendars (courts with googleCalendarId), fetch slots; else keep old flow
  useEffect(() => {
    (async () => {
      const court = courts.find((c:any) => c.id === selectedCourtId);
      if (!selectedClub?.id || !court?.googleCalendarId) { setSlots([]); return; }
      setLoading(true);
      try {
        const { slots } = await fetchCourtAvailability({
          clubId: selectedClub.id,
          courtId: court.id,
          dateISO,
          durationMins,
          slotMinutes: 30,
          openHour: 7,
          closeHour: 23,
        } as any);
        setSlots(slots);
      } catch (e:any) {
        Alert.alert('Availability error', e?.message || String(e));
      } finally {
        setLoading(false);
      }
    })();
  }, [selectedClub?.id, selectedCourtId, dateISO, durationMins]);

  const clubHasCalendars = useMemo(
    () => courts.some((c:any) => !!c.googleCalendarId),
    [courts]
  );

  const createGameAtSlot = async (startISO: string, endISO: string) => {
    // 1) (optional) create a booking that charges credits (PadelTeam style)
    // await createCourtBooking({ clubId: selectedClub!.id, courtId: selectedCourtId!, startISO, endISO, players: [user!.uid] });

    // 2) Create your game doc the way you currently do (existing logic), but prefill date/time from the slot.
    // ...
    Alert.alert('Selected', `${toLocalHM(startISO)}–${toLocalHM(endISO)} at ${selectedClub?.name}`);
  };

  return (
    <View style={{ flex: 1, padding: 16 }}>
      {/* Club selector (only preferred clubs) */}
      <Text style={{ color: colors.text, fontWeight: '700', marginBottom: 6 }}>Club</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        {clubs.map((c) => (
          <Pressable
            key={c.id}
            onPress={() => setSelectedClub(c)}
            style={{
              paddingVertical: 8,
              paddingHorizontal: 12,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: selectedClub?.id === c.id ? colors.primary : 'transparent',
            }}
          >
            <Text style={{ color: selectedClub?.id === c.id ? '#fff' : colors.text }}>{c.name}</Text>
          </Pressable>
        ))}
      </View>

      {/* If club has calendars → court & slot UI. Else → show your existing New Game inputs */}
      {selectedClub && clubHasCalendars ? (
        <View style={{ gap: 10 }}>
          {/* Court selector */}
          <Text style={{ color: colors.text, fontWeight: '700' }}>Court</Text>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {courts.map((ct:any) => (
              <Pressable
                key={ct.id}
                onPress={() => setSelectedCourtId(ct.id)}
                style={{
                  paddingVertical: 8,
                  paddingHorizontal: 12,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: selectedCourtId === ct.id ? colors.primary : 'transparent',
                }}
              >
                <Text style={{ color: selectedCourtId === ct.id ? '#fff' : colors.text }}>
                  {/* "Court 1 – Name" / "Teren 1 – Name" is easy with i18n later */}
                  Court {ct.courtNumber}{ct.courtName ? ` – ${ct.courtName}` : ''}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Slots */}
          <Text style={{ color: colors.text, fontWeight: '700', marginTop: 12 }}>Available times</Text>
          {loading ? <ActivityIndicator /> : (
            <FlatList
              data={slots}
              keyExtractor={(s) => s.start}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => createGameAtSlot(item.start, item.end)}
                  style={{ padding: 12, borderWidth: 1, borderRadius: 8, marginBottom: 8, borderColor: colors.border }}
                >
                  <Text style={{ color: colors.text }}>
                    {toLocalHM(item.start)} — {toLocalHM(item.end)}
                  </Text>
                </Pressable>
              )}
              ListEmptyComponent={<Text style={{ color: colors.text, opacity: 0.7 }}>No free slots</Text>}
            />
          )}
        </View>
      ) : (
        // Fallback: your existing New Game UI (keep as-is)
        <View style={{ marginTop: 8 }}>
          <Text style={{ color: colors.text, opacity: 0.8 }}>
            This club doesn’t have calendar-based booking yet. Use the classic setup.
          </Text>
          {/* ... your current inputs ... */}
        </View>
      )}
    </View>
  );
}
