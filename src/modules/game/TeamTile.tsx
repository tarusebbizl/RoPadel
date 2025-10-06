import React from 'react';
import { Pressable, View, Text } from 'react-native';
import { Avatar, Section } from '@/src/ui/atoms';
import { radius, spacing } from '@/src/ui/tokens';
import { useTheme } from '@/src/context/ThemeContext';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/src/firebase/config';

type PlayerLite = { uid: string; name?: string; photoURL?: string | null };
type TeamTileProps = {
  teamKey: 'team1' | 'team2';
  players: PlayerLite[];        // two slots: [{uid}, {uid}]
  allPlayers: PlayerLite[];     // roster
  currentUid: string | null;
  targetUid?: string | null;    // selected from chips
  gameId: string;
  isFinalFour: boolean;         // enables tap-to-assign
  highlightColor: string;
  label: string;
  otherTeam: PlayerLite[];
  setGame: (updater: any) => void;
};

export default function TeamTile({
  teamKey, players, allPlayers, currentUid, targetUid,
  gameId, isFinalFour, highlightColor, label, otherTeam, setGame,
}: TeamTileProps) {
  const { colors } = useTheme();
  const effectiveUid = targetUid ?? currentUid;
  const isMeInTeam = players.some((p) => p?.uid === currentUid);

  const infoFor = (uid?: string) => allPlayers.find((p) => p.uid === uid);
  const slots = [players?.[0]?.uid, players?.[1]?.uid] as (string | undefined)[];

  const handlePressSlot = async () => {
    if (!gameId || !effectiveUid || !isFinalFour) return;
    try {
      const rm = (arr: PlayerLite[]) => arr.filter((p) => p?.uid !== effectiveUid);
      let nextThis = rm(players);
      let nextOther = rm(otherTeam);

      if (nextThis.length < 2) nextThis = [...nextThis, { uid: effectiveUid }].slice(0,2);

      const nextTeams = teamKey === 'team1'
        ? { team1: nextThis, team2: nextOther }
        : { team1: nextOther, team2: nextThis };

      await updateDoc(doc(db, 'games', String(gameId)), { teams: nextTeams, updatedAt: serverTimestamp() });
      setGame((g: any) => (g ? { ...g, teams: nextTeams } : g));
    } catch (e) {
      console.error('TeamTile press failed:', e);
    }
  };

  const Slot = ({ uid }: { uid?: string }) => {
    const info = uid ? infoFor(uid) : null;
    const isYou = !!uid && uid === currentUid;
    return (
      <Pressable
        onPress={handlePressSlot}
        disabled={!isFinalFour}
        style={{
          alignItems: 'center',
          borderWidth: 1,
          borderRadius: radius.md,
          paddingVertical: spacing.md,
          paddingHorizontal: spacing.sm,
          gap: spacing.xs,
          borderColor: isYou ? highlightColor : colors.border,
          backgroundColor: 'transparent',
        }}
      >
        <Avatar uri={info?.photoURL ?? undefined} name={info?.name ?? '+'} size={56} />
        <Text numberOfLines={2} style={{ color: colors.text, fontSize: 13, lineHeight: 16, textAlign: 'center', paddingHorizontal: 6 }}>
          {info?.name ?? 'Tap'}{isYou ? ' (you)' : ''}
        </Text>
      </Pressable>
    );
  };

  return (
    <View style={{
      flex: 1, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 2,
      borderColor: isMeInTeam ? highlightColor : colors.border, backgroundColor: colors.surface, gap: spacing.md,
    }}>
      <Text style={{ fontWeight: '700', textAlign: 'center', color: colors.text }}>{label}</Text>
      <Slot uid={slots[0]} />
      <Slot uid={slots[1]} />
    </View>
  );
}
