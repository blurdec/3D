import { createWorker, OEM, PSM } from 'tesseract.js';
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

/** The text of the picture. When `enough` says the lines are no use, a second look for a grid also gives where each word sits. */
export async function recognizeSchedule(file: File, language: OcrLanguage, signal: AbortSignal, progress: (value: number) => void, enough: (text: string) => boolean): Promise<{ text: string; words: Word[] }> {
  if (file.size > 20_000_000 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error('unsupported image');
  const bitmap = await createImageBitmap(file);
  let pixels: Blob, cleaned: Blob;
  try {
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
    logger: ({ status, progress: n }) => { if (status === 'recognizing text') progress(n); },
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
