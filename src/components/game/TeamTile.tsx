// src/components/game/TeamTile.tsx
import React from 'react';
import { Pressable, View, Text, StyleSheet } from 'react-native';
import type { TextStyle, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/src/firebase/config';

type TeamTileProps = {
  teamKey: 'team1' | 'team2';
  players: any[];       // [{ uid }]
  allPlayers: any[];    // [{ uid, name, elo, photoURL }]
  currentUid: string | null;
  targetUid?: string | null;
  gameId: string;
  isFinalFour: boolean;
  colors: any;
  highlightColor: string;
  label: string;
  otherTeam: any[];
  setGame: (updater: any) => void;
};

export default function TeamTile({
  teamKey,
  players,
  allPlayers,
  currentUid,
  targetUid,
  gameId,
  isFinalFour,
  colors,
  highlightColor,
  label,
  otherTeam,
  setGame,
}: TeamTileProps) {
  const effectiveUid = targetUid ?? currentUid;
  const isMeInTeam = players.some((p) => p?.uid === currentUid);

  const infoFor = (uid: string) => allPlayers.find((p) => p.uid === uid);
  const slots = [players[0]?.uid, players[1]?.uid] as (string | undefined)[];

  const handlePressSlot = async () => {
    if (!gameId || !effectiveUid || !isFinalFour) return;
    try {
      const rm = (arr: any[]) => arr.filter((p: any) => p?.uid !== effectiveUid);
      let nextThis = rm(players);
      let nextOther = rm(otherTeam);

      if (nextThis.length < 2) {
        nextThis = [...nextThis, { uid: effectiveUid }];
        if (nextThis.length > 2) nextThis = nextThis.slice(0, 2);
      }

      const nextTeams =
        teamKey === 'team1'
          ? { team1: nextThis, team2: nextOther }
          : { team1: nextOther, team2: nextThis };

      await updateDoc(doc(db, 'games', String(gameId)), {
        teams: nextTeams,
        updatedAt: serverTimestamp(),
      });

      setGame((g: any) => (g ? { ...g, teams: nextTeams } : g));
    } catch (e) {
      console.error('TeamTile press failed:', e);
    }
  };

  const renderSlot = (uid: string | undefined, idx: 0 | 1) => {
    const active = !!uid;
    const info = uid ? infoFor(uid) : null;
    const isYou = uid === currentUid;
    const name = active ? (info?.name ?? uid) : 'Tap';
    const photoURL = info?.photoURL as string | undefined;
    const initial = (info?.name?.[0]?.toUpperCase?.() ?? '+') as string;

    return (
      <Pressable
        key={idx}
        onPress={handlePressSlot}
        disabled={!isFinalFour}
        style={[
          styles.slot,
          {
            borderColor: isYou ? highlightColor : colors.border,
            backgroundColor: 'transparent',
          },
        ]}
      >
        {photoURL ? (
          <Image source={{ uri: photoURL }} style={styles.avatar} />
        ) : (
          <View style={styles.avatarFallback}>
            <Text style={styles.avatarFallbackText}>{initial}</Text>
          </View>
        )}

        <Text
          numberOfLines={2}
          style={[
            styles.playerName,
            { color: colors.text },
          ]}
        >
          {name}{isYou ? ' (you)' : ''}
        </Text>
      </Pressable>
    );
  };

  return (
    <View
      style={[
        styles.card,
        {
          borderColor: isMeInTeam ? highlightColor : colors.border,
          backgroundColor: colors.surface,
        },
      ]}
    >
      <Text style={[styles.cardTitle, { color: colors.text }]}>{label}</Text>

      {/* vertical stack of two slots */}
      {renderSlot(slots[0], 0)}
      {renderSlot(slots[1], 1)}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    padding: 16,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: 'stretch', // let children use full width
    gap: 12,
  } as ViewStyle,

  cardTitle: {
    fontWeight: 700,
    textAlign: 'center',
  } as TextStyle,

  slot: {
    alignSelf: 'stretch',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 10,
    gap: 6,
  } as ViewStyle,

  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
  } as ViewStyle,

  avatarFallback: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#e5e7eb',
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,

  avatarFallbackText: {
    fontWeight: 700,
    fontSize: 22,
    color: '#111',
  } as TextStyle,

  playerName: {
    fontSize: 13,
    lineHeight: 16,
    textAlign: 'center',
    paddingHorizontal: 6, // give long names breathing room
    alignSelf: 'stretch', // use full tile width
  } as TextStyle,
});
