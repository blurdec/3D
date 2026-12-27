import { calendar, type Week } from '../classes';
import { weeklyCsv } from '../schedule-files';
import { PHOTOS } from './portraits';
import type { Species } from '../card';

export function download(blob: Blob, name: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export async function exportWeek(week: Week, who: Species, format: string): Promise<void> {
  const file = 'focus-island-' + week[0]!.day;
  if (format === 'ics') {
    download(new Blob([calendar(week, new Date())], { type: 'text/calendar;charset=utf-8' }), file + '.ics');
    return;
  }
  if (format === 'csv') {
    download(new Blob([weeklyCsv(week)], { type: 'text/csv;charset=utf-8' }), file + '.csv');
    return;
  }
  const photo = new Image();
  photo.src = PHOTOS[who];
  await Promise.all([photo.decode(), document.fonts.ready]);
  const canvas = document.createElement('canvas');
  const height = (n: number) => 94 + n * 78;
  canvas.width = 1080;
  canvas.height = 260 + week.reduce((total, x) => total + height(x.periods.length), 0);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff8e9'; ctx.fillRect(0, 0, 1080, canvas.height);
  ctx.drawImage(photo, 856, 16, 160, 180);
  ctx.fillStyle = '#275443'; ctx.font = '500 49px Mitr, sans-serif'; ctx.fillText('Focus Island', 64, 100);
  ctx.font = '32px Mitr, sans-serif'; ctx.fillText(week[0]!.day + ' – ' + week[6]!.day, 64, 157);
  let y = 210;
  for (const [i, x] of week.entries()) {
    ctx.fillStyle = ['#e3f5ea', '#fae6eb', '#deeffb', '#efe9fc'][i % 4]!;
    ctx.beginPath(); ctx.roundRect(44, y, 992, height(x.periods.length) - 12, 28); ctx.fill();
    ctx.fillStyle = '#303849'; ctx.font = '500 31px Mitr, sans-serif'; ctx.fillText(x.label, 78, y + 51, 902);
    for (const p of x.periods) {
      ctx.font = '29px Mitr, sans-serif'; ctx.fillText(p.start + ' – ' + p.end, 78, y + 94);
      ctx.fillText(p.title, 338, y + 94, 648);
      ctx.font = '24px Mitr, sans-serif'; ctx.fillText([p.room, p.building, p.teacher].filter(Boolean).join(' · '), 338, y + 126, 648);
      y += 78;
    }
    y += 94;
  }
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done));
  if (!blob) throw new Error('PNG');
  download(blob, file + '.png');
}
