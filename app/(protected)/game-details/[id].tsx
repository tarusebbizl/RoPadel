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
  Platform,
  ToastAndroid,
  ScrollView,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { format } from 'date-fns';
import { ro, enUS } from 'date-fns/locale';

import { db } from '@/src/firebase/config';
import { useTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/context/AuthContext';
import { useI18n, useT } from '@/src/context/I18nContext';
import Screen from '@/src/components/Screen';

import type { Game, FirestoreGame, PlayerInfo, Player } from '@/src/types';

// 🔁 shared UI + modules
import TeamTile from '@/src/modules/game/TeamTile';
import { ScoresCard, type OneSet as SetOne, type SetScores } from '@/src/modules/game/ScoreInputs';
import { PlayersChips } from '@/src/modules/game/players';
import { makeWhatsAppGameText } from '@/src/modules/game/shareText';
import { toDate, combineDateAndTime } from '@/src/utils/datetime';
import { useScreenStyles } from '@/src/ui/screenStyles';
import { applyEloForGame } from '@/src/utils/applyEloUpdate';
import GameHeader from '@/src/components/game/GameHeader';
import JoinControl from '@/src/components/common/JoinControl';


// ---- local helpers ----
const toast = (msg: string) => {
  if (Platform.OS === 'android') ToastAndroid.show(msg, ToastAndroid.SHORT);
  else Alert.alert('', msg);
};

const winnerFromSets = (sets: { team1: number; team2: number }[]) => {
  let a = 0, b = 0;
  for (const s of sets) {
    if (s.team1 > s.team2) a++; else if (s.team2 > s.team1) b++;
  }
  if (a === b) return null;
  return a > b ? 'team1' : 'team2';
};

const emptySet: SetOne = { team1: '', team2: '' };

export default function GameDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { lang } = useI18n();
  const t = useT();
  const styles = useScreenStyles();
  const dfnsLocale = lang === 'ro' ? ro : enUS;

  const [game, setGame] = useState<Game | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [mutating, setMutating] = useState(false);

  const currentUid = user?.uid ?? null;
  const [selectedUid, setSelectedUid] = useState<string | null>(null);

  // Local scores state (3 sets max)
  const [scores, setScores] = useState<SetScores>([emptySet, emptySet, emptySet]);
  const [savingScores, setSavingScores] = useState(false);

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
      setGame({ id: snap.id, ...data, players, reserves } as Game);

      // hydrate local scores
      const raw: any[] = Array.isArray((data as any)?.scores) ? (data as any).scores : [];
      const safe: SetScores = [0, 1, 2].map((i) => ({
        team1: typeof raw[i]?.team1 === 'number' ? raw[i].team1 : '',
        team2: typeof raw[i]?.team2 === 'number' ? raw[i].team2 : '',
      }));
      setScores(safe);
    } catch (e: any) {
      setErr(e?.message ?? 'Failed to load game.');
      setGame(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadGame();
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
    : game?.date ?? '';

  const startStr = startDateObj ? format(startDateObj, 'HH:mm') : '--:--';
  const endStr = endDateObj ? format(endDateObj, 'HH:mm') : '--:--';

  const players = game?.players ?? [];
  const reserves = game?.reserves ?? [];
  const playersCount = players.length;
  const spotsLeft = Math.max(0, maxPlayers - playersCount);
  const isJoined =
    !!players.some((p) => p.uid === currentUid) || !!reserves.some((p) => p.uid === currentUid);

  // Teams
  const t1 = useMemo(
    () => (Array.isArray(game?.teams?.team1) ? game!.teams!.team1 : []),
    [game?.teams?.team1]
  );
  const t2 = useMemo(
    () => (Array.isArray(game?.teams?.team2) ? game!.teams!.team2 : []),
    [game?.teams?.team2]
  );

  const isFinalFour = useMemo(() => {
    if (!game || players.length !== 4 || !currentUid) return false;
    return players.some((p) => p.uid === currentUid);
  }, [game, players.length, currentUid]);

  const isOnATeam = useMemo(() => {
    if (!currentUid) return false;
    const uids1 = t1.map(p => p.uid);
    const uids2 = t2.map(p => p.uid);
    return uids1.includes(currentUid) || uids2.includes(currentUid);
  }, [currentUid, t1, t2]);

  const teamsAre2x2 = t1.length === 2 && t2.length === 2;

  // --------- Minimal fetch for current player only when needed ---------
  const fetchMeIfNeeded = useCallback(async (): Promise<Player | null> => {
    if (!currentUid) return null;
    const present =
      players.find((p) => p.uid === currentUid) || reserves.find((p) => p.uid === currentUid);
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

    setMutating(true);
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'games', String(id));
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('Game not found');

        const data = snap.data() as FirestoreGame;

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
      else toast(t('actionFailed'));
    } finally {
      setMutating(false);
    }
  }, [currentUid, fetchMeIfNeeded, id, t]);

  const handleShareWhatsApp = useCallback(async () => {
    if (!game) return;

    const levelLabel = game?.level ? t(`level_${game.level}` as any) : '';
    const title = levelLabel ? `${levelLabel} ${t('padelGame')}` : t('padelGame');

    const text = makeWhatsAppGameText({
      title,
      club: game.club,
      location: game.location,
      startStr,
      endStr,
      dateLabel,
      players,
      playersCount,
      maxPlayers,
      t,
    });

    try {
      const canWA = await Linking.canOpenURL('whatsapp://send?text=hello');
      if (canWA) await Linking.openURL(`whatsapp://send?text=${encodeURIComponent(text)}`);
      else await Share.share({ message: text });
    } catch (err) {
      console.error('Share failed:', err);
      Alert.alert('Share failed', 'Could not open WhatsApp.');
    }
  }, [game, t, dateLabel, startStr, endStr, players, playersCount, maxPlayers]);

  // SAVE SCORES (save + Elo)
  const handleSaveScores = useCallback(async () => {
    if (!id) return;

    // sanitize sets
    const clean = scores
      .map(s => ({
        team1: typeof s.team1 === 'number' ? s.team1 : Number.isFinite(Number(s.team1)) ? Number(s.team1) : undefined,
        team2: typeof s.team2 === 'number' ? s.team2 : Number.isFinite(Number(s.team2)) ? Number(s.team2) : undefined,
      }))
      .filter(s => typeof s.team1 === 'number' && typeof s.team2 === 'number') as { team1: number; team2: number }[];

    const winnerLocal = winnerFromSets(clean);
    if (!winnerLocal) {
      toast(t('enterValidScores') || 'Please enter valid scores to determine a winner.');
      return;
    }

    setSavingScores(true);
    try {
      // Save scores + winner immediately
      await updateDoc(doc(db, 'games', String(id)), {
        scores: clean,
        winnerTeam: winnerLocal,
        updatedAt: serverTimestamp(),
      });
      setGame(g => (g ? ({ ...g, scores: clean, winnerTeam: winnerLocal } as any) : g));
      toast(t('scoreSaved'));

      // Apply Elo (idempotent inside)
      await applyEloForGame(String(id));

      // Optimistically set eloApplied true so UI hides editor immediately
      setGame(g => (g ? ({ ...g, eloApplied: true } as any) : g));

      toast(t('eloUpdated') || 'Elo updated for all players.');
    } catch (e: any) {
      console.error('save/apply elo failed', e);
      const msg = String(e?.message || '');
      if (msg.includes('already_applied')) {
        setGame(g => (g ? ({ ...g, eloApplied: true } as any) : g));
        toast(t('scoresAlreadyApplied') || 'Scores already applied—no changes.');
      } else if (msg.includes('permission-denied')) {
        toast(t('permissionDenied'));
      } else {
        toast(t('actionFailed'));
      }
    } finally {
      setSavingScores(false);
    }
  }, [id, scores, t]);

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

  const titleText =
    game?.level ? `${t(`level_${game.level}` as any)} ${t('padelGame')}` : t('friendlyGameDefaultName');

  const primaryLabel = mutating
    ? t('working')
    : isJoined
      ? t('leaveGame')
      : t('joinGame');

  // Friendly team labels for the ScoresCard header
  const team1Label =
    (players.find((p) => p.uid === t1[0]?.uid)?.name || '-') +
    ' & ' +
    (players.find((p) => p.uid === t1[1]?.uid)?.name || '-');

  const team2Label =
    (players.find((p) => p.uid === t2[0]?.uid)?.name || '-') +
    ' & ' +
    (players.find((p) => p.uid === t2[1]?.uid)?.name || '-');

  const cleanForCheck = scores
    .map(s => ({ team1: Number(s.team1), team2: Number(s.team2) }))
    .filter(s => Number.isFinite(s.team1) && Number.isFinite(s.team2)) as { team1: number; team2: number }[];
  const canEnd = !!winnerFromSets(cleanForCheck);

  // Footer actions should be hidden once teams are set (2x2) OR after Elo applied
  const hideFooterActions = teamsAre2x2 || !!game?.eloApplied;

  // Show score editor ONLY to members of the two teams, only when 2x2 teams exist, and ONLY while Elo not yet applied
  const showScoreEditor = isOnATeam && teamsAre2x2 && !game?.eloApplied;

  return (
    <Screen includeTopInset>
      {/* Header */}
      <GameHeader
        titleText={titleText}
        colors={{ primary: colors.primary, text: colors.text }}
        isLive={false}
        minsToStart={null}
        startMs={startDateObj ? startDateObj.getTime() : Date.now()}
        onBack={() => router.back()}
        startsInLabel={(m) =>
          t('startsInXMin', { m }) ||
          (m === 0 ? (t('startingSoon') as string) || 'Starting soon' : `Starts in ${m} min`)
        }
        liveLabel={(t('live') as string) || 'LIVE'}
        onRightAction={handleShareWhatsApp} // ⬅️ share icon in header
      />


      <ScrollView contentContainerStyle={{ paddingBottom: 140 }}>
        {/* Hero + participants */}
        <View style={styles.card}>
          {!!game.club && (
            <Text style={{ color: colors.text }}>
              📍 {game.club} {game.location ? `– ${game.location}` : ''}
            </Text>
          )}

          <Text style={{ color: colors.text }}>
            🕒 {startStr}
            {endStr !== '--:--' ? `–${endStr}` : ''}, {dateLabel}
          </Text>

          <Text style={{ color: colors.text, marginTop: 4 }}>
            👥 {t('playersCount', { count: playersCount, max: maxPlayers })}
          </Text>

          {/* chips */}
          <View style={{ marginTop: 8 }}>
            <PlayersChips
              players={players}
              selectedUid={selectedUid}
              onToggle={(uid) => setSelectedUid((s) => (s === uid ? null : uid))}
            />
            {/* ghost slots for free places */}
            {spotsLeft > 0 && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 }}>
                {Array.from({ length: spotsLeft }).map((_, i) => (
                  <View
                    key={`ghost-${i}`}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      borderWidth: 1,
                      borderColor: colors.border,
                      backgroundColor: colors.surface,
                      paddingVertical: 6,
                      paddingHorizontal: 10,
                      borderRadius: 999,
                      opacity: 0.6,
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
                      }}
                    >
                      <Text style={{ fontWeight: '700', color: '#94a3b8' }}>+</Text>
                    </View>
                    <Text style={{ opacity: 0.6, color: colors.text }}>… free spot</Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          {!!game.notes && <Text style={{ color: colors.text, marginTop: 10 }}>📝 {game.notes}</Text>}
        </View>

        {/* Teams (participants can assign until they lock 2x2) */}
        {isFinalFour && players.length === 4 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('assignTeams')}</Text>
            <Text style={[styles.hintText]}>Tap a player, then tap a team slot.</Text>

            <View style={styles.teamRow}>
              <TeamTile
                teamKey="team1"
                players={t1 as any}
                allPlayers={players as any}
                currentUid={currentUid}
                targetUid={selectedUid}
                gameId={String(id)}
                isFinalFour={isFinalFour}
                highlightColor="#10B981"
                label={t('team1')}
                otherTeam={t2 as any}
                setGame={setGame}
              />
              <TeamTile
                teamKey="team2"
                players={t2 as any}
                allPlayers={players as any}
                currentUid={currentUid}
                targetUid={selectedUid}
                gameId={String(id)}
                isFinalFour={isFinalFour}
                highlightColor="#3B82F6"
                label={t('team2')}
                otherTeam={t1 as any}
                setGame={setGame}
              />
            </View>
          </View>
        )}

        {/* Scores (ONLY visible to the 4 players on the teams; hidden for reserves/others) */}
        {showScoreEditor && (
          <ScoresCard
            t={t}
            title={undefined}
            team1Label={team1Label}
            team2Label={team2Label}
            scores={scores}
            setScores={setScores}
            onSave={handleSaveScores}
            onEnd={handleSaveScores} // End Match behaves the same; after Elo → hidden
            saving={savingScores}
            canEnd={canEnd}
          />
        )}

        {/* If Elo was applied, you might show a read-only summary (optional). */}
        {/* {!!game?.eloApplied && (
          <View style={[styles.card, { marginTop: 12 }]}>
            <Text style={{ color: colors.text }}>
              ✅ {t('eloUpdated') || 'Elo updated. Match closed.'}
            </Text>
          </View>
        )}
         */}
        {/* Read-only result after Elo is applied */}
        {!!game?.eloApplied && (
          <View style={[styles.card, { marginTop: 12 }]}>
            {/* Final sets (read-only) */}
            <Text style={{ color: colors.text, fontWeight: '600', marginBottom: 6 }}>
              {t('finalScore')}
            </Text>
            {(Array.isArray((game as any)?.scores) ? (game as any).scores : [])
              .slice(0, 3)
              .map((s: any, i: number) => (
                <Text
                  key={`final-set-${i}`}
                  style={{ color: colors.text, opacity: 0.9, marginBottom: 2 }}
                >
                  {t('setLabel', { index: i + 1 })}: {typeof s?.team1 === 'number' ? s.team1 : '-'} : {typeof s?.team2 === 'number' ? s.team2 : '-'}
                </Text>
              ))}

            {/* Status message */}
            <Text style={{ color: colors.text, marginTop: 6 }}>
              ✅ {t('eloUpdated')}
            </Text>
          </View>
        )}

        {/* Reserves */}
        {reserves.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{t('reservesLabel')}</Text>
            <PlayersChips players={reserves as any} />
          </View>
        )}
      </ScrollView>

      {/* Sticky footer — hidden after teams are set OR after Elo is applied */}
      {/* Sticky footer — hidden after teams are set OR after Elo is applied */}
      {!hideFooterActions && (
        <View style={styles.footer}>
          {user && (
            <JoinControl
              isJoined={isJoined}
              pending={mutating}
              onJoin={handleJoinLeave}     // same handler toggles via transaction
              onLeave={handleJoinLeave}    // same handler here too
              // Free join => omit costCredits
              capacity={maxPlayers}
              playersCount={playersCount}
              allowJoinWhenFull={false}
            />
          )}
        </View>
      )}

    </Screen>
  );
}
