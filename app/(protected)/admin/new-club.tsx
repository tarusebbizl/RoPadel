// expo/RoPadel/app/(protected)/admin/new-club.tsx

// import React, { useState } from 'react';
import { useState } from 'react';
import { View, Text, TextInput, Pressable, Switch, Alert, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import Screen from '@/src/components/Screen';
import { useTheme } from '@/src/context/ThemeContext';
import { useT } from '@/src/context/I18nContext';
import { db } from '@/src/firebase/config';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import type { Club } from '@/src/types/club';

export default function NewClubScreen() {
  const { colors, isDark } = useTheme();
  const t = useT();
  const router = useRouter();

  const [form, setForm] = useState<Partial<Club>>({
    name: '',
    location: '',
    address: '',
    isActive: true,
    calendarSettings: {
      enabled: false,
      timeZone: 'Europe/Bucharest'
    }
  });

  const onSave = async () => {
    if (!form.name?.trim() || !form.location?.trim()) {
      Alert.alert('Error', 'Name and location are required');
      return;
    }

    try {
      await addDoc(collection(db, 'clubs'), {
        ...form,
        createdAt: serverTimestamp()
      });

      Alert.alert('Success', 'Club created', [
        { text: 'OK', onPress: () => router.back() }
      ]);
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  };

  return (
    <Screen>
      <ScrollView style={{ flex: 1 }}>
        <View style={{ gap: 20, padding: 16 }}>
          {/* Basic Info */}
          <View style={{ gap: 12 }}>
            <Text style={{ fontSize: 18, fontWeight: '600', color: colors.text }}>
              Club Information
            </Text>
            
            <TextInput
              value={form.name}
              onChangeText={name => setForm(f => ({ ...f, name }))}
              placeholder="Club Name"
              style={{
                padding: 12,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: colors.border,
                color: colors.text,
                backgroundColor: colors.surface
              }}
            />

            <TextInput
              value={form.location}
              onChangeText={location => setForm(f => ({ ...f, location }))}
              placeholder="Location (City)"
              style={{
                padding: 12,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: colors.border,
                color: colors.text,
                backgroundColor: colors.surface
              }}
            />

            <TextInput
              value={form.address}
              onChangeText={address => setForm(f => ({ ...f, address }))}
              placeholder="Full Address"
              style={{
                padding: 12,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: colors.border,
                color: colors.text,
                backgroundColor: colors.surface
              }}
            />
          </View>

          {/* Calendar Settings */}
          <View style={{ gap: 12 }}>
            <Text style={{ fontSize: 18, fontWeight: '600', color: colors.text }}>
              Calendar Settings
            </Text>

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ color: colors.text }}>Enable Calendar</Text>
              <Switch
                value={form.calendarSettings?.enabled}
                onValueChange={enabled => 
                  setForm(f => ({
                    ...f,
                    calendarSettings: { ...f.calendarSettings, enabled }
                  }))
                }
              />
            </View>
          </View>

          {/* Save Button */}
          <Pressable
            onPress={onSave}
            style={{
              backgroundColor: colors.primary,
              padding: 16,
              borderRadius: 8,
              marginTop: 20
            }}
          >
            <Text style={{ color: '#fff', textAlign: 'center', fontWeight: '600' }}>
              Create Club
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </Screen>
  );
}