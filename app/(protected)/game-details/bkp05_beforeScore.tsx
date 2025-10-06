// app/(protected)/game-details/[id].tsx
import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  Pressable,
  Alert,
  Share,
  Linking,
  StyleSheet,
  Platform,
  ToastAndroid,
  ScrollView,
} from 'react-native';
import type { TextStyle, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  updateDoc,
  // onSnapshot,
} from 'firebase/firestore';
import { format } from 'date-fns';
import { ro, enUS } from 'date-fns/locale';

import { db } from '@/src/firebase/config';
import { useTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/context/AuthContext';
import { useI18n, useT } from '@/src/context/I18nContext';
import Screen from '@/src/components/Screen';
import type { Game, FirestoreGame, PlayerInfo, Player } from '@/src/types';
import TeamTile from '@/src/components/game/TeamTile';

// Firestore Timestamp or ISO/string → Date
const toDate = (v: any) => (v?.toDate ? v.toDate() : v ? new Date(v) : null);
const combineDateAndTime = (date?: string, time?: string): Date | null => {
  if (!date || !time) return null;
  const hhmm = time.length === 5 ? `${time}:00` : time;
  const d = new Date(`${date}T${hhmm}`);
  return isNaN(d.getTime()) ? null : d;
};

const toast = (msg: string) => {
  if (Platform.OS === 'android') ToastAndroid.show(msg, ToastAndroid.SHORT);
  else Alert.alert('', msg);
};

// ---------- Small avatar/chip (no extra requests) ----------
function PlayerChip({
  name,
  elo,
  photoURL,
  selected,
  onPress,
  colors,
}: {
  name: string;
  elo?: number;
  photoURL?: string | null;
  selected?: boolean;
  onPress?: () => void;
  colors: any;
}) {
  const initial = name?.[0]?.toUpperCase?.() ?? '?';
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        {
          borderColor: selected ? colors.primary : colors.border,
          backgroundColor: selected ? colors.primary : colors.surface,
        },
      ]}
    >
      {photoURL ? (
        <Image
          source={{ uri: photoURL }}
          style={styles.chipAvatar}
        />
      ) : (
        <View style={styles.chipAvatarFallback}>
          <Text style={styles.chipAvatarFallbackText}>{initial}</Text>
        </View>
      )}

      <View style={styles.chipTextRow}>
        <Text
          numberOfLines={1}
          style={[
            styles.chipName,
            { color: selected ? '#fff' : colors.text },
          ]}
        >
          {name || '—'}
        </Text>
        {typeof elo === 'number' && (
          <Text
            style={[
              styles.chipElo,
              {
                color: selected ? '#fff' : colors.text,
                borderColor: selected ? '#fff' : colors.border,
              },
            ]}
          >
            ELO {elo}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

export default function GameDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { lang } = useI18n();
  const t = useT();
  const dfnsLocale = lang === 'ro' ? ro : enUS;

  const [game, setGame] = useState<Game | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [mutating, setMutating] = useState(false);

  const currentUid = user?.uid ?? null;
  const [selectedUid, setSelectedUid] = useState<string | null>(null);

  const loadGame = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setErr(null);
    try {
      const ref = doc(db, 'games', String(id));
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        setErr('Game not found.');
        setGame(null);
        return;
      }
      const data = snap.data() as FirestoreGame;
      const players = Array.isArray(data.players) ? data.players : [];
      const reserves = Array.isArray(data.reserves) ? data.reserves : [];
      setGame({ id: snap.id, ...data, players, reserves });
    } catch (e: any) {
      setErr(e?.message ?? 'Failed to load game.');
      setGame(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadGame();
    // Optional live updates:
    // const ref = doc(db, 'games', String(id));
    // const unsub = onSnapshot(ref, (snap) => {
    //   if (!snap.exists()) { setErr('Game not found.'); setGame(null); setLoading(false); return; }
    //   const data = snap.data() as FirestoreGame;
    //   setGame({ id: snap.id, ...data, players: data.players ?? [], reserves: data.reserves ?? [] });
    //   setErr(null);
    //   setLoading(false);
    // });
    // return unsub;
  }, [loadGame]);

  // Dates & labels
  const maxPlayers = game?.maxPlayers ?? 4;

  const startDateObj = useMemo(() => {
    const ts = (game as any)?.startAt;
    const date = game?.date;
    const time = game?.startTime;
    if (!ts && !date && !time) return null;
    return toDate(ts) ?? combineDateAndTime(date, time);
  }, [(game as any)?.startAt, game?.date, game?.startTime]);

  const endDateObj = useMemo(() => {
    const ts = (game as any)?.endAt;
    const date = game?.date;
    const time = game?.endTime;
    if (!ts && !date && !time) return null;
    return toDate(ts) ?? combineDateAndTime(date, time);
  }, [(game as any)?.endAt, game?.date, game?.endTime]);

  const dateLabel = startDateObj
    ? format(startDateObj, 'EEE, d MMM', { locale: dfnsLocale })
    : (game?.date ?? '');

  const startStr = startDateObj ? format(startDateObj, 'HH:mm') : '--:--';
  const endStr = endDateObj ? format(endDateObj, 'HH:mm') : '--:--';

  const players = game?.players ?? [];
  const reserves = game?.reserves ?? [];
  const playersCount = players.length;
  const spotsLeft = Math.max(0, maxPlayers - playersCount);
  const isJoined = !!players.some((p) => p.uid === currentUid) || !!reserves.some((p) => p.uid === currentUid);
  // const isReserve = !!reserves.some((p) => p.uid === currentUid);
  const blockedByState = !!(game?.started || game?.status === 'completed');

  // Teams + ELO stats
  const t1 = useMemo(() => (Array.isArray(game?.teams?.team1) ? game!.teams!.team1 : []), [game?.teams?.team1]);
  const t2 = useMemo(() => (Array.isArray(game?.teams?.team2) ? game!.teams!.team2 : []), [game?.teams?.team2]);

  // const getInfo = useCallback(
  //   (uid: string) => players.find((p) => p.uid === uid) || reserves.find((p) => p.uid === uid),
  //   [players, reserves]
  // );

  const isFinalFour = useMemo(() => {
    if (!game || players.length !== 4 || !currentUid) return false;
    return players.some((p) => p.uid === currentUid);
  }, [game, players.length, currentUid]);

  const canStart = useMemo(
    () => isFinalFour && !blockedByState && t1.length === 2 && t2.length === 2,
    [isFinalFour, blockedByState, t1.length, t2.length]
  );

  // --------- Minimal fetch for current player only when needed ---------
  const fetchMeIfNeeded = useCallback(async (): Promise<Player | null> => {
    if (!currentUid) return null;
    const present = players.find((p) => p.uid === currentUid) || reserves.find((p) => p.uid === currentUid);
    if (present) {
      return {
        uid: currentUid,
        name: present.name || 'Player',
        email: '',
        phone: '',
        gender: '',
        hand: '',
        tshirtSize: '',
        elo: typeof present.elo === 'number' ? present.elo : 800,
        credits: 0,
        profileCompleted: true,
        createdAt: new Date() as any,
        photoURL: present.photoURL ?? null,
        preferredClubs: [],
        role: 'player',
        gamesWon: 0,
        gamesLost: 0,
      } as unknown as Player;
    }
    try {
      const pref = doc(db, 'players', currentUid);
      const psnap = await getDoc(pref);
      if (psnap.exists()) return psnap.data() as Player;
    } catch { }
    return null;
  }, [currentUid, players, reserves]);

  const handleJoinLeave = useCallback(async () => {
    if (!id || !currentUid) return;
    if (blockedByState) {
      toast(game?.started ? t('gameStarted') : t('gameCompleted'));
      return;
    }
    setMutating(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'games', String(id));
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('Game not found');

        const data = snap.data() as FirestoreGame;
        if (data.started === true) throw new Error('started');
        if (data.status === 'completed') throw new Error('completed');

        const max = (data.maxPlayers ?? 4) as number;
        const players: PlayerInfo[] = Array.isArray(data.players) ? [...data.players] : [];
        const reserves: PlayerInfo[] = Array.isArray(data.reserves) ? [...data.reserves] : [];

        const withoutUid = (arr: PlayerInfo[]) => arr.filter((p) => p.uid !== currentUid);
        const isInPlayers = players.some((p) => p.uid === currentUid);
        const isInRes = reserves.some((p) => p.uid === currentUid);

        if (isInPlayers || isInRes) {
          // LEAVE
          let nextPlayers = withoutUid(players);
          let nextReserves = withoutUid(reserves);

          if (nextPlayers.length < max && nextReserves.length > 0) {
            const promoted = nextReserves.shift()!;
            nextPlayers.push(promoted);
          }

          tx.update(ref, {
            players: nextPlayers,
            reserves: nextReserves,
            updatedAt: serverTimestamp(),
          });

          setGame((g) => (g ? { ...g, players: nextPlayers, reserves: nextReserves } : g));
        } else {
          // JOIN
          const me = await fetchMeIfNeeded();
          if (!me) throw new Error('missing-profile');

          const mine: PlayerInfo = {
            uid: me.uid,
            name: me.name,
            elo: me.elo,
            photoURL: me.photoURL ?? null,
          };

          const nextPlayers = players.length < max ? [...players, mine] : players;
          const nextReserves = players.length < max ? reserves : [...reserves, mine];

          tx.update(ref, {
            players: nextPlayers,
            reserves: nextReserves,
            updatedAt: serverTimestamp(),
          });

          setGame((g) => (g ? { ...g, players: nextPlayers, reserves: nextReserves } : g));
        }
      });
    } catch (e: any) {
      console.error('handleJoinLeave failed:', e);
      if (e?.code === 'permission-denied') toast(t('permissionDenied'));
      else if (String(e?.message).includes('started')) toast(t('gameStarted'));
      else if (String(e?.message).includes('completed')) toast(t('gameCompleted'));
      else toast(t('actionFailed'));
    } finally {
      setMutating(false);
    }
  }, [blockedByState, currentUid, fetchMeIfNeeded, id, t, game?.started, game?.status]);

  const handleStartMatch = useCallback(async () => {
    if (!id) return;
    if (!canStart) {
      toast(t('assignTeams') || 'Assign teams first');
      return;
    }
    try {
      await updateDoc(doc(db, 'games', String(id)), {
        started: true,
        status: 'in_progress',
        teams: { team1: t1, team2: t2 },
        updatedAt: serverTimestamp(),
      });
      setGame((g) => (g ? { ...g, started: true, status: 'in_progress' } : g));
      toast(t('gameStarted'));
    } catch (e: any) {
      console.error('handleStartMatch failed:', e);
      if (e?.code === 'permission-denied') toast(t('permissionDenied'));
      else toast(t('actionFailed'));
    }
  }, [id, canStart, t1, t2, t]);

  const handleShareWhatsApp = useCallback(async () => {
    if (!game) return;
    const levelLabel = game?.level ? t(`level_${game.level}` as any) : '';
    const title = levelLabel ? `${levelLabel} ${t('padelGame')}` : t('padelGame');

    const max = maxPlayers;
    const count = playersCount;
    const free = Math.max(0, max - count);

    const playerLines: string[] = players.map((p) => `• ${p.name}`);
    for (let i = 0; i < free; i++) playerLines.push('• ... free spot');
    const playersList = playerLines.join('\n') || '—';

    const text =
      `🎾 ${title}
📍 ${game.club ?? '-'} – ${game.location ?? '-'}
🗓️ ${dateLabel}
🕒 ${startStr}${endStr !== '--:--' ? ` - ${endStr}` : ''}
👥 ${t('playersCount', { count: playersCount, max: maxPlayers })}


${t('playersLabel')}:
${playersList}`;

    try {
      const canWA = await Linking.canOpenURL('whatsapp://send?text=hello');
      if (canWA) await Linking.openURL(`whatsapp://send?text=${encodeURIComponent(text)}`);
      else await Share.share({ message: text });
    } catch (err) {
      console.error('Share failed:', err);
      Alert.alert('Share failed', 'Could not open WhatsApp.');
    }
  }, [game, t, dateLabel, startStr, endStr, players, playersCount, maxPlayers]);

  // ---------- UI ----------
  if (loading) {
    return (
      <Screen includeTopInset>
        <View style={styles.loading}>
          <ActivityIndicator />
        </View>
      </Screen>
    );
  }
  if (err) return <Text style={[styles.errorText]}>{err}</Text>;
  if (!game) return <Text style={{ color: colors.text, margin: 16 }}>Not found.</Text>;

  const titleText = game?.level ? `${t(`level_${game.level}` as any)} ${t('padelGame')}` : t('friendlyGameDefaultName');

  const primaryLabel = mutating
    ? t('working')
    : blockedByState
      ? (game?.started ? t('gameStarted') : t('gameCompleted'))
      : isJoined
        ? t('leaveGame')
        : t('joinGame');

  // const primaryDisabled = mutating || (blockedByState && !isJoined);
  const primaryDisabled = mutating || blockedByState;

  return (
    <Screen includeTopInset>
      {/* Header */}
      <View style={styles.headerRow}>
        <Pressable onPress={() => router.back()} style={styles.headerBack}>
          <Text style={[styles.headerBackText, { color: colors.primary }]}>←</Text>
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
          {titleText}
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 100 }}>
        {/* Hero + participants (merged) */}
        <View style={[styles.card, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          {!!game.club && (
            <Text style={{ color: colors.text }}>
              📍 {game.club} {game.location ? `– ${game.location}` : ''}
            </Text>
          )}

          {/* time and date inline, no year */}
          <Text style={{ color: colors.text }}>
            🕒 {startStr}{endStr !== '--:--' ? `–${endStr}` : ''}, {dateLabel}
          </Text>

          {/* players count */}
          <Text style={{ color: colors.text, marginTop: 4 }}>
            👥 {t('playersCount', { count: playersCount, max: maxPlayers })}
          </Text>

          {/* chips directly under the count (no "Players" title) */}
          <View style={[styles.chipsWrap, { marginTop: 8 }]}>
            {players.map((p) => (
              <PlayerChip
                key={p.uid}
                name={p.name}
                elo={p.elo}
                photoURL={p.photoURL}
                selected={selectedUid === p.uid}
                onPress={() => setSelectedUid((s) => (s === p.uid ? null : p.uid))}
                colors={colors}
              />
            ))}

            {/* ghost slots for free places */}
            {Array.from({ length: spotsLeft }).map((_, i) => (
              <Pressable
                key={`ghost-${i}`}
                disabled
                style={[
                  styles.chip,
                  { borderColor: colors.border, backgroundColor: colors.surface, opacity: 0.6 },
                ]}
              >
                <View style={styles.chipGhostAvatar}>
                  <Text style={styles.chipGhostPlus}>+</Text>
                </View>
                <Text style={{ opacity: 0.6 }}>… free spot</Text>
              </Pressable>
            ))}
          </View>

          {!!game.notes && <Text style={{ color: colors.text, marginTop: 10 }}>📝 {game.notes}</Text>}
        </View>


        {/* Teams */}
        {isFinalFour && !blockedByState && players.length === 4 && (
          <View style={[styles.section, { borderColor: colors.border, backgroundColor: colors.surface }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('assignTeams')}</Text>
            <Text style={[styles.hintText]}>Tap a player, then tap a team slot.</Text>

            <View style={styles.teamRow}>
              <TeamTile
                teamKey="team1"
                players={t1}
                allPlayers={players}
                currentUid={currentUid}
                targetUid={selectedUid}
                gameId={String(id)}
                isFinalFour={isFinalFour}
                colors={colors}
                highlightColor="#10B981"
                label={t('team1')}
                otherTeam={t2}
                setGame={setGame}
              />
              <TeamTile
                teamKey="team2"
                players={t2}
                allPlayers={players}
                currentUid={currentUid}
                targetUid={selectedUid}
                gameId={String(id)}
                isFinalFour={isFinalFour}
                colors={colors}
                highlightColor="#3B82F6"
                label={t('team2')}
                otherTeam={t1}
                setGame={setGame}
              />
            </View>

            <Pressable
              onPress={handleStartMatch}
              disabled={!canStart}
              style={[
                styles.button,
                { backgroundColor: !canStart ? '#D1D5DB' : '#2563EB' },
              ]}
            >
              <Text style={styles.buttonText}>{t('startMatch')}</Text>
            </Pressable>
          </View>
        )}

        {/* Reserves below Teams */}
        {reserves.length > 0 && (
          <View style={[styles.section, { borderColor: colors.border, backgroundColor: colors.surface }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('reservesLabel')}</Text>
            <View style={styles.chipsWrap}>
              {reserves.map((r) => (
                <PlayerChip
                  key={r.uid}
                  name={r.name}
                  elo={r.elo}
                  photoURL={r.photoURL}
                  colors={colors}
                />
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      {/* Sticky footer */}
      <View style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
        {user && (
          <Pressable
            onPress={handleJoinLeave}
            disabled={primaryDisabled}
            style={[
              styles.button,
              { backgroundColor: primaryDisabled ? '#D1D5DB' : '#2563EB', opacity: mutating ? 0.7 : 1 },
            ]}
          >
            <Text style={styles.buttonText}>{primaryLabel}</Text>
          </Pressable>
        )}
        <Pressable onPress={handleShareWhatsApp} style={[styles.button, { backgroundColor: '#2563EB' }]}>
          <Text style={styles.buttonText}>{t('shareOnWhatsApp')}</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { paddingVertical: 24, alignItems: 'center' } as ViewStyle,
  errorText: { color: '#e53935', margin: 16 } as TextStyle,

  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 } as ViewStyle,
  headerBack: { padding: 8, marginRight: 8 } as ViewStyle,
  headerBackText: { fontSize: 16, color: '#2563EB' } as TextStyle,
  headerTitle: { fontSize: 14, fontWeight: 700 } as TextStyle,

  card: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    gap: 6,
    marginBottom: 12,
  } as ViewStyle,

  section: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  } as ViewStyle,
  sectionTitle: { fontSize: 16, fontWeight: 700, marginBottom: 10 } as TextStyle,
  hintText: { opacity: 0.6, marginBottom: 8, fontSize: 12 } as TextStyle,

  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } as ViewStyle,

  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
  } as ViewStyle,
  chipAvatar: { width: 28, height: 28, borderRadius: 14, marginRight: 8 } as ViewStyle,
  chipAvatarFallback: {
    width: 28,
    height: 28,
    borderRadius: 14,
    marginRight: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e5e7eb',
  } as ViewStyle,
  chipAvatarFallbackText: { fontWeight: 700, color: '#111' } as TextStyle,
  chipTextRow: { flexDirection: 'row', alignItems: 'center', gap: 6 } as ViewStyle,
  chipName: { fontWeight: 600, maxWidth: 110 } as TextStyle,
  chipElo: {
    fontSize: 12,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  } as TextStyle,

  chipGhostAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    marginRight: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f1f5f9',
  } as ViewStyle,
  chipGhostPlus: { fontWeight: 700, color: '#94a3b8' } as TextStyle,

  teamRow: { flexDirection: 'row', gap: 12 } as ViewStyle,

  button: {
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  } as ViewStyle,
  buttonText: { color: '#ffffff', fontWeight: 700 } as TextStyle,

  footer: {
    position: 'absolute',
    left: 0, right: 0, bottom: 0,
    padding: 12,
    borderTopWidth: 1,
    gap: 8,
  } as ViewStyle,
});
