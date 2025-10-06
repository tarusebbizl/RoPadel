// src/components/game/PreGamePanel.tsx
import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import type { PlayerInfo } from '@/src/types';

type Colors = { surface: string; border: string; text: string; primary: string };

type Props = {
  colors: Colors;
  club?: string;
  location?: string;
  dateLabel: string;
  startStr: string;
  endStr: string;
  notes?: string;

  players: PlayerInfo[];
  reserves: PlayerInfo[];
  maxPlayers: number;
  playersCount: number;
  placeholderSpots: string[];

  // i18n labels
  playersCountLabel: string;
  playersLabel: string;
  reservesLabel: string;
  shareLabel: string;
  joinLeaveLabel?: string;

  // actions
  onJoinLeave?: () => void;
  onShare: () => void;

  // state
  joinLeaveDisabled?: boolean;

  // Start match
  startLabel?: string;       // undefined hides button
  onStart?: () => void;
  startDisabled?: boolean;   // <— we’ll use this now
};

export default function PreGamePanel({
  colors, club, location, dateLabel, startStr, endStr, notes,
  players, reserves, maxPlayers, playersCount, placeholderSpots,
  playersCountLabel, playersLabel, reservesLabel, shareLabel, joinLeaveLabel,
  onJoinLeave, onShare, joinLeaveDisabled,
  startLabel, onStart, startDisabled,   // <— include here
}: Props) {
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: 1,
        borderRadius: 12,
        padding: 16,
        gap: 8,
      }}
    >
      {!!club && (
        <Text style={{ color: colors.text }}>
          📍 {club} {location ? `– ${location}` : ''}
        </Text>
      )}
      {!!dateLabel && <Text style={{ color: colors.text }}>🗓️ {dateLabel}</Text>}
      <Text style={{ color: colors.text }}>
        🕒 {startStr}{endStr !== '--:--' ? ` - ${endStr}` : ''}
      </Text>
      <Text style={{ color: colors.text }}>
        {playersCountLabel}
      </Text>
      {!!notes && <Text style={{ color: colors.text }}>📝 {notes}</Text>}

      {/* Players */}
      <Text style={[styles.sectionLabel, { color: colors.text, marginTop: 12 }]}>
        {playersLabel}:
      </Text>
      {(players ?? []).map((p) => (
        <Text key={p.uid} style={[styles.item, { color: colors.text }]}>
          • {p.name} {typeof p.elo !== 'undefined' ? `(ELO: ${p.elo})` : ''}
        </Text>
      ))}
      {placeholderSpots.map((s, i) => (
        <Text key={`spot-${i}`} style={[styles.item, { color: colors.text, opacity: 0.6 }]}>• {s}</Text>
      ))}

      {/* Reserves */}
      {(reserves?.length ?? 0) > 0 && (
        <>
          <Text style={[styles.sectionLabel, { color: colors.text, marginTop: 12 }]}>
            {reservesLabel}:
          </Text>
          {(reserves ?? []).map((r) => (
            <Text key={r.uid} style={[styles.item, { color: colors.text }]}>
              • {r.name} {typeof r.elo !== 'undefined' ? `(ELO: ${r.elo})` : ''}
            </Text>
          ))}
        </>
      )}

      {/* Join/Leave (optional) */}
      {joinLeaveLabel && onJoinLeave && (
        <Pressable
          onPress={onJoinLeave}
          disabled={!!joinLeaveDisabled}
          style={[
            styles.button,
            {
              backgroundColor: joinLeaveDisabled ? colors.border : colors.primary,
              opacity: joinLeaveDisabled ? 0.7 : 1,
            },
          ]}
        >
          <Text style={styles.buttonText}>{joinLeaveLabel}</Text>
        </Pressable>
      )}

      {/* Start (optional) */}
      {startLabel && onStart && (
        <Pressable
          onPress={onStart}
          disabled={!!startDisabled}
          style={[
            styles.button,
            {
              backgroundColor: startDisabled ? colors.border : colors.primary,
              opacity: startDisabled ? 0.7 : 1,
            },
          ]}
        >
          <Text style={styles.buttonText}>{startLabel}</Text>
        </Pressable>
      )}

      {/* Share */}
      <Pressable onPress={onShare} style={[styles.button, { backgroundColor: colors.primary }]}>
        <Text style={styles.buttonText}>{shareLabel}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionLabel: { fontSize: 16, fontWeight: '600' },
  item: { fontSize: 15, marginLeft: 8, marginBottom: 2 },
  button: { marginTop: 12, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  buttonText: { color: '#ffffff', fontWeight: '700' },
});
