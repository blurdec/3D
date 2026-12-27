# SEO technical report

## โครงสร้าง

- Worker เดิมบน Cloudflare ตอบหน้าเว็บสาธารณะเป็น HTML ครบทั้งหน้า (`web/*.ts` เป็นฟังก์ชันที่คืนข้อความ, `worker/web.ts` ใส่ลงใน `shell.html`) ไม่ได้เปลี่ยน framework
- เกมย้ายจาก `/` ไป `/play` ข้อมูลในเครื่องอยู่ที่ origin เดิมจึงไม่หาย คนที่มีเกาะแล้วเปิด `/` จะถูกพาไปเกมทันที
- 3D และเสียงไม่ถูกโหลดในหน้าสาธารณะ เสียงโหลดเมื่อแตะเท่านั้น
- ไทยอยู่ที่ `/faq` อังกฤษอยู่ที่ `/en/faq` ไม่บังคับเปลี่ยนภาษาตามเครื่อง

## สถานะที่เซิร์ฟเวอร์ตอบ (ทดสอบจริงบนเครื่องทดสอบ)

| ที่อยู่ | ตอบ | index |
|---|---|---|
| 64 หน้าใน sitemap | 200 | ได้ |
| `/islands` | 200 | noindex จนกว่ามีเกาะที่เจ้าของเปิดแสดง 6 เกาะ |
| `/play` `/office` | 200 | noindex |
| `/account` `/settings` `/friends` | 302 ไป `/play` | noindex |
| `/f/รหัส` `/g/รหัส` | 200 | noindex |
| `/features/` `/Features` `/index.html` `/th/faq` | 301 ไปที่อยู่เดียว | |
| ที่อยู่ที่ไม่มี | 404 จริง มีหน้าของเว็บ | noindex |
| ไฟล์ `/assets` ที่ไม่มี | 404 ไม่ถูกแคช | |

noindex ไม่ใช่ความปลอดภัย: `/api/office/*` ตอบ 401 เมื่อไม่ได้ล็อกอิน และ API อื่นตรวจสิทธิ์ที่เซิร์ฟเวอร์ (`test/server.test.ts`)

## Structured data

| ชนิด | หน้า |
|---|---|
| Organization, WebSite | ทุกหน้า, หน้าแรก |
| WebApplication | หน้าแรกและหน้าเครื่องมือ |
| BreadcrumbList | ทุกหน้ายกเว้นหน้าแรก |
| BlogPosting | บทความ |
| FAQPage | หน้าที่มีคำถามให้อ่านจริง |
| CollectionPage, AboutPage, WebPage | ตามชนิดของหน้า |

ไม่รับประกัน rich result ใด ๆ และมีข่าวว่า Google เลิกแสดง FAQ rich results แล้ว ([Search Engine Land](https://searchengineland.com/google-to-no-longer-support-faq-rich-results-476957), [Search Engine Roundtable](https://www.seroundtable.com/google-drops-faq-rich-results-41298.html)) FAQPage จึงเก็บไว้ให้ระบบอื่นอ่านเท่านั้น
ไม่ใส่ `aggregateRating` เพราะไม่มีรีวิวจริง ดังนั้น Rich Results Test จะไม่ให้ผลแบบ Software App

## Lighthouse 13 ในเครื่องทดสอบ

ค่าเหล่านี้มาจากห้องทดลอง จำลองมือถือ 4G ช้า วิ่งจาก localhost วัดครั้งเดียวต่อหน้า **ไม่ใช่** ค่าจากผู้ใช้จริง
INP วัดจากห้องทดลองไม่ได้ ใช้ TBT แทนชั่วคราว

| หน้า (มือถือ) | Performance | Accessibility | Best practices | SEO | LCP | CLS | TBT |
|---|---|---|---|---|---|---|---|
| `/` | 99 | 100 | 100 | 100 | 2.0 s | 0.004 | 0 ms |
| `/en` | 99 | 100 | 100 | 100 | 2.0 s | 0.051 | 0 ms |
| `/pomodoro` | 100 | 100 | 100 | 100 | 0.8 s | 0.001 | 0 ms |
| `/study-timer` | 100 | 100 | 100 | 100 | 0.8 s | 0.006 | 0 ms |
| `/ambient-sounds` | 100 | 99 | 100 | 100 | 1.1 s | 0.003 | 0 ms |
| `/rain-sounds` | 100 | 100 | 100 | 100 | 0.8 s | 0.001 | 0 ms |
| `/ocean-waves` | 100 | 100 | 100 | 100 | 1.1 s | 0.001 | 0 ms |
| `/study-planner` | 100 | 100 | 100 | 100 | 0.8 s | 0.005 | 0 ms |
| `/study-companion` | 100 | 100 | 100 | 100 | 1.7 s | 0.005 | 0 ms |
| `/features` | 100 | 100 | 100 | 100 | 0.8 s | 0.003 | 0 ms |
| `/companions` | 100 | 100 | 100 | 100 | 1.7 s | 0.001 | 40 ms |
| `/how-to-play` | 98 | 100 | 100 | 100 | 1.8 s | 0.077 | 20 ms |
| `/install` | 100 | 100 | 100 | 100 | 0.8 s | 0.004 | 0 ms |
| `/faq` | 100 | 100 | 100 | 100 | 1.4 s | 0.001 | 60 ms |
| `/blog` | 99 | 100 | 100 | 100 | 2.0 s | 0.001 | 0 ms |
| `/blog/what-is-pomodoro` | 100 | 100 | 100 | 100 | 1.8 s | 0.003 | 0 ms |

`/ambient-sounds` วัดก่อนแก้ลำดับหัวข้อ หลังแก้วัดบนจอใหญ่ได้ Accessibility 100

`/play` วัดบนจอใหญ่ได้ LCP 1.5 s, CLS 0.001, Accessibility 100, SEO 66 (เพราะตั้งใจ noindex) ส่วน Performance 55 เกิดจากเครื่องทดสอบไม่มีการ์ดจอและวาด 3D ด้วย CPU ค่านี้ใช้ตัดสินเครื่องจริงไม่ได้ แบบมือถือวัดไม่จบด้วยเหตุเดียวกัน

เป้าหมายกับผู้ใช้จริง: LCP ไม่เกิน 2.5 s, INP ไม่เกิน 200 ms, CLS ไม่เกิน 0.1 **ยังไม่ถือว่าผ่าน** จนกว่าจะมีข้อมูลใน PageSpeed Insights หรือ Search Console

## สิ่งที่ทำเรื่องความเร็ว

รูป WebP หลายขนาด, รูปนอกจอโหลดทีหลัง, ฟอนต์อยู่ในเว็บเองและแยกตามตัวอักษร, ไฟล์ใน `/assets` แคชถาวรเพราะชื่อเปลี่ยนตามเนื้อหา, หน้าแรกโหลดรูปเกาะขนาดอื่นเมื่อเลื่อนถึง

## แผนย้ายโดเมน

ที่อยู่ของเว็บอยู่ที่ `SITE` ใน `web/parts.ts`, `HOME` ใน `src/move.ts`, `connect-src` ใน `vite.config.ts` และแท็ก OG ใน `play.html`

1. เพิ่มโดเมนใหม่เข้า Worker เดียวกัน ให้เปิดได้ทั้งสองที่อยู่ก่อน
2. เพิ่มโดเมนใหม่ใน Authorized JavaScript origins ของ Google login
3. แก้ค่าข้างบน build และ deploy แล้ว canonical, hreflang, sitemap และ OG จะเปลี่ยนตาม
4. **อย่าตั้ง 301 ให้ `/play` ทันที** เกาะของคนที่ไม่ได้ล็อกอินอยู่ในเบราว์เซอร์ของที่อยู่เดิม ให้ใช้ระบบย้ายเกาะที่มีอยู่ (`src/ui/moving.ts`) พาไปพร้อมข้อมูล
5. หน้าสาธารณะอื่นตั้ง 301 ทีละหน้าไปหน้าเดียวกันของโดเมนใหม่ ไม่ส่งทุกหน้าไปหน้าแรก
6. Search Console: ยืนยันโดเมนใหม่ ใช้ Change of address ส่ง sitemap ใหม่
7. เก็บโดเมนเดิมและ 301 ไว้อย่างน้อย 1 ปี
