import { createWorker, OEM, PSM } from 'tesseract.js';
import workerPath from 'tesseract.js/dist/worker.min.js?url';
import corePath from 'tesseract.js-core/tesseract-core-lstm.wasm.js?url';
declare const __OCR_MODELS__: string;

export type OcrLanguage = 'tha' | 'eng' | 'tha+eng';

async function photoPixels(file: File, signal: AbortSignal): Promise<Blob> {
  const supported = /^(image\/(png|jpeg|webp|heic|heif))$/i;
  if (file.size > 20_000_000 || !(supported.test(file.type) || (!file.type && /\.(png|jpe?g|webp|heic|heif)$/i.test(file.name)))) {
    throw new Error('unsupported image');
  }
  // Some WebKit versions can decode images in <img> that createImageBitmap rejects.
  const bitmap = await globalThis.createImageBitmap?.(file).catch(() => undefined);
  const url = bitmap ? undefined : URL.createObjectURL(file);
  try {
    let photo: ImageBitmap | HTMLImageElement;
    if (bitmap) {
      photo = bitmap;
    } else {
      const image = new Image();
      image.src = url!;
      await image.decode();
      photo = image;
    }
    signal.throwIfAborted();
    const width = 'naturalWidth' in photo ? photo.naturalWidth : photo.width;
    const height = 'naturalHeight' in photo ? photo.naturalHeight : photo.height;
    const scale = Math.min(1, 2200 / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const pen = canvas.getContext('2d');
    if (!pen) throw new Error('canvas unavailable');
    pen.fillStyle = '#fff';
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(photo, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((done, fail) => canvas.toBlob((b) => b ? done(b) : fail(new Error('OCR image')), 'image/png'));
  } finally {
    bitmap?.close();
    if (url) URL.revokeObjectURL(url);
  }
}

export async function recognizeSchedule(file: File, language: OcrLanguage, signal: AbortSignal, progress: (value: number) => void): Promise<string> {
  signal.throwIfAborted();
  const pixels = await photoPixels(file, signal);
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
