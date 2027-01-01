/* The first page: from the sea onto the beach, over the grass, and into the evening. */
import { mixer, timer } from './gadgets';
import { animal, ask, asked, esc, PALS, phone, SITE, TAGS, tool, type Both, type Ctx, type Page } from './parts';

/** Rounds, and what they turned the island into (src/island.ts). The pictures are of one real island. */
const GROWN: readonly (readonly [rounds: number, th: string, en: string])[] = [
  [0, 'วันแรก มีแค่หาดทราย หญ้า กับเพื่อนตัวหนึ่ง', 'Day one: sand, grass and one friend'], [15, 'บ้านหลังแรกกับสะพานไม้', 'The first house and a wooden bridge'], [60, 'ประภาคาร ท่าเรือ และหมู่บ้านเล็กๆ', 'A lighthouse, a pier and a small village'],
  [150, 'หอนาฬิกา หอสมุด กังหันลม โรงสีน้ำ', 'A clock tower, a library, a windmill and a water mill'], [320, 'เมืองเต็มเกาะ มีปราสาทอยู่กลางเนิน', 'A whole town, with a castle on the hill'],
];
export const TOOLS: readonly (readonly [path: string, who: string, name: Both, say: Both])[] = [
  ['/pomodoro', 'bear-write', { th: 'จับเวลาโพโมโดโร', en: 'Pomodoro timer' }, { th: 'โฟกัสสลับพัก นับรอบให้เอง', en: 'Focus and breaks, counted for you' }],
  ['/study-timer', 'fox-read', { th: 'จับเวลาอ่านหนังสือ', en: 'Study timer' }, { th: 'นับขึ้นหรือนับถอยหลัง แยกตามวิชา', en: 'Count up or down, by subject' }],
  ['/rain-sounds', 'rabbit-sleep', { th: 'เสียงฝนเบาๆ', en: 'Gentle rain sounds' }, { th: 'ฝนสี่แบบ เปิดค้างไว้ได้ทั้งคืน', en: 'Four kinds of rain, for as long as you like' }],
  ['/ocean-waves', 'dog-snack', { th: 'เสียงคลื่นทะเล', en: 'Ocean wave sounds' }, { th: 'คลื่นซัดฝั่งจากเสียงอัดจริง', en: 'Real waves rolling onto a beach' }],
  ['/ambient-sounds', 'panda-read', { th: 'ผสมเสียงบรรยากาศ', en: 'Ambient sound mixer' }, { th: '18 เสียง ปรับความดังทีละเสียง', en: '18 sounds, each with its own volume' }],
  ['/study-planner', 'cat-write', { th: 'จัดตารางอ่านหนังสือ', en: 'Study planner' }, { th: 'แบ่งบทให้ทันวันสอบ', en: 'Spread the chapters up to exam day' }],
  ['/exam-countdown', 'rabbit-read', { th: 'นับถอยหลังวันสอบ', en: 'Exam countdown' }, { th: 'แบ่งบทที่ต้องอ่านตามวันที่เหลือ', en: 'Divide your chapters across the days left' }],
  ['/study-companion', 'cat-cheer', { th: 'อ่านหนังสือกับสัตว์คู่หู', en: 'Study companion' }, { th: 'เลือกเพื่อนตัวหนึ่งมานั่งอ่านด้วย', en: 'Pick an animal to read beside you' }],
];
export const tools = (c: Ctx, but = ''): string => `<ul class="tools">${TOOLS.filter(([p]) => p !== but).map(([p, who, name, say]) => `<li><a href="${c.to(p)}">${animal(who)}<span><b>${name[c.lang]}</b>${say[c.lang]}</span></a></li>`).join('')}</ul>`;

const QUESTIONS = (c: Ctx): readonly (readonly [string, string])[] => [
  [c.t('ฟรีจริงไหม', 'Is it really free?'), c.t('ฟรีทั้งหมด ไม่มีโฆษณา และไม่มีของขายด้วยเงินจริง เปลือกหอยที่ใช้ซื้อของในเกาะได้จากการโฟกัสและแวะมาทุกวัน', 'Yes, all of it. There are no ads and nothing is sold for real money. The shells you spend on the island come from focusing and from coming by each day.')],
  [c.t('ต้องสมัครสมาชิกก่อนไหม', 'Do I need an account?'), c.t('ไม่ต้อง กดเล่นแล้วเริ่มจับเวลาได้เลย ข้อมูลจะอยู่ในเบราว์เซอร์ของคุณ ถ้าอยากเปิดเกาะเดิมในเครื่องอื่นหรือเพิ่มเพื่อน ค่อยล็อกอินด้วย Google ทีหลัง เกาะเดิมจะตามไปด้วย', 'No. Press play and start the timer. Everything stays in your browser. To open the same island on another device or add friends, sign in with Google later, and your island comes along.')],
  [c.t('ใช้บนมือถือได้ไหม', 'Does it work on a phone?'), c.t('ได้ทั้ง iPhone, Android, แท็บเล็ต และคอมพิวเตอร์ เพิ่มไว้ที่หน้าจอโฮมแล้วเปิดเต็มจอเหมือนแอปได้ ดูวิธีที่ [หน้าติดตั้ง](/install)', 'Yes, on iPhone, Android, tablets and computers. You can put it on your home screen and open it full screen like an app: see [how to install](/install).')],
  [c.t('ถ้ายกเลิกกลางคัน เกาะจะเสียหายไหม', 'What happens to my island if I stop a round?'), c.t('ไม่ รอบที่ยกเลิกแค่ไม่ได้ของใหม่ ของเดิมอยู่ครบ หายไปหลายวันก็ไม่มีต้นไม้เหี่ยวหรือสัตว์ป่วย', 'Nothing bad. That round brings nothing new, and everything you have stays. Nothing wilts and nobody falls ill while you are away.')],
  [c.t('ปิดหน้าเว็บแล้วเวลายังเดินไหม', 'Does the timer go on when I close the page?'), c.t('เดินต่อ เว็บจำเวลาที่รอบจะจบไว้ เปิดกลับมาเมื่อไรก็นับให้ตรง แต่ถ้าปิดหน้าไปแล้วจะไม่มีเสียงเตือน', 'Yes. It remembers the moment the round ends, so it is exact when you come back. There is no chime while the page is closed.')],
];

export const HOME_PAGE: Page = {
  path: '/', kind: 'home', name: { th: 'หน้าแรก', en: 'Home' },
  head: {
    th: { title: 'Palisle — เว็บจับเวลาอ่านหนังสือฟรีกับสัตว์คู่หู', desc: 'Palisle คือเว็บจับเวลาอ่านหนังสือฟรี จับเวลา Pomodoro ฟังเสียงธรรมชาติ และสร้างเกาะ 3D ไปกับสัตว์คู่หู เปิดในเบราว์เซอร์ได้เลย ไม่ต้องสมัคร' },
    en: { title: 'Palisle — Free Cozy Study Timer & Productivity Game', desc: 'Palisle is a free browser study timer. Focus with Pomodoro, listen to ambient sounds and grow a 3D island with your animal companion. No sign-up needed.' },
  },
  h1: { th: 'อ่านหนังสือครบรอบ เกาะของคุณก็โตขึ้น', en: 'Finish a study round and your island grows' },
  lead: { th: 'เว็บจับเวลาอ่านหนังสือที่มีสัตว์คู่หูนั่งอ่านเป็นเพื่อน เล่นฟรี เปิดแล้วเริ่มได้เลย', en: 'A study timer with an animal friend who reads beside you. Free, and ready when you open it.' },
  ld: (c, url) => [
    { '@type': 'WebSite', '@id': `${SITE}/#site`, url: `${SITE}/`, name: 'Palisle', alternateName: ['เกาะคู่หู', new URL(SITE).hostname], inLanguage: ['th', 'en'], publisher: { '@id': `${SITE}/#org` } },
    { ...tool('Palisle', HOME_PAGE.head[c.lang].desc, url, c.lang), '@id': `${SITE}/#app`, mainEntityOfPage: { '@id': url }, applicationCategory: 'GameApplication', screenshot: `${SITE}/i/app-home-${c.lang}.webp`, featureList: c.t('จับเวลาโพโมโดโร นับถอยหลัง นับขึ้น, เกาะ 3D ที่โตตามรอบ, สัตว์คู่หู 6 ตัว, เสียงบรรยากาศ, สมุดงาน, เพื่อนและโปสการ์ด', 'Pomodoro, countdown and stopwatch, a 3D island that grows, 6 animal companions, ambient sounds, planner, friends and postcards') },
    asked(QUESTIONS(c)),
  ],
  body: (c) => `<section class="hero"><div class="say"><h1>${c.t('เกาะของคุณโตขึ้น<br>ทุกครั้งที่โฟกัส', 'Every focus round<br>grows your island')}</h1><p>${c.t('Palisle เป็นเว็บจับเวลาอ่านหนังสือฟรี เริ่มจับเวลาไปกับสัตว์คู่หู วางแผนการเรียน แล้วค่อย ๆ สร้างเกาะของคุณ', 'Palisle is a free study timer. Focus with an animal companion, plan your day and grow your island one round at a time.')}</p><div class="acts"><a class="btn main big" href="${c.play}">${c.t('เริ่มสร้างเกาะฟรี', 'Start your island')}</a><a class="btn big" href="${c.play}${c.lang === 'en' ? '&' : '?'}open=me">${c.t('เข้าสู่ระบบ', 'Sign in')}</a></div><a class="try" href="#practice">${c.t('ลองจับเวลาบนหน้านี้', 'Try the timer on this page')}</a></div>
<picture><source media="(max-width: 700px)" srcset="/i/isle-960.webp 960w, /i/isle-1280.webp 1280w" sizes="178vw"><img class="isle" src="/i/isle-1920.webp" srcset="/i/isle-960.webp 960w, /i/isle-1280.webp 1280w, /i/isle-1920.webp 1920w" sizes="100vw" width="1920" height="1080" alt="${c.t('เกาะเล็กในทะเลที่มีปราสาท หมู่บ้าน ประภาคาร และท่าเรือ', 'A small island in the sea with a castle, a village, a lighthouse and a pier')}" fetchpriority="high"></picture>
<div class="crew" data-crew>${PALS.map((p) => { const [kind, name, mood] = p[c.lang]; return `<button type="button" data-friend="${p.id}" aria-pressed="${p.id === 'cat'}" data-name="${esc(name)}" data-say="${esc(c.t(`เราชื่อ${name} เป็น${kind}ที่${mood}`, `I am ${name}, the ${mood} ${kind.toLowerCase()}`))}"><img src="/i/${p.id === 'cat' ? 'cat-read' : p.id === 'bear' || p.id === 'fox' ? `${p.id}-wave` : p.id}.webp" alt="${kind}" width="300" height="400"></button>`; }).join('')}</div>
<div class="meet">
<div class="pal-actions" data-pal-actions data-return="${c.t('กลับมาแล้ว มาอ่านด้วยกันไหม', 'Welcome back! Shall we read together?')}" data-yawn="${c.t('หาว… พักสายตาด้วยกันไหม', 'Yawn… time for an eye break?')}" hidden><p data-pal-status role="status">${c.t('เล่นกับมะลิ', 'Play with Mali')}</p>
<button type="button" data-pose="wave" data-line="${c.t('สวัสดี มาอ่านด้วยกันไหม', 'Hi! Want to read together?')}">${c.t('ทักทาย', 'Wave')}</button>
<button type="button" data-touch="ear" data-pose="wave" data-line="${c.t('จั๊กจี้หูจัง!', 'That tickles!')}">${c.t('แตะหู', 'Tap ear')}</button>
<button type="button" data-touch="head" data-pose="sleep" data-line="${c.t('อุ่นใจจังเลย', 'So cozy…')}">${c.t('ลูบหัว', 'Pet head')}</button>
<button type="button" data-touch="paw" data-pose="wave" data-line="${c.t('ขอแตะมือหน่อย!', 'High five!')}">${c.t('จับอุ้งเท้า', 'Hold paw')}</button>
<button type="button" data-touch="flower" data-pose="wave" data-line="${c.t('ดอกนี้ให้เธอนะ', 'I picked this for you!')}">${c.t('ขอดอกไม้', 'Ask for a flower')}</button>
<button type="button" data-pose="snack" data-line="${c.t('ขนมอร่อยจัง ขอบคุณนะ', 'That was delicious. Thank you!')}">${c.t('ให้ขนม', 'Give a snack')}</button>
<button type="button" data-pose="read" data-line="${c.t('เราเปิดหนังสือรอแล้วนะ', 'My book is open. Shall we start?')}">${c.t('อ่านด้วยกัน', 'Read together')}</button>
<button type="button" data-pose="sleep" data-line="${c.t('ขอพักสายตาสักครู่นะ', 'I’m taking a little nap.')}">${c.t('ชวนพัก', 'Take a break')}</button></div>
<div class="hero-links"><a href="${c.play}${c.lang === 'en' ? '&' : '?'}open=plan">${c.t('วางแผนวันนี้', 'Plan today')}</a>
<a href="${c.play}${c.lang === 'en' ? '&' : '?'}open=group">${c.t('อ่านกับเพื่อน', 'Study together')}</a>
<a href="${c.to('/gpa-calculator')}">${c.t('คำนวณ GPA', 'Calculate GPA')}</a></div></div></section>

<section class="grow" data-grow><h2>${c.t('ลองเลื่อนดูเกาะโต', 'Slide to watch it grow')}</h2><p class="lead">${c.t('ทุกรอบที่โฟกัสครบได้ต้นไม้ ดอกไม้ หรือหินหนึ่งชิ้น สะสมไปเรื่อยๆ เป็นบ้าน เป็นหมู่บ้าน จนถึงปราสาท ภาพนี้ถ่ายจากเกาะเดียวกันในเกมจริง', 'Every finished round brings a tree, a flower or a rock. In time there is a house, then a village, then a castle. These are pictures of one island, taken in the game.')}</p>
<figure>${GROWN.map(([r, th, en], i) => `<img src="/i/grow-${r}-1280.webp" srcset="/i/grow-${r}-640.webp 640w, /i/grow-${r}-1280.webp 1280w" sizes="(max-width: 1100px) 100vw, 1060px" alt="${c.t(`เกาะเมื่อครบ ${r} รอบ: ${th}`, `The island after ${r} rounds: ${en}`)}" width="1280" height="720" loading="lazy" decoding="async"${i === 2 ? ' class="on"' : ''}>`).join('')}<figcaption><b data-at>${c.t('60 รอบ', '60 rounds')}</b> <span data-what>${c.t(GROWN[2]![1], GROWN[2]![2])}</span></figcaption></figure>
<input type="range" min="0" max="4" value="2" step="1" aria-label="${c.t('จำนวนรอบ', 'Rounds')}" data-steps="${esc(JSON.stringify(GROWN.map(([r, th, en]) => [c.t(`${r} รอบ`, `${r} rounds`), c.t(th, en)])))}"></section>

<section class="round"><h2>${c.t('หนึ่งรอบเป็นแบบนี้', 'This is one round')}</h2><div class="trio">${phone(c, 'home', c.t('หน้าจับเวลา 25 นาที มีแมวใส่แว่นนั่งอยู่บนพรมใต้ต้นไม้', 'The timer at 25 minutes, with a cat in glasses on a rug under a tree'))}<ol><li><b>${c.t('เลือกว่าจะอ่านอะไร', 'Pick what to read')}</b>${c.t('ใส่ชื่องานหรือวิชา หรือข้ามไปเลยก็ได้', 'Name the task or subject, or skip it')}</li><li><b>${c.t('กดเริ่ม แล้ววางมือถือ', 'Press start and put the phone down')}</b>${c.t('คู่หูจะหยิบหนังสือมานั่งอ่านด้วย เปิดเสียงฝนหรือคลื่นคลอไปได้', 'Your companion takes out a book too. Let some rain or waves play along')}</li><li><b>${c.t('ครบเวลา เกาะได้ของใหม่', 'Time is up: the island has something new')}</b>${c.t('ได้เปลือกหอยนาทีละอันไว้ซื้อเสื้อผ้ากับของแต่งเกาะ แล้วค่อยพัก', 'You also get a shell for each minute, for clothes and decorations. Then take a break')}</li></ol></div><p class="more"><a href="${c.to('/how-to-play')}">${c.t('ดูวิธีเล่นทั้งหมด', 'The whole guide')}</a></p></section>

<section class="pals"><h2>${c.t('ใครจะมาอ่านเป็นเพื่อน', 'Who reads with you?')}</h2><ul>${PALS.map((p) => { const [kind, name, mood] = p[c.lang]; return `<li class="${p.id}"><a href="${c.to('/companions')}#${p.id}">${animal(p.id, kind)}<b>${name}</b><span>${c.t(`${kind}${mood}`, `${mood} ${kind.toLowerCase()}`)}</span></a></li>`; }).join('')}</ul></section>

<section id="practice"><h2>${c.t('ลองอ่านด้วยกันสักรอบ', 'Try a study round')}</h2>
<p class="lead">${c.t('เลือกคู่หูแล้วแตะเพื่อทักทาย รอบทดลองนี้ไม่เพิ่มของบนเกาะ', 'Choose a companion and tap to say hello. Practice rounds do not add island items.')}</p>
${timer(c, 'pal')}</section>

<section class="dusk"><img src="/i/night-960.webp" srcset="/i/night-960.webp 960w, /i/night-1920.webp 1920w" sizes="100vw" alt="" width="1920" height="1080" loading="lazy" decoding="async"><div class="wide"><div><h2>${c.t('ค่ำแล้ว ลองเปิดเสียงดูไหม', 'Evening. Shall we listen?')}</h2><p class="lead">${c.t('ฝน คลื่น จิ้งหรีด กองไฟ เป็นเสียงอัดจากของจริง แตะเปิดพร้อมกันได้หลายเสียง', 'Rain, waves, crickets and a fire, all real recordings. Tap several to mix them.')}</p></div>${mixer(c, ['rain', 'waves', 'night', 'fire'])}<p class="more"><a href="${c.to('/ambient-sounds')}">${c.t('มีอีก 14 เสียงในหน้าผสมเสียง', '14 more in the sound mixer')}</a></p></div></section>

<section class="friends"><h2>${c.t('แวะไปเกาะเพื่อน แล้วเอาบัตรไปอวด', 'Visit a friend, and show your card around')}</h2><div class="scrap"><img class="card" src="/i/card-${c.lang}.webp" alt="${c.t('บัตรชาวเกาะสีชมพู มีรูปแมว ชื่อเกาะพีชชี่ ระดับ 3 สะสม 60 รอบ', 'A pink islander card with a cat, the name Peachy Island, level 3 and 60 rounds')}" width="900" height="567" loading="lazy" decoding="async"><img class="tale" src="/i/story-${c.lang}.webp" alt="${c.t('รูป Story แนวตั้ง เป็นรูปเกาะแปะเทปกับแมว', 'A tall story picture: a taped photo of the island, and the cat')}" width="540" height="960" loading="lazy" decoding="async"><div><p>${c.t('เพิ่มเพื่อนด้วยลิงก์หรือ QR ไปเที่ยวเกาะ ทิ้งข้อความในสมุดเยี่ยม ส่งโปสการ์ดพร้อมของขวัญ หรือตั้งกลุ่มอ่านด้วยกัน', 'Add friends with a link or a QR code. Walk around their island, sign the guestbook, send a postcard with a present, or start a reading group.')}</p><p>${c.t('บัตรชาวเกาะใช้ชื่อเกาะของคุณเอง ทำเป็นรูปลง Story ได้ 12 แบบ และคุณเลือกเองว่าจะให้ใครเห็นอะไร', 'Your islander card carries the name you gave your island. Turn it into a story in 12 styles. You decide who sees what.')}</p><p class="more"><a href="${c.to('/features')}">${c.t('ดูว่าทำอะไรได้บ้าง', 'Everything you can do')}</a></p></div></div></section>

<section class="free"><h2 id="tools">${c.t('เครื่องมือฟรี ใช้ได้เลยไม่ต้องสมัคร', 'Free tools, no sign-up')}</h2>${tools(c)}</section>
${c.live.posts.length ? `<section class="reads"><h2>${c.t('อ่านเพลินๆ ก่อนเริ่ม', 'Something to read first')}</h2>${cards(c, c.live.posts.slice(0, 3))}<p class="more"><a href="${c.to('/blog')}">${c.t('บทความทั้งหมด', 'All articles')}</a></p></section>` : ''}
<section class="q"><h2>${c.t('ถามกันบ่อย', 'People ask')}</h2>${ask(c, QUESTIONS(c))}<p class="more"><a href="${c.to('/faq')}">${c.t('คำถามอื่นๆ', 'More questions')}</a></p></section>`,
};
export const cards = (c: Ctx, all: Ctx['live']['posts']): string => `<ul class="posts">${all.map((p) => { const w = (c.lang === 'en' && p.en) || p.th; return `<li><a href="${c.to(`/blog/${p.id}`)}"><img src="/i/${esc(p.cover)}.webp" alt="" width="840" height="560" loading="lazy" decoding="async"><b>${esc(w.title)}</b><span>${TAGS[p.tag][c.lang]}</span></a></li>`; }).join('')}</ul>`;
