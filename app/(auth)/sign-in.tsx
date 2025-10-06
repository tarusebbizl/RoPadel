// app/(auth)/sign-in.tsx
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
} from 'react-native';
import { useAuth } from '@/src/context/AuthContext';
import { Link, Redirect } from 'expo-router';
import { useT } from '@/src/context/I18nContext';

export default function SignIn() {
  const { user, signIn } = useAuth();
  const t = useT();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Redirect href="/(protected)" />;

  const onSubmit = async () => {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) return Alert.alert('Error', 'Please enter your email.');
    if (!password) return Alert.alert('Error', 'Please enter your password.');

    try {
      setSubmitting(true);
      await signIn(trimmed, password);
    } catch (e: any) {
      // Friendly mapping for common Firebase codes
      const msg =
        e?.code === 'auth/invalid-email'
          ? 'Invalid email.'
          : e?.code === 'auth/user-disabled'
            ? 'This account is disabled.'
            : e?.code === 'auth/user-not-found'
              ? 'No account found with that email.'
              : e?.code === 'auth/wrong-password' || e?.code === 'auth/invalid-credential'
                ? 'Incorrect email or password.'
                : e?.code === 'auth/network-request-failed'
                  ? 'Network error – please try again.'
                  : e?.message ?? 'Sign-in failed';
      Alert.alert('Error', msg);
    } finally {
      setSubmitting(false);
    }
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
          <Text style={{ fontSize: 24, textAlign: 'center' }}>{t('signIn')}</Text>

          <Text>{t('email')}</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            autoComplete="email"
            returnKeyType="next"
            editable={!submitting}
            style={{ borderWidth: 1, borderRadius: 8, padding: 10 }}
          />

          <Text>{t('password')}</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            textContentType="password"
            autoComplete="password"
            returnKeyType="go"
            onSubmitEditing={onSubmit}
            editable={!submitting}
            style={{ borderWidth: 1, borderRadius: 8, padding: 10 }}
          />

          <Button title={submitting ? 'Signing in...' : t('continue')} onPress={onSubmit} disabled={submitting} />

          <Text style={{ textAlign: 'center', marginTop: 16 }}>
            {t('noAccount')} <Link href="/(auth)/sign-up">{t('signUp')}</Link>
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
