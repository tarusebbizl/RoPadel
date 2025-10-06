// src/components/HomeEventList.tsx
import React, { useEffect, useState } from 'react';
import {
  SectionList,
  StyleSheet,
  Pressable,
  Text,
  Platform,
  RefreshControl,
} from 'react-native';
import { collection, getDocs } from 'firebase/firestore';
import { useRouter } from 'expo-router';
import { parseISO, format, isBefore, startOfToday } from 'date-fns';
import { ro, enUS } from 'date-fns/locale';

import { db } from '@/src/firebase/config';
import { useTheme } from '@/src/context/ThemeContext';
import { useI18n, useT } from '@/src/context/I18nContext';

import type { Game } from '@/src/types/game';
import type { AmericanoEvent } from '@/src/types/americano';

// Firestore Timestamp or ISO/string → Date
const toDate = (v: any) => (v?.toDate ? v.toDate() : v ? new Date(v) : null);

// Combine "YYYY-MM-DD" + "HH:mm" → Date (local)
function combineDateAndTime(date?: string, time?: string): Date | null {
  if (!date || !time) return null;
  const hhmm = time.length === 5 ? `${time}:00` : time;
  const d = new Date(`${date}T${hhmm}`);
  return isNaN(d.getTime()) ? null : d;
}

type ItemType = 'game' | 'americano' | 'morningSmash';

type GamePreview = {
  id: string;
  name: string;
  date: string;      // yyyy-MM-dd (fallback grouping)
  time: string;      // HH:mm
  location?: string;
  club?: string;
  type: ItemType;
  playerCount?: number;
  maxPlayers?: number;
};

type Section = {
  title: string;
  data: GamePreview[];
};

export type HomeEventListProps = {
  refreshing: boolean; // external refresh flag (from parent)
  onRefreshed: () => void; // external refresh completion
  ListHeaderComponent?: React.ReactElement | (() => React.ReactElement);
  ListFooterComponent?: React.ReactElement | (() => React.ReactElement);
  // preferences map (location -> [clubName])
  preferredClubs?: Record<string, string[]> | null;
};

export default function HomeEventList({
  refreshing,
  onRefreshed,
  ListHeaderComponent,
  ListFooterComponent,
  preferredClubs,
}: HomeEventListProps) {
  const [sections, setSections] = useState<Section[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pullRefreshing, setPullRefreshing] = useState(false);

  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { lang } = useI18n();
  const t = useT();
  const dfnsLocale = lang === 'ro' ? ro : enUS;

  const fetchData = async () => {
    try {
      setError(null);

      const [gamesSnap, americanosSnap, morningSnap] = await Promise.all([
        getDocs(collection(db, 'games')),
        getDocs(collection(db, 'americanoEvents')),
        getDocs(collection(db, 'morningSmashEvents')), // ⬅️ NEW
      ]);

      type WithStart = GamePreview & { _start: Date | null };

      // Friendly games
      const games: WithStart[] = gamesSnap.docs.map((d) => {
        const g = d.data() as Game;

        const start =
          toDate((g as any).startAt) ??
          combineDateAndTime((g as any).date, (g as any).startTime);

        const level = (g as any).level as 'beginner' | 'intermediate' | 'advanced' | undefined;
        const levelLabel = level ? t(`level_${level}` as any) : '';
        const localizedName = levelLabel ? `${levelLabel} ${t('padelGame')}` : t('friendlyGameDefaultName');

        return {
          id: d.id,
          name: localizedName,
          date: start ? format(start, 'yyyy-MM-dd') : (g as any).date ?? '',
          time: start ? format(start, 'HH:mm') : ((g as any).startTime ?? '--:--').slice(0,5),
          location: (g as any).location,
          club: (g as any).club,
          type: 'game',
          playerCount: Array.isArray((g as any).players) ? (g as any).players.length : 0,
          maxPlayers: (g as any).maxPlayers ?? 4,
          _start: start,
        };
      });

      // Americano events
      const americanos: WithStart[] = americanosSnap.docs.map((d) => {
        const ev = d.data() as AmericanoEvent;
        const hhmm = (ev.startTime ?? '00:00').slice(0, 5);
        const start = parseISO(`${ev.date}T${hhmm}`);

        return {
          id: d.id,
          name: (ev as any).name ?? t('americanoDefaultName'),
          date: ev.date,
          time: hhmm,
          location: (ev as any).location,
          club: (ev as any).club ?? undefined,
          type: 'americano',
          playerCount: Array.isArray(ev.players) ? ev.players.length : 0,
          maxPlayers: (ev as any).maxPlayers ?? 16,
          _start: start,
        };
      });

      // Morning Smash events ⬇️
      const morning: WithStart[] = morningSnap.docs.map((d) => {
        const ev = d.data() as any;
        const start =
          toDate(ev.startAt) ??
          combineDateAndTime(ev.date as string, ev.startTime as string);

        // capacity heuristic: 4 players per court
        const capacity =
          typeof ev.allocatedCourts === 'number' && ev.allocatedCourts > 0
            ? ev.allocatedCourts * 4
            : 16;

        return {
          id: d.id,
          name: ev.name ?? 'Morning Smash',
          date: start ? format(start, 'yyyy-MM-dd') : (ev.date ?? ''),
          time: start ? format(start, 'HH:mm') : (String(ev.startTime ?? '--:--').slice(0, 5)),
          location: ev.location,
          club: ev.club,
          type: 'morningSmash',
          playerCount: Array.isArray(ev.players) ? ev.players.length : 0,
          maxPlayers: capacity,
          _start: start,
        };
      });

      // Future & today only
      let upcoming: WithStart[] = [...games, ...americanos, ...morning].filter((g) => {
        const refDate = g._start ?? (g.date ? parseISO(g.date) : null);
        if (!refDate) return false;
        return !isBefore(refDate, startOfToday());
      });

      // Filter by preferred clubs if user has any
      const hasPrefs =
        !!preferredClubs &&
        Object.values(preferredClubs).some((arr) => Array.isArray(arr) && arr.length > 0);

      if (hasPrefs) {
        const byLoc = new Map<string, Set<string>>();
        Object.entries(preferredClubs!).forEach(([loc, clubs]) => {
          if (!Array.isArray(clubs) || clubs.length === 0) return;
          byLoc.set(loc.trim().toLowerCase(), new Set(clubs.map((c) => c.trim().toLowerCase())));
        });

        upcoming = upcoming.filter((item) => {
          const loc = item.location?.trim().toLowerCase();
          const club = item.club?.trim().toLowerCase();
          if (!loc || !byLoc.has(loc)) return false;
          const allowedClubs = byLoc.get(loc)!;
          return !!club && allowedClubs.has(club);
        });
      }

      // Sort by start
      upcoming.sort((a, b) => {
        const aT = (a._start ?? parseISO(a.date)).getTime();
        const bT = (b._start ?? parseISO(b.date)).getTime();
        return aT - bT;
      });

      // Group by localized date
      const grouped: Record<string, WithStart[]> = {};
      for (const g of upcoming) {
        const label = format(g._start ?? parseISO(g.date), 'EEEE, d MMMM', { locale: dfnsLocale });
        if (!grouped[label]) grouped[label] = [];
        grouped[label].push(g);
      }

      const result: Section[] = Object.entries(grouped).map(([title, data]) => ({
        title,
        data: data.map(({ _start, ...rest }) => rest),
      }));

      setSections(result);
    } catch (e) {
      console.error(e);
      setError('Failed to load events.');
    } finally {
      onRefreshed();
    }
  };

  // Initial load & whenever preferences OR language change
  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preferredClubs, lang]);

  // External refresh (from parent)
  useEffect(() => {
    if (refreshing) fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshing]);

  // Pull-to-refresh
  const handlePullRefresh = async () => {
    try {
      setPullRefreshing(true);
      await fetchData();
    } finally {
      setPullRefreshing(false);
    }
  };

  if (error) {
    return <Text style={{ marginTop: 40, color: '#e53935' }}>{error}</Text>;
  }

  const openDetails = (item: GamePreview) => {
    if (item.type === 'game') {
      router.push(`/(protected)/game-details/${item.id}`);
    } else if (item.type === 'americano') {
      router.push(`/(protected)/americano-details/${item.id}`);
    } else {
      // morningSmash route
      router.push(`/(protected)/morning-smash/${item.id}`);
    }
  };

  const leadingIcon = (type: ItemType) =>
    type === 'game' ? '🎾 ' : type === 'americano' ? '🏟️ ' : '☀️ ';

  return (
    <SectionList
      sections={sections}
      keyExtractor={(item) => `${item.type}-${item.id}`}
      contentContainerStyle={{
        paddingTop: 0,
        paddingHorizontal: 16,
        paddingBottom: 24,
      }}
      contentInsetAdjustmentBehavior="never"
      automaticallyAdjustContentInsets={false}
      automaticallyAdjustsScrollIndicatorInsets={false}
      overScrollMode="never"
      ListHeaderComponent={ListHeaderComponent}
      ListFooterComponent={ListFooterComponent}
      ListEmptyComponent={
        <Text style={{ textAlign: 'center', marginTop: 40, color: colors.text }}>
          {t('noUpcoming')}
        </Text>
      }
      renderSectionHeader={({ section: { title } }) => (
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
      )}
      renderItem={({ item }) => (
        <Pressable
          onPress={() => openDetails(item)}
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              shadowColor: isDark ? '#000' : '#333',
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={[styles.title, { color: colors.text }]}>
            {leadingIcon(item.type)}{item.name}
          </Text>
          {!!item.club && <Text style={[styles.detail, { color: colors.text }]}>📍 {item.club}</Text>}
          <Text style={[styles.detail, { color: colors.text }]}>🕒 {item.time}</Text>
          <Text style={[styles.detail, { color: colors.text }]}>
            {t('playersCount', { count: item.playerCount ?? 0, max: item.maxPlayers ?? 0 })}
          </Text>
        </Pressable>
      )}
      refreshControl={
        <RefreshControl
          refreshing={pullRefreshing}
          onRefresh={handlePullRefresh}
          tintColor={colors.text}
          titleColor={colors.text}
          progressViewOffset={Platform.OS === 'ios' ? 52 : 0}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 24,
    marginBottom: 8,
  },
  card: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
    borderWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: 16, fontWeight: '600', marginBottom: 4 },
  detail: { fontSize: 14, opacity: 0.8 },
});
