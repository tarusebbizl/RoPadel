// app/(protected)/game-details/[id].tsx
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ActivityIndicator, Pressable, Alert, Share, Linking, StyleSheet, Platform, ToastAndroid } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { doc, getDoc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { format } from 'date-fns';
import { ro, enUS } from 'date-fns/locale';

import { db } from '@/src/firebase/config';
import { useTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/context/AuthContext';
import { useI18n, useT } from '@/src/context/I18nContext';
import Screen from '@/src/components/Screen';

import type { Game, FirestoreGame, PlayerInfo, Player, GameScore } from '@/src/types';

// Panels & modals
import PreGamePanel from '@/src/components/game/PreGamePanel';
import AssignTeamsModal from '@/src/components/modals/AssignTeamsModal';
import ScoreUpdateModal from '@/src/components/modals/ScoreUpdateModal';

// Elo
import { applyEloUpdate } from '@/src/utils/applyEloUpdate';

// Firestore Timestamp or ISO/string → Date
const toDate = (v: any) => (v?.toDate ? v.toDate() : v ? new Date(v) : null);

// Combine "YYYY-MM-DD" + "HH:mm" into a local Date (fallback if no Firestore Timestamp exists)
function combineDateAndTime(date?: string, time?: string): Date | null {
  if (!date || !time) return null;
  const hhmm = time.length === 5 ? `${time}:00` : time; // ensure seconds
  const d = new Date(`${date}T${hhmm}`);
  return isNaN(d.getTime()) ? null : d;
}

const toast = (msg: string) => {
  if (Platform.OS === 'android') ToastAndroid.show(msg, ToastAndroid.SHORT);
  else Alert.alert('', msg);
};

export default function GameDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { lang } = useI18n();
  const t = useT();
  const dfnsLocale = lang === 'ro' ? ro : enUS;

  const [game, setGame] = useState<Game | null>(null);
  const [me, setMe] = useState<Player | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [mutating, setMutating] = useState(false);

  // Modals
  const [assignModalVisible, setAssignModalVisible] = useState(false);
  const [scoreModalVisible, setScoreModalVisible] = useState(false);

  const currentUid = user?.uid;

  // Derived flags
  const isJoined = !!game?.players?.some((p) => p.uid === currentUid);
  const isReserve = !!game?.reserves?.some((p) => p.uid === currentUid);
  const blockedByState = !!(game?.started || game?.status === 'completed');

  // Who can START: exactly 4 players joined, not started/completed, and current user among them
  const canStart =
    !!user &&
    !!game &&
    game.status !== 'completed' &&
    !game.started &&
    Array.isArray(game.players) &&
    game.players.length === 4 &&
    game.players.some((p) => p.uid === user.uid);

  // Who can ENTER SCORES: game in progress, teams exist, and current user is one of the 4
  const canEnterScores =
    !!user &&
    !!game &&
    game.status === 'in_progress' &&
    !!game.teams &&
    [...(game.teams.team1 ?? []), ...(game.teams.team2 ?? [])].some((p) => p.uid === user.uid);

  // Localized title built from level + "Padel Game"
  const levelLabel = game?.level ? t(`level_${game.level}` as any) : '';
  const titleText = levelLabel ? `${levelLabel} ${t('padelGame')}` : t('friendlyGameDefaultName');

  // Load game
  const loadGame = async () => {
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
      // Ensure arrays exist (defensive)
      const players = Array.isArray(data.players) ? data.players : [];
      const reserves = Array.isArray(data.reserves) ? data.reserves : [];
      setGame({ id: snap.id, ...data, players, reserves });
    } catch (e: any) {
      setErr(e?.message ?? 'Failed to load game.');
      setGame(null);
    } finally {
      setLoading(false);
    }
  };

  // Load my player profile
  const loadMe = async () => {
    if (!currentUid) return;
    try {
      const pref = doc(db, 'players', currentUid);
      const psnap = await getDoc(pref);
      if (psnap.exists()) setMe(psnap.data() as Player);
    } catch {
      // ignore quietly
    }
  };

  useEffect(() => {
    loadGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    loadMe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUid]);

  // Times & labels (prefer Firestore Timestamps if present; else combine date+time)
  const maxPlayers = game?.maxPlayers ?? 4;
  const startDateObj = useMemo(() => {
    if (!game) return null;
    const ts = (game as any).startAt;
    return toDate(ts) ?? combineDateAndTime(game.date, game.startTime);
  }, [game]);

  const endDateObj = useMemo(() => {
    if (!game) return null;
    const ts = (game as any).endAt;
    return toDate(ts) ?? combineDateAndTime(game.date, game.endTime);
  }, [game]);

  const dateLabel = startDateObj
    ? format(startDateObj, 'EEEE, d MMM yyyy', { locale: dfnsLocale })
    : (game?.date ?? '');

  const startStr = startDateObj ? format(startDateObj, 'HH:mm') : '--:--';
  const endStr = endDateObj ? format(endDateObj, 'HH:mm') : '--:--';
  const playersCount = game?.players?.length ?? 0;
  const spotsLeft = Math.max(0, maxPlayers - playersCount);
  const placeholderSpots = spotsLeft > 0 ? Array.from({ length: spotsLeft }, () => '... free spot') : [];

  // Join / Leave (transactional + guards + i18n toasts)
  const handleJoinLeave = async () => {
    if (!id || !me) return;

    // Client-side guard
    if (blockedByState) {
      toast(game?.started ? t('gameStarted') : t('gameCompleted'));
      return;
    }

    const ref = doc(db, 'games', String(id));
    setMutating(true);
    try {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('Game not found');

        const data = snap.data() as FirestoreGame;

        // Server-side guard (authoritative)
        if (data.started === true) throw new Error('started');
        if (data.status === 'completed') throw new Error('completed');

        const max = (data.maxPlayers ?? 4) as number;

        const players: PlayerInfo[] = Array.isArray(data.players) ? [...data.players] : [];
        const reserves: PlayerInfo[] = Array.isArray(data.reserves) ? [...data.reserves] : [];

        const withoutMe = (arr: PlayerInfo[]) => arr.filter((p) => p.uid !== me.uid);
        const isInPlayers = players.some((p) => p.uid === me.uid);
        const isInRes = reserves.some((p) => p.uid === me.uid);

        if (isInPlayers || isInRes) {
          // LEAVE
          let nextPlayers = withoutMe(players);
          let nextReserves = withoutMe(reserves);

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
          const mine: PlayerInfo = { uid: me.uid, name: me.name, elo: me.elo };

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
  };

  // Share
  const handleShareWhatsApp = async () => {
    if (!game) return;
    const levelLabelLocal = game?.level ? t(`level_${game.level}` as any) : '';
    const title = levelLabelLocal ? `${levelLabelLocal} ${t('padelGame')}` : t('padelGame');

    const max = maxPlayers;
    const players = game.players ?? [];
    const count = players.length;
    const free = Math.max(0, max - count);

    const playerLines: string[] = players.map((p) => `• ${p.name}`);
    for (let i = 0; i < free; i++) playerLines.push('• ... free spot');
    const playersList = playerLines.join('\n') || '—';

    const text =
`🎾 ${title}
📍 ${game.club ?? '-'} – ${game.location ?? '-'}
🗓️ ${dateLabel}
🕒 ${startStr}${endStr !== '--:--' ? ` - ${endStr}` : ''}
👥 ${t('playersCount', { count, max })}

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
  };

  // Start flow
  const onStartPress = () => setAssignModalVisible(true);

  const handleAssignTeams = async (team1: PlayerInfo[], team2: PlayerInfo[]) => {
    if (!id) return;
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'games', String(id));
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('notfound');
        const data = snap.data() as FirestoreGame;

        if (data.status === 'completed') throw new Error('completed');
        const playersLen = Array.isArray(data.players) ? data.players.length : 0;
        if (playersLen !== 4) throw new Error('not4');

        tx.update(ref, {
          started: true,
          status: 'in_progress',
          teams: { team1, team2 },
          updatedAt: serverTimestamp(),
        });
      });
      setGame((g) => (g ? { ...g, started: true, status: 'in_progress', teams: { team1, team2 } } : g));
    } catch (e: any) {
      console.error(e);
      toast(t('startFailed') ?? 'Failed to start');
    } finally {
      setAssignModalVisible(false);
    }
  };

  // Save scores flow
  const handleSaveScore = async (score: GameScore) => {
    if (!id || !game) return;
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'games', String(id));
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('notfound');
        const data = snap.data() as FirestoreGame;
        if (data.status === 'completed') return; // already done
        if (!data.teams) throw new Error('noteams');

        tx.update(ref, {
          score,
          status: 'completed',
          updatedAt: serverTimestamp(),
        });
      });

      // Elo updates after we have local teams
      if (game.teams) {
        await applyEloUpdate(game.teams.team1, game.teams.team2, score);
      }

      setGame((g) => (g ? { ...g, score, status: 'completed' } : g));
      toast(t('scoreSaved'));
    } catch (e: any) {
      console.error(e);
      toast(t('actionFailed'));
    } finally {
      setScoreModalVisible(false);
    }
  };

  if (loading) {
    return (
      <Screen includeTopInset>
        <View style={{ paddingVertical: 24, alignItems: 'center' }}>
          <ActivityIndicator color={colors.primary} />
        </View>
      </Screen>
    );
  }

  if (err) return <Text style={{ color: '#e53935', margin: 16 }}>{err}</Text>;
  if (!game) return <Text style={{ color: colors.text, margin: 16 }}>Not found.</Text>;

  return (
    <Screen includeTopInset>
      {/* Simple header row with back */}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
        <Pressable onPress={() => router.back()} style={{ padding: 8, marginRight: 8 }}>
          <Text style={{ color: colors.primary, fontSize: 16 }}>←</Text>
        </Pressable>
        <Text style={{ fontSize: 20, fontWeight: '700', color: colors.text }}>
          {titleText}
        </Text>
      </View>

      {/* Pre-start content (also shows while in_progress/completed until you add an in-game panel) */}
      <PreGamePanel
        colors={colors}
        club={game.club}
        location={game.location}
        dateLabel={dateLabel}
        startStr={startStr}
        endStr={endStr}
        notes={game.notes}
        players={game.players ?? []}
        reserves={game.reserves ?? []}
        maxPlayers={maxPlayers}
        playersCount={playersCount}
        placeholderSpots={placeholderSpots}
        playersCountLabel={t('playersCount', { count: playersCount, max: maxPlayers })}
        playersLabel={t('playersLabel')}
        reservesLabel={t('reservesLabel')}
        shareLabel={t('shareOnWhatsApp')}
        joinLeaveLabel={
          user && me
            ? (mutating ? t('working') : (isJoined || isReserve ? t('leaveGame') : t('joinGame')))
            : undefined
        }
        onJoinLeave={user && me ? handleJoinLeave : undefined}
        onShare={handleShareWhatsApp}
        joinLeaveDisabled={mutating || blockedByState}
        // Start button visible only when allowed
        startLabel={canStart ? t('startMatch') : undefined}
        onStart={canStart ? onStartPress : undefined}
      />

      {/* In-progress: show "Enter scores" */}
      {canEnterScores && (
        <Pressable
          onPress={() => setScoreModalVisible(true)}
          style={[styles.button, { backgroundColor: colors.primary, marginHorizontal: 16 }]}
        >
          <Text style={styles.buttonText}>{t('enterScores')}</Text>
        </Pressable>
      )}

      {/* Modals */}
      <AssignTeamsModal
        visible={assignModalVisible}
        onClose={() => setAssignModalVisible(false)}
        players={game.players ?? []}
        onConfirm={handleAssignTeams}
      />

      <ScoreUpdateModal
        visible={scoreModalVisible}
        onClose={() => setScoreModalVisible(false)}
        team1={game.teams?.team1 ?? []}
        team2={game.teams?.team2 ?? []}
        onConfirm={(val) => handleSaveScore(val)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionLabel: { fontSize: 16, fontWeight: '600' },
  item: { fontSize: 15, marginLeft: 8, marginBottom: 2 },
  button: { marginTop: 12, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  buttonText: { color: '#ffffff', fontWeight: '700' },
});
