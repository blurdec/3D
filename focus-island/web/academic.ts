import { codeOf } from '../src/group';
import { count } from '../src/jobs';
import { dayKey } from '../src/stats';

export function gradeAverage(rows: readonly (readonly [number, number])[], scale: number): number | undefined {
  if (!Number.isFinite(scale) || scale <= 0) return;
  let points = 0, credits = 0;
  for (const [weight, grade] of rows) {
    if (!Number.isFinite(weight) || weight <= 0 || !Number.isFinite(grade) || grade < 0 || grade > scale) return;
    points += weight * grade;
    credits += weight;
  }
  return credits ? points / credits : undefined;
}

export function academic(box: HTMLElement): void {
  const form = box.querySelector('form')!, result = form.querySelector('output')!;
  const input = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
  const blank = () => { result.textContent = ''; };
  form.addEventListener('input', blank);
  form.addEventListener('reset', blank);
  const add = form.querySelector<HTMLButtonElement>('[data-add-course]');
  if (add) {
    const row = form.querySelector('fieldset')!;
    const template = row.cloneNode(true);
    add.onclick = () => {
      const next = template.cloneNode(true) as HTMLFieldSetElement;
      add.before(next);
      next.querySelector('input')!.focus();
      blank();
    };
    form.addEventListener('click', (event) => {
      const button = (event.target as Element).closest('[data-delete-course]');
      if (!button) return;
      const course = button.closest('fieldset')!;
      if (form.querySelectorAll('fieldset').length > 1) course.remove();
      else for (const i of course.querySelectorAll('input')) i.value = '';
      blank();
    });
  }
  form.onsubmit = (event) => {
    event.preventDefault();
    if (box.dataset.tool === 'join') {
      const code = codeOf(input('invite').value);
      if (!code) { result.textContent = box.dataset.invalid!; return; }
      location.assign(box.dataset.prefix! + code);
    } else if (box.dataset.tool === 'exam') {
      const days = count(input('exam').value) - count(dayKey(Date.now()));
      result.textContent = days < 0 ? box.dataset.past! : days === 0 ? box.dataset.today! :
        box.dataset.left!.replace('#', String(days)).replace('@', String(Math.ceil(input('chapters').valueAsNumber / days)));
    } else {
      const rows = [...form.querySelectorAll('fieldset')].map((row) =>
        [row.querySelector<HTMLInputElement>('[name=credits]')!.valueAsNumber, row.querySelector<HTMLInputElement>('[name=grade]')!.valueAsNumber] as const);
      const value = gradeAverage(rows, input('scale').valueAsNumber);
      result.textContent = value === undefined ? box.dataset.invalid! : 'GPA ' + value.toFixed(2);
    }
  };
}
