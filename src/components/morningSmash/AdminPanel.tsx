// src/components/morningSmash/AdminPanel.tsx
// Admin-only controls for Morning Smash.
// Keep it simple & safe: all actions call Firestore transactions already implemented.

import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { MorningSmashEvent } from '@/src/types/morning-smash';
import {
  txPromoteNext4,
  txSetStatusAndRefundReserves,
  txUpdateAllocatedCourts,
  txAdminReplaceAndRefund,
  txAdminAddPlayer,
} from '@/src/utils/morningSmashTx';
import { capacity, canPromote } from '@/src/utils/morningSmash';

type Props = {
  event: MorningSmashEvent;
  adminUid: string;           // current admin uid
  onChanged?: () => void;     // e.g., refetch the doc after a successful action
};

export default function AdminPanel({ event, adminUid, onChanged }: Props) {
  const [busy, setBusy] = useState<string | null>(null);

  // Small form state for manual replacement and add-player
  const [manualReplaceUid, setManualReplaceUid] = useState('');
  const [manualReplaceName, setManualReplaceName] = useState('');
  const [manualReplacePhoto, setManualReplacePhoto] = useState('');

  const [addUid, setAddUid] = useState('');
  const [addName, setAddName] = useState('');
  const [addPhoto, setAddPhoto] = useState('');

  const cap = useMemo(() => capacity(event), [event]);
  const canPromoteNow = useMemo(() => canPromote(event), [event]);

  // Leave requests come from the event doc (we treated it as optional in TXs)
  const leaveRequests: Array<{ uid: string; requestedAt?: any }> =
    ((event as any)?.leaveRequests ?? []) as Array<{ uid: string; requestedAt?: any }>;

  const firstReserve = event.reserves[0]; // convenience for one-tap replace

  async function doUpdateCourts(newAllocatedCourts: number) {
    if (newAllocatedCourts === event.allocatedCourts) return;
    try {
      setBusy('courts');
      await txUpdateAllocatedCourts({
        eventId: event.id,
        adminUid,
        newAllocatedCourts,
      });
      onChanged?.();
    } catch (e: any) {
      Alert.alert('Courts update failed', e?.message ?? 'Could not update courts.');
    } finally {
      setBusy(null);
    }
  }

  async function doPromoteNext4() {
    try {
      setBusy('promote');
      await txPromoteNext4({ eventId: event.id, adminUid });
      onChanged?.();
    } catch (e: any) {
      Alert.alert('Promotion failed', e?.message ?? 'Cannot promote right now.');
    } finally {
      setBusy(null);
    }
  }

  async function doLock() {
    Alert.alert('Lock event', 'Lock the event and auto-refund reserves?', [
      { text: 'Cancel' },
      {
        text: 'Lock',
        onPress: async () => {
          try {
            setBusy('lock');
            await txSetStatusAndRefundReserves({
              eventId: event.id,
              adminUid,
              newStatus: 'locked',
            });
            onChanged?.();
          } catch (e: any) {
            Alert.alert('Lock failed', e?.message ?? 'Could not lock event.');
          } finally {
            setBusy(null);
          }
        },
      },
    ]);
  }

  async function doStart() {
    Alert.alert('Start event', 'Start the event and auto-refund remaining reserves?', [
      { text: 'Cancel' },
      {
        text: 'Start',
        onPress: async () => {
          try {
            setBusy('start');
            await txSetStatusAndRefundReserves({
              eventId: event.id,
              adminUid,
              newStatus: 'in_progress',
            });
            onChanged?.();
          } catch (e: any) {
            Alert.alert('Start failed', e?.message ?? 'Could not start event.');
          } finally {
            setBusy(null);
          }
        },
      },
    ]);
  }

  async function replaceRequestWithFirstReserve(leaverUid: string) {
    if (!firstReserve) {
      Alert.alert('No reserves', 'There are no reserves to promote.');
      return;
    }
    try {
      setBusy(`replace-${leaverUid}`);
      await txAdminReplaceAndRefund({
        eventId: event.id,
        adminUid,
        leaverUid,
        replacement: { source: 'reserve', uid: firstReserve.uid },
      });
      onChanged?.();
    } catch (e: any) {
      Alert.alert('Replace failed', e?.message ?? 'Could not replace this player.');
    } finally {
      setBusy(null);
    }
  }

  async function replaceRequestManual(leaverUid: string, payment: 'fill_paid_spot' | 'debt' | 'free') {
    if (!manualReplaceUid || !manualReplaceName) {
      Alert.alert('Missing data', 'Please provide UID and Name for the replacement.');
      return;
    }
    try {
      setBusy(`replace-${leaverUid}`);
      await txAdminReplaceAndRefund({
        eventId: event.id,
        adminUid,
        leaverUid,
        replacement: {
          source: 'manual',
          uid: manualReplaceUid.trim(),
          name: manualReplaceName.trim(),
          photoURL: manualReplacePhoto.trim() || undefined,
          payment,
        },
      });
      // Clear fields after a successful action
      setManualReplaceUid('');
      setManualReplaceName('');
      setManualReplacePhoto('');
      onChanged?.();
    } catch (e: any) {
      Alert.alert('Replace failed', e?.message ?? 'Could not replace this player.');
    } finally {
      setBusy(null);
    }
  }

  async function addPlayer(mode: 'debt' | 'free') {
    if (!addUid || !addName) {
      Alert.alert('Missing data', 'Please provide UID and Name.');
      return;
    }
    try {
      setBusy(`add-${mode}`);
      await txAdminAddPlayer({
        eventId: event.id,
        adminUid,
        player: {
          uid: addUid.trim(),
          name: addName.trim(),
          photoURL: addPhoto.trim() || undefined,
        },
        mode,
      });
      setAddUid('');
      setAddName('');
      setAddPhoto('');
      onChanged?.();
    } catch (e: any) {
      Alert.alert('Add failed', e?.message ?? 'Could not add player.');
    } finally {
      setBusy(null);
    }
  }

  const courtsDownDisabled =
    busy === 'courts' ||
    event.status !== 'open' ||
    event.allocatedCourts <= Math.ceil(event.players.length / 4);

  const courtsUpDisabled =
    busy === 'courts' ||
    event.status !== 'open' ||
    (typeof event.maxCourtsCap === 'number' && event.allocatedCourts >= event.maxCourtsCap);

  const canLock = event.status === 'open';
  const canStart =
    (event.status === 'open' || event.status === 'locked') &&
    event.players.length > 0 &&
    event.players.length % 4 === 0;

  return (
    <View style={styles.card}>
      <Text style={styles.h1}>Admin controls</Text>

      {/* Courts */}
      <View style={styles.section}>
        <Text style={styles.h2}>Allocated courts</Text>
        <View style={styles.row}>
          <Pressable
            disabled={courtsDownDisabled}
            onPress={() => doUpdateCourts(event.allocatedCourts - 1)}
            style={[styles.btn, courtsDownDisabled ? styles.btnDisabled : styles.btnSecondary]}
          >
            <Text style={styles.btnText}>–</Text>
          </Pressable>
          <Text style={styles.valueText}>{event.allocatedCourts}</Text>
          <Pressable
            disabled={courtsUpDisabled}
            onPress={() => doUpdateCourts(event.allocatedCourts + 1)}
            style={[styles.btn, courtsUpDisabled ? styles.btnDisabled : styles.btnSecondary]}
          >
            <Text style={styles.btnText}>+</Text>
          </Pressable>
        </View>
        <Text style={styles.note}>
          Capacity {cap} • Players {event.players.length} • Reserves {event.reserves.length}
        </Text>
      </View>

      {/* Promote */}
      <View style={styles.section}>
        <Text style={styles.h2}>Promotion</Text>
        <Pressable
          disabled={!canPromoteNow || busy === 'promote'}
          onPress={doPromoteNext4}
          style={[
            styles.btn,
            !canPromoteNow || busy === 'promote' ? styles.btnDisabled : styles.btnPrimary,
          ]}
        >
          <Text style={styles.btnText}>Promote next 4</Text>
        </Pressable>
        {!canPromoteNow && (
          <Text style={styles.note}>Need 4 reserves and free capacity.</Text>
        )}
      </View>

      {/* Lifecycle */}
      <View style={styles.section}>
        <Text style={styles.h2}>Lifecycle</Text>
        <View style={styles.row}>
          <Pressable
            disabled={!canLock || busy === 'lock'}
            onPress={doLock}
            style={[styles.btn, !canLock || busy === 'lock' ? styles.btnDisabled : styles.btnWarn]}
          >
            <Text style={styles.btnText}>Lock</Text>
          </Pressable>
          <Pressable
            disabled={!canStart || busy === 'start'}
            onPress={doStart}
            style={[styles.btn, !canStart || busy === 'start' ? styles.btnDisabled : styles.btnPrimary]}
          >
            <Text style={styles.btnText}>Start</Text>
          </Pressable>
        </View>
      </View>

      {/* Requests */}
      <View style={styles.section}>
        <Text style={styles.h2}>Replacement requests ({leaveRequests.length})</Text>

        {leaveRequests.length === 0 ? (
          <Text style={styles.note}>No pending requests.</Text>
        ) : (
          leaveRequests.map((req) => (
            <View key={req.uid} style={styles.reqRow}>
              <Text style={styles.reqText}>Leaver: {req.uid}</Text>
              <View style={styles.row}>
                <Pressable
                  disabled={!firstReserve || busy === `replace-${req.uid}`}
                  onPress={() => replaceRequestWithFirstReserve(req.uid)}
                  style={[
                    styles.btnSmall,
                    !firstReserve || busy === `replace-${req.uid}` ? styles.btnDisabled : styles.btnPrimary,
                  ]}
                >
                  <Text style={styles.btnTextSmall}>Replace w/ first reserve</Text>
                </Pressable>
              </View>

              {/* Manual replacement inputs */}
              <View style={styles.formRow}>
                <TextInput
                  placeholder="Replacement UID"
                  style={styles.input}
                  value={manualReplaceUid}
                  onChangeText={setManualReplaceUid}
                  autoCapitalize="none"
                />
                <TextInput
                  placeholder="Name"
                  style={styles.input}
                  value={manualReplaceName}
                  onChangeText={setManualReplaceName}
                />
              </View>
              <TextInput
                placeholder="Photo URL (optional)"
                style={styles.input}
                value={manualReplacePhoto}
                onChangeText={setManualReplacePhoto}
                autoCapitalize="none"
              />
              <View style={styles.row}>
                <Pressable
                  disabled={busy === `replace-${req.uid}`}
                  onPress={() => replaceRequestManual(req.uid, 'fill_paid_spot')}
                  style={[styles.btnSmall, busy === `replace-${req.uid}` ? styles.btnDisabled : styles.btnSecondary]}
                >
                  <Text style={styles.btnTextSmall}>Fill paid spot</Text>
                </Pressable>
                <Pressable
                  disabled={busy === `replace-${req.uid}`}
                  onPress={() => replaceRequestManual(req.uid, 'debt')}
                  style={[styles.btnSmall, busy === `replace-${req.uid}` ? styles.btnDisabled : styles.btnWarn]}
                >
                  <Text style={styles.btnTextSmall}>Debt</Text>
                </Pressable>
                <Pressable
                  disabled={busy === `replace-${req.uid}`}
                  onPress={() => replaceRequestManual(req.uid, 'free')}
                  style={[styles.btnSmall, busy === `replace-${req.uid}` ? styles.btnDisabled : styles.btnGhost]}
                >
                  <Text style={styles.btnTextSmall}>Free</Text>
                </Pressable>
              </View>
            </View>
          ))
        )}
      </View>

      {/* Add Player */}
      <View style={styles.section}>
        <Text style={styles.h2}>Add player</Text>
        <View style={styles.formRow}>
          <TextInput
            placeholder="UID"
            style={styles.input}
            value={addUid}
            onChangeText={setAddUid}
            autoCapitalize="none"
          />
          <TextInput
            placeholder="Name"
            style={styles.input}
            value={addName}
            onChangeText={setAddName}
          />
        </View>
        <TextInput
          placeholder="Photo URL (optional)"
          style={styles.input}
          value={addPhoto}
          onChangeText={setAddPhoto}
          autoCapitalize="none"
        />

        <View style={styles.row}>
          <Pressable
            disabled={busy === 'add-debt'}
            onPress={() => addPlayer('debt')}
            style={[styles.btn, busy === 'add-debt' ? styles.btnDisabled : styles.btnWarn]}
          >
            <Text style={styles.btnText}>Add (Debt)</Text>
          </Pressable>
          <Pressable
            disabled={busy === 'add-free'}
            onPress={() => addPlayer('free')}
            style={[styles.btn, busy === 'add-free' ? styles.btnDisabled : styles.btnGhost]}
          >
            <Text style={styles.btnText}>Add (Free)</Text>
          </Pressable>
        </View>
        <Text style={styles.note}>
          Debt: user can go negative credits. Free: comped (no charge).
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 16,
    padding: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
    gap: 10,
  },
  h1: { fontSize: 18, fontWeight: '700' },
  h2: { fontSize: 14, fontWeight: '700', marginBottom: 6 },
  section: { marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  valueText: { fontSize: 18, fontWeight: '700', minWidth: 24, textAlign: 'center' },
  note: { fontSize: 12, opacity: 0.8, marginTop: 6 },

  // Buttons
  btn: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  btnSmall: { paddingVertical: 8, paddingHorizontal: 10, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: 'white', fontWeight: '700' },
  btnTextSmall: { color: 'white', fontWeight: '700', fontSize: 12 },
  btnPrimary: { backgroundColor: '#0a7' },
  btnSecondary: { backgroundColor: '#2d7df6' },
  btnWarn: { backgroundColor: '#e4572e' },
  btnGhost: { backgroundColor: '#666' },
  btnDisabled: { backgroundColor: '#aaa' },

  // Inputs
  formRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.2)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: 'white',
  },

  reqRow: {
    marginTop: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.07)',
    gap: 6,
  },
  reqText: { fontSize: 13, fontWeight: '600' },
});
