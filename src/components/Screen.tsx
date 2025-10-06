// src/components/Screen.tsx
import React from 'react';
import { Platform, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView, type Edges } from 'react-native-safe-area-context';
import { useTheme } from '@/src/context/ThemeContext';

type Props = {
  children: React.ReactNode;
  onRefresh?: () => Promise<void> | void;
  includeTopInset?: boolean;
  noScroll?: boolean;
  padded?: boolean; // ⬅️ add
};

export default function Screen({
  children,
  onRefresh,
  includeTopInset = false,
  noScroll = false,
  padded = true, // ⬅️ default true
}: Props) {
  const { colors } = useTheme();
  const [refreshing, setRefreshing] = React.useState(false);

  const handleRefresh = async () => {
    if (!onRefresh) return;
    try {
      setRefreshing(true);
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const edges: Edges = includeTopInset
    ? ['top', 'right', 'left', 'bottom']
    : ['right', 'left', 'bottom'];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={edges}>
      {noScroll ? (
        <View style={{ flex: 1, padding: padded ? 16 : 0 }}>
          {children}
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 16 }}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                tintColor={colors.text}
                titleColor={colors.text}
                progressViewOffset={Platform.OS === 'android' ? 0 : 0}
              />
            ) : undefined
          }
        >
          {children}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
