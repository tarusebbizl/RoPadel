// app/(protected)/game-details/[id].tsx
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ActivityIndicator, Pressable, Alert, Share, Linking, StyleSheet, Platform, ToastAndroid } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { doc, getDoc, runTransaction, serverTimestamp, updateDoc } from 'firebase/firestore';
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

  const currentUid = user?.uid;

  // NEW: who we're assigning to teams (can be any of the final four)
  const [selectedUid, setSelectedUid] = useState<string | null>(currentUid ?? null);
  useEffect(() => {
    // keep selection valid: prefer current user if among players, else first player
    const ps = game?.players ?? [];
    const uids = ps.map(p => p.uid);
    if (!uids.length) return;
    if (!selectedUid || !uids.includes(selectedUid)) {
      const fallback = currentUid && uids.includes(currentUid) ? currentUid : uids[0];
      setSelectedUid(fallback);
    }
  }, [game?.players, currentUid, selectedUid]);

  // Derived flags
  const isJoined = !!game?.players?.some((p) => p.uid === currentUid);
  const isReserve = !!game?.reserves?.some((p) => p.uid === currentUid);
  const blockedByState = !!(game?.started || game?.status === 'completed');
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
    ? format(startDateObj, 'EEEE, d MMM yyyy', { locale: dfnsLocale })
    : (game?.date ?? '');

  const startStr = startDateObj ? format(startDateObj, 'HH:mm') : '--:--';
  const endStr = endDateObj ? format(endDateObj, 'HH:mm') : '--:--';
  const playersCount = game?.players?.length ?? 0;
  const spotsLeft = Math.max(0, maxPlayers - playersCount);
  const placeholderSpots = spotsLeft > 0 ? Array.from({ length: spotsLeft }, () => '... free spot') : [];

  // ---------- JOIN / LEAVE ----------
  const handleJoinLeave = async () => {
    if (!id || !me) return;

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

  // ---------- TEAM ASSIGN (pre-start) ----------
  const isFinalFour = useMemo(() => {
    const ps = game?.players ?? [];
    if (!game || ps.length !== 4 || !currentUid) return false;
    return ps.some((p) => p.uid === currentUid);
  }, [game?.players, currentUid]);

  const t1 = useMemo(
    () => (Array.isArray(game?.teams?.team1) ? game.teams!.team1 : []),
    [game?.teams?.team1]
  );

  const t2 = useMemo(
    () => (Array.isArray(game?.teams?.team2) ? game.teams!.team2 : []),
    [game?.teams?.team2]
  );

  const canStart = useMemo(
    () => isFinalFour && !blockedByState && t1.length === 2 && t2.length === 2,
    [isFinalFour, blockedByState, t1.length, t2.length]
  );

  const handleStartMatch = async () => {
    if (!id) return;
    if (!canStart) {
      toast(t('selectTeamsFirst') || 'Please set 2 players in each team.');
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
  };

  // ---------- SHARE ----------
  const handleShareWhatsApp = async () => {
    if (!game) return;
    const levelLabel = game?.level ? t(`level_${game.level}` as any) : '';
    const title = levelLabel ? `${levelLabel} ${t('padelGame')}` : t('padelGame');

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
        <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
          {titleText}
        </Text>
      </View>

      <View
        style={{
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: 12,
          padding: 16,
          gap: 8,
        }}
      >
        {!!game.club && (
          <Text style={{ color: colors.text }}>
            📍 {game.club} {game.location ? `– ${game.location}` : ''}
          </Text>
        )}
        {!!dateLabel && <Text style={{ color: colors.text }}>🗓️ {dateLabel}</Text>}
        <Text style={{ color: colors.text }}>
          🕒 {startStr}{endStr !== '--:--' ? ` - ${endStr}` : ''}
        </Text>
        <Text style={{ color: colors.text }}>
          {t('playersCount', { count: playersCount, max: maxPlayers })}
        </Text>
        {!!game.notes && <Text style={{ color: colors.text }}>📝 {game.notes}</Text>}

        {/* Players list (kept for visibility) */}
        <Text style={[styles.sectionLabel, { color: colors.text, marginTop: 12 }]}>
          {t('playersLabel')}:
        </Text>
        {(game.players ?? []).map((p) => (
          <Text key={p.uid} style={[styles.item, { color: colors.text }]}>
            • {p.name} {typeof p.elo !== 'undefined' ? `(ELO: ${p.elo})` : ''}
          </Text>
        ))}
        {placeholderSpots.map((s, i) => (
          <Text key={`spot-${i}`} style={[styles.item, { color: colors.text, opacity: 0.6 }]}>• {s}</Text>
        ))}

        {isFinalFour && !blockedByState && (
          <View style={{ marginTop: 14 }}>
            <Text style={[styles.sectionLabel, { color: colors.text, marginBottom: 8 }]}>
              {t('assignTeams') || 'Assign teams'}
            </Text>

            {/* Player selector */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
              {(game.players ?? []).map((p) => {
                const active = selectedUid === p.uid;
                return (
                  <Pressable
                    key={p.uid}
                    onPress={() => setSelectedUid(p.uid)}
                    style={{
                      paddingVertical: 6,
                      paddingHorizontal: 10,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: active ? colors.primary : colors.border,
                      backgroundColor: active ? colors.primary : 'transparent',
                      marginRight: 6,
                      marginBottom: 6,
                    }}
                  >
                    <Text style={{ color: active ? '#fff' : colors.text, fontWeight: '600' }}>
                      {p.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={{ color: colors.text, opacity: 0.6, marginBottom: 8, fontSize: 12 }}>
              Select a player, then tap a team.
            </Text>

            {/* Tile layout */}
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <TeamTile
                teamKey="team1"
                players={t1}
                allPlayers={game.players || []}
                currentUid={currentUid ?? null}
                targetUid={selectedUid ?? null}
                gameId={String(id)}
                isFinalFour={isFinalFour}
                colors={colors}
                highlightColor="#10B981"
                label="Team 1"
                otherTeam={t2}
                setGame={setGame}
              />
              <TeamTile
                teamKey="team2"
                players={t2}
                allPlayers={game.players || []}
                currentUid={currentUid ?? null}
                targetUid={selectedUid ?? null}
                gameId={String(id)}
                isFinalFour={isFinalFour}
                colors={colors}
                highlightColor="#3B82F6"
                label="Team 2"
                otherTeam={t1}
                setGame={setGame}
              />
            </View>

            {/* Start match */}
            <Pressable
              onPress={handleStartMatch}
              disabled={!canStart}
              style={[
                styles.button,
                { backgroundColor: !canStart ? colors.border : colors.primary, marginTop: 10 }
              ]}
            >
              <Text style={styles.buttonText}>
                {canStart ? (t('startMatch') || 'Start match') : (t('selectTeamsFirst') || 'Select 2 players per team')}
              </Text>
            </Pressable>
          </View>
        )}

        {/* Reserves */}
        {(game.reserves?.length ?? 0) > 0 && (
          <>
            <Text style={[styles.sectionLabel, { color: colors.text, marginTop: 12 }]}>
              {t('reservesLabel')}:
            </Text>
            {(game.reserves ?? []).map((r) => (
              <Text key={r.uid} style={[styles.item, { color: colors.text }]}>
                • {r.name} {typeof r.elo !== 'undefined' ? `(ELO: ${r.elo})` : ''}
              </Text>
            ))}
          </>
        )}

        {/* Actions: join/leave & share */}
        {user && me && (
          <Pressable
            onPress={handleJoinLeave}
            disabled={mutating || blockedByState}
            style={[
              styles.button,
              { backgroundColor: mutating || blockedByState ? colors.border : colors.primary, opacity: mutating ? 0.7 : 1 },
            ]}
          >
            <Text style={styles.buttonText}>
              {mutating ? t('working') : (isJoined || isReserve ? t('leaveGame') : t('joinGame'))}
            </Text>
          </Pressable>
        )}

        {user && (
          <Pressable onPress={handleShareWhatsApp} style={[styles.button, { backgroundColor: colors.primary }]}>
            <Text style={styles.buttonText}>{t('shareOnWhatsApp')}</Text>
          </Pressable>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  item: {
    fontSize: 15,
    marginLeft: 8,
    marginBottom: 2,
  },
  button: {
    marginTop: 12,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  buttonText: {
    color: '#ffffff',
    fontWeight: '700',
  },
});
