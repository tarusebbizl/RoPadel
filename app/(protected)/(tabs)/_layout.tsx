// app/(protected)/(tabs)/_layout.tsx
import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useT } from '@/src/context/I18nContext';
import { useTheme } from '@/src/context/ThemeContext';
import { Platform, StatusBar } from 'react-native';

export default function TabsLayout() {
  const t = useT();
  const { colors, isDark } = useTheme();

  return (
    <>
      {Platform.OS === 'android' && (
        <StatusBar
          backgroundColor={colors.header}
          barStyle={isDark ? 'light-content' : 'dark-content'}
          translucent={false} // keep header below the status bar
        />
      )}

      <Tabs
        screenOptions={{
          headerShown: true,
          headerTitle: t('appName'),
          headerTitleAlign: 'center',
          headerTitleStyle: { fontSize: 18, fontWeight: '700' },

          // clean bottom border instead of shadow
          headerShadowVisible: false,
          headerStyle: {
            backgroundColor: colors.header,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
            // (optional) tighten the header a bit; Android default is tall
            height: Platform.OS === 'android' ? 52 : undefined,
          },

          // IMPORTANT for Android: prevents extra status-bar spacing in header
          headerStatusBarHeight: Platform.OS === 'android' ? 0 : undefined,

          headerTintColor: colors.headerText,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: isDark ? '#9CA3AF' : '#6B7280',
          tabBarStyle: { backgroundColor: colors.tabBar, borderTopColor: colors.border },
          sceneStyle: { backgroundColor: colors.background },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: t('home') ?? 'Home',
            tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" size={size} color={color} />,
          }}
        />
        <Tabs.Screen
          name="new-game"
          options={{
            title: t('newGame') ?? 'New Game',
            tabBarIcon: ({ color, size }) => <Ionicons name="tennisball-outline" size={size} color={color} />,
          }}
        />
        <Tabs.Screen
          name="account"
          options={{
            title: t('account') ?? 'Account',
            tabBarIcon: ({ color, size }) => <Ionicons name="person-circle-outline" size={size} color={color} />,
          }}
        />
      </Tabs>
    </>
  );
}
