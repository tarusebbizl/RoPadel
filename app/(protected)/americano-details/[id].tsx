// app/(protected)/americano-details/[id].tsx

import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ActivityIndicator, Pressable } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { doc, getDoc } from 'firebase/firestore';
import { parseISO, format } from 'date-fns';
import { ro, enUS } from 'date-fns/locale';

import { db } from '@/src/firebase/config';
import { useTheme } from '@/src/context/ThemeContext';
import { useI18n, useT } from '@/src/context/I18nContext';
import Screen from '@/src/components/Screen';
import type { AmericanoEvent } from '@/src/types/americano';

export default function AmericanoDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { lang } = useI18n();
  const t = useT();
  const dfnsLocale = lang === 'ro' ? ro : enUS;

  const [event, setEvent] = useState<AmericanoEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    try {
      setErr(null);
      const ref = doc(db, 'americanoEvents', String(id));
      const snap = await getDoc(ref);
      setEvent(snap.exists() ? (snap.data() as AmericanoEvent) : null);
    } catch (e: any) {
      setErr(e?.message ?? 'Failed to load event');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const start = useMemo(() => {
    if (!event) return null;
    const hhmm = (event.startTime ?? '00:00').slice(0, 5);
    return parseISO(`${event.date}T${hhmm}`);
  }, [event]);

  return (
    <Screen>
      {/* Header row */}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
        <Pressable onPress={() => router.back()} style={{ padding: 8, marginRight: 8 }}>
          <Text style={{ color: colors.primary, fontSize: 16 }}>←</Text>
        </Pressable>
        <Text style={{ fontSize: 20, fontWeight: '700', color: colors.text }}>
          {event?.name ?? t('americanoDefaultName')}
        </Text>
      </View>

      {loading && (
        <View style={{ paddingVertical: 24 }}>
          <ActivityIndicator color={colors.primary} />
        </View>
      )}

      {!loading && !event && !err && (
        <Text style={{ color: colors.text, marginTop: 12 }}>Not found.</Text>
      )}

      {!!err && (
        <Text style={{ color: '#e53935', marginTop: 12 }}>{err}</Text>
      )}

      {!!event && (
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
          {!!start && (
            <>
              <Text style={{ color: colors.text }}>
                📅 {format(start, 'EEEE, d MMMM', { locale: dfnsLocale })}
              </Text>
              <Text style={{ color: colors.text }}>🕒 {format(start, 'HH:mm')}</Text>
            </>
          )}
          {!!event.club && <Text style={{ color: colors.text }}>📍 {event.club}</Text>}
          {!!event.location && <Text style={{ color: colors.text }}>🏟️ {event.location}</Text>}

          <Text style={{ color: colors.text }}>
            {t('playersCount', {
              count: Array.isArray(event.players) ? event.players.length : 0,
              max: (event as any).maxPlayers ?? 16,
            })}
          </Text>
        </View>
      )}
    </Screen>
  );
}
