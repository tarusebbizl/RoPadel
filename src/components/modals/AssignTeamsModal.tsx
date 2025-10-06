// src/components/modals/AssignTeamsModal.tsx
import React, { useState } from 'react';
import { Modal, View, StyleSheet, Pressable, FlatList } from 'react-native';
import type { PlayerInfo } from '@/src/types';
import { useT } from '@/src/context/I18nContext';
import { useTheme } from '@/src/context/ThemeContext';
import { Text } from 'react-native';

export type AssignTeamsModalProps = {
  visible: boolean;
  onClose: () => void;
  players: PlayerInfo[];
  onConfirm: (team1: PlayerInfo[], team2: PlayerInfo[]) => Promise<void> | void;
};

export default function AssignTeamsModal({
  visible,
  onClose,
  players,
  onConfirm,
}: AssignTeamsModalProps) {
  const [selected, setSelected] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const { colors } = useTheme();
  const t = useT();

  const toggleSelection = (uid: string) => {
    setSelected((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid].slice(0, 2)
    );
  };

  const handleConfirm = async () => {
    if (selected.length !== 2 || submitting) return;
    setSubmitting(true);
    try {
      const team1 = players.filter((p) => selected.includes(p.uid));
      const team2 = players.filter((p) => !selected.includes(p.uid));
      await onConfirm(team1, team2);
      setSelected([]);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={[styles.modal, { backgroundColor: colors.surface }]}>
          <Text style={[styles.title, { color: colors.text }]}>{t('assignTeams')}</Text>
          <Text style={[styles.subtitle, { color: colors.text }]}>
            {t('playersLabel')}
          </Text>

          <FlatList
            data={players}
            keyExtractor={(item) => item.uid}
            renderItem={({ item }) => (
              <Pressable onPress={() => toggleSelection(item.uid)}>
                <Text
                  style={[
                    styles.player,
                    { color: colors.text },
                    selected.includes(item.uid) && { fontWeight: 'bold', color: colors.primary },
                  ]}
                >
                  • {item.name}
                </Text>
              </Pressable>
            )}
          />

          <View style={styles.actions}>
            <Pressable
              onPress={onClose}
              style={[styles.button, { backgroundColor: '#aaa' }]}
            >
              <Text style={styles.buttonText}>{t('cancel')}</Text>
            </Pressable>
            <Pressable
              onPress={handleConfirm}
              disabled={selected.length !== 2 || submitting}
              style={[
                styles.button,
                {
                  backgroundColor:
                    selected.length === 2 && !submitting ? colors.primary : colors.border,
                },
              ]}
            >
              <Text style={styles.buttonText}>
                {submitting ? t('working') : t('startMatch')}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.5)' },
  modal: { marginHorizontal: 20, borderRadius: 10, padding: 20, maxHeight: '80%' },
  title: { fontSize: 20, fontWeight: 'bold', marginBottom: 10, textAlign: 'center' },
  subtitle: { fontSize: 16, marginBottom: 10, textAlign: 'center' },
  player: { fontSize: 16, paddingVertical: 6 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 20 },
  button: {
    flex: 1,
    marginHorizontal: 4,
    paddingVertical: 10,
    borderRadius: 6,
    alignItems: 'center',
  },
  buttonText: { color: 'white', fontWeight: '600' },
});
