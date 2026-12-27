import { createWorker, OEM, PSM } from 'tesseract.js';
import workerPath from 'tesseract.js/dist/worker.min.js?url';
import corePath from 'tesseract.js-core/tesseract-core-lstm.wasm.js?url';
declare const __OCR_MODELS__: string;

export type OcrLanguage = 'tha' | 'eng' | 'tha+eng';

export async function recognizeSchedule(file: File, language: OcrLanguage, signal: AbortSignal, progress: (value: number) => void): Promise<string> {
  if (file.size > 10_000_000 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error('unsupported image');
  const bitmap = await createImageBitmap(file);
  let pixels: Blob;
  try {
    const scale = Math.min(1, 2200 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const pen = canvas.getContext('2d');
    if (!pen) throw new Error('canvas unavailable');
    pen.fillStyle = '#fff'; pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    pixels = await new Promise<Blob>((done, fail) => canvas.toBlob((b) => b ? done(b) : fail(new Error('OCR image')), 'image/png'));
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
      return (await w.recognize(pixels)).data.text;
    })]);
  } finally {
    signal.removeEventListener('abort', stop);
    signal.removeEventListener('abort', rejectOnAbort);
    stop();
  }
}
