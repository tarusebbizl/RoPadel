// /components/morningSmash/LeaveButton.tsx
// Morning Smash "Leave" logic with TWO modes:
//  - PRE-CUTOFF: player can leave and get auto-refund (txLeavePreCutoff)
//  - POST-CUTOFF: player can't self-refund; they instead "Request replacement"
//                 which the admin can fulfill via Replace & Refund.

import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useAuth } from '@/src/context/AuthContext';
import type { MorningSmashEvent } from '@/src/types/morning-smash';
import { isPreCutoff } from '@/src/utils/morningSmash';
import { txLeavePreCutoff } from '@/src/utils/morningSmashTx';
import { useT } from '@/src/context/I18nContext';

// Temporary TypeScript shape for leaveRequests entries (kept local to component)
type LeaveReq = { uid: string; requestedAt?: any };

type Props = {
  event: MorningSmashEvent;
  onSuccess?: () => void; // e.g., refetch or toast
  disabled?: boolean;
};

export default function LeaveButton({ event, onSuccess, disabled }: Props) {
  const { user } = useAuth();
  const t = useT();
  const [loading, setLoading] = useState(false);

  const uid = user?.uid ?? null;
  const now = new Date();

  // Determine if the current user is in this event
  type RoleUnion = 'player' | 'reserve' | 'none';

  const myRole: RoleUnion = useMemo(() => {
    if (!uid) return 'none';
    const inPlayers = event.players?.some((p) => p.uid === uid) ?? false;
    if (inPlayers) return 'player';
    const inRes = event.reserves?.some((p) => p.uid === uid) ?? false;
    return inRes ? 'reserve' : 'none';
  }, [event, uid]);

  const isInEvent = myRole !== 'none';
  const preCutoff = useMemo(() => isPreCutoff(event, now), [event, now]);

  // Read leaveRequests from the event safely
  const leaveRequests: LeaveReq[] = useMemo(
    () => ((event as any)?.leaveRequests ?? []) as LeaveReq[],
    [event]
  );
  const hasRequested = useMemo(
    () => !!uid && leaveRequests.some((r) => r.uid === uid),
    [leaveRequests, uid]
  );

  const isActionable = !!uid && isInEvent && !disabled && !loading;

  const btnLabel = preCutoff
    ? t('leaveAndRefund')
    : hasRequested
    ? t('cancelReplacementRequest')
    : t('requestReplacement');

  async function handleLeavePreCutoff() {
    if (!uid) return;
    try {
      setLoading(true);
      await txLeavePreCutoff({ eventId: event.id, uid });
      onSuccess?.();
    } catch (e: any) {
      console.error('Leave pre-cutoff failed', e);
      Alert.alert(t('actionFailed'));
    } finally {
      setLoading(false);
    }
  }

  async function handleRequestReplacement() {
    if (!uid) return;
    try {
      setLoading(true);
      const { txRequestReplacement } = await import('@/src/utils/morningSmashTx');
      await txRequestReplacement({ eventId: event.id, uid });
      onSuccess?.();
    } catch (e: any) {
      console.error('Request replacement failed', e);
      Alert.alert(t('actionFailed'));
    } finally {
      setLoading(false);
    }
  }

  async function handleCancelRequest() {
    if (!uid) return;
    try {
      setLoading(true);
      const { txCancelReplacementRequest } = await import('@/src/utils/morningSmashTx');
      await txCancelReplacementRequest({ eventId: event.id, uid });
      onSuccess?.();
    } catch (e: any) {
      console.error('Cancel request failed', e);
      Alert.alert(t('actionFailed'));
    } finally {
      setLoading(false);
    }
  }

  async function onPress() {
    if (!isActionable) return;

    if (preCutoff) {
      Alert.alert(
        t('leaveAndRefund'),
        '',
        [{ text: t('cancel') }, { text: t('leaveAndRefund'), onPress: handleLeavePreCutoff }]
      );
      return;
    }

    // POST-CUTOFF:
    if (hasRequested) {
      Alert.alert(
        t('cancelReplacementRequest'),
        t('cancelReplacementConfirm'),
        [{ text: t('cancel') }, { text: t('cancelReplacementRequest'), onPress: handleCancelRequest }]
      );
    } else {
      Alert.alert(
        t('requestReplacement'),
        t('requestReplacementConfirm'),
        [{ text: t('cancel') }, { text: t('requestReplacement'), onPress: handleRequestReplacement }]
      );
    }
  }

  const disabledUI = !isActionable || (preCutoff === false && !isInEvent);

  return (
    <View style={styles.wrapper}>
      <Pressable
        disabled={disabledUI}
        onPress={onPress}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.btn,
          disabledUI ? styles.btnDisabled : styles.btnEnabled,
          pressed && !disabledUI ? styles.btnPressed : null,
        ]}
      >
        {loading ? (
          <ActivityIndicator color="white" />
        ) : (
          <Text style={styles.text}>{btnLabel}</Text>
        )}
      </Pressable>

      {!preCutoff && isInEvent && (
        <Text style={styles.info}>{t('refundInfo')}</Text>
      )}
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
  },
  btnEnabled: { backgroundColor: '#e4572e' },
  btnDisabled: { backgroundColor: '#999' },
  btnPressed: { opacity: 0.9 },
  text: { color: 'white', fontWeight: '700', fontSize: 16 },
  info: {
    marginTop: 8,
    fontSize: 12,
    opacity: 0.8,
    textAlign: 'center',
    paddingHorizontal: 12,
  },
});
