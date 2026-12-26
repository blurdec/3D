/* The little life on the public pages. Everything can be read and followed without it. */
const $ = <T extends Element = HTMLElement>(q: string, from: ParentNode = document): T | null => from.querySelector<T>(q);
const all = <T extends Element = HTMLElement>(q: string, from: ParentNode = document): T[] => [...from.querySelectorAll<T>(q)];

// Choosing a language here chooses it for the game too.
for (const a of all<HTMLAnchorElement>('.tongue')) a.addEventListener('click', () => { try { localStorage.setItem('focus-island-lang', a.hreflang); } catch { /* it is only kept for next time */ } });

// The menu closes when someone taps beside it.
const menu = $<HTMLDetailsElement>('.menu');
if (menu) {
  document.addEventListener('click', (e) => { if (menu.open && !menu.contains(e.target as Node)) menu.open = false; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.open) { menu.open = false; $('summary', menu)?.focus(); } });
}

// The six animals hop and say who they are.
const crew = $('[data-crew]');
if (crew) {
  const bubble = Object.assign(document.createElement('p'), { className: 'bubble', hidden: true }); bubble.setAttribute('role', 'status'); crew.append(bubble);
  let gone = 0;
  const actions = $('[data-pal-actions]'), status = $('[data-pal-status]', actions ?? crew);
  let active = $<HTMLButtonElement>('[aria-pressed=true]', crew);
  let speaker: HTMLElement | undefined;
  const position = (): void => {
    const b = speaker;
    if (!b || bubble.hidden) return;
    // It stays inside the screen, above whoever speaks.
    const half = bubble.offsetWidth / 2, at = b.offsetLeft + b.offsetWidth / 2; bubble.style.left = `${Math.min(crew.offsetWidth - half - 8, Math.max(half + 8, at))}px`; bubble.style.bottom = `${crew.offsetHeight - b.offsetTop - b.offsetHeight * 0.12}px`;
  };
  new ResizeObserver(position).observe(crew);
  function speak(b: HTMLButtonElement, line: string): void {
    b.classList.remove('hop'); void b.offsetWidth; b.classList.add('hop');
    bubble.textContent = line; bubble.hidden = false;
    speaker = b; position();
    clearTimeout(gone); gone = window.setTimeout(() => { bubble.hidden = true; }, 3200);
    if (status) status.textContent = `${b.dataset.name} · ${line}`;
  }
  let idle = 0;
  function restLater(): void {
    clearTimeout(idle);
    idle = window.setTimeout(() => {
      if (!active || !actions || document.hidden || active.getBoundingClientRect().bottom < 0 ||
          active.getBoundingClientRect().top > innerHeight || /-(read|sleep)\.webp$/.test(active.querySelector('img')!.src)) return;
      active.dataset.touch = 'yawn';
      active.querySelector('img')!.src = `/i/${active.dataset.friend}-sleep.webp`;
      speak(active, actions.dataset.yawn!);
    }, 45000);
  }
  let stroke: { pointer: number; x: number; y: number } | undefined;
  let stroked = false;
  crew.addEventListener('pointerdown', (e) => {
    stroked = false;
    if (!active || !actions || !active.contains(e.target as Node) || !e.isPrimary || e.button !== 0) return;
    const box = active.getBoundingClientRect();
    if (e.clientY < box.top + box.height * .62) stroke = { pointer: e.pointerId, x: e.clientX, y: e.clientY };
  });
  crew.addEventListener('pointermove', (e) => {
    if (!stroke || stroke.pointer !== e.pointerId || !e.buttons) return;
    if (Math.abs(e.clientY - stroke.y) > 12) { stroke = undefined; return; }
    if (Math.abs(e.clientX - stroke.x) < 10) return;
    stroked = true; stroke = undefined;
    actions?.querySelector<HTMLButtonElement>('[data-touch=head]')?.click();
  });
  for (const event of ['pointerup', 'pointercancel', 'pointerleave']) crew.addEventListener(event, () => { stroke = undefined; });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !actions || !active || document.querySelector('.clock.run') ||
        active.getBoundingClientRect().bottom < 0 || active.getBoundingClientRect().top > innerHeight) return;
    delete active.dataset.touch;
    active.querySelector('img')!.src = `/i/${active.dataset.friend}-wave.webp`;
    speak(active, actions.dataset.return!); restLater();
  });
  crew.addEventListener('click', (e) => {
    if (stroked && e.detail) { stroked = false; return; }
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-say]'); if (!b) return;
    const again = active === b;
    if (active) delete active.dataset.touch;
    active?.setAttribute('aria-pressed', 'false');
    active = b; b.setAttribute('aria-pressed', 'true');
    if (again && actions && e.detail) {
      const box = b.getBoundingClientRect(), y = (e.clientY - box.top) / box.height;
      const part = y < .32 ? 'ear' : y < .62 ? 'head' : 'paw';
      actions.querySelector<HTMLButtonElement>(`[data-touch="${part}"]`)!.click();
      return;
    }
    restLater();
    b.querySelector('img')!.src = `/i/${b.dataset.friend}-wave.webp`;
    speak(b, b.dataset.say!);
  });
  if (actions) {
    bubble.removeAttribute('role'); bubble.setAttribute('aria-hidden', 'true');
    actions.hidden = false;
    actions.addEventListener('click', (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>('[data-pose]');
      if (!button || !active) return;
      active.dataset.touch = button.dataset.touch ?? '';
      restLater();
      active.querySelector('img')!.src = `/i/${active.dataset.friend}-${button.dataset.pose}.webp`;
      speak(active, button.dataset.line!);
    });
  }
}

// The island grows along with the slider.
const grow = $('[data-grow]');
if (grow) {
  const pull = $<HTMLInputElement>('input[type=range]', grow)!, pictures = all<HTMLImageElement>('figure img', grow), steps = JSON.parse(pull.dataset.steps!) as [string, string][];
  let close = false;
  const show = (): void => {
    const n = Number(pull.value), [at, what] = steps[n]!;
    pictures.forEach((p, i) => { if (close && Math.abs(i - n) < 2) p.classList.add('near'); p.classList.toggle('on', i === n); });
    $('[data-at]', grow)!.textContent = at; $('[data-what]', grow)!.textContent = what; pull.setAttribute('aria-valuetext', `${at}: ${what}`); pull.style.setProperty('--at', `${(n / (steps.length - 1)) * 100}%`);
  };
  pull.addEventListener('input', () => { close = true; show(); }); show();
  new IntersectionObserver((seen, eye) => { if (seen.some((x) => x.isIntersecting)) { eye.disconnect(); close = true; show(); } }).observe(grow);
}

// The way to install that fits this device comes first. It looks like that already (shell.html); this is for the keyboard and for screen readers.
const ways = $('.ways');
if (ways) { const mine = document.getElementById(document.documentElement.dataset.os ?? 'computer'); if (mine) ways.prepend(mine); }

if ($('[data-tool]')) void import('./tools').then((t) => t.wake());
