// expo/RoPadel/src/modules/game/shareText.ts

export function makeWhatsAppGameText({
  title, club, location, startStr, endStr, dateLabel, players, playersCount, maxPlayers, t,
}: {
  title: string;
  club?: string | null;
  location?: string | null;
  startStr: string;
  endStr: string;
  dateLabel: string;
  players: { name: string }[];
  playersCount: number;
  maxPlayers: number;
  t: (k: any, p?: any)=>string;
}) {
  const free = Math.max(0, maxPlayers - playersCount);
  const playerLines: string[] = players.map((p) => `• ${p.name}`);
  for (let i = 0; i < free; i++) playerLines.push('• ... free spot');

  return `🎾 ${title}
📍 ${club ?? '-'}${location ? ` – ${location}` : ''}
🕒 ${startStr}${endStr !== '--:--' ? `–${endStr}` : ''}, ${dateLabel}
👥 ${t('playersCount', { count: playersCount, max: maxPlayers })}

${t('playersLabel')}:
${playerLines.join('\n') || '—'}`;
}
