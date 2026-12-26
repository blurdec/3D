/* What someone sees who was sent a link: who asks, on which island, and one button. No search engine keeps these pages. */
import { animal, at, esc, icon, SITE, type Ctx } from './parts';
import { frame } from './render';

export interface Guest { /** The code that came with the link. */ code: string; name?: string; town?: string; species?: string; count?: number }
export type Way = 'f' | 'g';
/** Where the link leads in the game. */
export const intoGame = (way: Way, code: string, c: Ctx): string => `/play?${way === 'f' ? 'friend' : 'join'}=${code}${c.lang === 'en' ? '&lang=en' : ''}`;

export function invitePage(way: Way, g: Guest, c: Ctx): { head: string; body: string } {
  const { lang } = c, friend = way === 'f', pal = g.species ?? 'cat', go = intoGame(way, g.code, c), og = `${SITE}/og/${friend ? `friend-${pal}` : 'group'}-${lang}.jpg`;
  const title = friend ? (g.name ? c.t(`${g.name} ชวนมาเป็นเพื่อนกันบนเกาะ`, `${g.name} wants to be island friends`) : c.t('มีคนชวนมาเป็นเพื่อนบนเกาะ', 'Someone wants to be island friends')) : g.name ? c.t(`ชวนมาอ่านด้วยกันในกลุ่ม ${g.name}`, `Come and focus with ${g.name}`) : c.t('มีคนชวนเข้ากลุ่มอ่านหนังสือ', 'You are invited to a focus group');
  const lead = friend
    ? g.town ? c.t(`มาจาก${g.town} จับเวลาอ่านหนังสือไปด้วยกัน แล้วแวะไปเที่ยวเกาะของกันและกัน`, `From ${g.town}. Focus at the same time, then visit each other's islands.`) : c.t('จับเวลาอ่านหนังสือไปด้วยกัน แล้วแวะไปเที่ยวเกาะของกันและกัน', "Focus at the same time, then visit each other's islands.")
    : g.count ? c.t(`ตอนนี้มี ${g.count} คน อ่านคนละที่แต่ได้กำลังใจกัน`, `${g.count} ${g.count === 1 ? 'person is' : 'people are'} in it. Everyone studies where they are, and cheers the others on.`) : c.t('อ่านคนละที่ แต่ได้กำลังใจกัน', 'Everyone studies where they are, and cheers the others on.');
  return {
    head: `<title>${esc(title)} · Focus Island</title>
<meta name="description" content="${esc(lead)}">
<meta name="robots" content="noindex">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Focus Island">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(lead)}">
<meta property="og:url" content="${SITE}${at(`/${way}/${g.code}`, lang)}">
<meta property="og:locale" content="${lang === 'th' ? 'th_TH' : 'en_US'}">
<meta property="og:image" content="${og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">`,
    body: frame(`<section class="lost asked">${animal(`${pal}-wave`, '', false)}<h1>${esc(title)}</h1><p>${esc(lead)}</p><p class="acts"><a class="btn main" href="${esc(go)}">${icon('play')}${friend ? c.t('เปิดคำชวน', 'Open the invitation') : c.t('ดูกลุ่มนี้', 'See the group')}</a></p><ul class="ticks"><li>${c.t('เล่นฟรีในเว็บ ไม่ต้องติดตั้ง', 'Free, right in the browser')}</li><li>${c.t('เริ่มแบบผู้เยี่ยมชมได้ ไม่ต้องสมัคร', 'You can start as a guest')}</li><li>${c.t('ยังไม่มีอะไรเกิดขึ้นจนกว่าคุณจะตอบรับ', 'Nothing happens until you say yes')}</li></ul><p class="soft"><a href="${c.to('/features')}">${c.t('Focus Island คืออะไร', 'What is Focus Island?')}</a></p></section>`, c, '', at(`/${way}/${g.code}`, lang === 'th' ? 'en' : 'th'), 'inner'),
  };
}
