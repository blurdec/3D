import { LINKS, richText } from '../text/messages';
import { icon, type IconName } from './icons';

type Child = Node | string | null;

/** Builds an element. Text always goes in as text, never as HTML. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<Record<string, string | boolean>> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value === false || value === undefined) continue;
    node.setAttribute(name, value === true ? '' : value);
  }
  node.append(...children.filter((c) => c !== null));
  return node;
}

export const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** A round button with an icon. Its name is read aloud and shows when the mouse rests on it. */
export function iconButton(name: IconName, label: string, onClick: () => void, className = 'round'): HTMLButtonElement {
  const button = el('button', { type: 'button', class: className, 'aria-label': label, title: label }, icon(name));
  button.addEventListener('click', onClick);
  return button;
}

/** The mark of an event as it looks on the globe: its colour, fading out. */
export const glow = (color: string, size: number) =>
  el('span', { class: 'glow', style: `--glow:${color};--size:${size.toFixed(1)}px`, 'aria-hidden': 'true' });

/** A text whose {links} open the official pages. */
export const rich = (text: string): Node[] =>
  richText(text).map((piece) =>
    typeof piece === 'string' ? document.createTextNode(piece) : el('a', { href: LINKS[piece.link], target: '_blank', rel: 'noopener' }, piece.text));
