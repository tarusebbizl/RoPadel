// /components/morningSmash/JoinButton.tsx
// Internationalized Join button for Morning Smash.
// - Pre-cutoff: allows join even if full → user will land in reserves
// - Post-cutoff: disabled
// - Shows cost (credits) on the button
//
// Requires:
//   - useAuth()
//   - useT() from your I18nContext
//   - isPreCutoff, capacity helpers
//   - txJoin TX

import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/src/context/AuthContext';
import type { MorningSmashEvent } from '@/src/types/morning-smash';
import { isPreCutoff, capacity } from '@/src/utils/morningSmash';
import { txJoin } from '@/src/utils/morningSmashTx';
import { useT } from '@/src/context/I18nContext';

/** Utility: is the current user already in players or reserves? */
function alreadyJoined(e: MorningSmashEvent, uid?: string | null): boolean {
  if (!uid) return false;
  const inPlayers = e.players?.some((p) => p.uid === uid) ?? false;
  const inRes = e.reserves?.some((p) => p.uid === uid) ?? false;
  return inPlayers || inRes;
}

type Props = {
  event: MorningSmashEvent;
  onSuccess?: () => void;       // e.g., toast or refetch
  label?: string;               // optional custom label (overrides default)
};

export default function JoinButton({ event, onSuccess, label }: Props) {
  const { user } = useAuth();
  const t = useT();
  const [loading, setLoading] = useState(false);

  const uid = user?.uid ?? null;
  const displayName = (user as any)?.displayName || 'Player';
  const photoURL = (user as any)?.photoURL || undefined;

  const now = new Date();
  const preCutoff = useMemo(() => isPreCutoff(event, now), [event, now]);
  const roomAvailable = useMemo(() => event.players.length < capacity(event), [event]);
  const isAlreadyIn = useMemo(() => alreadyJoined(event, uid), [event, uid]);

  // Can press join?
  const canPressJoin = !!uid && preCutoff && event.status === 'open' && !isAlreadyIn && !loading;

  const costLabel = `${event.creditsCost} ${t('credits').toLowerCase()}`;

  const buttonText = useMemo(() => {
    if (label) return label;
    if (!uid) return `${t('signIn')} • ${t('joinGame')}`;
    if (isAlreadyIn) return t('joinGame'); // disabled
    if (preCutoff && event.status === 'open') {
      // We could hint "reserve" when full, but keep label simple & localized
      return `${t('joinGame')} • ${costLabel}`;
    }
    return t('joinGame'); // disabled post-cutoff
  }, [label, uid, isAlreadyIn, preCutoff, event.status, costLabel, t]);

  async function onPress() {
    if (!uid) {
      Alert.alert(t('permissionDenied'));
      return;
    }
    if (isAlreadyIn) {
      // Already on roster or reserves; nothing to do
      return;
    }
    if (!(preCutoff && event.status === 'open')) {
      Alert.alert(t('actionFailed'));
      return;
    }

    try {
      setLoading(true);
      await txJoin({
        eventId: event.id,
        uid,
        name: displayName,
        photoURL,
      });
      onSuccess?.();
    } catch (e: any) {
      console.error('Join failed', e);
      Alert.alert(t('actionFailed'));
    } finally {
      setLoading(false);
    }
  }

  const disabled = !canPressJoin;

  return (
    <View style={styles.wrapper}>
      <Pressable
        style={({ pressed }) => [
          styles.btn,
          disabled ? styles.btnDisabled : styles.btnEnabled,
          pressed && !disabled ? styles.btnPressed : null,
        ]}
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
      >
        {loading ? (
          <>
            <ActivityIndicator color="white" />
            <Text style={styles.text}>{t('working')}</Text>
          </>
        ) : (
          <Text style={[styles.text, disabled && styles.textDisabled]}>{buttonText}</Text>
        )}
      </Pressable>

      {/* Optional helper (kept commented; you already have a Countdown component)
      {!preCutoff && (
        <Text style={styles.hint}>
          {t('ms_cutoff_help')}
        </Text>
      )} */}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { alignItems: 'center' },
  btn: {
    minWidth: 220,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    flexDirection: 'row',
  },
  btnEnabled: { backgroundColor: '#0a7' },
  btnDisabled: { backgroundColor: '#999' },
  btnPressed: { opacity: 0.85 },
  text: { color: 'white', fontWeight: '700', fontSize: 16 },
  textDisabled: { opacity: 0.9 },
  hint: { marginTop: 6, fontSize: 12, opacity: 0.8 },
});
