// src/components/modals/ScoreUpdateModal.tsx
import React, { useState } from 'react';
import { Modal, View, TextInput, Pressable, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Text } from 'react-native';
import type { PlayerInfo } from '@/src/types';
import { useTheme } from '@/src/context/ThemeContext';
import { useT } from '@/src/context/I18nContext';

export type ScoreUpdateModalProps = {
  visible: boolean;
  onClose: () => void;
  team1: PlayerInfo[];
  team2: PlayerInfo[];
  onConfirm: (score: { team1: number[]; team2: number[] }) => Promise<void> | void;
};

export default function ScoreUpdateModal({ visible, onClose, team1, team2, onConfirm }: ScoreUpdateModalProps) {
  const { colors } = useTheme();
  const t = useT();

  const [team1Scores, setTeam1Scores] = useState(['', '', '']);
  const [team2Scores, setTeam2Scores] = useState(['', '', '']);
  const [submitting, setSubmitting] = useState(false);

  const handleConfirm = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const s1 = team1Scores.map((s) => parseInt(s) || 0);
      const s2 = team2Scores.map((s) => parseInt(s) || 0);
      await onConfirm({ team1: s1, team2: s2 });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
        <ScrollView contentContainerStyle={[styles.modal, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.text }]}>{t('enterScores')}</Text>

          <View style={styles.teamsRow}>
            <View style={styles.teamCol}>
              <Text style={[styles.teamTitle, { color: colors.text }]}>{t('team1')}</Text>
              {team1.map((p) => (
                <Text key={p.uid} style={[styles.playerName, { color: colors.text }]}>• {p.name}</Text>
              ))}
            </View>
            <View style={styles.teamCol}>
              <Text style={[styles.teamTitle, { color: colors.text }]}>{t('team2')}</Text>
              {team2.map((p) => (
                <Text key={p.uid} style={[styles.playerName, { color: colors.text }]}>• {p.name}</Text>
              ))}
            </View>
          </View>

          {[0,1,2].map((i) => (
            <View key={i} style={styles.setBlock}>
              <Text style={[styles.setLabel, { color: colors.text }]}>{t('setN', { n: i + 1 })}</Text>
              <View style={styles.setRow}>
                <TextInput
                  style={[styles.input, { color: colors.text, borderColor: colors.border }]}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor="#888"
                  value={team1Scores[i]}
                  onChangeText={(text) => { const next = [...team1Scores]; next[i] = text; setTeam1Scores(next); }}
                />
                <TextInput
                  style={[styles.input, { color: colors.text, borderColor: colors.border }]}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor="#888"
                  value={team2Scores[i]}
                  onChangeText={(text) => { const next = [...team2Scores]; next[i] = text; setTeam2Scores(next); }}
                />
              </View>
            </View>
          ))}

          <View style={styles.actions}>
            <Pressable onPress={onClose} style={[styles.button, { backgroundColor: colors.border }]}>
              <Text style={styles.buttonText}>{t('cancel')}</Text>
            </Pressable>
            <Pressable onPress={handleConfirm} style={[styles.button, { backgroundColor: colors.primary }]}>
              <Text style={styles.buttonText}>{submitting ? '...' : t('save')}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center' },
  modal: { margin: 20, borderRadius: 10, padding: 20, borderWidth: StyleSheet.hairlineWidth },
  title: { fontSize: 20, fontWeight: '800', marginBottom: 12, textAlign: 'center' },
  teamsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
  teamCol: { flex: 1, paddingHorizontal: 8 },
  teamTitle: { fontWeight: '800', fontSize: 16, marginBottom: 4, textAlign: 'center' },
  playerName: { fontSize: 15, textAlign: 'center' },
  setBlock: { marginBottom: 12 },
  setLabel: { fontSize: 16, fontWeight: '700', marginBottom: 6, textAlign: 'center' },
  setRow: { flexDirection: 'row', justifyContent: 'space-between' },
  input: { flex: 1, marginHorizontal: 8, padding: 10, borderWidth: 1, borderRadius: 6, textAlign: 'center', fontSize: 16 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 16 },
  button: { flex: 1, paddingVertical: 12, borderRadius: 8, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '700' },
});
