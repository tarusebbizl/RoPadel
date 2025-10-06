import React from 'react';
import { Pressable, View, Text, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import type { ReactNode } from 'react';
import { Image } from 'expo-image';
import { radius, spacing, text } from './tokens';
import { useTheme } from '@/src/context/ThemeContext';

export function Button({
  label,
  onPress,
  disabled,
  kind = 'primary', // 'primary' | 'dark' | 'ghost'
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  kind?: 'primary' | 'dark' | 'ghost';
}) {
  const { colors } = useTheme();
  const bg =
    kind === 'primary' ? (disabled ? '#D1D5DB' : '#2563EB')
    : kind === 'dark' ? (disabled ? '#4B5563' : '#111827')
    : 'transparent';

  const borderWidth = kind === 'ghost' ? 1 : 0;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={{
        backgroundColor: bg,
        paddingVertical: spacing.md,
        borderRadius: radius.md,
        alignItems: 'center',
        borderWidth,
        borderColor: colors.border,
        opacity: disabled ? 0.8 : 1,
      }}
    >
      <Text style={{ color: kind === 'ghost' ? colors.text : '#fff', fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

export function Section({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.lg,
        backgroundColor: colors.surface,
        padding: spacing.lg,
        marginBottom: spacing.md,
      }}
    >
      {!!title && <Text style={{ fontSize: text.lg, fontWeight: '700', marginBottom: spacing.sm, color: colors.text }}>{title}</Text>}
      {children}
    </View>
  );
}

export function Avatar({
  uri,
  name,
  size = 28,
}: {
  uri?: string | null;
  name?: string;
  size?: number;
}) {
  const initial = name?.[0]?.toUpperCase?.() ?? '?';
  const borderRadius = size / 2;
  if (uri) return <Image source={{ uri }} style={{ width: size, height: size, borderRadius, marginRight: spacing.sm }} />;
  return (
    <View style={{
      width: size, height: size, borderRadius, marginRight: spacing.sm,
      alignItems: 'center', justifyContent: 'center', backgroundColor: '#e5e7eb',
    }}>
      <Text style={{ fontWeight: '700', color: '#111' }}>{initial}</Text>
    </View>
  );
}

export function Chip({
  name,
  subtitle,
  photoURL,
  selected,
  onPress,
}: {
  name: string;
  subtitle?: string;
  photoURL?: string | null;
  selected?: boolean;
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: selected ? colors.primary : colors.border,
        backgroundColor: selected ? colors.primary : colors.surface,
        paddingVertical: 6,
        paddingHorizontal: 10,
        borderRadius: radius.pill,
        marginRight: 8,
        marginBottom: 8,
      }}
    >
      <Avatar uri={photoURL ?? undefined} name={name} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Text
          numberOfLines={1}
          style={{ fontWeight: '600', maxWidth: 120, color: selected ? '#fff' : colors.text }}
        >
          {name || '—'}
        </Text>
        {!!subtitle && (
          <Text
            style={{
              fontSize: text.xs,
              borderWidth: 1,
              paddingHorizontal: 6,
              paddingVertical: 2,
              borderRadius: radius.sm,
              color: selected ? '#fff' : colors.text,
              borderColor: selected ? '#fff' : colors.border,
            }}
          >
            {subtitle}
          </Text>
        )}
      </View>
    </Pressable>
  );
}
