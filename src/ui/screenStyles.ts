// src/ui/screenStyles.ts
import { StyleSheet } from 'react-native';
import type { TextStyle, ViewStyle } from 'react-native';
import { useTheme } from '@/src/context/ThemeContext';
import { radius, spacing } from './tokens';

type Styles = {
  loading: ViewStyle;
  errorText: TextStyle;

  headerRow: ViewStyle;
  headerBack: ViewStyle;
  headerBackText: TextStyle;
  headerTitle: TextStyle;

  card: ViewStyle;
  section: ViewStyle;
  sectionTitle: TextStyle;
  hintText: TextStyle;

  teamRow: ViewStyle;

  button: ViewStyle;
  buttonText: TextStyle;

  footer: ViewStyle;
};

export function useScreenStyles() {
  const { colors } = useTheme();

  return StyleSheet.create<Styles>({
    loading: { paddingVertical: 24, alignItems: 'center' },

    errorText: { color: '#e53935', margin: spacing.md },

    headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
    headerBack: { padding: spacing.sm, marginRight: spacing.sm },
    headerBackText: { fontSize: 16, color: '#2563EB' },
    headerTitle: { fontSize: 14, fontWeight: '700' },

    card: {
      borderWidth: 1,
      borderRadius: radius.md,
      padding: spacing.lg,
      gap: 6,
      marginBottom: spacing.md,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },

    section: {
      borderWidth: 1,
      borderRadius: radius.md,
      padding: spacing.lg,
      marginBottom: spacing.md,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },

    sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: spacing.sm },
    hintText: { opacity: 0.6, marginBottom: spacing.sm, fontSize: 12 },

    teamRow: { flexDirection: 'row', gap: spacing.md },

    button: {
      paddingVertical: spacing.md,
      borderRadius: radius.md,
      alignItems: 'center',
    },
    buttonText: { color: '#ffffff', fontWeight: '700' },

    footer: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      padding: spacing.md,
      borderTopWidth: 1,
      gap: spacing.sm,
      backgroundColor: colors.surface,
      borderTopColor: colors.border,
    },
  });
}
