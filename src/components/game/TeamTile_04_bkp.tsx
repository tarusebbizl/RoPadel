// src/components/game/TeamTile.tsx
import React from 'react';
import { Pressable, View, Text } from 'react-native';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/src/firebase/config';

type TeamTileProps = {
    teamKey: 'team1' | 'team2';
    players: any[];
    allPlayers: any[];
    currentUid: string | null;
    /** NEW: the player we want to assign (can be someone else) */
    targetUid?: string | null;
    gameId: string;
    isFinalFour: boolean;
    colors: any;
    highlightColor: string;
    label: string;               // "Team 1" / "Team 2"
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

    const handlePress = async () => {
        if (!gameId || !effectiveUid || !isFinalFour) return;
        try {
            const rm = (arr: any[]) => arr.filter((p: any) => p?.uid !== effectiveUid);
            let nextThis = rm(players);
            let nextOther = rm(otherTeam);

            if (nextThis.length < 2) nextThis = [...nextThis, { uid: effectiveUid }];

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

    return (
        <Pressable
            onPress={handlePress}
            disabled={!isFinalFour}
            style={{
                flex: 1,
                padding: 16,
                borderRadius: 16,
                borderWidth: 2,
                borderColor: isMeInTeam ? highlightColor : colors.border,
                backgroundColor: colors.surface,
                shadowColor: '#000',
                shadowOpacity: 0.08,
                shadowRadius: 6,
                shadowOffset: { width: 0, height: 2 },
                elevation: 3,
            }}
        >
            {/* Header (just the label) */}
            <Text
                style={{
                    fontWeight: '700',
                    color: colors.text,
                    marginBottom: 8,
                    textAlign: 'center',
                }}
            >
                {label}
            </Text>

            {/* Players list */}
            {players.map((p) => {
                const info = allPlayers.find((x) => x.uid === p.uid);
                return (
                    <View
                        key={p.uid}
                        style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}
                    >
                        <View
                            style={{
                                width: 32,
                                height: 32,
                                borderRadius: 16,
                                backgroundColor: '#e5e7eb',
                                alignItems: 'center',
                                justifyContent: 'center',
                                marginRight: 8,
                            }}
                        >
                            <Text style={{ fontWeight: '700', color: '#111' }}>
                                {info?.name?.[0]?.toUpperCase() ?? '?'}
                            </Text>
                        </View>
                        <Text style={{ color: colors.text }}>
                            {info?.name ?? p.uid} {p.uid === currentUid ? ' (you)' : ''}
                        </Text>
                    </View>
                );
            })}

            {players.length === 0 && (
                <Text style={{ color: colors.text, opacity: 0.6 }}>+ Tap to join</Text>
            )}
        </Pressable>
    );
}
