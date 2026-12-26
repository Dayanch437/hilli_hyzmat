export const MONTHS_TK = [
  "Ýanwar", "Fewral", "Mart", "Aprel", "Maý", "Iýun",
  "Iýul", "Awgust", "Sentýabr", "Oktýabr", "Noýabr", "Dekabr",
];

/** "26 Dekabr 2026" */
export function dayLabel(date: Date = new Date()): string {
  return `${date.getDate()} ${MONTHS_TK[date.getMonth()]} ${date.getFullYear()}`;
}

/** Day labels, newest first. */
export function recentDayLabels(count: number): string[] {
  const now = new Date();
  return Array.from({ length: count }, (_, i) =>
    dayLabel(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i))
  );
}

export interface MonthOption {
  /** "2026-12", the value sent to the server. */
  key: string;
  /** "Dekabr 2026" */
  label: string;
}

/** The current month and the ones before it, newest first. */
export function recentMonths(count: number): MonthOption[] {
  const now = new Date();
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    return {
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      label: `${MONTHS_TK[d.getMonth()]} ${d.getFullYear()}`,
    };
  });
}

export const monthLabel = () => recentMonths(1)[0].label;

/** "17 Dekabr 2026" -> "2026-12-17", "Dekabr 2026" -> "2026-12". Other text stays as it is. */
export function labelToIso(label: string): string {
  const m = label.trim().match(/^(?:(\d{1,2}) )?(\S+) (\d{4})$/);
  const month = m ? MONTHS_TK.indexOf(m[2]) + 1 : 0;
  if (!m || month === 0) return label;
  const base = `${m[3]}-${String(month).padStart(2, "0")}`;
  return m[1] ? `${base}-${m[1].padStart(2, "0")}` : base;
}
