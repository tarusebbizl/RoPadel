// src/components/game/GameHeader.tsx
import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { Feather } from '@expo/vector-icons';

type Props = {
  titleText: string;
  colors: { primary: string; text: string };
  isLive: boolean;
  minsToStart: number | null;
  startMs: number;
  onBack: () => void;
  startsInLabel: (m: number) => string;
  liveLabel: string;

  onRightAction?: () => void; // handler for share
};

export default function GameHeader({
  titleText,
  colors,
  isLive,
  minsToStart,
  startMs,
  onBack,
  startsInLabel,
  liveLabel,
  onRightAction,
}: Props) {
  return (
    <>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          marginBottom: 8,
        }}
      >
        {/* Left: Back */}
        <Pressable onPress={onBack} style={{ padding: 8, marginRight: 8 }}>
          <Text style={{ color: colors.primary, fontSize: 16 }}>←</Text>
        </Pressable>

        {/* Middle: Title + LIVE */}
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 36 }}>
          <Text
            style={{
              fontSize: 16, // smaller title
              fontWeight: '600',
              color: colors.text,
              flexShrink: 1,
            }}
            numberOfLines={1}
          >
            {titleText}
          </Text>

          {isLive && (
            <Text
              style={{
                marginLeft: 8,
                paddingHorizontal: 8,
                paddingVertical: 4,
                borderRadius: 6,
                backgroundColor: '#E11D48',
                color: '#fff',
                fontWeight: '800',
                fontSize: 12,
              }}
            >
              {liveLabel}
            </Text>
          )}
        </View>

        {/* Right: Share icon */}
        {onRightAction && (
          <Pressable
            onPress={onRightAction}
            hitSlop={8}
            style={{ paddingHorizontal: 8, paddingVertical: 6, marginLeft: 8 }}
          >
            <Feather name="share-2" size={18} color={colors.primary} />
          </Pressable>
        )}
      </View>

      {minsToStart !== null && Date.now() < startMs && (
        <Text style={{ color: colors.text, opacity: 0.7, marginBottom: 8 }}>
          {startsInLabel(minsToStart)}
        </Text>
      )}
    </>
  );
}
