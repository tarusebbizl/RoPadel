// app/(protected)/morning-smash/[id].tsx
// Morning Smash — Event Details Screen
//
// This screen subscribes to one event and renders:
// - Header counters (capacity / players / reserves)
// - Countdown (free-cancel)
// - Player-facing actions: Join / Leave
// - Lists for players + reserves
// - AdminPanel (if current user is admin/creator)
//
// Notes:
// - We use expo-router's useLocalSearchParams() to read [id].
// - Firestore paths assume collection 'morningSmashEvents' (match your TX file).
// - If you already have a Screen wrapper component, feel free to swap it in.

import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { doc, onSnapshot } from 'firebase/firestore';

import { db } from '@/src/firebase/config';
import type { MorningSmashEvent, MSPlayer } from '@/src/types/morning-smash';
import { capacity, summaryCounters } from '@/src/utils/morningSmash';

import Countdown from '@/src/components/morningSmash/Countdown';
import JoinButton from '@/src/components/morningSmash/JoinButton';
import LeaveButton from '@/src/components/morningSmash/LeaveButton';
import AdminPanel from '@/src/components/morningSmash/AdminPanel';

import { useAuth } from '@/src/context/AuthContext';

const EVENT_COLL = 'morningSmashEvents';

export default function MorningSmashEventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();

  const [event, setEvent] = useState<MorningSmashEvent | null>(null);
  const [loading, setLoading] = useState(true);

  // Subscribe to the event document
  useEffect(() => {
    if (!id) return;
    const ref = doc(db, EVENT_COLL, id);
    const unsub = onSnapshot(ref, (snap) => {
      if (snap.exists()) {
        // Firestore returns a plain object; assert as our type
        setEvent({ id: snap.id, ...(snap.data() as any) } as MorningSmashEvent);
      } else {
        setEvent(null);
      }
      setLoading(false);
    });
    return () => unsub();
  }, [id]);

  const counters = useMemo(() => (event ? summaryCounters(event) : null), [event]);

  // Simple admin check:
  // - creator
  // - OR allow your own profile role check (plug in when you have it)
  const isAdmin = useMemo(() => {
    if (!user || !event) return false;
    // If you already have a user profile with role, pass it here and OR it:
    // const isRoleAdmin = userProfile?.role === 'admin';
    const isCreator = event.createdBy === user.uid;
    return isCreator /* || isRoleAdmin */;
  }, [user, event]);

  if (loading) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.center}>
          <ActivityIndicator />
          <Text style={styles.mono}>Loading event…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!event) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.center}>
          <Text style={styles.h1}>Event not found</Text>
          <Text style={styles.note}>The event may have been deleted or the link is invalid.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const cap = capacity(event);

  return (
    <SafeAreaView style={styles.screen}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>{event.name}</Text>
        <Text style={styles.sub}>
          {event.club} • {event.location}
        </Text>
        <Text style={styles.sub}>
          {event.date} • {event.startTime}
        </Text>
      </View>

      {/* Counters row */}
      <View style={styles.countersRow}>
        <Counter label="Capacity" value={String(cap)} />
        <Counter label="Players" value={String(event.players.length)} />
        <Counter label="Reserves" value={String(event.reserves.length)} />
      </View>

      {/* Countdown */}
      <View style={{ marginTop: 8 }}>
        <Countdown
          event={event}
          onExpire={() => {
            // Optional: you can refetch or trigger a local state update;
            // onSnapshot will update automatically when server values change.
          }}
        />
      </View>

      {/* Player-facing actions */}
      <View style={styles.actionsRow}>
        <JoinButton
          event={event}
          onSuccess={() => {
            // The live snapshot will update the UI; you can show a toast if you like.
          }}
        />
        <View style={{ height: 10 }} />
        <LeaveButton
          event={event}
          onSuccess={() => {
            // The live snapshot will update the UI; you can show a toast if you like.
          }}
        />
      </View>

      {/* Players list */}
      <View style={styles.section}>
        <Text style={styles.h2}>Players ({event.players.length})</Text>
        {event.players.length === 0 ? (
          <Text style={styles.note}>No players yet.</Text>
        ) : (
          <FlatList
            data={event.players}
            keyExtractor={(p) => p.uid}
            renderItem={({ item, index }) => <PlayerRow p={item} idx={index} />}
          />
        )}
      </View>

      {/* Reserves list */}
      <View style={styles.section}>
        <Text style={styles.h2}>Reserves ({event.reserves.length})</Text>
        {event.reserves.length === 0 ? (
          <Text style={styles.note}>No reserves yet.</Text>
        ) : (
          <FlatList
            data={event.reserves}
            keyExtractor={(p) => p.uid}
            renderItem={({ item, index }) => <ReserveRow p={item} idx={index} />}
          />
        )}
      </View>

      {/* Admin controls */}
      {isAdmin && (
        <View style={styles.section}>
          <AdminPanel
            event={event}
            adminUid={user!.uid}
            onChanged={() => {
              // Optionally refetch; onSnapshot already keeps you fresh.
            }}
          />
        </View>
      )}

      {/* Bottom spacer */}
      <View style={{ height: 40 }} />
    </SafeAreaView>
  );
}

/* ──────────────────────────────────────────────────────────
 * Small presentational bits
 * ────────────────────────────────────────────────────────── */

function Counter({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.counter}>
      <Text style={styles.counterValue}>{value}</Text>
      <Text style={styles.counterLabel}>{label}</Text>
    </View>
  );
}

function PlayerRow({ p, idx }: { p: MSPlayer; idx: number }) {
  return (
    <View style={styles.rowItem}>
      <Text style={styles.rowIdx}>{idx + 1}.</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowName}>{p.name}</Text>
        <Text style={styles.rowNote}>
          {p.comped ? 'FREE' : p.hasPaid ? 'PAID' : '—'}
        </Text>
      </View>
    </View>
  );
}

function ReserveRow({ p, idx }: { p: MSPlayer; idx: number }) {
  return (
    <View style={styles.rowItem}>
      <Text style={styles.rowIdx}>{idx + 1}.</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowName}>{p.name}</Text>
        <Text style={styles.rowNote}>
          {p.comped ? 'FREE' : p.hasPaid ? 'PAID (reserve)' : '—'}
        </Text>
      </View>
    </View>
  );
}

/* ──────────────────────────────────────────────────────────
 * Styles
 * ────────────────────────────────────────────────────────── */

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: 14,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  mono: { fontFamily: 'monospace', opacity: 0.7 },

  header: { marginTop: 10 },
  title: { fontSize: 22, fontWeight: '800' },
  sub: { fontSize: 13, opacity: 0.8, marginTop: 2 },

  countersRow: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 10,
  },
  counter: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.04)',
  },
  counterValue: { fontSize: 18, fontWeight: '800' },
  counterLabel: { fontSize: 12, opacity: 0.8 },

  actionsRow: {
    marginTop: 12,
    alignItems: 'center',
  },

  section: { marginTop: 16 },

  h1: { fontSize: 20, fontWeight: '800' },
  h2: { fontSize: 16, fontWeight: '700', marginBottom: 6 },
  note: { fontSize: 12, opacity: 0.75 },

  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.1)',
  },
  rowIdx: { width: 22, textAlign: 'right', fontVariant: ['tabular-nums'] as any },
  rowName: { fontSize: 14, fontWeight: '600' },
  rowNote: { fontSize: 12, opacity: 0.7 },
});
