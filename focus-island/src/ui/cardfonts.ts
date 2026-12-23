/* The card's letters. Loaded only when a card is shown, and put inside the picture when one is saved. */
import charmLatin from '@fontsource/charmonman/files/charmonman-latin-700-normal.woff2?url';
import charmThai from '@fontsource/charmonman/files/charmonman-thai-700-normal.woff2?url';
import digits from '@fontsource/fredoka/files/fredoka-latin-500-normal.woff2?url';
import mitrLatin from '@fontsource/mitr/files/mitr-latin-500-normal.woff2?url';
import mitrThai from '@fontsource/mitr/files/mitr-thai-500-normal.woff2?url';
import pixel from '@fontsource/pixelify-sans/files/pixelify-sans-latin-700-normal.woff2?url';
import italicLatin from '@fontsource/taviraj/files/taviraj-latin-600-italic.woff2?url';
import latin from '@fontsource/taviraj/files/taviraj-latin-600-normal.woff2?url';
import italicThai from '@fontsource/taviraj/files/taviraj-thai-600-italic.woff2?url';
import thai from '@fontsource/taviraj/files/taviraj-thai-600-normal.woff2?url';

const LATIN = 'U+0-FF,U+2000-206F,U+2122', THAI = 'U+E01-E5B,U+200C-200D,U+25CC';
type Face = readonly [family: string, weight: string, style: string, range: string, url: string];
const FACES: readonly Face[] = [
  ['Taviraj', '600', 'normal', LATIN, latin], ['Taviraj', '600', 'normal', THAI, thai], ['Taviraj', '600', 'italic', LATIN, italicLatin], ['Taviraj', '600', 'italic', THAI, italicThai],
  ['Charmonman', '700', 'normal', LATIN, charmLatin], ['Charmonman', '700', 'normal', THAI, charmThai], ['Pixelify Sans', '700', 'normal', LATIN, pixel],
];
/** Already on the page through styles.css, but a picture has to bring its own. */
const MORE: readonly Face[] = [['Mitr', '500', 'normal', LATIN, mitrLatin], ['Mitr', '500', 'normal', THAI, mitrThai], ['Digits', '500', 'normal', 'U+30-3A', digits]];

let ready: Promise<unknown> | undefined;
/** Resolves either way: without the fonts the card is only plainer. */
export const cardFonts = (): Promise<unknown> => (ready ??= Promise.allSettled(FACES.map(async ([family, weight, style, unicodeRange, url]) => { document.fonts.add(await new FontFace(family, `url(${url})`, { weight, style, unicodeRange, display: 'swap' }).load()); })));

const inline = async (url: string): Promise<string> => { const blob = await (await fetch(url)).blob(); return new Promise((done, fail) => { const r = new FileReader(); r.onload = () => done(r.result as string); r.onerror = () => fail(r.error ?? new Error('font')); r.readAsDataURL(blob); }); };
let css: Promise<string> | undefined;
export const fontCss = (): Promise<string> => (css ??= Promise.all([...FACES, ...MORE].map(async ([family, weight, style, range, url]) => `@font-face{font-family:"${family}";font-weight:${weight};font-style:${style};unicode-range:${range};src:url(${await inline(url)}) format("woff2")}`)).then((all) => all.join('')).catch((e: unknown) => { css = undefined; throw e; }));
