// Usage example (inside your event screen):
// // ...
// import Countdown from '@/src/components/morningSmash/Countdown';

// <Countdown
//   event={event}
//   onExpire={() => {
//     // Optional: refresh event or hide Join button right away
//   }}
// />

///////////////////////////////////////////////////////


// /components/morningSmash/Countdown.tsx
// A tiny, dependency-free countdown chip for the Morning Smash event.
// - Displays "Free cancel until ..." + a live countdown
// - Hides the countdown once it reaches zero (and triggers onExpire)
// - No date-fns dependency to keep your bundle clean

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import type { MorningSmashEvent } from '@/src/types/morning-smash';
import { countdownMs } from '@/src/utils/morningSmash';

// Helper: pad numbers to 2 digits
const pad2 = (n: number) => (n < 10 ? `0${n}` : String(n));

/**
 * Format remaining milliseconds into "Xd HH:MM:SS"
 * - If >= 1 day, show "D days HH:MM:SS"
 * - If < 1 day, show "HH:MM:SS"
 */
function formatRemaining(ms: number): string {
  const clamped = Math.max(0, Math.floor(ms / 1000)); // seconds
  const days = Math.floor(clamped / 86400);
  const hours = Math.floor((clamped % 86400) / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;

  if (days > 0) {
    return `${days}d ${pad2(hours)}:${pad2(mins)}:${pad2(secs)}`;
  }
  return `${pad2(hours)}:${pad2(mins)}:${pad2(secs)}`;
}

/**
 * Format a Firestore Timestamp-like value to a readable local string:
 * - "DD Mon, HH:MM" (e.g., "28 Sep, 20:00")
 * Accepts both real Timestamp (with toMillis) and Date (for tests).
 */
function formatDeadline(tsLike: any): string {
  let ms = 0;
  if (tsLike?.toMillis) {
    ms = tsLike.toMillis();
  } else if (tsLike instanceof Date) {
    ms = tsLike.getTime();
  } else if (typeof tsLike?.seconds === 'number') {
    ms = tsLike.seconds * 1000 + Math.floor((tsLike.nanoseconds || 0) / 1e6);
  }
  const d = new Date(ms);
  const day = d.getDate();
  const monthShort = d.toLocaleString(undefined, { month: 'short' });
  const time = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  return `${day} ${monthShort}, ${time}`;
}

type Props = {
  event: MorningSmashEvent;
  /**
   * Optional current time provider (useful for testing)
   */
  nowProvider?: () => Date;
  /**
   * Called once when countdown reaches zero.
   */
  onExpire?: () => void;
  /**
   * Optional: customize the label text.
   * Defaults to: "Free cancel until {deadline}"
   */
  labelBuilder?: (deadlineText: string) => string;
};

export default function Countdown({
  event,
  nowProvider,
  onExpire,
  labelBuilder,
}: Props) {
  const getNow = nowProvider ?? (() => new Date());
  const [remaining, setRemaining] = useState(() => countdownMs(event, getNow()));
  const didExpireRef = useRef(false);

  useEffect(() => {
    // Tick every second
    const id = setInterval(() => {
      const next = countdownMs(event, getNow());
      setRemaining(next);
      if (next <= 0 && !didExpireRef.current) {
        didExpireRef.current = true;
        onExpire?.();
      }
    }, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.id, event.cancelUntil, event.status]);

  const deadlineText = useMemo(() => formatDeadline(event.cancelUntil), [event.cancelUntil]);
  const label = labelBuilder
    ? labelBuilder(deadlineText)
    : `Free cancel until ${deadlineText}`;

  const isExpired = remaining <= 0;
  const timeText = isExpired ? '00:00:00' : formatRemaining(remaining);

  return (
    <View style={[styles.container, isExpired ? styles.expired : styles.active]}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.time}>{timeText}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'center',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    minWidth: 220,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  active: {
    backgroundColor: 'rgba(255,165,0,0.12)', // soft amber
    borderWidth: 1,
    borderColor: 'rgba(255,165,0,0.35)',
  },
  expired: {
    backgroundColor: 'rgba(128,128,128,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(128,128,128,0.35)',
  },
  label: {
    fontSize: 12,
    opacity: 0.8,
  },
  time: {
    fontSize: 18,
    fontWeight: '700',
  },
});
