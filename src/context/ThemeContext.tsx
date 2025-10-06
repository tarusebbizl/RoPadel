// src/context/ThemeContext.tsx
import React, { createContext, useContext, useMemo, useState, useEffect } from 'react';
import { useColorScheme } from 'react-native';
import * as SystemUI from 'expo-system-ui';

type Mode = 'system' | 'light' | 'dark';

export type Colors = {
  background: string;
  surface: string;
  text: string;
  textSecondary: string;
  header: string;
  headerText: string;
  tabBar: string;
  border: string;
  primary: string;
};

type Theme = {
  mode: Mode;
  setMode: (m: Mode) => void;
  isDark: boolean;
  colors: Colors;
};

const Ctx = createContext<Theme | null>(null);

export const useTheme = () => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme(); // 'light' | 'dark' | null
  const [mode, setMode] = useState<Mode>('system');

  const effective = mode === 'system' ? (system ?? 'light') : mode;
  const isDark = effective === 'dark';

  const colors: Colors = useMemo(
    () => ({
      background: isDark ? '#0B0B0E' : '#FFFFFF',
      surface:    isDark ? '#141418' : '#FFFFFF', // <-- card/sheet bg
      text:       isDark ? '#F3F4F6' : '#111827',
      textSecondary: isDark ? '#9CA3AF' : '#6B7280',
      header:     isDark ? '#111318' : '#FFFFFF',
      headerText: isDark ? '#F3F4F6' : '#111827',
      tabBar:     isDark ? '#111318' : '#FFFFFF',
      border:     isDark ? '#1F2937' : '#E5E7EB',
      primary:    isDark ? '#60A5FA' : '#2563EB',
    }),
    [isDark]
  );

  useEffect(() => {
    // Sync native background to avoid white flashes on route changes
    SystemUI.setBackgroundColorAsync(colors.background);
  }, [colors.background]);

  const value = useMemo<Theme>(() => ({ mode, setMode, isDark, colors }), [mode, isDark, colors]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
