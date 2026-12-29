# SEO launch checklist

ทุกบริการในนี้ใช้ฟรี ช่องที่ติ๊กแล้วคือทดสอบบนเครื่องทดสอบ ช่องว่างคือยังไม่ได้ทำ

## ก่อน deploy

- [x] 64 หน้าตอบ 200, metadata ครบและไม่ซ้ำ, ลิงก์ไม่เสีย
- [x] canonical, hreflang, sitemap, robots, 404 และ 301 ถูกต้อง
- [x] JSON-LD อ่านได้และไม่มีคะแนนปลอม
- [x] หลังบ้านและ API ส่วนตัวตอบ 401 เมื่อไม่ได้ล็อกอิน
- [x] เทสต์ทั้งหมดผ่าน
- [ ] สำรองฐานข้อมูล แล้วใช้ migration 0011 และ 0012 ก่อนปล่อย Worker ใหม่

## ทันทีหลัง deploy

- [ ] เปิด `/`, `/en`, `/faq`, `/play`, `/robots.txt`, `/sitemap.xml` บนเว็บจริง
- [ ] เปิดที่อยู่มั่ว ต้องได้ 404
- [ ] คนที่มีเกาะอยู่แล้วเปิดเว็บ ต้องเข้าเกาะเดิมทันที
- [ ] วางลิงก์ในแชต LINE, Discord และ Facebook แล้วเห็นรูปเกาะ ถ้า Facebook หรือ LINE จำรูปเก่าไว้ ให้ล้างด้วย [Sharing Debugger](https://developers.facebook.com/tools/debug/) และ [LINE Page Poker](https://poker.line.naver.jp/)

## Google Search Console

1. เปิด https://search.google.com/search-console แล้วเพิ่ม property แบบ URL prefix เป็น `https://palisle.blurdec.homes`
2. เลือกยืนยันแบบ HTML tag คัดลอกค่าใน `content`
3. เข้าหลังบ้านของเกาะ แท็บ "ค้นเจอ" ช่อง "ยืนยันเว็บ" วางค่าแล้วบันทึก รอหนึ่งนาที แล้วกด Verify
4. เมนู Sitemaps ใส่ `sitemap.xml` แล้ว Submit
5. URL Inspection ขอ index ให้ `/`, `/en`, `/pomodoro`, `/study-timer`, `/ambient-sounds`
6. อีก 1 ถึง 2 สัปดาห์กลับมาดูเมนู Pages ว่าเข้า index กี่หน้า **ก่อนถึงตอนนั้นอย่าถือว่าเข้าแล้ว**

ถ้าจัดการ DNS ของ `blurdec.homes` เองได้ แบบ Domain property ครอบคลุมกว่า

## Bing Webmaster Tools

1. เปิด https://www.bing.com/webmasters แล้วเลือก Import from Google Search Console หรือใส่ค่า `msvalidate.01` ในช่องเดียวกันของหลังบ้าน
2. ส่ง `https://palisle.blurdec.homes/sitemap.xml`

## ตรวจด้วยเครื่องมือฟรี

- [ ] [Rich Results Test](https://search.google.com/test/rich-results) กับ `/blog/what-is-pomodoro` (Breadcrumb, Article)
- [ ] [Schema validator](https://validator.schema.org/) กับ `/` และ `/pomodoro`
- [ ] [PageSpeed Insights](https://pagespeed.web.dev/) กับ `/` และ `/play` ส่วนบนของหน้าเป็นข้อมูลผู้ใช้จริง จะว่างจนกว่าจะมีคนเข้ามากพอ

## Cloudflare Web Analytics (ต้องตัดสินใจก่อน)

ตอนนี้ปิดอยู่โดยตั้งใจ หน้าความเป็นส่วนตัวเขียนว่าไม่มีตัวนับผู้เข้าชม ถ้าจะเปิด ต้องแก้ข้อความนั้นก่อน แล้วเอา `no-transform` ออกและเพิ่ม `static.cloudflareinsights.com` ใน CSP
ระหว่างนี้ดูจำนวนคนคลิกจากผลค้นหาได้ใน Search Console โดยไม่ต้องติดอะไรในเว็บ

## ทุกเดือน

- ดูคำที่คนเห็นแต่ไม่คลิกใน Search Console แล้วแก้ title จากหลังบ้าน
- กดตรวจหน้าและลิงก์ในแท็บ "ค้นเจอ"
- อัปเดต SEO-KEYWORD-MAP.md ด้วยตัวเลขจริง

## 29 ธ.ค. 2026: หน้าใหม่ `/schedule-scanner` และ `/music-studio`

- [x] บนเครื่องทดสอบ: 74 หน้าใน sitemap ตอบ 200, canonical ตรง, title ไม่ซ้ำ, JSON-LD อ่านได้, รูปแชร์และลิงก์ไม่เสีย
- [ ] หลัง deploy: ใน Search Console ส่ง `sitemap.xml` อีกครั้ง แล้วใช้ URL Inspection ขอ index ให้ `/schedule-scanner`, `/music-studio` และหน้าอังกฤษ

- [ ] ใช้ URL Inspection → Test live URL ตรวจว่าหน้าโหลดได้จริง หากขึ้น 403 ให้เจ้าของตรวจ Security Events ใน Cloudflare ว่ากฎใดบล็อก Googlebot ที่ผ่านการยืนยัน แล้วทดสอบซ้ำก่อนขอ index
