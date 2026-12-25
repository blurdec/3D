/* Asks the server what the office changed, and remembers it for when there is no connection. */
import { tune } from './seasons';
import { live, readSite } from './site';

const KEY = 'focus-island-site', HOUR = 3_600_000;
let was = '', at = 0;
const use = (text: string): void => { was = text; live.site = readSite(JSON.parse(text)); tune(live.site); };
try { const kept = localStorage.getItem(KEY); if (kept) use(kept); } catch { /* the files of the site are enough */ }

/** Calls back when something is different. Asks at most once an hour. */
export async function refresh(changed: () => void): Promise<void> {
  if (Date.now() - at < HOUR) return;
  at = Date.now();
  try {
    const r = await fetch('/api/site'); if (!r.ok) return;
    const text = JSON.stringify(readSite(await r.json()));
    if (text === was || (!was && text === JSON.stringify(live.site))) return;
    use(text);
    try { localStorage.setItem(KEY, text); } catch { /* asks again next time */ }
    changed();
  } catch { /* offline: what was remembered stays */ }
}
