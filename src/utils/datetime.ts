export const toDate = (v: any) => (v?.toDate ? v.toDate() : v ? new Date(v) : null);

export const combineDateAndTime = (date?: string, time?: string): Date | null => {
  if (!date || !time) return null;
  const hhmm = time.length === 5 ? `${time}:00` : time;
  const d = new Date(`${date}T${hhmm}`);
  return isNaN(d.getTime()) ? null : d;
};
