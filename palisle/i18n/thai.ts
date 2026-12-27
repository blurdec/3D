/* Finds the Thai in a source file and has it said through say(), so the code stays written in Thai and i18n/en.json holds the rest. */
import { parseSync } from 'vite';

const THAI = /[\u0E01-\u0E5B]/, PART = /[\uE000-\uF8FF]/g, TAG = /<[a-zA-Z/!][^<>]*>/g, ATTRIBUTE = /(=")([^"]*)(")/g;
/** Dates and numbers follow the language too. */
const LOCALE = 'th-TH';
export const isThai = (s: string): boolean => THAI.test(s) || s === LOCALE;

type Piece = string | { key: string; parts: number[] };
/** Text with a mark (U+E000 on) for each value in it, cut into what stays and what is said. Markup stays. */
export function cut(text: string): Piece[] {
  const out: Piece[] = [];
  const run = (s: string): void => {
    if (!isThai(s)) { out.push(s); return; }
    if (/[<>{}]/.test(s)) throw new Error(`cannot tell what is said in “${s}”`);
    const [, before = '', body = '', after = ''] = /^(\s*)([^]*?)(\s*)$/.exec(s)!, parts: number[] = [];
    out.push(before, { key: body.replace(PART, (m) => `{${parts.push(m.charCodeAt(0) - 0xe000) - 1}}`), parts }, after);
  };
  const tag = (s: string): void => {
    let from = 0;
    for (const m of s.matchAll(ATTRIBUTE)) if (isThai(m[2]!)) { out.push(s.slice(from, m.index + 2)); run(m[2]!); from = m.index + 2 + m[2]!.length; }
    const rest = s.slice(from); if (isThai(rest)) throw new Error(`Thai inside a tag: ${rest}`);
    out.push(rest);
  };
  let from = 0;
  for (const m of text.matchAll(TAG)) { run(text.slice(from, m.index)); tag(m[0]); from = m.index + m[0].length; }
  run(text.slice(from));
  return out.filter((p) => p !== '');
}

interface Node { type: string; start: number; end: number; value?: unknown; key?: Node; name?: unknown; computed?: boolean; quasis?: { value: { cooked: string } }[]; expressions?: Node[]; [k: string]: unknown }
const inTemplate = (s: string): string => s.replace(/[\\`]|\$(?=\{)/g, '\\$&');

/** The file with every Thai text said, and what those texts are. */
export function said(code: string, file: string, name = '__say'): { code: string; keys: string[] } {
  const { program, errors } = parseSync(file, code); if (errors.length) throw new Error(`${file}: ${errors[0]!.message}`);
  const keys: string[] = [], call = (p: Exclude<Piece, string>, parts: string[]): string => { keys.push(p.key); return `${name}(${[JSON.stringify(p.key), ...p.parts.map((i) => parts[i]!)].join(', ')})`; };
  /** What to put where, inside a stretch of the file. */
  function changes(node: unknown, out: [number, number, string][]): void {
    if (Array.isArray(node)) { for (const n of node) changes(n, out); return; }
    if (!node || typeof node !== 'object') return;
    const n = node as Node;
    if (n.type === 'TSLiteralType' || n.type === 'ImportDeclaration' || n.type === 'ExportAllDeclaration') return;
    const own = n.type === 'Property' && !n.computed ? n.key?.value ?? n.key?.name : undefined;
    if (typeof own === 'string' && isThai(own)) { out.push([n.key!.start, n.key!.end, `[${call({ key: own, parts: [] }, [])}]`]); changes(n.value, out); return; }
    if (n.type === 'Literal' && typeof n.value === 'string' && isThai(n.value)) {
      const pieces = cut(n.value);
      out.push([n.start, n.end, pieces.length === 1 ? call(pieces[0] as Exclude<Piece, string>, []) : `\`${pieces.map((p) => (typeof p === 'string' ? inTemplate(p) : `\${${call(p, [])}}`)).join('')}\``]);
      return;
    }
    if (n.type === 'TemplateLiteral' && n.quasis!.some((q) => isThai(q.value.cooked))) {
      const parts = n.expressions!.map((e) => render(e)), text = n.quasis!.map((q, i) => q.value.cooked + (i < parts.length ? String.fromCharCode(0xe000 + i) : '')).join('');
      const pieces = cut(text), one = pieces.length === 1 ? pieces[0]! : '';
      out.push([n.start, n.end, one && typeof one !== 'string' ? call(one, parts) : `\`${pieces.map((p) => (typeof p === 'string' ? inTemplate(p).replace(PART, (m) => `\${${parts[m.charCodeAt(0) - 0xe000]!}}`) : `\${${call(p, parts)}}`)).join('')}\``]);
      return;
    }
    for (const k in n) if (k !== 'type' && k !== 'start' && k !== 'end') changes(n[k], out);
  }
  function render(node: Node): string {
    const found: [number, number, string][] = []; changes(node, found); found.sort((a, b) => a[0] - b[0]);
    let out = '', at = node.start; for (const [from, to, text] of found) { out += code.slice(at, from) + text; at = to; }
    return out + code.slice(at, node.end);
  }
  const body = render({ ...(program as unknown as Node), start: 0, end: code.length });
  return { code: keys.length ? body : code, keys };
}
/** The texts of a page: between its tags, and in the attributes people see or hear. */
export function pageTexts(html: string): string[] {
  const body = html.slice(html.indexOf('<body')).replace(/<!--[^]*?-->/g, ''), title = /<title>([^<]*)/.exec(html)?.[1] ?? '';
  return cut(`${title}${body}`).flatMap((p) => (typeof p === 'string' ? [] : [p.key]));
}
/** The texts in a data file. */
export function dataTexts(value: unknown): string[] {
  return typeof value === 'string' ? (isThai(value) ? [value] : []) : value && typeof value === 'object' ? Object.values(value).flatMap(dataTexts) : [];
}
