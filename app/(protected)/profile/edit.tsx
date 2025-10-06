// app/(protected)/profile/edit.tsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { useTheme } from '@/src/context/ThemeContext';
import { useT } from '@/src/context/I18nContext';
import { useAuth } from '@/src/context/AuthContext';
import { useRouter } from 'expo-router';
import { db, storage } from '@/src/firebase/config';
import { doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import type { Player } from '@/src/types/player';
import Screen from '@/src/components/Screen';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';

type Gender = Player['gender'];
type Hand = Player['hand'];
type Size = Player['tshirtSize'];

export const options = { headerShown: true, title: 'Edit Profile' }; // ✅ native header title

export default function EditProfile() {
  const t = useT();
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const [player, setPlayer] = useState<Player | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState<Gender>('');
  const [hand, setHand] = useState<Hand>('');
  const [size, setSize] = useState<Size>('');

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const refDoc = doc(db, 'players', user.uid);
      const snap = await getDoc(refDoc);
      if (snap.exists()) {
        const p = snap.data() as Player;
        setPlayer(p);
        setName(p.name ?? '');
        setPhone(p.phone ?? '');
        setGender((p.gender as Gender) ?? '');
        setHand((p.hand as Hand) ?? '');
        setSize((p.tshirtSize as Size) ?? '');
      }
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const canSave = useMemo(() => !!name.trim(), [name]);

  const save = useCallback(async () => {
    if (!user) return;
    if (!canSave) {
      Alert.alert('Missing info', 'Name is required.');
      return;
    }
    try {
      const refDoc = doc(db, 'players', user.uid);
      await updateDoc(refDoc, {
        name: name.trim(),
        phone: phone.trim(),
        gender,
        hand,
        tshirtSize: size,
        updatedAt: serverTimestamp(),
        profileCompleted: true,
      });
      Alert.alert('Success', 'Profile updated');
      router.back();
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Failed to update profile');
    }
  }, [user, name, phone, gender, hand, size, router, canSave]);

  // Pick from library and upload to Firebase Storage, then save photoURL
  const pickAndUploadPhoto = useCallback(async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.9,
      });
      if (result.canceled) return;

      const asset = result.assets?.[0];
      if (!asset?.uri || !user) return;

      setUploading(true);

      // turn file:// URI into a Blob
      const resp = await fetch(asset.uri);
      const blob = await resp.blob();

      // Use a stable path per user; keep/guess extension if available
      const ext = (asset.fileName?.split('.').pop() || 'jpg').toLowerCase();
      const fileRef = ref(storage, `users/${user.uid}/profile.${ext}`);

      await uploadBytes(fileRef, blob);
      const url = await getDownloadURL(fileRef);

      // Save to Firestore (updatedAt required by rules)
      const refDoc = doc(db, 'players', user.uid);
      await updateDoc(refDoc, {
        photoURL: url,
        updatedAt: serverTimestamp(),
      });

      // Update local state so UI refreshes immediately
      setPlayer((p) => (p ? ({ ...p, photoURL: url } as Player) : p));
      Alert.alert('Success', 'Photo updated');
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Failed to upload photo');
    } finally {
      setUploading(false);
    }
  }, [user]);

  const Chip = ({
    text,
    active,
    onPress,
  }: { text: string; active: boolean; onPress: () => void }) => (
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

  return (
    <Screen onRefresh={load} includeTopInset>
      {/* Custom header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
        <Pressable onPress={() => router.back()} style={{ padding: 6, marginRight: 8 }}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700' }}>
          {t('editProfile') ?? 'Edit Profile'}
        </Text>
      </View>

      {/* Profile Photo Display */}
      <View style={{ 
        alignItems: 'center', 
        marginBottom: 24 
      }}>
        {player?.photoURL ? (
          <Image
            source={{ uri: player.photoURL }}
            style={{
              width: 120,
              height: 120,
              borderRadius: 60,
              backgroundColor: colors.surface,
              borderWidth: 2,
              borderColor: colors.border,
            }}
            contentFit="cover"
            transition={200}
          />
        ) : (
          <View style={{
            width: 120,
            height: 120,
            borderRadius: 60,
            backgroundColor: colors.surface,
            borderWidth: 2,
            borderColor: colors.border,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <Ionicons name="person-outline" size={50} color={colors.text} />
          </View>
        )}
        
        {/* Change photo button */}
        <Pressable
          onPress={pickAndUploadPhoto}
          disabled={uploading}
          style={{
            marginTop: 12,
            paddingVertical: 8,
            paddingHorizontal: 16,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.surface,
            opacity: uploading ? 0.6 : 1,
            flexDirection: 'row',
            alignItems: 'center',
          }}
        >
          <Ionicons 
            name="camera-outline" 
            size={16} 
            color={colors.text} 
            style={{ marginRight: 6 }} 
          />
          <Text style={{ color: colors.text, fontWeight: '600', fontSize: 14 }}>
            {uploading ? 'Uploading…' : (player?.photoURL ? 'Change Photo' : 'Add Photo')}
          </Text>
        </Pressable>
      </View>

      {/* Name */}
      <Text style={{ color: colors.text, marginBottom: 6 }}>{t('name') ?? 'Name'}</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder={t('name') ?? 'Name'}
        style={{
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: 10,
          padding: 12,
          color: colors.text,
          backgroundColor: isDark ? '#0B0B0E' : '#fff',
          marginBottom: 12,
        }}
      />

      {/* Phone */}
      <Text style={{ color: colors.text, marginBottom: 6 }}>{t('phone') ?? 'Phone'}</Text>
      <TextInput
        value={phone}
        onChangeText={setPhone}
        placeholder={t('phone') ?? 'Phone'}
        keyboardType="phone-pad"
        style={{
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: 10,
          padding: 12,
          color: colors.text,
          backgroundColor: isDark ? '#0B0B0E' : '#fff',
          marginBottom: 12,
        }}
      />

      {/* Gender */}
      <Text style={{ color: colors.text, marginBottom: 6 }}>{t('gender') ?? 'Gender'}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 12 }}>
        {['male', 'female', 'other', ''].map((g) => (
          <Chip key={g || 'na'} text={g || '—'} active={gender === g} onPress={() => setGender(g)} />
        ))}
      </View>

      {/* Hand */}
      <Text style={{ color: colors.text, marginBottom: 6 }}>{t('hand') ?? 'Hand'}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 12 }}>
        {['right', 'left', ''].map((h) => (
          <Chip key={h || 'na'} text={h || '—'} active={hand === h} onPress={() => setHand(h)} />
        ))}
      </View>

      {/* T-Shirt size */}
      <Text style={{ color: colors.text, marginBottom: 6 }}>{t('tshirt') ?? 'T-Shirt'}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 20 }}>
        {['XS', 'S', 'M', 'L', 'XL', 'XXL', ''].map((s) => (
          <Chip key={s || 'na'} text={s || '—'} active={size === s} onPress={() => setSize(s)} />
        ))}
      </View>

      {/* Save */}
      <Pressable
        disabled={!canSave || loading}
        onPress={save}
        style={{
          alignSelf: 'flex-start',
          paddingVertical: 12,
          paddingHorizontal: 18,
          borderRadius: 10,
          backgroundColor: canSave ? colors.primary : colors.border,
          opacity: loading ? 0.7 : 1,
        }}
      >
        <Text style={{ color: '#fff', fontWeight: '800' }}>{t('save') ?? 'Save'}</Text>
      </Pressable>
    </Screen>
  );
}