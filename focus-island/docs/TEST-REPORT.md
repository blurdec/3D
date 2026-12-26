# ผลตรวจ branch focus/mobile-study

ใช้ Node 24, Chromium headless, Playwright และ Cloudflare Worker กับ D1 ในเครื่อง หน้า Production ของ Focus Island ตอบ HTTP 403 จากเครือข่ายนี้
ตรวจ build ด้วย npm run build รวม tsc สองชุด ไม่พบ script lint ใน package.json ใช้ git diff --check แยกจากการตรวจ TypeScript

| ขอบเขต | สิ่งที่ทำและผล |
|---|---|
| Chromium จำลองสัมผัส | หน้าแรกและสมุดงานกว้าง 320, 375, 390, 430, 768, 1024, 1440, 1920 px ไม่มี document overflow ในรอบตรวจ ปิด WebGL เพื่อทดสอบ fallback |
| Landing | 320 ไทยและ 390 อังกฤษ reduced motion เลือกจิ้งจอก ท่าขนม หมอน อ่าน เดินเวลา รีโหลด พัก รีเซ็ตผ่าน |
| Timer | เล่นเกมเมื่อปิด WebGL แล้วปุ่มเปลี่ยนเป็นพักได้ เทสต์หน่วยตรวจเวลาแยก |
| ตารางเรียน | 320 ไทย 390 อังกฤษ เพิ่มคาบทุกสองสัปดาห์ ตรวจชน โหลดใหม่ ลบผ่าน เพิ่ม Geometry ใน guest แล้วใช้บัญชีทดสอบเดียวกันสองบริบทแยกกันเห็นข้อมูลครบ ใช้ Google จำลอง |
| กลุ่มอ่าน | 375 สอง guest แยกกันใน D1 ทดสอบ สร้างกลุ่ม เริ่มจับเวลา เข้าด้วยรหัส โหลดใหม่ ยังเห็นสถานะอ่านและเปลี่ยนฉากได้ |
| เสียง | เมนูเพลงบน 375 เล่น rain.mp3 สถานะเวลาเดิน เช็ก loop นำออกและแสดงข้อผิดพลาดเมื่อส่งไฟล์เสีย ไม่ได้ตรวจฟัง |
| เส้นทาง | Preview 320 ตรวจ 17 เส้นทางรวม redirect สุดท้ายได้ 200 ทั้งหมด ทดลอง GPA สองวิชาได้ 3.50 วันสอบอนาคต และรหัสกลุ่มผิดผ่าน |
| ไม่ครอบคลุม | มือถือจริง Safari Firefox Edge ติดตั้ง PWA แบตเตอรี่ ภาพสามมิติจริง การวัด LCP INP CLS ก่อนและหลัง และการตรวจทุกฟีเจอร์ ยังไม่ปิดงานเหล่านี้ |

ทดสอบ build กับชุด integration ตามลำดับ ห้าม build ซ้อนกับการรัน test/server.test.ts เพราะ Cloudflare ใช้ไฟล์ output ร่วมกัน

รอบสุดท้ายบนโค้ด 43cc0af ใช้ node_modules/.bin/vitest run --maxWorkers=1 หลัง build ผ่าน 558/558 รายการ ใน 44 ไฟล์ เวลา 127.42 วินาที

### Follow-up – live rooms, study and lightweight mode
- 633 tests passed across 52 files (Vitest, 2 workers) before final fallback edits. Rebuilt and manually verified fallback via Chromium 320/390, WebGL disabled, idle/read/sleep.
- Two guest sessions on local D1 at 375px. Shared membership, readiness and shared clock observed via sockets before the polling interval. 1080×1920 anonymous Story and 1080×520 two-person group PNG downloaded.
- Semester range Aug–Nov rendered four months at 320 TH / 390 EN. Guest tutorial reached notebook and group shortcuts. Rapid sequential account/guest tap can be ignored by the double-tap guard.
- Needs physical device, external mail delivery, real Google sync, push delivery, manual audio and deployed Cloudflare checks.
