import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { Chip } from '@/src/ui/atoms';
import { spacing } from '@/src/ui/tokens';

export function PlayersChips({
  players, selectedUid, onToggle,
}: {
  players: { uid: string; name: string; elo?: number; photoURL?: string | null }[];
  selectedUid?: string | null;
  onToggle?: (uid: string)=>void;
}) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
      {players.map((p)=>(
        <Chip
          key={p.uid}
          name={p.name}
          photoURL={p.photoURL}
          subtitle={typeof p.elo === 'number' ? `ELO ${p.elo}` : undefined}
          selected={selectedUid === p.uid}
          onPress={()=> onToggle?.(p.uid)}
        />
      ))}
    </View>
  );
}
