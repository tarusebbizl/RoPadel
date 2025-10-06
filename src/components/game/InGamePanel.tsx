// src/components/game/InGamePanel.tsx
import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import type { PlayerInfo } from '@/src/types';

type Props = {
  colors: { surface: string; border: string; text: string; primary: string };
  club?: string;
  location?: string;
  dateLabel: string;
  startStr: string;
  endStr: string;
  teams?: { team1: PlayerInfo[]; team2: PlayerInfo[] };
  score?: { team1: number[]; team2: number[] };
  onShare: () => void;
  shareLabel: string;
  canScore: boolean;
  scoreLabel: string;
  onOpenScore: () => void;
  playersLabel: string;
  reservesLabel: string; // if you still want to show reserves
};

export default function InGamePanel({
  colors, club, location, dateLabel, startStr, endStr,
  teams, score, onShare, shareLabel, canScore, scoreLabel,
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

      {/* Teams */}
      {teams && (
        <>
          <Text style={[styles.sectionLabel, { color: colors.text, marginTop: 12 }]}>Team 1:</Text>
          {teams.team1.map((p) => (
            <Text key={p.uid} style={[styles.item, { color: colors.text }]}>
              • {p.name} {typeof p.elo !== 'undefined' ? `(ELO: ${p.elo})` : ''}
            </Text>
          ))}

          <Text style={[styles.sectionLabel, { color: colors.text, marginTop: 12 }]}>Team 2:</Text>
          {teams.team2.map((p) => (
            <Text key={p.uid} style={[styles.item, { color: colors.text }]}>
              • {p.name} {typeof p.elo !== 'undefined' ? `(ELO: ${p.elo})` : ''}
            </Text>
          ))}
        </>
      )}

      {/* Score */}
      {score && (
        <Text style={{ color: colors.text, marginTop: 8 }}>
          {`Score: ${score.team1.join('-')}  vs  ${score.team2.join('-')}`}
        </Text>
      )}

      {/* Share */}
      <Pressable onPress={onShare} style={[styles.button, { backgroundColor: colors.primary }]}>
        <Text style={styles.buttonText}>{shareLabel}</Text>
      </Pressable>

      {/* Enter score */}
      {canScore && (
        <Pressable onPress={onOpenScore} style={[styles.button, { backgroundColor: '#0EA5E9' }]}>
          <Text style={styles.buttonText}>{scoreLabel}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionLabel: { fontSize: 16, fontWeight: '600' },
  item: { fontSize: 15, marginLeft: 8, marginBottom: 2 },
  button: { marginTop: 12, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  buttonText: { color: '#ffffff', fontWeight: '700' },
});
