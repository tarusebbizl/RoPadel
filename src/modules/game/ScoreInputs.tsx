// src/modules/game/ScoreInputs.tsx
import React from 'react';
import { View, Text, TextInput } from 'react-native';
import { Section } from '@/src/ui/atoms';
import { spacing, text, radius } from '@/src/ui/tokens';
import { useTheme } from '@/src/context/ThemeContext';

export type OneSet = { team1?: number | ''; team2?: number | '' };
export type SetScores = OneSet[];

export function ScoreRow({
  n, value, onChange,
}: {
  n: number;
  value: OneSet;
  onChange: (next: OneSet) => void;
}) {
  const { colors } = useTheme();
  const normalize = (txt: string) => {
    const only = txt.replace(/[^\d]/g, '').slice(0, 2);
    if (only === '') return '';
    return Math.min(99, parseInt(only, 10));
  };
  const Box = (props: any) => (
    <TextInput
      {...props}
      keyboardType="number-pad"
      maxLength={2}
      style={{
        width: 56, height: 40, borderWidth: 1, borderRadius: radius.md,
        textAlign: 'center', fontSize: 18, fontWeight: '700',
        borderColor: colors.border, color: colors.text,
      }}
      placeholder="-"
      placeholderTextColor={colors.border}
    />
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: spacing.sm }}>
      <Box value={String(value.team1 ?? '')} onChangeText={(t: string)=>onChange({ ...value, team1: normalize(t) })} />
      <Text style={{ fontWeight: '700', minWidth: 56, textAlign: 'center', color: colors.text }}>{`Set ${n}`}</Text>
      <Box value={String(value.team2 ?? '')} onChangeText={(t: string)=>onChange({ ...value, team2: normalize(t) })} />
    </View>
  );
}

export function ScoresCard({
  title,
  team1Label,
  team2Label,
  scores,
  setScores,
  onSave,
  onEnd,
  saving,
  t,
  canEnd, // ⬅️ NEW
}: {
  title?: string;
  team1Label: string;
  team2Label: string;
  scores: SetScores;
  setScores: (fn: (prev: SetScores)=>SetScores) => void;
  onSave: () => void;
  onEnd: () => void;
  saving: boolean;
  t: (k:any,p?:any)=>string;
  canEnd?: boolean; // ⬅️ NEW
}) {
  const { colors } = useTheme();
  return (
    <Section title={title ?? t('enterScores')}>
      <Text style={{ opacity: 0.6, marginBottom: 8, color: colors.text }}>
        {team1Label} vs {team2Label}
      </Text>

      {[0,1,2].map((idx)=>(
        <ScoreRow
          key={idx}
          n={idx+1}
          value={scores[idx] ?? { team1: '', team2: '' }}
          onChange={(next)=> setScores((prev)=>{
            const copy = [...prev]; copy[idx]=next; return copy;
          })}
        />
      ))}

      <View style={{ gap: spacing.sm, marginTop: spacing.xs }}>
        <SectionActions
          onSave={onSave}
          onEnd={onEnd}
          saving={saving}
          t={t}
          canEnd={canEnd} // ⬅️ NEW
        />
      </View>
    </Section>
  );
}

// function SectionActions({
//   onSave, onEnd, saving, t, canEnd,
// }: { onSave: ()=>void; onEnd: ()=>void; saving: boolean; t:(k:any)=>string; canEnd?: boolean }) {
//   const { Button } = require('@/src/ui/atoms'); // avoid cycle
//   const endDisabled = saving || canEnd === false; // ⬅️ NEW
//   return (
//     <View style={{ gap: 8 }}>
//       <Button label={t('save')} onPress={onSave} disabled={saving} kind="primary" />
//       <Button label={t('gameCompleted')} onPress={onEnd} disabled={endDisabled} kind="dark" />
//     </View>
//   );
// }
function SectionActions({
  onSave, onEnd, saving, t, canEnd,
}: { onSave: ()=>void; onEnd: ()=>void; saving: boolean; t:(k:any)=>string; canEnd?: boolean }) {
  const { Button } = require('@/src/ui/atoms'); // avoid cycle
  const primaryLabel = canEnd ? t('endMatch') : t('save');   // ⬅️ one button, dynamic label
  const onPress = canEnd ? onEnd : onSave;                    // ⬅️ calls End when winner exists
  const disabled = saving;

  return (
    <View style={{ gap: 8 }}>
      <Button
        label={primaryLabel}
        onPress={onPress}
        disabled={disabled}
        kind={canEnd ? 'dark' : 'primary'}  // optional: darker style when ending
      />
    </View>
  );
}

