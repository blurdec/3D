import { RANGE, type Save } from './save';

export const focusKey = (id: string): string => 'clock:subject:' + id;
export function subjectMinutes(save: Save, id = save.subject): number | undefined {
  if (!id || !save.subjects.some((s) => s.id === id && !s.gone)) return;
  const v = save.things[focusKey(id)]?.v;
  const [min, max] = RANGE.focus;
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : undefined;
}
