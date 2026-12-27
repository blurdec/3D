export interface Course { name: string; parts: number; exam: string }
export type Slot = readonly [name: string, part: number | 'review' | 'exam'];
/** Spreads the chapters over the days someone can study, the nearest exam first, with about a fifth of the days before each exam left for going over it again. */
export function spread(courses: readonly Course[], days: ReadonlySet<number>, start: string): Map<string, Slot[]> {
  const plan = new Map<string, Slot[]>(), put = (day: string, s: Slot): void => { plan.set(day, [...(plan.get(day) ?? []), s]); }, step = (day: string, n: number): string => { const d = new Date(`${day}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const load = (day: string): number => (plan.get(day) ?? []).filter(([, p]) => typeof p === 'number').length;
  for (const { name, parts, exam } of [...courses].sort((a, b) => a.exam.localeCompare(b.exam))) {
    let free: string[] = []; const before: string[] = [];
    for (let d = start; d < exam && before.length < 400; d = step(d, 1)) { before.push(d); if (days.has(new Date(`${d}T00:00:00Z`).getUTCDay())) free.push(d); }
    // With no day of the chosen ones before the exam, any day has to do.
    if (!free.length) free = before.length ? before : [start];
    const back = free.length < 3 ? 0 : Math.max(1, Math.round(free.length / 5)), learn = free.slice(0, free.length - back);
    // Each chapter goes to its place in the row of days, moved to a quieter day beside it if there is one. The order stays.
    let from = 0;
    for (let i = 0; i < parts; i++) {
      const goal = Math.max(from, Math.floor((i * learn.length) / parts)), end = Math.max(goal, Math.ceil(((i + 1) * learn.length) / parts) - 1); let at = goal;
      for (let j = goal; j <= end; j++) if (load(learn[j]!) < load(learn[at]!)) at = j;
      put(learn[at]!, [name, i + 1]); from = at;
    }
    for (const d of free.slice(free.length - back)) put(d, [name, 'review']);
    put(exam, [name, 'exam']);
  }
  return new Map([...plan].sort(([a], [b]) => a.localeCompare(b)));
}
