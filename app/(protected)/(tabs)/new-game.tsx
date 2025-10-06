// app/(protected)/(tabs)/new-game.tsx
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Platform, Pressable, Text, View } from 'react-native';
import Screen from '@/src/components/Screen';
import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
import { useI18n, useT } from '@/src/context/I18nContext';
import { db } from '@/src/firebase/config';
import { addDoc, collection, doc, getDoc, Timestamp, serverTimestamp } from 'firebase/firestore';
import type { Player } from '@/src/types/player';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

type DurationVal = '1h' | '1.5h' | '2h';
type LevelVal = 'beginner' | 'intermediate' | 'advanced';

const DURATION_VALUES: DurationVal[] = ['1h', '1.5h', '2h'];
const LEVEL_VALUES: LevelVal[] = ['beginner', 'intermediate', 'advanced'];

function generateGameName(level: LevelVal) {
  // Keep name simple; UI elsewhere shows details
  const map: Record<LevelVal, string> = {
    beginner: 'Beginner',
    intermediate: 'Intermediate',
    advanced: 'Advanced',
  };
  const cap = map[level] ?? 'Padel';
  return `${cap} Padel Game`;
}

function roundTo30(date: Date) {
  const d = new Date(date);
  const m = d.getMinutes();
  const snapped = m < 15 ? 0 : m < 45 ? 30 : 0;
  if (snapped === 0 && m >= 45) d.setHours(d.getHours() + 1);
  d.setMinutes(snapped, 0, 0);
  return d;
}

export const options = {
  headerShown: true,
  // We keep Tabs header title (app name). If you prefer a per-screen title:
  // title: 'New Game',
};

export default function NewGameScreen() {
  const t = useT();
  const { lang } = useI18n();
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { user } = useAuth();

  // preferred clubs → locations + clubs
  const [player, setPlayer] = useState<Player | null>(null);
  const [locations, setLocations] = useState<string[]>([]);
  const [clubs, setClubs] = useState<string[]>([]);
  const [selectedLocation, setSelectedLocation] = useState('');
  const [selectedClub, setSelectedClub] = useState('');

  // Local "today" in device timezone
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  // date/time pickers
  const [date, setDate] = useState<Date>(today);
  const [time, setTime] = useState<Date>(roundTo30(new Date()));
  const [showDate, setShowDate] = useState(false);
  const [showTime, setShowTime] = useState(false);

  // other fields
  const [duration, setDuration] = useState<DurationVal>('1.5h');
  const [level, setLevel] = useState<LevelVal>('intermediate');
  const [loading, setLoading] = useState(false);

  // Load player → preferredClubs
  useEffect(() => {
    (async () => {
      if (!user) return;
      const snap = await getDoc(doc(db, 'players', user.uid));
      if (snap.exists()) {
        const p = snap.data() as Player;
        setPlayer(p);
        const prefs = p.preferredClubs ?? {};
        const locs = Object.keys(prefs);
        setLocations(locs);
        if (!selectedLocation && locs.length > 0) setSelectedLocation(locs[0]);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Update clubs when location changes (defensive: ensure array)
  useEffect(() => {
    const raw = selectedLocation && player?.preferredClubs?.[selectedLocation];
    const list = Array.isArray(raw) ? raw : [];
    setClubs(list);
    setSelectedClub(list.length ? list[0] : '');
  }, [selectedLocation, player]);

  // Build local start Date from date + time (device timezone)
  const startLocal = useMemo(
    () =>
      new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate(),
        time.getHours(),
        time.getMinutes(),
        0,
        0
      ),
    [date, time]
  );

  // Prevent scheduling in the past
  const isPast = useMemo(() => startLocal.getTime() < Date.now(), [startLocal]);

  // Form validity
  const isFormValid = useMemo(() => {
    return Boolean(user?.uid && selectedLocation && selectedClub && date && time) && !isPast;
  }, [user?.uid, selectedLocation, selectedClub, date, time, isPast]);

  const onCreate = async () => {
    if (!isFormValid) {
      Alert.alert(
        t('incompleteForm'),
        isPast ? t('pastTimeError') : undefined
      );
      return;
    }
    try {
      setLoading(true);

      const durationMinutes =
        duration === '1h' ? 60 : duration === '1.5h' ? 90 : 120;
      const end = new Date(startLocal.getTime() + durationMinutes * 60_000);

      await addDoc(collection(db, 'games'), {
        createdBy: user!.uid, // ✅ required by rules

        // location meta
        location: selectedLocation,
        club: selectedClub,
        level,
        name: generateGameName(level),
        visibility: 'public', // ✅ optional default

        // canonical timestamps
        startAt: Timestamp.fromDate(startLocal),
        endAt: Timestamp.fromDate(end),
        durationMinutes,

        // string mirrors (UI-friendly)
        date: `${startLocal.getFullYear()}-${String(startLocal.getMonth() + 1).padStart(2, '0')}-${String(startLocal.getDate()).padStart(2, '0')}`,
        startTime: `${String(startLocal.getHours()).padStart(2, '0')}:${String(startLocal.getMinutes()).padStart(2, '0')}`,
        endTime: `${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`,

        // ✅ critical initial shape (keeps join/leave rules happy)
        players: [],
        reserves: [],
        maxPlayers: 4,
        status: 'open',
        started: false,

        // audit
        // createdAt: Timestamp.now(),
        // updatedAt: Timestamp.now(), // ✅ add this
        // audit (server-side time)
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),

        teams: { team1: [], team2: [] },  // optional but nice
        scores: [],                       // optional; your readers already guard, but this helps
        winnerTeam: null,                 // explicit initial
        eloApplied: false,                // explicit initial
      });

      Alert.alert(t('gameCreated'), undefined, [
        { text: 'OK', onPress: () => router.replace('/(protected)/(tabs)') },
      ]);
    } catch (e: any) {
      console.error(e);
      Alert.alert('Error', e?.message ?? 'Failed to create game');
    } finally {
      setLoading(false);
    }
  };

  // UI atoms
  const Label = ({ children }: { children: React.ReactNode }) => (
    <Text style={{ color: colors.text, marginTop: 12, marginBottom: 6, fontWeight: '600' }}>
      {children}
    </Text>
  );

  const Chip = ({
    text,
    active,
    onPress,
  }: {
    text: string;
    active: boolean;
    onPress: () => void;
  }) => (
    <Pressable
      onPress={onPress}
      style={{
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: active ? colors.primary : colors.border,
        backgroundColor: active ? colors.primary : 'transparent',
        marginRight: 8,
        marginBottom: 8,
      }}
    >
      <Text style={{ color: active ? '#fff' : colors.text, fontWeight: active ? '700' : '500' }}>
        {text}
      </Text>
    </Pressable>
  );

  // Localized date/time labels (ro-RO when lang === 'ro')
  const dateLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(lang === 'ro' ? 'ro-RO' : 'en-GB', {
        year: 'numeric',
        month: 'long',
        day: '2-digit',
      }).format(date),
    [date, lang]
  );

  const timeLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(lang === 'ro' ? 'ro-RO' : 'en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(time),
    [time, lang]
  );

  // Localized labels for chips
  const durationLabel = (v: DurationVal) =>
    v === '1h' ? t('duration_1h') : v === '1.5h' ? t('duration_1_5h') : t('duration_2h');
  const levelLabel = (v: LevelVal) =>
    v === 'beginner' ? t('level_beginner') : v === 'intermediate' ? t('level_intermediate') : t('level_advanced');

  return (
    <Screen>
      <Text style={{ color: colors.text, fontSize: 20, fontWeight: '800', marginBottom: 8 }}>
        {t('createGame')}
      </Text>

      {/* Location */}
      <Label>{t('location')}</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {locations.length === 0 && (
          <Text style={{ color: colors.text, opacity: 0.6 }}>{t('noLocationsConfigured')}</Text>
        )}
        {locations.map((loc) => (
          <Chip
            key={loc}
            text={loc}
            active={selectedLocation === loc}
            onPress={() => setSelectedLocation(loc)}
          />
        ))}
      </View>

      {/* Club */}
      <Label>{t('club')}</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {clubs.length === 0 && (
          <Text style={{ color: colors.text, opacity: 0.6 }}>
            {selectedLocation ? t('noClubsHere') : t('selectLocationFirst')}
          </Text>
        )}
        {clubs.map((c) => (
          <Chip key={c} text={c} active={selectedClub === c} onPress={() => setSelectedClub(c)} />
        ))}
      </View>

      {/* Date */}
      <Label>{t('date')}</Label>
      <Pressable
        onPress={() => setShowDate(true)}
        style={{
          padding: 12,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: isDark ? '#0B0B0E' : '#fff',
          marginBottom: 4,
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
          minimumDate={today}
          themeVariant={isDark ? 'dark' : 'light'}
          {...(Platform.OS === 'ios' ? { textColor: isDark ? '#FFFFFF' : '#000000' } : {})}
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

      {/* Time */}
      <Label>{t('time')}</Label>
      <Pressable
        onPress={() => setShowTime(true)}
        style={{
          padding: 12,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: isDark ? '#0B0B0E' : '#fff',
          marginBottom: 4,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Text style={{ color: colors.text }}>{timeLabel}</Text>
        <Ionicons name="time-outline" size={18} color={colors.text} />
      </Pressable>
      {showTime && (
        <DateTimePicker
          value={time}
          mode="time"
          display={Platform.OS === 'ios' ? 'spinner' : 'clock'}
          is24Hour
          minuteInterval={30 as any}
          themeVariant={isDark ? 'dark' : 'light'}
          {...(Platform.OS === 'ios' ? { textColor: isDark ? '#FFFFFF' : '#000000' } : {})}
          onChange={(_, d) => {
            setShowTime(false);
            if (d) setTime(roundTo30(d));
          }}
        />
      )}

      {isPast && (
        <Text style={{ color: '#EF4444', marginTop: 6 }}>
          {t('pastTimeError')}
        </Text>
      )}

      {/* Duration */}
      <Label>{t('duration')}</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {DURATION_VALUES.map((v) => (
          <Chip
            key={v}
            text={durationLabel(v)}
            active={duration === v}
            onPress={() => setDuration(v)}
          />
        ))}
      </View>

      {/* Level */}
      <Label>{t('level')}</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {LEVEL_VALUES.map((v) => (
          <Chip
            key={v}
            text={levelLabel(v)}
            active={level === v}
            onPress={() => setLevel(v)}
          />
        ))}
      </View>

      <Pressable
        onPress={onCreate}
        disabled={!isFormValid || loading}
        style={{
          alignSelf: 'stretch',
          marginTop: 16,
          paddingVertical: 12,
          borderRadius: 10,
          backgroundColor: !isFormValid || loading ? colors.border : colors.primary,
          alignItems: 'center',
          opacity: loading ? 0.8 : 1,
        }}
      >
        <Text style={{ color: '#fff', fontWeight: '800' }}>
          {loading ? '...' : t('createGame')}
        </Text>
      </Pressable>
    </Screen>
  );
}
