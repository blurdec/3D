import { createWorker, OEM, PSM } from 'tesseract.js';
import { findBoxes, type Box } from './schedule-cells';
import type { Word } from './schedule-files';
import workerPath from 'tesseract.js/dist/worker.min.js?url';
import corePath from 'tesseract.js-core/tesseract-core-lstm.wasm.js?url';
declare const __OCR_MODELS__: string;

export type OcrLanguage = 'tha' | 'eng' | 'tha+eng';

/** Black letters on white, judged against what is around each dot, so writing in a coloured box (dark or pale) comes through. */
function inked(data: ImageData): void {
  const { width: w, height: h, data: px } = data, grey = new Uint8Array(w * h), sum = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      const i = y * w + x, v = (px[i * 4]! * 299 + px[i * 4 + 1]! * 587 + px[i * 4 + 2]! * 114) / 1000;
      grey[i] = v; row += v; sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1]! + row;
    }
  }
  const r = 30;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    const around = (sum[y1 * (w + 1) + x1]! - sum[y0 * (w + 1) + x1]! - sum[y1 * (w + 1) + x0]! + sum[y0 * (w + 1) + x0]!) / ((x1 - x0) * (y1 - y0));
    const i = y * w + x, v = around < 150 ? (grey[i]! > around + 30 ? 0 : 255) : (grey[i]! < around - 30 ? 0 : 255);
    px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v;
  }
}

/** The picture at a size whose long side is `long` dots at most three times its own, on white. */
async function drawn(bitmap: ImageBitmap, long: number, grow: boolean, clean: boolean): Promise<Blob> {
  const scale = Math.min(grow ? 3 : 1, long / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const pen = canvas.getContext('2d', { willReadFrequently: clean });
  if (!pen) throw new Error('canvas unavailable');
  pen.fillStyle = '#fff'; pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  if (clean) { const data = pen.getImageData(0, 0, canvas.width, canvas.height); inked(data); pen.putImageData(data, 0, 0); }
  return new Promise<Blob>((done, fail) => canvas.toBlob((b) => b ? done(b) : fail(new Error('OCR image')), 'image/png'));
}

/** The boxes of a drawn timetable with something written in them, each cut out large enough to read. */
function cut(bitmap: ImageBitmap): { box: Box; picture: HTMLCanvasElement; line: boolean }[] {
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height)), whole = document.createElement('canvas');
  whole.width = Math.max(1, Math.round(bitmap.width * scale)); whole.height = Math.max(1, Math.round(bitmap.height * scale));
  const pen = whole.getContext('2d', { willReadFrequently: true });
  if (!pen) throw new Error('canvas unavailable');
  pen.fillStyle = '#fff'; pen.fillRect(0, 0, whole.width, whole.height); pen.drawImage(bitmap, 0, 0, whole.width, whole.height);
  const { data } = pen.getImageData(0, 0, whole.width, whole.height), w = whole.width;
  const boxes = findBoxes(data, w, whole.height);
  if (boxes.length < 6) return [];
  return boxes.flatMap((box) => {
    const edge = 3, x0 = box.x0 + edge, y0 = box.y0 + edge, x1 = box.x1 - edge, y1 = box.y1 - edge, at = (x: number, y: number): number => { const i = (y * w + x) * 4; return data[i]! * 0.3 + data[i + 1]! * 0.59 + data[i + 2]! * 0.11; };
    const greys: number[] = []; for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) greys.push(at(x, y));
    const usual = [...greys].sort((a, b) => a - b)[greys.length >> 1] ?? 0, ink = greys.filter((g) => Math.abs(g - usual) > 50).length;
    if (ink < 6) return [];
    // A vowel above a short word is easily taken for a line of its own, so a box with one line of writing is read as one.
    const bands: [number, number][] = [];
    for (let y = y0; y < y1; y++) {
      let any = false; for (let x = x0; x < x1 && !any; x++) any = Math.abs(at(x, y) - usual) > 50;
      const last = bands.at(-1);
      if (any) { if (last && y - last[1] <= 1) last[1] = y; else bands.push([y, y]); }
    }
    const tallest = Math.max(...bands.map(([a, b]) => b - a + 1)), line = bands.filter(([a, b]) => b - a + 1 > tallest * 0.55).length === 1;
    const wide = (x1 - x0) / scale, high = (y1 - y0) / scale, grow = Math.min(3, Math.max(1, 160 / high), 1600 / Math.max(wide, high)), pad = 16;
    const picture = document.createElement('canvas'), brush = ((picture.width = Math.round(wide * grow) + pad * 2), (picture.height = Math.round(high * grow) + pad * 2), picture.getContext('2d')!);
    const c = ((y0 + 1) * w + x0 + 1) * 4;
    brush.fillStyle = `rgb(${data[c]} ${data[c + 1]} ${data[c + 2]})`; brush.fillRect(0, 0, picture.width, picture.height);
    brush.drawImage(bitmap, x0 / scale, y0 / scale, wide, high, pad, pad, wide * grow, high * grow);
    return [{ box, picture, line }];
  }).slice(0, 120);
}

/** The text of the picture. A drawn table is read box by box. When neither that nor the lines are `enough`, a last look gives where each word sits. */
export async function recognizeSchedule(file: File, language: OcrLanguage, signal: AbortSignal, progress: (value: number) => void, grid: (boxes: readonly Word[]) => boolean, enough: (text: string) => boolean): Promise<{ text: string; words: Word[]; boxes?: Word[] }> {
  if (file.size > 20_000_000 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error('unsupported image');
  const bitmap = await createImageBitmap(file);
  let pixels: Blob, cleaned: Blob, cells: ReturnType<typeof cut>, reading = false;
  try {
    cells = cut(bitmap);
    pixels = await drawn(bitmap, 2200, false, false);
    cleaned = await drawn(bitmap, 2800, true, true);
  } finally { bitmap.close(); }
  signal.throwIfAborted();
  let active: Awaited<ReturnType<typeof createWorker>> | undefined;
  const stop = () => { void active?.terminate().catch(() => {}); };
  signal.addEventListener('abort', stop, { once: true });
  let rejectWorker: (reason: unknown) => void = () => {};
  const failed = new Promise<never>((_, reject) => { rejectWorker = reject; });
  const worker = createWorker(language, OEM.LSTM_ONLY, {
    workerPath, corePath, langPath: location.origin + __OCR_MODELS__, workerBlobURL: false, cacheMethod: 'none',
    errorHandler: (error: unknown) => rejectWorker(error),
    logger: ({ status, progress: n }) => { if (status === 'recognizing text' && !reading) progress(n); },
  }).then((w) => {
    active = w;
    if (signal.aborted) { stop(); signal.throwIfAborted(); }
    return w;
  });
  let rejectOnAbort: () => void = () => {};
  try {
    const canceled = new Promise<never>((_, reject) => {
      rejectOnAbort = () => reject(signal.reason);
      signal.addEventListener('abort', rejectOnAbort, { once: true });
    });
    return await Promise.race([canceled, failed, worker.then(async (w) => {
      await w.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
      if (cells.length) {
        const boxes: Word[] = [];
        reading = true;
        let one = false;
        for (const [i, { box, picture, line }] of cells.entries()) {
          if (line !== one) { one = line; await w.setParameters({ tessedit_pageseg_mode: one ? PSM.SINGLE_LINE : PSM.SINGLE_BLOCK }); }
          boxes.push({ ...box, text: (await w.recognize(picture)).data.text.trim() }); progress((i + 1) / cells.length);
        }
        reading = false;
        await w.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
        if (grid(boxes)) return { text: boxes.map((b) => b.text.replace(/\s+/g, ' ')).join('\n'), words: [], boxes };
      }
      const text = (await w.recognize(pixels)).data.text;
      if (enough(text)) return { text, words: [] };
      await w.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
      const { blocks } = (await w.recognize(cleaned, {}, { blocks: true })).data;
      const words = (blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words)))
        .filter((x) => x.confidence > 30 && x.text.trim()).map((x) => ({ text: x.text.trim(), ...x.bbox }));
      return { text, words };
    })]);
  } finally {
    signal.removeEventListener('abort', stop);
    signal.removeEventListener('abort', rejectOnAbort);
    stop();
  }
}
