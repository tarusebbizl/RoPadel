// app/(protected)/(tabs)/account.tsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Text, View, Pressable, Alert } from 'react-native';
import Screen from '@/src/components/Screen';
import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
import { useI18n, useT } from '@/src/context/I18nContext';
import { Ionicons } from '@expo/vector-icons';
import { db } from '@/src/firebase/config';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import type { Player } from '@/src/types/player';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';


// ⭐ rating helpers
import { eloToLevel } from '@/src/utils/rating';
import { getEloSettings, type EloSettings, DEFAULT_ELO_SETTINGS } from '@/src/utils/eloSettings';

async function seedPadelTeamCourts(db: any) {
  const clubId = 'padel-team';
  const now = serverTimestamp();

  const courts = [
    {
      id: 'court1',
      courtNumber: 1,
      courtName: 'Arena 1', // edit later
      type: 'indoor',
      enabled: true,
      googleCalendarId:
        '6a30cf4e37bd0b6a18179e1094ed20942b80c37b07167959ec8e3747d462b457@group.calendar.google.com',
    },
    {
      id: 'court2',
      courtNumber: 2,
      courtName: 'Arena 2',
      type: 'indoor',
      enabled: true,
      googleCalendarId:
        '789795d97971813c7a6a2dd5c2432f81c83e1b3fb722bc42fc890456e7d835ca@group.calendar.google.com',
    },
    {
      id: 'court3',
      courtNumber: 3,
      courtName: 'Arena 3',
      type: 'outdoor',
      enabled: true,
      googleCalendarId:
        '8129115f56ec46d85047aecd1b61ef67e3fd04e052ef0dba282695baa4389db5@group.calendar.google.com',
    },
  ];

  for (const c of courts) {
    await setDoc(doc(db, 'clubs', clubId, 'courts', c.id), {
      ...c,
      createdAt: now,
      updatedAt: now,
    });
  }

  Alert.alert('Done', 'Padel Team courts created/updated.');
}

export default function AccountScreen() {
  const { user, signOutApp } = useAuth();
  const { mode, setMode, colors, isDark } = useTheme();
  const { lang, setLang } = useI18n();
  const t = useT();
  const router = useRouter();

  const [player, setPlayer] = useState<Player | null>(null);
  const [settings, setSettings] = useState<EloSettings | null>(null);

  const name = useMemo(() => player?.name || user?.email || '', [player, user]);

  const isAdmin = useMemo(() => player?.role === 'admin', [player]);


  const loadPlayer = useCallback(async () => {
    if (!user) return;
    const ref = doc(db, 'players', user.uid);
    const snap = await getDoc(ref);
    setPlayer(snap.exists() ? (snap.data() as Player) : null);
  }, [user]);

  useEffect(() => {
    loadPlayer();
  }, [loadPlayer]);

  useEffect(() => {
    (async () => {
      try {
        const s = await getEloSettings();
        setSettings(s);
      } catch {
        setSettings(DEFAULT_ELO_SETTINGS);
      }
    })();
  }, []);

  const levelDisplay = useMemo(() => {
    if (!player) return '—';
    if (typeof (player as any).level === 'number') {
      // ensure 1 decimal in UI
      return (player as any).level.toFixed(1);
    }
    if (player.elo && settings) {
      const lvl = eloToLevel(player.elo, settings.minElo, settings.maxElo, 1);
      return lvl.toFixed(1);
    }
    return '—';
  }, [player, settings]);

  const toggleTheme = () => setMode(mode === 'dark' ? 'light' : 'dark');
  const toggleLang = () => setLang(lang === 'en' ? 'ro' : 'en');

  return (
    <Screen onRefresh={loadPlayer}>
      {/* Top bar: Credits (left) + actions (right) */}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
        {/* Left: Credits pill */}
        <View style={{ flex: 1 }}>
          <View
            style={{
              alignSelf: 'flex-start',
              paddingVertical: 6,
              paddingHorizontal: 10,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: isDark ? '#111318' : '#F9FAFB',
            }}
          >
            <Text style={{ color: colors.text, fontWeight: '700' }}>
              {t('credits') ?? 'Credits'}: {player?.credits ?? 0}
            </Text>
          </View>
        </View>

        {/* Right: Language + Theme icons */}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable
            onPress={toggleLang}
            accessibilityLabel="Toggle language"
            style={{
              padding: 8,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: 'transparent',
            }}
          >
            <Ionicons name="globe-outline" size={20} color={colors.text} />
          </Pressable>

          <Pressable
            onPress={toggleTheme}
            accessibilityLabel="Toggle theme"
            style={{
              padding: 8,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: 'transparent',
            }}
          >
            <Ionicons
              name={mode === 'dark' ? 'moon' : 'sunny'}
              size={20}
              color={colors.text}
            />
          </Pressable>
        </View>
      </View>

      {/* Profile section */}
      <View style={{ alignItems: 'center', marginBottom: 20 }}>
        {/* Avatar */}
        <View
          style={{
            width: 84,
            height: 84,
            borderRadius: 999,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: isDark ? '#111318' : '#F3F4F6',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 10,
          }}
        >
          {player?.photoURL ? (
            <Image
              source={{ uri: player.photoURL }}
              contentFit="cover"
              style={{ width: '100%', height: '100%' }}
            />
          ) : (
            <Ionicons name="person-circle-outline" size={56} color={colors.text} />
          )}
        </View>

        {/* Name + email */}
        <View style={{ alignItems: 'center', marginBottom: 10 }}>
          <Text style={{ color: colors.text, fontSize: 20, fontWeight: '700' }}>
            {name || t('accountTitle')}
          </Text>
          {!!player?.email && (
            <Text style={{ color: isDark ? '#D1D5DB' : '#4B5563' }}>{player.email}</Text>
          )}
        </View>

        {/* Edit Profile */}
        <Pressable
          onPress={() => router.push('/(protected)/profile/edit')}
          style={{
            paddingVertical: 8,
            paddingHorizontal: 14,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <Text style={{ color: colors.text, fontWeight: '600' }}>
            {t('editProfile') ?? 'Edit'}
          </Text>
        </Pressable>

        {/* Set Image */}
        <Pressable
          onPress={() => router.push('/(protected)/profile/setimage')}
          style={{
            paddingVertical: 8,
            paddingHorizontal: 14,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <Text style={{ color: colors.text, fontWeight: '600' }}>
            {t('setImage') ?? 'Edit'}
          </Text>
        </Pressable>

        {/* Preferred Clubs */}
        <Pressable
          onPress={() => router.push('/(protected)/profile/preferred-clubs')}
          style={{
            paddingVertical: 8,
            paddingHorizontal: 14,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <Text style={{ color: colors.text, fontWeight: '600' }}>
            {t('preferredClubs') ?? 'Preferred Clubs'}
          </Text>
        </Pressable>

      </View>

      {/* Badges row: Level + ELO (no Credits here) */}
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
        <View
          style={{
            flex: 1,
            paddingVertical: 12,
            paddingHorizontal: 10,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: isDark ? '#111318' : '#F9FAFB',
          }}
        >
          <Text style={{ color: colors.text, fontWeight: '600' }}>
            {t('level') ?? 'Level'}
          </Text>
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>
            {levelDisplay}
          </Text>
        </View>

        <View
          style={{
            flex: 1,
            paddingVertical: 12,
            paddingHorizontal: 10,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: isDark ? '#111318' : '#F9FAFB',
          }}
        >
          <Text style={{ color: colors.text, fontWeight: '600' }}>
            {t('elo') ?? 'ELO'}
          </Text>
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>
            {player?.elo ?? '—'}
          </Text>
        </View>
      </View>

      {/* Stats */}
      <View style={{ gap: 8, marginBottom: 20 }}>
        <Text style={{ color: colors.text, marginBottom: 4 }}>{t('stats') ?? 'Stats'}</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View
            style={{
              flex: 1,
              padding: 12,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: isDark ? '#111318' : '#F9FAFB',
            }}
          >
            <Text style={{ color: colors.text, fontWeight: '600' }}>
              {t('gamesWon') ?? 'Games won'}
            </Text>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>
              {player?.gamesWon ?? 0}
            </Text>
          </View>
          <View
            style={{
              flex: 1,
              padding: 12,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: isDark ? '#111318' : '#F9FAFB',
            }}
          >
            <Text style={{ color: colors.text, fontWeight: '600' }}>
              {t('gamesLost') ?? 'Games lost'}
            </Text>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>
              {player?.gamesLost ?? 0}
            </Text>
          </View>
        </View>
      </View>

      {isAdmin && (
        <View style={{ width: '100%', marginTop: 16, gap: 6 }}>
          <Pressable
            onPress={() => router.push('/(protected)/morning-smash/create')}
            accessibilityRole="button"
            style={{
              alignSelf: 'flex-start',
              paddingVertical: 12,
              paddingHorizontal: 16,
              borderRadius: 12,
              backgroundColor: colors.primary,
            }}
          >
            <Text style={{ color: '#fff', fontWeight: '700' }}>
              {t('createMorningSmash')}
            </Text>
          </Pressable>
          <Text style={{ color: colors.text, opacity: 0.7, fontSize: 12 }}>
            {t('createMorningSmashNote')}
          </Text>
        </View>
      )}

      {isAdmin && (
        <Pressable
          onPress={() => router.push('/(protected)/admin/clubmanagement')}
          accessibilityRole="button"
          style={{
            alignSelf: 'flex-start',
            paddingVertical: 12,
            paddingHorizontal: 16,
            borderRadius: 12,
            backgroundColor: colors.primary,
            marginTop: 10,
          }}
        >
          <Text style={{ color: '#fff', fontWeight: '700' }}>
            {t('clubManagement') ?? 'Club Management'}
          </Text>
        </Pressable>
      )}

      {isAdmin && (
        <Pressable
          onPress={() => router.push('/(protected)/club/padel-team/calendar-test')}
          accessibilityRole="button"
          style={{
            alignSelf: 'flex-start',
            paddingVertical: 12,
            paddingHorizontal: 16,
            borderRadius: 12,
            backgroundColor: colors.primary,
            marginTop: 10,
          }}
        >
          <Text style={{ color: '#fff', fontWeight: '700' }}>
            Test Calendar (PadelTeam)
          </Text>
        </Pressable>
      )}


      {/* TEMP: seed Padel Team courts */}
      {/* {isAdmin && (
        <View style={{ width: '100%', marginTop: 16, gap: 6 }}>


          <Pressable
            onPress={() => seedPadelTeamCourts(db)}
            accessibilityRole="button"
            style={{
              alignSelf: 'flex-start',
              paddingVertical: 12,
              paddingHorizontal: 16,
              borderRadius: 12,
              backgroundColor: colors.primary,
            }}
          >
            <Text style={{ color: '#fff', fontWeight: '700' }}>
              Seed PadelTeam Courts (temp)
            </Text>
          </Pressable>
          <Text style={{ color: colors.text, opacity: 0.7, fontSize: 12 }}>
            Creates 3 courts under clubs/padel-team/courts. Remove after running once.
          </Text>
        </View>
      )} */}


      {/* Sign out */}
      <Pressable
        onPress={signOutApp}
        accessibilityRole="button"
        style={{
          alignSelf: 'flex-start',
          paddingVertical: 10,
          paddingHorizontal: 16,
          borderRadius: 10,
          backgroundColor: colors.primary,
        }}
      >
        <Text style={{ color: '#fff', fontWeight: '700' }}>{t('signOut')}</Text>
      </Pressable>
    </Screen>
  );
}
