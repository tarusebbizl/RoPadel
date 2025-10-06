// app/(protected)/morning-smash/[id].tsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  Alert,
  Share,
  Linking,
  ScrollView,
  Pressable,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { doc, getDoc } from 'firebase/firestore';
import { format } from 'date-fns';
import { ro, enUS } from 'date-fns/locale';

import { db } from '@/src/firebase/config';
import { useTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/context/AuthContext';
import { useI18n, useT } from '@/src/context/I18nContext';
import Screen from '@/src/components/Screen';

// If you already have these utilities, you can import them. Keeping inline here for self-containment.
const toDate = (v: any) => (v?.toDate ? v.toDate() : v ? new Date(v) : null);
function combineDateAndTime(date?: string, time?: string): Date | null {
  if (!date || !time) return null;
  const hhmm = time.length === 5 ? `${time}:00` : time;
  const d = new Date(`${date}T${hhmm}`);
  return isNaN(d.getTime()) ? null : d;
}

// Minimal player info used for chips (mirrors what's used elsewhere)
type PlayerChip = {
  uid: string;
  name: string;
  photoURL: string | null;
  elo?: number;
};

// Event shape (only fields we read)
type MorningSmashEvent = {
  id: string;
  name?: string;
  location?: string;
  club?: string;
  date?: string;       // "YYYY-MM-DD"
  startTime?: string;  // "HH:mm"
  startAt?: any;       // Timestamp | Date | undefined
  players?: any[];     // can be string[] (uids) or array of { uid, name, ... }
  reserves?: any[];
  allocatedCourts?: number;
  creditsCost?: number;
  notes?: string;
};

export default function MorningSmashDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { lang } = useI18n();
  const t = useT();
  const dfnsLocale = lang === 'ro' ? ro : enUS;

  const [event, setEvent] = useState<MorningSmashEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  // Hydrated chips
  const [playerChips, setPlayerChips] = useState<PlayerChip[]>([]);
  const [reserveChips, setReserveChips] = useState<PlayerChip[]>([]);

  const loadEvent = useCallback(async () => {
    if (!id) return;
    setErr(null);
    setLoading(true);
    try {
      const ref = doc(db, 'morningSmashEvents', String(id));
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        setErr('Not found');
        setEvent(null);
        return;
      }
      const data = snap.data() as any;
      const ev: MorningSmashEvent = { id: snap.id, ...data };
      setEvent(ev);

      // Normalize participant arrays to a list of UIDs we can hydrate
      const toUids = (arr: any[] | undefined) => {
        const a = Array.isArray(arr) ? arr : [];
        return a.map((x) => (typeof x === 'string' ? x : (x?.uid ?? null))).filter(Boolean) as string[];
      };

      const playerUids = toUids(ev.players);
      const reserveUids = toUids(ev.reserves);

      // If the event already stores objects with {uid,name,photoURL}, use them directly to avoid reads
      const toChipsIfObjects = (arr: any[] | undefined): PlayerChip[] | null => {
        if (!Array.isArray(arr) || arr.length === 0) return [];
        // consider it "objects" only if most items have a uid string
        const looksObject = arr.filter((x) => typeof x === 'object' && x && typeof x.uid === 'string').length >= Math.ceil(arr.length / 2);
        if (!looksObject) return null;
        return arr
          .map((x) => ({
            uid: x.uid,
            name: typeof x.name === 'string' && x.name ? x.name : 'Player',
            photoURL: x.photoURL ?? null,
            elo: typeof x.elo === 'number' ? x.elo : undefined,
          }))
          .filter((p: PlayerChip) => !!p.uid);
      };

      const prePlayers = toChipsIfObjects(ev.players);
      const preReserves = toChipsIfObjects(ev.reserves);

      if (prePlayers && preReserves) {
        setPlayerChips(prePlayers);
        setReserveChips(preReserves);
      } else {
        // Hydrate from /players/{uid}
        const fetchMany = async (uids: string[]) => {
          const out: PlayerChip[] = [];
          for (const uid of uids) {
            try {
              const ps = await getDoc(doc(db, 'players', uid));
              if (ps.exists()) {
                const pd: any = ps.data();
                out.push({
                  uid,
                  name: pd?.name || 'Player',
                  photoURL: pd?.photoURL ?? null,
                  elo: typeof pd?.elo === 'number' ? pd.elo : undefined,
                });
              } else {
                out.push({ uid, name: 'Player', photoURL: null });
              }
            } catch {
              out.push({ uid, name: 'Player', photoURL: null });
            }
          }
          return out;
        };
        setPlayerChips(await fetchMany(playerUids));
        setReserveChips(await fetchMany(reserveUids));
      }
    } catch (e: any) {
      console.error('Load MS failed:', e);
      setErr(e?.message ?? 'Failed to load event.');
      setEvent(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadEvent();
  }, [loadEvent]);

  // Date/time labels
  const startDateObj = useMemo(() => {
    const ts = (event as any)?.startAt;
    const date = event?.date;
    const time = event?.startTime;
    if (!ts && !date && !time) return null;
    return toDate(ts) ?? combineDateAndTime(date, time);
  }, [(event as any)?.startAt, event?.date, event?.startTime]);

  const dateLabel = startDateObj
    ? format(startDateObj, 'EEE, d MMM', { locale: dfnsLocale })
    : event?.date ?? '';

  const startStr = startDateObj ? format(startDateObj, 'HH:mm') : (event?.startTime ?? '--:--').slice(0, 5);

  // Title
  const titleText = event?.name || 'Morning Smash';

  // Capacity heuristic (4 per court, tweak later if you add explicit max)
  const capacity =
    typeof event?.allocatedCourts === 'number' && event.allocatedCourts > 0
      ? event.allocatedCourts * 4
      : 16;

  const playersCount = playerChips.length;

  // Share text
  const shareText = useMemo(() => {
    const lines = [
      `☀️ ${titleText}`,
      event?.club ? `📍 ${event.club}${event.location ? ` — ${event.location}` : ''}` : undefined,
      `🕒 ${startStr}${dateLabel ? `, ${dateLabel}` : ''}`,
      `👥 ${playersCount}/${capacity}`,
    ].filter(Boolean);
    return lines.join('\n');
  }, [titleText, event?.club, event?.location, startStr, dateLabel, playersCount, capacity]);

  const handleShare = useCallback(async () => {
    try {
      const canWA = await Linking.canOpenURL('whatsapp://send?text=hello');
      if (canWA) await Linking.openURL(`whatsapp://send?text=${encodeURIComponent(shareText)}`);
      else await Share.share({ message: shareText });
    } catch (err) {
      console.error('Share failed:', err);
      Alert.alert('Share failed', 'Could not open WhatsApp.');
    }
  }, [shareText]);

  // --- UI bits (chips) ---
  const Chip = ({ p }: { p: PlayerChip }) => (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
        paddingVertical: 6,
        paddingHorizontal: 10,
        borderRadius: 999,
        marginRight: 8,
        marginBottom: 8,
      }}
    >
      <View
        style={{
          width: 28,
          height: 28,
          borderRadius: 14,
          marginRight: 8,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#f1f5f9',
          overflow: 'hidden',
        }}
      >
        {/* If you have <Image> available, you can render photoURL. Kept simple here. */}
        <Text style={{ fontWeight: '700', color: '#94a3b8' }}>
          {p.name?.[0]?.toUpperCase() || 'P'}
        </Text>
      </View>
      <Text style={{ color: colors.text }}>{p.name || 'Player'}</Text>
    </View>
  );

  // ---------- UI ----------
  if (loading) {
    return (
      <Screen includeTopInset>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <ActivityIndicator />
        </View>
      </Screen>
    );
  }
  if (err) return <Text style={{ color: colors.text, margin: 16 }}>{err}</Text>;
  if (!event) return <Text style={{ color: colors.text, margin: 16 }}>Not found.</Text>;

  return (
    <Screen includeTopInset>
      <Stack.Screen
        options={{
          headerShown: true,
          title: t('ms_details_title') || 'Morning Smash',
        }}
      />

      {/* Header row like Game Details */}
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 6 }}>
        <Pressable onPress={() => router.back()} style={{ paddingRight: 12, paddingVertical: 6 }}>
          <Text style={{ color: colors.primary, fontSize: 18 }}>←</Text>
        </Pressable>
        <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }} numberOfLines={1}>
          {titleText}
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 80 }}>
        {/* Hero card */}
        <View
          style={{
            marginHorizontal: 16,
            marginTop: 8,
            padding: 16,
            borderRadius: 12,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.border,
            shadowOpacity: 0.1,
            shadowRadius: 6,
            shadowOffset: { width: 0, height: 3 },
            elevation: 3,
          }}
        >
          {!!event.club && (
            <Text style={{ color: colors.text }}>
              📍 {event.club} {event.location ? `– ${event.location}` : ''}
            </Text>
          )}

          <Text style={{ color: colors.text }}>
            🕒 {startStr}{dateLabel ? `, ${dateLabel}` : ''}
          </Text>

          <Text style={{ color: colors.text, marginTop: 4 }}>
            👥 {t('playersCount', { count: playersCount, max: capacity })}
          </Text>

          {!!event.creditsCost && (
            <Text style={{ color: colors.text, marginTop: 4 }}>
              💳 {t('credits')}: {event.creditsCost}
            </Text>
          )}

          {!!event.notes && (
            <Text style={{ color: colors.text, marginTop: 8 }}>
              📝 {event.notes}
            </Text>
          )}
        </View>

        {/* Participants */}
        <View style={{ marginTop: 16, paddingHorizontal: 16 }}>
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: '700', marginBottom: 8 }}>
            {t('players') || 'Players'}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {playerChips.map((p) => (
              <Chip key={p.uid} p={p} />
            ))}
          </View>
        </View>

        {/* Reserves */}
        {reserveChips.length > 0 && (
          <View style={{ marginTop: 16, paddingHorizontal: 16 }}>
            <Text style={{ color: colors.text, fontSize: 16, fontWeight: '700', marginBottom: 8 }}>
              {t('reservesLabel') || 'Reserves'}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {reserveChips.map((p) => (
                <Chip key={`r-${p.uid}`} p={p} />
              ))}
            </View>
          </View>
        )}

        {/* Share */}
        <View style={{ paddingHorizontal: 16, marginTop: 20 }}>
          <Pressable
            onPress={handleShare}
            style={{
              paddingVertical: 12,
              borderRadius: 10,
              backgroundColor: '#2563EB',
              alignItems: 'center',
            }}
          >
            <Text style={{ color: '#fff', fontWeight: '800' }}>
              {t('shareOnWhatsApp') || 'Share on WhatsApp'}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </Screen>
  );
}
