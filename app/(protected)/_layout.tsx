// app/(protected)/_layout.tsx
import React from 'react';
import { Stack, Redirect } from 'expo-router';
import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
import { View, StyleSheet } from 'react-native';

export default function ProtectedLayout() {
  const { user } = useAuth();
  const { colors } = useTheme(); // removed isDark

  if (!user) return <Redirect href="/(auth)/sign-in" />;

  return (
    <Stack
      screenOptions={{
        headerShown: false,               // default off; screens can enable per-page
        headerTitleAlign: 'center',
        headerTintColor: colors.headerText,

        // Keep headerStyle narrow: only what the type allows (bg color)
        headerStyle: {
          backgroundColor: colors.header,
        },

        // Remove default shadow/hairline
        headerShadowVisible: false,

        // Custom background lets us draw a bottom border safely
        headerBackground: () => (
          <View
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: colors.header,
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: colors.border,
              },
            ]}
          />
        ),
      }}
    />
  );
}

