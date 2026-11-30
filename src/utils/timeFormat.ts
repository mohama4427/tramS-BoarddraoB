export function formatTime12h(hhmm: string): string {
  const parts = hhmm.split(':');
  const rawHour = Number(parts[0]);
  const rawMin = Number(parts[1] ?? 0);
  if (Number.isNaN(rawHour) || Number.isNaN(rawMin)) return hhmm;

  const isPm = rawHour >= 12;
  const hour12 = rawHour % 12 === 0 ? 12 : rawHour % 12;
  const periodWord = isPm ? 'مساءً' : 'صباحاً';
  return `${String(hour12).padStart(2, '0')}:${String(rawMin).padStart(2, '0')} ${periodWord}`;
}

export function formatClock12h(date: Date): {
  time: string;
  period: 'صباحاً' | 'مساءً';
} {
  const rawHour = date.getHours();
  const isPm = rawHour >= 12;
  const hour12 = rawHour % 12 === 0 ? 12 : rawHour % 12;
  const mins = String(date.getMinutes()).padStart(2, '0');
  const secs = String(date.getSeconds()).padStart(2, '0');
  return {
    time: `${String(hour12).padStart(2, '0')}:${mins}:${secs}`,
    period: isPm ? 'مساءً' : 'صباحاً',
  };
}
