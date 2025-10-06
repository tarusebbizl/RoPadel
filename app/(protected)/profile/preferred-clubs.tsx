// app/(protected)/profile/preferred-clubs.tsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View, ActivityIndicator, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Screen from '@/src/components/Screen';
import { useTheme } from '@/src/context/ThemeContext';
import { useT } from '@/src/context/I18nContext';

import { db } from '@/src/firebase/config';
import { collection, getDocs, doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { useAuth } from '@/src/context/AuthContext';
import type { Club } from '@/src/types/club';

export const options = { headerShown: true }; // native header (if you enable headerShown globally)

type ClubsByLocation = Record<string, { id: string; name: string }[]>;

export default function PreferredClubsScreen() {
    const router = useRouter();
    const { colors, isDark } = useTheme();
    const t = useT();
    const { user } = useAuth();

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    // dropdown
    const [open, setOpen] = useState(false);
    const [selectedLocation, setSelectedLocation] = useState<string | null>(null);

    // data
    const [clubsByLocation, setClubsByLocation] = useState<ClubsByLocation>({});
    const locations = useMemo(
        () => Object.keys(clubsByLocation).sort((a, b) => a.localeCompare(b)),
        [clubsByLocation]
    );

    // user's selections: { [location]: [clubName, ...] }
    const [selectedByLoc, setSelectedByLoc] = useState<Record<string, string[]>>({});
    const initialSnapshotRef = useState<Record<string, string[]>>({})[0]; // to compare changes if you want

    // Load clubs + existing preferences
    const load = useCallback(async () => {
        if (!user) return;
        setLoading(true);
        try {
            // 1) Load user's existing preferredClubs (names)
            const pRef = doc(db, 'players', user.uid);
            const pSnap = await getDoc(pRef);
            const preferred = (pSnap.exists() ? (pSnap.data() as any).preferredClubs : null) || {};
            setSelectedByLoc(preferred);
            Object.assign(initialSnapshotRef, preferred);

            // 2) Load all clubs and group by location (treat missing isActive as active)
            const snap = await getDocs(collection(db, 'clubs'));
            const grouped: ClubsByLocation = {};
            snap.forEach((d) => {
                const c = d.data() as Omit<Club, 'id'>;
                const active = (c as any)?.isActive !== false;
                const loc = (c.location || '').trim();
                if (!active || !loc || !c.name) return;
                if (!grouped[loc]) grouped[loc] = [];
                grouped[loc].push({ id: d.id, name: c.name });
            });
            // sort clubs by name per location
            Object.keys(grouped).forEach((loc) => grouped[loc].sort((a, b) => a.name.localeCompare(b.name)));
            setClubsByLocation(grouped);

            // 3) Set initial selected location
            if (!selectedLocation || !grouped[selectedLocation]) {
                const first =
                    Object.keys(preferred).find((loc) => grouped[loc]?.length) ||
                    Object.keys(grouped)[0] ||
                    null;
                setSelectedLocation(first);
            }
        } catch (e: any) {
            Alert.alert('Error', e?.message ?? 'Failed to load preferred clubs');
        } finally {
            setLoading(false);
        }
    }, [user, selectedLocation, initialSnapshotRef]);

    useEffect(() => {
        load();
    }, [load]);

    const dropdownLabel = useMemo(() => {
        if (loading) return t('working') ?? 'Working…';
        if (!locations.length) return t('noLocationsConfigured') ?? 'No locations configured';
        return selectedLocation ?? (t('location') ?? 'Location');
    }, [loading, locations, selectedLocation, t]);

    const clubsInSelected = useMemo(
        () => (selectedLocation ? clubsByLocation[selectedLocation] ?? [] : []),
        [clubsByLocation, selectedLocation]
    );
    const selectedNamesSet = useMemo(() => {
        if (!selectedLocation) return new Set<string>();
        return new Set(selectedByLoc[selectedLocation] ?? []);
    }, [selectedByLoc, selectedLocation]);

    const toggleClub = useCallback(
        (clubName: string) => {
            if (!selectedLocation) return;
            setSelectedByLoc((prev) => {
                const current = new Set(prev[selectedLocation] ?? []);
                if (current.has(clubName)) current.delete(clubName);
                else current.add(clubName);
                return { ...prev, [selectedLocation]: Array.from(current) };
            });
        },
        [selectedLocation]
    );

    const canSave = !!user && !loading;

    const onSave = useCallback(async () => {
        if (!user) return;
        setSaving(true);
        try {
            const pRef = doc(db, 'players', user.uid);
            await updateDoc(pRef, {
                preferredClubs: selectedByLoc, // stores club names by location (your current shape)
                updatedAt: serverTimestamp(),
            });
            Alert.alert(
                t('clubsSaved') ?? 'Preferred clubs saved',
                undefined,
                [{ text: 'OK', onPress: () => router.back() }]
            );
        } catch (e: any) {
            Alert.alert(
                t('clubsSaveFailed') ?? 'Failed to save preferred clubs',
                e?.message
            );
        } finally {
            setSaving(false);
        }
    }, [user, selectedByLoc, router, t]);


    // UI helpers
    const Row = ({ children }: { children: React.ReactNode }) => (
        <View
            style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingVertical: 10,
                paddingHorizontal: 12,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: isDark ? '#111318' : '#F9FAFB',
                marginBottom: 8,
            }}
        >
            {children}
        </View>
    );

    return (
        <Screen includeTopInset onRefresh={load}>
            {/* Header */}
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
                <Pressable onPress={() => router.back()} style={{ padding: 6, marginRight: 8 }}>
                    <Ionicons name="chevron-back" size={24} color={colors.text} />
                </Pressable>
                <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700' }}>
                    {t('preferredClubs') ?? 'Preferred Clubs'}
                </Text>
            </View>

            {/* Info text */}
            <Text style={{ color: isDark ? '#D1D5DB' : '#4B5563', marginBottom: 12 }}>
                {t('preferredClubsInfo') ??
                    'Select your preferred locations and clubs. These choices help you discover and create matches at those clubs.'}
            </Text>

            {/* Locations dropdown */}
            <View style={{ marginBottom: 16 }}>
                <Text style={{ color: colors.text, marginBottom: 6 }}>
                    {t('locations') ?? 'Locations'}
                </Text>

                {/* Dropdown head */}
                <Pressable
                    onPress={() => !loading && setOpen((v) => !v)}
                    disabled={loading}
                    style={{
                        paddingVertical: 10,
                        paddingHorizontal: 12,
                        borderRadius: 10,
                        borderWidth: 1,
                        borderColor: colors.border,
                        backgroundColor: isDark ? '#0B0B0E' : '#fff',
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        opacity: loading ? 0.7 : 1,
                    }}
                >
                    <Text style={{ color: colors.text }}>{dropdownLabel}</Text>
                    {loading ? (
                        <ActivityIndicator />
                    ) : (
                        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.text} />
                    )}
                </Pressable>

                {/* Dropdown body */}
                {open && !loading && (
                    <View
                        style={{
                            marginTop: 6,
                            borderRadius: 10,
                            borderWidth: 1,
                            borderColor: colors.border,
                            backgroundColor: isDark ? '#0B0B0E' : '#fff',
                            overflow: 'hidden',
                        }}
                    >
                        {locations.length === 0 ? (
                            <View style={{ padding: 12 }}>
                                <Text style={{ color: isDark ? '#D1D5DB' : '#6B7280' }}>
                                    {t('noLocationsConfigured') ?? 'No locations configured'}
                                </Text>
                            </View>
                        ) : (
                            locations.map((loc, idx) => (
                                <Pressable
                                    key={loc}
                                    onPress={() => {
                                        setSelectedLocation(loc);
                                        setOpen(false);
                                    }}
                                    style={{
                                        paddingVertical: 10,
                                        paddingHorizontal: 12,
                                        borderBottomWidth: idx === locations.length - 1 ? 0 : 1,
                                        borderBottomColor: colors.border,
                                        backgroundColor:
                                            selectedLocation === loc ? (isDark ? '#111318' : '#F9FAFB') : 'transparent',
                                    }}
                                >
                                    <Text style={{ color: colors.text }}>{loc}</Text>
                                </Pressable>
                            ))
                        )}
                    </View>
                )}
            </View>

            {/* Clubs checklist for selected location */}
            <View style={{ marginBottom: 16 }}>
                <Text style={{ color: colors.text, marginBottom: 6 }}>
                    {t('club') ?? 'Club'}
                </Text>

                {loading ? (
                    <ActivityIndicator />
                ) : !selectedLocation ? (
                    <Text style={{ color: isDark ? '#D1D5DB' : '#6B7280' }}>
                        {t('selectLocationFirst') ?? 'Select a location first'}
                    </Text>
                ) : clubsInSelected.length === 0 ? (
                    <Text style={{ color: isDark ? '#D1D5DB' : '#6B7280' }}>
                        {t('noClubsHere') ?? 'No clubs in this location'}
                    </Text>
                ) : (
                    clubsInSelected.map(({ name }) => {
                        const checked = selectedNamesSet.has(name);
                        return (
                            <Pressable key={name} onPress={() => toggleClub(name)}>
                                <Row>
                                    <Text style={{ color: colors.text, fontWeight: '600' }}>{name}</Text>
                                    <Ionicons
                                        name={checked ? 'checkbox' : 'square-outline'}
                                        size={22}
                                        color={checked ? colors.primary : colors.text}
                                    />
                                </Row>
                            </Pressable>
                        );
                    })
                )}
            </View>

            {/* Save */}
            <Pressable
                disabled={!canSave || saving}
                onPress={onSave}
                style={{
                    alignSelf: 'flex-start',
                    paddingVertical: 12,
                    paddingHorizontal: 18,
                    borderRadius: 10,
                    backgroundColor: canSave ? colors.primary : colors.border,
                    opacity: saving ? 0.7 : 1,
                }}
            >
                <Text style={{ color: '#fff', fontWeight: '800' }}>
                    {saving ? (t('working') ?? 'Working…') : (t('save') ?? 'Save')}
                </Text>
            </Pressable>
        </Screen>
    );
}
