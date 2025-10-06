// app/_layout.tsx

import React from 'react';
import { Slot } from 'expo-router';
import { AuthProvider, useAuth } from '@/src/context/AuthContext';
import { I18nProvider } from '@/src/context/I18nContext';
import { ThemeProvider, useTheme } from '@/src/context/ThemeContext';
import { ActivityIndicator, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

function Gate() {
  const { loading } = useAuth();
  const { isDark } = useTheme();
  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Slot />
    </>
  );
}

export default function Root() {
  return (
    <SafeAreaProvider>
      <I18nProvider>
        <ThemeProvider>
          <AuthProvider>
            <Gate />
          </AuthProvider>
        </ThemeProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}
