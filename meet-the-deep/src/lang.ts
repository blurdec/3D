export type Lang = 'en' | 'th';

/* English lives in index.html. This is the Thai version of every element marked with data-t. */
const TH: Record<string, string> = {
  gP: "แรงดันราว",
  gA: "เท่าของบรรยากาศ",
  unit: "เมตร",
  title: '<span>ดำลงไป</span><span>หกพันเมตร</span>',
  intro: "เลื่อนหน้าลงเพื่อดำ 6,000 เมตร",
  introSound: "ดำลงไปพร้อมเสียง",
  wait: "กำลังเตรียมฉาก",
  hint: "คลิกหรือแตะเพื่อเปิดเสียง",
  sun: "เขตแสงส่องถึง",
  sunText: "แสงที่ตามองเห็นส่วนใหญ่อยู่ในน้ำชั้นบนสุดนี้ ลมที่ผิวทะเลคอยกวนน้ำและพาความร้อนจากแดดลงมาด้วย",
  depth: "ความลึก",
  sunDepth: "0 ถึง 200 เมตร",
  sst: "ผิวน้ำทั่วโลก",
  sstVal: "−2 ถึง 36 °C",
  red: "สีแดงหายไปแล้ว",
  redText: "ที่ 100 เมตร แสงสีแดงส่องลงมาไม่ถึง น้ำกรองสีแดงออกก่อน ตามด้วยส้ม เหลือง และเขียว สีน้ำเงินไปได้ลึกที่สุด",
  twi: "เขตสลัว",
  twiText: "แสงแดดเหลือน้อยมาก และอุณหภูมิเปลี่ยนตามความลึกมากกว่าเขตอื่น",
  twiDepth: "200 ถึง 1,000 เมตร",
  twiP: "แรงดันที่ 1,000 ม.",
  twiPval: "ราว 100 บรรยากาศ",
  whale: "ทางผ่านของวาฬสเปิร์ม",
  whaleText: "วาฬสเปิร์มดำผ่านชั้นนี้ลงไปหาอาหารในเขตที่มืดสนิทข้างล่าง",
  lantern: "ขึ้นตอนค่ำ ลงตอนเช้า",
  lanternText: "กลางวันปลาแลนเทิร์นอยู่ลึก 300 ถึง 1,500 เมตร พอมืดก็ว่ายขึ้นไปถึงช่วง 10 ถึง 100 เมตร แล้วกลับลงมาใหม่ทุกวัน",
  mid: "เขตเที่ยงคืน",
  midText: "แสงแดดลงมาไม่ถึงแล้ว แสงเดียวที่มีตามธรรมชาติคือแสงที่สัตว์สร้างขึ้นเอง",
  midDepth: "1,000 ถึง 4,000 เมตร",
  temp: "อุณหภูมิ",
  midTemp: "ราว 4 °C คงที่",
  press: "แรงดัน",
  midPress: "100 ถึง 400 บรรยากาศ",
  viper: "นักล่าที่ลอยนิ่งรอ",
  viperText: "ปลาไวเปอร์ลอยนิ่งอ้าเขี้ยวค้างไว้ หย่อนไฟล่อลงมาหน้าปาก พอเหยื่อเข้าใกล้ก็งับ",
  viperDay: "กลางวันอยู่ลึก",
  viperDayVal: "500 ถึง 2,500 เมตร",
  viperJaw: "ขากรรไกรเปิดได้",
  viperJawVal: "ถึง 90 องศา",
  viperLen: "ตัวจริงยาว",
  viperLenVal: "6 ถึง 26 เซนติเมตร",
  glow: "สามในสี่เรืองแสงได้",
  glowText: "นักวิจัยนับสัตว์กว่า 350,000 ตัวในอ่าวมอนเทอเรย์ ตั้งแต่ผิวน้ำถึง 4,000 เมตร และพบว่าราวสามในสี่สร้างแสงเองได้",
  angler: "เหยื่อล่อที่มีไฟ",
  anglerText: "ปลาแองเกลอร์ทะเลลึกพบได้ตั้งแต่ 300 ถึง 4,000 เมตร สัตว์ในเขตนี้ใช้แสงทั้งล่อเหยื่อและหาคู่",
  abyss: "เขตก้นสมุทร",
  abyssText: "น้ำมืดสนิทและเย็นเกือบถึงจุดเยือกแข็งตลอดเวลา พื้นมหาสมุทรส่วนลึกราวสามในสี่อยู่ในเขตนี้",
  abyssDepth: "4,000 ถึง 6,000 เมตร",
  abyssPress: "สูงได้ถึง 600 บรรยากาศ",
  floor: "พื้นทะเล",
  floorText: "ก้อนสีดำที่เห็นคือก้อนแร่แมงกานีส ส่วนใหญ่กว้าง 3 ถึง 10 เซนติเมตร บางชนิดโตเพียง 2 ถึง 5 มิลลิเมตรในหนึ่งล้านปี",
  last: "ยังมีที่ลึกกว่านี้",
  lastText: "มหาสมุทรลึกเฉลี่ย 3,682 เมตร ส่วนจุดที่ลึกที่สุดคือแชลเลนเจอร์ดีป ลึกราว 10,935 เมตร ต่ำลงไปจากตรงนี้อีกเกือบห้าพันเมตร",
  by: "ผลงานของ blurdec สตูดิโอออกแบบเว็บไซต์",
  hire: "ติดต่อ blurdec",
  up: "กลับขึ้นผิวน้ำ",
  about: "เบื้องหลังงานนี้",
  about1: "ฉากทั้งหมดสร้างด้วยโค้ด ไม่มีไฟล์โมเดลหรือวิดีโอ ผิวน้ำ แสงที่ลอดลงมา ฝูงปลา และสัตว์ทุกตัววาดสดในเบราว์เซอร์ด้วย Three.js และ GLSL",
  about2: "เสียงน้ำก็สร้างด้วยโค้ดเช่นกัน และค่อย ๆ เงียบลงเมื่อดำลึกขึ้น ถ้าเครื่องตั้งค่าลดการเคลื่อนไหวไว้ กล้องจะนิ่ง มีแค่น้ำกับสัตว์ที่ขยับ ถ้าเครื่องแสดง 3D ไม่ได้ ก็ยังอ่านเนื้อหาได้ครบ",
  about3: "ทำโดย blurdec ร่วมกับ Claude ซึ่งเป็น AI ของ Anthropic",
  src: "ที่มาของข้อมูล",
  s1: "NOAA: ชั้นต่าง ๆ ของมหาสมุทร",
  s2: "NOAA: แสงลงไปได้ลึกแค่ไหน",
  s3: "NOAA: แสงสีแดงใต้น้ำ",
  s4: "NOAA: แรงดันตามความลึก",
  s5: "NOAA: ความลึกของมหาสมุทร",
  s6: "WHOI: เขตเที่ยงคืน",
  s7: "WHOI: เขตก้นสมุทร",
  s8: "MBARI: สัตว์เรืองแสง",
  s9: "MBARI: ปลาแองเกลอร์",
  s10: "WHOI: ปลาไวเปอร์",
  s11: "Australian Museum: ความลึกของปลาไวเปอร์",
  s12: "Wikipedia: ปลาแลนเทิร์น",
  s13: "Wikipedia: ก้อนแร่แมงกานีส",
  srcNote: "ตัวเลขแรงดันมุมจอคำนวณจากอัตราของ NOAA คือเพิ่ม 1 บรรยากาศทุก 10.06 เมตร ภาพสัตว์และระยะในฉากเป็นภาพจำลอง ไม่ใช่มาตราส่วนจริง",
};
const LABELS: Record<string, string> = { gauge: 'มาตรวัดความลึก', ruler: 'ข้ามไปยังระดับความลึก' };

const EN_UI = {
  title: 'Meet the Deep', wide: ['Meet the Deep'], tall: ['Meet the', 'Deep'], pause: 'Stop motion', play: 'Play motion', mute: 'Turn sound off', unmute: 'Turn sound on', m: 'm',
  stops: ['Surface', 'Twilight', 'Midnight', 'Abyss', 'Sea floor'],
  goTo: (name: string, depth: string) => `Go to ${name}, ${depth} meters`,
  noWebgl: "This browser can't show the 3D scene (it needs WebGL 2). You can still read everything here.",
  lost: 'The 3D scene stopped. Reload the page to start it again. You can still read everything here.',
  failed: "The 3D scene couldn't start. You can still read everything here.",
};
const TH_UI: typeof EN_UI = {
  title: 'ดำลงไปหกพันเมตร', wide: ['ดำลงไปหกพันเมตร'], tall: ['ดำลงไป', 'หกพันเมตร'], pause: 'หยุดภาพเคลื่อนไหว', play: 'เล่นภาพเคลื่อนไหว', mute: 'ปิดเสียง', unmute: 'เปิดเสียง', m: 'ม.',
  stops: ['ผิวน้ำ', 'เขตสลัว', 'เขตเที่ยงคืน', 'เขตก้นสมุทร', 'พื้นทะเล'],
  goTo: (name, depth) => `ไปที่${name} ${depth} เมตร`,
  noWebgl: 'เบราว์เซอร์นี้แสดงฉาก 3D ไม่ได้ (ต้องใช้ WebGL 2) ข้อมูลทั้งหมดยังอ่านได้ตามปกติ',
  lost: 'ฉาก 3D หยุดทำงาน โหลดหน้านี้ใหม่เพื่อเปิดอีกครั้ง ข้อมูลทั้งหมดยังอ่านได้ตามปกติ',
  failed: 'เปิดฉาก 3D ไม่สำเร็จ ข้อมูลทั้งหมดยังอ่านได้ตามปกติ',
};
export type Notice = 'noWebgl' | 'lost' | 'failed';

let lang: Lang = 'en';
export const ui = (): typeof EN_UI => (lang === 'th' ? TH_UI : EN_UI);

const texts = [...document.querySelectorAll<HTMLElement>('[data-t]')].map((el) => ({ el, en: el.innerHTML, th: TH[el.dataset.t!] ?? el.innerHTML }));
const labels = [...document.querySelectorAll<HTMLElement>('[data-t-label]')].map((el) => ({ el, en: el.getAttribute('aria-label')!, th: LABELS[el.dataset.tLabel!]! }));
const listeners: (() => void)[] = [];
/** Run now and again after every language change. */
export const onLang = (f: () => void): void => { listeners.push(f); f(); };

function set(next: Lang): void {
  lang = next;
  const root = document.documentElement; root.lang = lang; root.classList.remove('swap'); document.title = ui().title;
  for (const t of texts) t.el.innerHTML = t[lang];
  for (const l of labels) l.el.setAttribute('aria-label', l[lang]);
  const b = document.getElementById('lang')!, other = lang === 'en' ? 'th' : 'en';
  const say = other === 'th' ? 'เปลี่ยนเป็นภาษาไทย' : 'Switch to English';
  b.setAttribute('aria-label', say); b.title = say; b.lang = other;
  for (const f of listeners) f();
}

const asked = new URLSearchParams(location.search).get('lang');
let saved: string | null = null;
try { saved = localStorage.getItem('lang'); } catch { /* storage blocked: start in English */ }
set((asked ?? saved) === 'th' ? 'th' : 'en');

document.getElementById('lang')!.addEventListener('click', () => {
  set(lang === 'en' ? 'th' : 'en');
  try { localStorage.setItem('lang', lang); } catch { /* not remembered */ }
  // A link that asks for a language should not undo this choice on reload.
  const url = new URL(location.href); if (url.searchParams.has('lang')) { url.searchParams.delete('lang'); history.replaceState(null, '', url); }
});
