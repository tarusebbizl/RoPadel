// src/components/common/JoinControl.tsx
import React, { useCallback } from 'react';
import { View, Text, Pressable, Alert } from 'react-native';
import { useTheme } from '@/src/context/ThemeContext';
import { useT } from '@/src/context/I18nContext';

type Props = {
  isJoined: boolean;
  pending?: boolean;

  // Handlers
  onJoin: () => void | Promise<void>;
  onLeave: () => void | Promise<void>;

  // Credits (optional; if omitted => treated as free)
  costCredits?: number;             // e.g. 25
  userCredits?: number | null;      // to show "you have X" + block if insufficient

  // Capacity (optional)
  capacity?: number | null;         // e.g. 16
  playersCount?: number | null;     // e.g. current participants count
  allowJoinWhenFull?: boolean;      // join waitlist/reserves even if full

  // UX
  confirmPaid?: boolean;            // default true for costCredits > 0
  joinLabelOverride?: string;       // optional text override
  leaveLabelOverride?: string;      // optional text override
};

export default function JoinControl({
  isJoined,
  pending = false,
  onJoin,
  onLeave,
  costCredits,
  userCredits = null,
  capacity = null,
  playersCount = null,
  allowJoinWhenFull = false,
  confirmPaid,
  joinLabelOverride,
  leaveLabelOverride,
}: Props) {
  const { colors } = useTheme();
  const t = useT();

  const costsSomething = typeof costCredits === 'number' && costCredits > 0;
  const shouldConfirm = costsSomething ? (confirmPaid ?? true) : false;

  const isFull =
    capacity != null && playersCount != null ? playersCount >= capacity : false;

  const insufficientCredits =
    costsSomething && typeof userCredits === 'number' && userCredits < (costCredits as number);

  const canJoin = !pending && !isJoined && (!isFull || allowJoinWhenFull) && !insufficientCredits;
  const canLeave = !pending && isJoined;

  const joinLabel =
    joinLabelOverride ||
    (costsSomething
      ? `${t('joinGame') || 'Join'} (${costCredits} ${t('credits') || 'credits'})`
      : t('joinGame') || 'Join');

  const leaveLabel = leaveLabelOverride || t('leaveGame') || 'Leave';

  const handlePressJoin = useCallback(async () => {
    if (!canJoin) return;

    if (insufficientCredits) {
      Alert.alert(
        t('notEnoughCredits') || 'Not enough credits',
        t('addCreditsToJoin') || 'Please add credits to join this event.'
      );
      return;
    }

    if (shouldConfirm) {
      const title = t('confirmJoin') || 'Confirm join';
      const msg =
        (t('joiningCostsXCredits', { x: costCredits }) as string) ||
        `Joining costs ${costCredits} credits. Continue?`;

      let confirmed = false;
      await new Promise<void>((resolve) => {
        Alert.alert(title, msg, [
          { text: t('cancel') || 'Cancel', style: 'cancel', onPress: () => { confirmed = false; resolve(); } },
          { text: t('continue') || 'Continue', style: 'default', onPress: () => { confirmed = true; resolve(); } },
        ]);
      });

      if (!confirmed) return;
    }

    await onJoin();
  }, [canJoin, insufficientCredits, shouldConfirm, costCredits, onJoin, t]);

  const handlePressLeave = useCallback(async () => {
    if (!canLeave) return;
    await onLeave();
  }, [canLeave, onLeave]);

  return (
    <View style={{ gap: 8 }}>
      {/* Primary action */}
      <Pressable
        onPress={isJoined ? handlePressLeave : handlePressJoin}
        disabled={isJoined ? !canLeave : !canJoin}
        style={{
          paddingVertical: 14,
          borderRadius: 12,
          alignItems: 'center',
          backgroundColor: isJoined ? '#E11D48' : colors.primary,
          opacity: pending || (isJoined ? !canLeave : !canJoin) ? 0.6 : 1,
        }}
      >
        <Text style={{ color: '#fff', fontWeight: '700' }}>
          {isJoined ? leaveLabel : joinLabel}
        </Text>
      </Pressable>

      {/* Helper text */}
      {!isJoined && costsSomething && (
        <Text style={{ color: colors.text, opacity: 0.7, fontSize: 12, textAlign: 'center' }}>
          {(t('costsXCredits', { x: costCredits }) as string) || `Costs ${costCredits} credits`}
          {typeof userCredits === 'number' ? ` • ${t('youHave') || 'You have'} ${userCredits}` : ''}
          {insufficientCredits ? ` • ${t('insufficient') || 'Insufficient'}` : ''}
          {isFull && !allowJoinWhenFull ? ` • ${t('full') || 'Full'}` : ''}
        </Text>
      )}
    </View>
  );
}
