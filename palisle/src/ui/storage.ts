import { howMany } from '../album';
import { howManyFlashImages } from '../flash-images';
import { trackCount } from '../radio-library';
import { english } from '../tongue';
import { $, say } from './dom';

/** Read only counts. The existing editors still own all rename and delete actions. */
export function setupStorage(): void {
  const box = $('storage'), status = $('storage-estimate');
  const number = new Intl.NumberFormat(english ? 'en' : 'th-TH', { maximumFractionDigits: 1 });
  const mb = (v: number) => number.format(v / 1048576);
  let request = 0;
  async function paint(): Promise<void> {
    const mine = ++request;
    say(status, 'กำลังตรวจพื้นที่ในเบราว์เซอร์');
    const counters = [['storage-songs', trackCount], ['storage-album', howMany], ['storage-flash', howManyFlashImages]] as const;
    await Promise.all([
      ...counters.map(async ([id, count]) => {
        const out = $(id);
        say(out, '…');
        try { const n = await count(); if (mine === request) say(out, number.format(n)); }
        catch { if (mine === request) say(out, 'อ่านไม่ได้'); }
      }),
      (async () => {
        try {
          const estimate = await navigator.storage?.estimate?.();
          if (mine !== request) return;
          say(status, typeof estimate?.usage === 'number' && estimate.quota ? `เบราว์เซอร์ประเมินว่าใช้ ${mb(estimate.usage)} จาก ${mb(estimate.quota)} MB` : 'เบราว์เซอร์นี้ไม่ได้แสดงพื้นที่คงเหลือ');
        } catch { if (mine === request) say(status, 'ตรวจพื้นที่ไม่ได้ ลองอีกครั้ง'); }
      })(),
    ]);
  }
  box.addEventListener('toggle', () => { if (box.matches(':popover-open')) void paint(); else request++; });
  $('storage-refresh').onclick = () => void paint();
}
