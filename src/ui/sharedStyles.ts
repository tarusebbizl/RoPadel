// expo/RoPadel/src/ui/sharedStyles.ts

import { StyleSheet, type ImageStyle, type ViewStyle, type TextStyle } from 'react-native';
import { radius, spacing, text } from './tokens';
import type { Colors } from '@/src/context/ThemeContext';

export const createSharedStyles = (colors: Colors) => {
    return StyleSheet.create({
        // Avatars
        avatar: {
            width: spacing.xl * 1.5,
            height: spacing.xl * 1.5,
            borderRadius: spacing.xl * 0.75,
            overflow: 'hidden',
            backgroundColor: colors.surface // Added for placeholder state
        } satisfies ImageStyle,

        smallAvatar: {
            width: spacing.lg,
            height: spacing.lg,
            borderRadius: spacing.lg * 0.5,
            overflow: 'hidden',
            backgroundColor: colors.surface
        } satisfies ImageStyle,

        chipAvatar: {
            width: spacing.lg,
            height: spacing.lg,
            borderRadius: spacing.lg * 0.5,
            overflow: 'hidden',
            backgroundColor: colors.surface
        } satisfies ImageStyle,

        // Cards
        card: {
            padding: spacing.lg,
            backgroundColor: colors.surface,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: colors.border,
        } as ViewStyle,

        // Typography
        heading: {
            fontSize: text.xl,
            fontWeight: 'bold',
            color: colors.text,
            marginBottom: spacing.lg
        } as TextStyle,

        subheading: {
            fontSize: text.lg,
            fontWeight: '600',
            color: colors.text,
            marginBottom: spacing.md
        } as TextStyle,

        body: {
            fontSize: text.md,
            color: colors.text
        } as TextStyle,

        caption: {
            fontSize: text.sm,
            color: colors.textSecondary
        } as TextStyle,
    });
};