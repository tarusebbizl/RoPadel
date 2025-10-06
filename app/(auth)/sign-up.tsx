// app/(auth)/sign-up.tsx
import React, { useState } from 'react';
import {
  View,
  TextInput,
  Button,
  Text,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Pressable,
} from 'react-native';
import { useAuth } from '@/src/context/AuthContext';
import { Link, Redirect } from 'expo-router';
import { useT, useI18n } from '@/src/context/I18nContext';

// Firestore
import { auth, db } from '@/src/firebase/config';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';

// Rating helpers
import { seedInitialRating, type Experience } from '@/src/utils/rating';

export default function SignUp() {
  const { user, signUp } = useAuth();
  const t = useT();
  const { lang, setLang } = useI18n();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [exp, setExp] = useState<Experience>('beginner');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Redirect href="/(protected)/(tabs)" />;

  const onSubmit = async () => {
    if (!name.trim()) return Alert.alert('Error', 'Please enter your name.');
    if (!phone.trim()) return Alert.alert('Error', 'Please enter your phone number.');
    if (!email.trim()) return Alert.alert('Error', 'Please enter your email.');
    if (!password || password.length < 6)
      return Alert.alert('Error', 'Password must be at least 6 characters.');

    try {
      setSubmitting(true);

      // 1) Firebase Auth
      await signUp(email.trim(), password, name.trim(), phone.trim());

      // 2) Player profile with seeded rating
      const current = auth.currentUser;
      if (!current) throw new Error('No authenticated user after sign-up.');

      const { level, elo } = await seedInitialRating(exp);

      const playerRef = doc(db, 'players', current.uid);
      await setDoc(playerRef, {
        uid: current.uid,
        email: current.email ?? email.trim(),
        name: name.trim(),
        phone: phone.trim(),
        gender: '',
        hand: '',
        tshirtSize: '',
        photoURL: current.photoURL ?? '',
        role: 'player',
        elo,
        level, // UI shows 1 decimal
        credits: 0,
        profileCompleted: false,
        preferredClubs: [],
        gamesWon: 0,
        gamesLost: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (e: any) {
      const msg =
        e?.code === 'auth/email-already-in-use' ? 'This email is already registered.' :
          e?.code === 'auth/invalid-email' ? 'Invalid email.' :
            e?.code === 'auth/weak-password' ? 'Password is too weak.' :
              e?.code === 'auth/network-request-failed' ? 'Network error. Please try again.' :
                e?.message ?? 'Sign-up failed';
      Alert.alert('Error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const Option = ({ value, title, subtitle }: { value: Experience; title: string; subtitle: string }) => {
    const active = exp === value;
    return (
      <Pressable
        onPress={() => setExp(value)}
        disabled={submitting}
        style={{
          borderWidth: 1,
          borderRadius: 10,
          padding: 12,
          borderColor: active ? '#2563eb' : '#ccc',
          backgroundColor: active ? '#e6f0ff' : 'transparent',
        }}
      >
        <Text style={{ fontWeight: '700' }}>{title}</Text>
        <Text style={{ opacity: 0.7, marginTop: 2 }}>{subtitle}</Text>
      </Pressable>
    );
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: '#fff' }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          padding: 16,
          justifyContent: 'center',
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ gap: 12 }}>


          <Text style={{ fontSize: 24, textAlign: 'center' }}>{t('signUp')}</Text>
          {/* Top row: Language switcher */}
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
            <Button title="EN" onPress={() => setLang('en')} disabled={lang === 'en' || submitting} />
            <Button title="RO" onPress={() => setLang('ro')} disabled={lang === 'ro' || submitting} />
          </View>
          <Text>{t('name')}</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            autoCapitalize="words"
            editable={!submitting}
            style={{ borderWidth: 1, borderRadius: 8, padding: 10 }}
          />

          <Text>{t('phone')}</Text>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            editable={!submitting}
            style={{ borderWidth: 1, borderRadius: 8, padding: 10 }}
          />

          <Text>{t('email')}</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            editable={!submitting}
            style={{ borderWidth: 1, borderRadius: 8, padding: 10 }}
          />

          <Text>{t('password')}</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            editable={!submitting}
            style={{ borderWidth: 1, borderRadius: 8, padding: 10 }}
          />

          {/* Level self-assessment (localized) */}
          <Text style={{ marginTop: 8, fontWeight: '700' }}>
            {t('level_prompt')}
          </Text>
          <View style={{ gap: 8 }}>
            <Option
              value="beginner"
              title={`${t('level_beginner')} — ${t('startAt', { level: '5.5' })}`}
              subtitle={t('level_beginner_desc')}
            />
            <Option
              value="intermediate"
              title={`${t('level_intermediate')} — ${t('startAt', { level: '4.5' })}`}
              subtitle={t('level_intermediate_desc')}
            />
            <Option
              value="advanced"
              title={`${t('level_advanced')} — ${t('startAt', { level: '3.5' })}`}
              subtitle={t('level_advanced_desc')}
            />
            <Option
              value="expert"
              title={`${t('level_expert')} — ${t('startAt', { level: '2.5' })}`}
              subtitle={t('level_expert_desc')}
            />
          </View>

          <Button
            title={submitting ? t('creatingAccount') : t('continue')}
            onPress={onSubmit}
            disabled={submitting}
          />

          <Text style={{ textAlign: 'center', marginTop: 16 }}>
            {t('haveAccount')} <Link href="/(auth)/sign-in">{t('signIn')}</Link>
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
