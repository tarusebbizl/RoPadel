// app/(protected)/morning-smash/create.tsx
// Admin-only creator for a Morning Smash event (simplified)

import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, Text, TextInput, View, Platform, KeyboardAvoidingView, ScrollView } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import Screen from '@/src/components/Screen';
import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
import { useI18n, useT } from '@/src/context/I18nContext';
import { db } from '@/src/firebase/config';
import { addDoc, collection, doc, getDoc, serverTimestamp, Timestamp } from 'firebase/firestore';
import type { Player } from '@/src/types/player';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
// import { KeyboardAvoidingView, ScrollView, Platform } from 'react-native';


function roundTo30(date: Date) {
  const d = new Date(date);
  const m = d.getMinutes();
  const snapped = m < 15 ? 0 : m < 45 ? 30 : 0;
  if (snapped === 0 && m >= 45) d.setHours(d.getHours() + 1);
  d.setMinutes(snapped, 0, 0);
  return d;
}

export default function CreateMorningSmashScreen() {
  const t = useT();
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { user } = useAuth();
  const { lang } = useI18n();

  // Load admin & preferred clubs
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [player, setPlayer] = useState<Player | null>(null);

  const [locations, setLocations] = useState<string[]>([]);
  const [clubs, setClubs] = useState<string[]>([]);
  const [selectedLocation, setSelectedLocation] = useState('');
  const [selectedClub, setSelectedClub] = useState('');

  useEffect(() => {
    (async () => {
      try {
        if (!user?.uid) {
          setIsAdmin(false);
          setPlayer(null);
          return;
        }
        const snap = await getDoc(doc(db, 'players', user.uid));
        if (!snap.exists()) {
          setIsAdmin(false);
          setPlayer(null);
          return;
        }
        const p = snap.data() as Player;
        setPlayer(p);
        const admin = (p as any)?.role === 'admin';
        setIsAdmin(admin);

        const prefs = p?.preferredClubs ?? {};
        const locs = Object.keys(prefs);
        setLocations(locs);
        if (!selectedLocation && locs.length > 0) setSelectedLocation(locs[0]);
      } catch (e: any) {
        console.error('Load admin/player failed', e);
        Alert.alert('Error', e?.message ?? 'Failed to load profile');
      } finally {
        setLoading(false);
      }
    })();
  }, [user?.uid]);

  // Clubs depend on location
  useEffect(() => {
    const raw = selectedLocation && player?.preferredClubs?.[selectedLocation];
    const list = Array.isArray(raw) ? raw : [];
    setClubs(list);
    setSelectedClub(list.length ? list[0] : '');
  }, [selectedLocation, player]);

  // Date/Time
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const [date, setDate] = useState<Date>(today);
  const [time, setTime] = useState<Date>(roundTo30(new Date()));
  const [showDate, setShowDate] = useState(false);
  const [showTime, setShowTime] = useState(false);

  // Other fields
  const [allocatedCourts, setAllocatedCourts] = useState('3');
  const [creditsCost, setCreditsCost] = useState('1');

  // Derived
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
  const isPast = useMemo(() => startLocal.getTime() < Date.now(), [startLocal]);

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

  const isFormValid = useMemo(() => {
    const alloc = parseInt(allocatedCourts, 10);
    const cost = parseInt(creditsCost, 10);
    return Boolean(isAdmin && selectedLocation && selectedClub && !isPast && alloc > 0 && cost >= 0);
  }, [isAdmin, selectedLocation, selectedClub, isPast, allocatedCourts, creditsCost]);

  const onCreate = async () => {
    if (!isFormValid) {
      Alert.alert(t('ms_err_fill') || 'Please complete all fields');
      return;
    }
    try {
      const alloc = parseInt(allocatedCourts, 10);
      const cost = parseInt(creditsCost, 10);

      const dateStr = `${startLocal.getFullYear()}-${String(startLocal.getMonth() + 1).padStart(2, '0')}-${String(
        startLocal.getDate()
      ).padStart(2, '0')}`;
      const startStr = `${String(startLocal.getHours()).padStart(2, '0')}:${String(startLocal.getMinutes()).padStart(
        2,
        '0'
      )}`;

      const payload = {
        name: 'Morning Smash' as const,
        createdBy: user!.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),

        location: selectedLocation,
        club: selectedClub,

        date: dateStr,
        startTime: startStr,
        startAt: Timestamp.fromDate(startLocal),

        allocatedCourts: alloc,
        players: [] as string[],
        reserves: [] as string[],
        courts: Array.from({ length: alloc }).map((_, i) => ({
          courtNumber: i + 1,
          rounds: [] as any[],
        })),

        creditsCost: cost,
        paymentMode: 'on_join' as const,
        allowAutoRefund: true,

        status: 'open' as const,
        started: false,
        finished: false,
        eloEnabled: false,
      };

      const ref = await addDoc(collection(db, 'morningSmashEvents'), payload);
      Alert.alert(t('ms_toast_created') || 'Morning Smash created!', undefined, [
        { text: 'OK', onPress: () => router.replace(`/(protected)/morning-smash/${ref.id}`) },
      ]);
    } catch (e: any) {
      console.error('Create MS failed', e);
      Alert.alert(t('ms_err_generic') || 'Error', e?.message ?? '');
    }
  };

  // UI atoms
  const Label = ({ children }: { children: React.ReactNode }) => (
    <Text style={{ color: colors.text, marginTop: 12, marginBottom: 6, fontWeight: '600' }}>{children}</Text>
  );

  const Chip = ({ text, active, onPress }: { text: string; active: boolean; onPress: () => void }) => (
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
      <Text style={{ color: active ? '#fff' : colors.text, fontWeight: active ? '700' : '500' }}>{text}</Text>
    </Pressable>
  );

  const FieldBox = ({ children }: { children: React.ReactNode }) => (
    <View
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
      {children}
    </View>
  );

  return (
    <Screen>
      <Stack.Screen
        options={{
          headerShown: true,
          title: t('ms_create_title') || 'Create Morning Smash',
        }}
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0} // adjust if header overlaps
      >
        <ScrollView
          contentContainerStyle={{ paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
        >

          {loading ? (
            <Text style={{ color: colors.text, opacity: 0.7 }}>{t('loading') || 'Loading...'}</Text>
          ) : !isAdmin ? (
            <Text style={{ color: colors.text, opacity: 0.7 }}>
              {t('ms_only_admin') || 'Only admins can create Morning Smash events.'}
            </Text>
          ) : (
            <>
              {/* Location */}
              <Label>{t('location') || 'Location'}</Label>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {locations.length === 0 && (
                  <Text style={{ color: colors.text, opacity: 0.6 }}>
                    {t('noLocationsConfigured') || 'No locations configured in your profile.'}
                  </Text>
                )}
                {locations.map((loc) => (
                  <Chip key={loc} text={loc} active={selectedLocation === loc} onPress={() => setSelectedLocation(loc)} />
                ))}
              </View>

              {/* Club */}
              <Label>{t('club') || 'Club'}</Label>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {clubs.length === 0 && (
                  <Text style={{ color: colors.text, opacity: 0.6 }}>
                    {selectedLocation
                      ? t('noClubsHere') || 'No clubs available for this location.'
                      : t('selectLocationFirst') || 'Select a location first.'}
                  </Text>
                )}
                {clubs.map((c) => (
                  <Chip key={c} text={c} active={selectedClub === c} onPress={() => setSelectedClub(c)} />
                ))}
              </View>

              {/* Date */}
              <Label>{t('date') || 'Date'}</Label>
              <Pressable onPress={() => setShowDate(true)}>
                <FieldBox>
                  <Text style={{ color: colors.text }}>{dateLabel}</Text>
                  <Ionicons name="calendar-outline" size={18} color={colors.text} />
                </FieldBox>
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
              <Label>{t('time') || 'Time'}</Label>
              <Pressable onPress={() => setShowTime(true)}>
                <FieldBox>
                  <Text style={{ color: colors.text }}>{timeLabel}</Text>
                  <Ionicons name="time-outline" size={18} color={colors.text} />
                </FieldBox>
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

              {isPast && <Text style={{ color: '#EF4444', marginTop: 6 }}>{t('pastTimeError') || 'Time is in the past'}</Text>}

              {/* Courts */}
              <Label>{t('ms_field_courts') || 'Allocated courts'}</Label>
              <TextInput
                value={allocatedCourts}
                onChangeText={setAllocatedCourts}
                keyboardType="number-pad"
                placeholder="3"
                placeholderTextColor={isDark ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.35)'}
                style={{
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: 10,
                  paddingHorizontal: 10,
                  paddingVertical: 10,
                  backgroundColor: isDark ? '#0B0B0E' : '#fff',
                  color: colors.text,
                }}
              />

              {/* Credit cost */}
              <Label>{t('ms_field_cost') || 'Credits cost'}</Label>
              <TextInput
                value={creditsCost}
                onChangeText={setCreditsCost}
                keyboardType="number-pad"
                placeholder="1"
                placeholderTextColor={isDark ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.35)'}
                style={{
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: 10,
                  paddingHorizontal: 10,
                  paddingVertical: 10,
                  backgroundColor: isDark ? '#0B0B0E' : '#fff',
                  color: colors.text,
                }}
              />

              {/* Create button */}
              <Pressable
                onPress={onCreate}
                disabled={!isFormValid}
                style={{
                  alignSelf: 'stretch',
                  marginTop: 16,
                  paddingVertical: 12,
                  borderRadius: 10,
                  backgroundColor: !isFormValid ? colors.border : colors.primary,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: '#fff', fontWeight: '800' }}>
                  {t('ms_btn_create') || 'Create'}
                </Text>
              </Pressable>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
