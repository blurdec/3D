/* The card's letters: Mitr like the rest of the app, and pixels for the name on top. The pixels load only when a card is
 * shown, and everything goes inside the picture when one is saved. */
import digits from '@fontsource/fredoka/files/fredoka-latin-500-normal.woff2?url';
import mitrLatinThin from '@fontsource/mitr/files/mitr-latin-400-normal.woff2?url';
import mitrLatin from '@fontsource/mitr/files/mitr-latin-500-normal.woff2?url';
import mitrThaiThin from '@fontsource/mitr/files/mitr-thai-400-normal.woff2?url';
import mitrThai from '@fontsource/mitr/files/mitr-thai-500-normal.woff2?url';
import pixel from '@fontsource/pixelify-sans/files/pixelify-sans-latin-700-normal.woff2?url';

const LATIN = 'U+0-FF,U+2000-206F,U+2122', THAI = 'U+E01-E5B,U+200C-200D,U+25CC';
type Face = readonly [family: string, weight: string, range: string, url: string];
const FACES: readonly Face[] = [['Pixelify Sans', '700', LATIN, pixel]];
/** Already on the page through styles.css, but a picture has to bring its own. */
const MORE: readonly Face[] = [['Mitr', '400', LATIN, mitrLatinThin], ['Mitr', '400', THAI, mitrThaiThin], ['Mitr', '500', LATIN, mitrLatin], ['Mitr', '500', THAI, mitrThai], ['Digits', '400 500', 'U+30-3A', digits]];

let ready: Promise<unknown> | undefined;
/** Resolves either way: without the fonts the card is only plainer. */
export const cardFonts = (): Promise<unknown> => (ready ??= Promise.allSettled(FACES.map(async ([family, weight, unicodeRange, url]) => { document.fonts.add(await new FontFace(family, `url(${url})`, { weight, unicodeRange, display: 'swap' }).load()); })));

/** A file as text that can sit inside another. */
export const inline = async (url: string): Promise<string> => { const blob = await (await fetch(url)).blob(); return new Promise((done, fail) => { const r = new FileReader(); r.onload = () => done(r.result as string); r.onerror = () => fail(r.error ?? new Error('font')); r.readAsDataURL(blob); }); };
let css: Promise<string> | undefined;
export const fontCss = (): Promise<string> => (css ??= Promise.all([...FACES, ...MORE].map(async ([family, weight, range, url]) => `@font-face{font-family:"${family}";font-weight:${weight};unicode-range:${range};src:url(${await inline(url)}) format("woff2")}`)).then((all) => all.join('')).catch((e: unknown) => { css = undefined; throw e; }));
