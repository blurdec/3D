/** ?debug=1&date=2026-10-28 opens on that day, at this hour. Every clock of the page follows. */
export function travel(): void {
  const to = /^(\d{4})-(\d\d)-(\d\d)$/.exec(new URLSearchParams(location.search).get('date') ?? '');
  if (!to) return;
  const Real = Date, now = new Real(), shift = new Real(Number(to[1]), Number(to[2]) - 1, Number(to[3]), now.getHours(), now.getMinutes(), now.getSeconds()).getTime() - now.getTime();
  if (!Number.isFinite(shift)) return;
  globalThis.Date = class extends Real {
    constructor(...a: unknown[]) { super(...((a.length ? a : [Real.now() + shift]) as [number])); }
    static override now(): number { return Real.now() + shift; }
  } as DateConstructor;
}
/** Buttons for test mode, ?debug=1. */
export function setupDebug(actions: Record<string, () => void>, time: (hour: number | undefined) => void): void {
  const box = document.createElement('div');
  box.className = 'win debug'; box.dataset.tone = 'leaf';
  box.innerHTML = '<header class="bar">โหมดทดสอบ 1 รอบ = 5 วินาที</header><div class="body"></div>';
  const body = box.querySelector('.body')!;
  for (const [label, run] of Object.entries(actions)) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.onclick = run;
    body.append(b);
  }
  const clock = document.createElement('label');
  clock.innerHTML = 'เวลา <input type="range" min="0" max="23.75" step="0.25"> <output>จริง</output>';
  const slider = clock.querySelector('input')!, out = clock.querySelector('output')!, now = document.createElement('button');
  // ?debug=1&hour=21 opens at that hour.
  const pick = (h: number | undefined): void => { time(h); out.value = h === undefined ? 'จริง' : `${Math.floor(h)}:${String((h % 1) * 60).padStart(2, '0')}`; };
  slider.oninput = () => pick(slider.valueAsNumber);
  now.type = 'button'; now.textContent = 'ใช้เวลาจริง'; now.onclick = () => pick(undefined);
  const start = new URLSearchParams(location.search).get('hour');
  if (start) { slider.value = start; pick(slider.valueAsNumber); }
  body.append(clock, now);
  document.body.append(box);
}
