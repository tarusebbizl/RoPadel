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
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  increment,
} from 'firebase/firestore';
import { format } from 'date-fns';
import { ro, enUS } from 'date-fns/locale';

import { db } from '@/src/firebase/config';
import { useTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/context/AuthContext';
import { useI18n, useT } from '@/src/context/I18nContext';
import Screen from '@/src/components/Screen';
import GameHeader from '@/src/components/game/GameHeader';
import JoinControl from '@/src/components/common/JoinControl';

// --- helpers (kept inline for self-containment) ---
const toDate = (v: any) => (v?.toDate ? v.toDate() : v ? new Date(v) : null);
function combineDateAndTime(date?: string, time?: string): Date | null {
  if (!date || !time) return null;
  const hhmm = time.length === 5 ? `${time}:00` : time;
  const d = new Date(`${date}T${hhmm}`);
  return isNaN(d.getTime()) ? null : d;
}

// Minimal player info for chips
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

  const [playerChips, setPlayerChips] = useState<PlayerChip[]>([]);
  const [reserveChips, setReserveChips] = useState<PlayerChip[]>([]);

  // user credits (for JoinControl helper text / pre-check)
  const [userCredits, setUserCredits] = useState<number | null>(null);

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

      // Normalize participant arrays
      const toUids = (arr: any[] | undefined) => {
        const a = Array.isArray(arr) ? arr : [];
        return a
          .map((x) => (typeof x === 'string' ? x : (x?.uid ?? null)))
          .filter(Boolean) as string[];
      };

      const playerUids = toUids(ev.players);
      const reserveUids = toUids(ev.reserves);

      const toChipsIfObjects = (arr: any[] | undefined): PlayerChip[] | null => {
        if (!Array.isArray(arr) || arr.length === 0) return [];
        const looksObject =
          arr.filter((x) => typeof x === 'object' && x && typeof x.uid === 'string').length >=
          Math.ceil(arr.length / 2);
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

  // Load user credits for the footer helper (optional but nice)
  const loadUserCredits = useCallback(async () => {
    if (!user?.uid) {
      setUserCredits(null);
      return;
    }
    try {
      const ps = await getDoc(doc(db, 'players', user.uid));
      if (ps.exists()) {
        const pd: any = ps.data();
        setUserCredits(typeof pd?.credits === 'number' ? pd.credits : null);
      } else {
        setUserCredits(null);
      }
    } catch {
      setUserCredits(null);
    }
  }, [user?.uid]);

  useEffect(() => {
    loadEvent();
  }, [loadEvent]);

  useEffect(() => {
    loadUserCredits();
  }, [loadUserCredits]);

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

  const startStr = startDateObj
    ? format(startDateObj, 'HH:mm')
    : (event?.startTime ?? '--:--').slice(0, 5);

  const titleText = event?.name || 'Morning Smash';

  // Capacity heuristic (4 per court; default 16)
  const capacity =
    typeof event?.allocatedCourts === 'number' && event.allocatedCourts > 0
      ? event.allocatedCourts * 4
      : 16;

  const playersCount = playerChips.length;

  // Is current user in players/reserves?
  const msIsJoined =
    !!playerChips.some((p) => p.uid === user?.uid) ||
    !!reserveChips.some((p) => p.uid === user?.uid);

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

  // Header computed bits
  const minsToStart =
    startDateObj ? Math.max(0, Math.floor((startDateObj.getTime() - Date.now()) / 60000)) : null;

  const isLive = false;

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
        <Text style={{ fontWeight: '700', color: '#94a3b8' }}>
          {p.name?.[0]?.toUpperCase() || 'P'}
        </Text>
      </View>
      <Text style={{ color: colors.text }}>{p.name || 'Player'}</Text>
    </View>
  );

  // =========================
  // JOIN / LEAVE HANDLERS
  // =========================
  const [pending, setPending] = useState(false);

  const handleJoin = useCallback(async () => {
    if (!id || !user?.uid) return;
    if (!event) return;

    const cost = typeof event.creditsCost === 'number' ? event.creditsCost : 0;

    setPending(true);
    try {
      await runTransaction(db, async (tx) => {
        const evRef = doc(db, 'morningSmashEvents', String(id));
        const meRef = doc(db, 'players', user.uid);

        const evSnap = await tx.get(evRef);
        if (!evSnap.exists()) throw new Error('event_not_found');
        const evData = evSnap.data() as any;

        // normalize arrays
        const players: any[] = Array.isArray(evData.players) ? [...evData.players] : [];
        const reserves: any[] = Array.isArray(evData.reserves) ? [...evData.reserves] : [];

        // already joined?
        if (players.some((p) => p?.uid === user.uid) || reserves.some((p) => p?.uid === user.uid)) {
          throw new Error('already_joined');
        }

        // capacity
        const cap =
          typeof evData.allocatedCourts === 'number' && evData.allocatedCourts > 0
            ? evData.allocatedCourts * 4
            : 16;
        const spots = Math.max(0, cap - players.length);

        // fetch my data for name/photo + credits
        const meSnap = await tx.get(meRef);
        if (!meSnap.exists()) throw new Error('profile_missing');
        const me = meSnap.data() as any;

        const mine = {
          uid: user.uid,
          name: me?.name || 'Player',
          elo: typeof me?.elo === 'number' ? me.elo : undefined,
          photoURL: me?.photoURL ?? null,
        };

        if (spots > 0) {
          // add to PLAYERS and charge credits
          if (cost > 0) {
            const currentCredits = typeof me?.credits === 'number' ? me.credits : 0;
            if (currentCredits < cost) throw new Error('insufficient_credits');
            tx.update(meRef, {
              credits: increment(-cost),
              updatedAt: serverTimestamp(),
            });
          }
          players.push(mine);
        } else {
          // add to RESERVES (no charge yet)
          reserves.push(mine);
        }

        tx.update(evRef, {
          players,
          reserves,
          updatedAt: serverTimestamp(),
        });
      });

      // refresh UI
      await Promise.all([loadEvent(), loadUserCredits()]);
    } catch (e: any) {
      const code = String(e?.message || '');
      if (code === 'insufficient_credits') {
        Alert.alert(
          t('notEnoughCredits') || 'Not enough credits',
          (t('addCreditsToJoin') as string) || 'Please add credits to join this event.'
        );
      } else if (code === 'already_joined') {
        Alert.alert('', t('alreadyJoined') || 'Already joined.');
        await loadEvent();
      } else if (code === 'profile_missing') {
        Alert.alert('', t('profileMissing') || 'Please complete your profile first.');
      } else {
        console.error('Join failed:', e);
        Alert.alert('', t('actionFailed') || 'Action failed.');
      }
    } finally {
      setPending(false);
    }
  }, [db, id, user?.uid, event, t, loadEvent, loadUserCredits]);

  const handleLeave = useCallback(async () => {
    if (!id || !user?.uid) return;

    setPending(true);
    try {
      await runTransaction(db, async (tx) => {
        const evRef = doc(db, 'morningSmashEvents', String(id));
        const evSnap = await tx.get(evRef);
        if (!evSnap.exists()) throw new Error('event_not_found');
        const evData = evSnap.data() as any;

        let players: any[] = Array.isArray(evData.players) ? [...evData.players] : [];
        let reserves: any[] = Array.isArray(evData.reserves) ? [...evData.reserves] : [];

        const wasInPlayers = players.some((p) => p?.uid === user.uid);
        const wasInRes = reserves.some((p) => p?.uid === user.uid);
        if (!wasInPlayers && !wasInRes) throw new Error('not_joined');

        // remove me
        players = players.filter((p) => p?.uid !== user.uid);
        reserves = reserves.filter((p) => p?.uid !== user.uid);

        // if I left from players, promote first reserve (and charge them now)
        if (wasInPlayers && reserves.length > 0) {
          const promoted = reserves.shift()!;
          players.push(promoted);

          const evCost = typeof evData?.creditsCost === 'number' ? evData.creditsCost : 0;
          if (evCost > 0 && promoted?.uid) {
            const promotedRef = doc(db, 'players', String(promoted.uid));
            const promotedSnap = await tx.get(promotedRef);
            if (promotedSnap.exists()) {
              const pd: any = promotedSnap.data();
              const current = typeof pd?.credits === 'number' ? pd.credits : 0;
              if (current < evCost) {
                // Not enough credits → revert promotion (stay in reserves at top)
                players = players.filter((p) => p?.uid !== promoted.uid);
                reserves.unshift(promoted);
              } else {
                tx.update(promotedRef, { credits: increment(-evCost), updatedAt: serverTimestamp() });
              }
            } else {
              // no profile? revert promotion
              players = players.filter((p) => p?.uid !== promoted.uid);
              reserves.unshift(promoted);
            }
          }
        }

        tx.update(evRef, { players, reserves, updatedAt: serverTimestamp() });
      });

      await Promise.all([loadEvent(), loadUserCredits()]);
    } catch (e: any) {
      const code = String(e?.message || '');
      if (code === 'not_joined') {
        Alert.alert('', t('notJoined') || "You aren't part of this event.");
      } else {
        console.error('Leave failed:', e);
        Alert.alert('', t('actionFailed') || 'Action failed.');
      }
    } finally {
      setPending(false);
    }
  }, [db, id, user?.uid, t, loadEvent, loadUserCredits]);

  // ---------- Render ----------
  if (loading) {
    return (
      <Screen includeTopInset>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <ActivityIndicator />
        </View>
      </Screen>
    );
  }
  if (err) {
    return (
      <Screen includeTopInset>
        <Text style={{ color: colors.text, margin: 16 }}>{err}</Text>
      </Screen>
    );
  }
  if (!event) {
    return (
      <Screen includeTopInset>
        <Text style={{ color: colors.text, margin: 16 }}>Not found.</Text>
      </Screen>
    );
  }

  return (
    // Fixed header via noScroll; Screen adds the standard padding
    <Screen noScroll includeTopInset>
      {/* Fixed in-app header reused from Game screens */}
      <GameHeader
        titleText={titleText}
        colors={{ primary: colors.primary, text: colors.text }}
        isLive={isLive}
        minsToStart={minsToStart}
        startMs={startDateObj ? startDateObj.getTime() : Date.now()}
        onBack={() => router.back()}
        startsInLabel={(m) =>
          t('startsInXMin', { m }) ||
          (m === 0 ? (t('startingSoon') as string) || 'Starting soon' : `Starts in ${m} min`)
        }
        liveLabel={(t('live') as string) || 'LIVE'}
        onRightAction={handleShare}
      />

      {/* Scrollable content below header */}
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }}>
        {/* Hero card */}
        <View
          style={{
            marginTop: 4,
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
            🕒 {startStr}
            {dateLabel ? `, ${dateLabel}` : ''}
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
        <View style={{ marginTop: 16 }}>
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
          <View style={{ marginTop: 16 }}>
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
      </ScrollView>

      {/* Sticky footer with reusable JoinControl */}
      {user && (
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            padding: 16,
            borderTopWidth: 1,
            gap: 8,
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
          }}
        >
          <JoinControl
            isJoined={msIsJoined}
            pending={pending}
            onJoin={handleJoin}
            onLeave={handleLeave}
            costCredits={event?.creditsCost || 0}
            userCredits={userCredits}
            capacity={capacity}
            playersCount={playersCount}
            // allow joining even when full → we place user into reserves without charging
            allowJoinWhenFull
          />
        </View>
      )}
    </Screen>
  );
}
