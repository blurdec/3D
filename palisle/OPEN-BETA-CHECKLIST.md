# Palisle Open Beta

**ผลตัดสิน · NOT READY** — รอทดสอบโดเมนจริงจากเครือข่ายผู้ใช้ และยืนยัน Google Login กับการคืนข้อมูลบนอุปกรณ์สองเครื่องก่อนอนุญาตให้เปิด Beta หรือ Deploy รอบนี้ ผล Chromium และ D1 จำลองระบุแยกจากผล Production

ตรวจวันที่ 27 ธันวาคม 2569 จาก `main` ที่เริ่มต้นด้วย `9028686` ระหว่างตรวจ `main` รับ `cc8d92f` และ Production ขึ้น Worker `focus-island` รุ่น `0732ad0f-da9e-4f4c-a08e-c128630e4256` ที่ 100% จากงานอีกชุด D1 ตรวจพบถึง `0019_email_session.sql`

- **PASS** ยืนยันเฉพาะสภาพแวดล้อมที่ระบุ
- **FAIL** พบความผิดพลาดที่ทำซ้ำได้
- **NOT TESTED** ยังไม่ได้ทดสอบเงื่อนไขนั้น
- **BLOCKED** ต้องใช้บัญชี สิทธิ์ หรืออุปกรณ์ที่ยังไม่มี

| # | ระดับ | สถานะ | รายการและผล |
|---|---|---|---|
| 01 | P0 | PASS | ระบุกฎที่ทำให้การทดสอบเดิมได้ 403 จาก Security Events แล้ว กฎ `5b57914e9fd641dd83284f170dbfd889` มีชื่อ `Block OpenAI personal AI agent` ตัวอย่าง Ray ID `a70856ccec216e22` ที่หน้าแรก และ `a7084e71ae2a1d4d` ที่หน้าเกม การสุ่มเก็บของ Analytics พบ HTTP 200 จากไทยที่หน้าแรกและหน้าเกมของโดเมนใหม่ด้วย ไม่พบหลักฐานว่าคำขอผู้ใช้ทั่วไปที่ตรวจได้ถูกกฎนี้บล็อก WAF คงเดิม |
| 01 | P0 | FAIL | การตรวจ HTTP ตรงจากเครือข่ายนี้ยังได้ 403 ที่ `/`, `/play`, `/sitemap.xml`, `/api/email-account` และ `/api/status` ทั้งสองโดเมน URL เทียบกันบน `workers.dev` ตอบ 200 |
| 01 | P0 | BLOCKED | ต้องมีผลทดสอบควบคุมจากมือถือจริงบน Wi-Fi และเครือข่ายโทรศัพท์ พร้อม Ray ID หากไม่ผ่าน Analytics ยืนยันคำขอที่สำเร็จจากไทยได้ แต่ระบุประเภทผู้ใช้และอุปกรณ์จากยอดรวมไม่ได้ |
| 01 | P1 | NOT TESTED | Analytics พบ 522 บนโดเมนใหม่จำนวนเล็กน้อยในช่วง 24 ชั่วโมงที่ตรวจ รวมถึงหน้าแรก ยังทำซ้ำไม่ได้ ต้องตรวจช่วงเวลาและ Ray ID หากเกิดกับผู้ใช้จริง |
| 02 | P0 | PASS | Chromium ใช้สอง origin จำลองที่ชี้ไป Worker ทดสอบ ย้าย LocalStorage และ IndexedDB ของเพลง เพลย์ลิสต์ และอัลบั้มครบแม้การเขียน Blob ของวิทยุครั้งแรกถูกปฏิเสธ ข้อมูลต้นทางยังอยู่ เก็บชื่อ Worker และคีย์ของ origin เดิม |
| 02 | P1 | PASS | ชื่อ Palisle และโดเมนใหม่อยู่ใน HTML, Canonical, Manifest และ robots ส่วน asset `favicon.ico` ที่เคยตอบ 404 เพิ่มจากไอคอนเดิมใน build นี้ ลิงก์ชวนห้องทดสอบใน Chromium แล้ว |
| 03 | P0 | PASS | บัญชี Google จำลองใน Worker/D1 ทดสอบย้ายตารางเรียน Guest และซิงก์ไปอีกบริบทเบราว์เซอร์ได้ API Production บน Worker ตอบ `enabled:false` สำหรับอีเมล |
| 03 | P0 | BLOCKED | เหลือ Authorized Origins ใน Google Cloud และ Login จริงบนโดเมนใหม่ด้วยบัญชีทดสอบเดียวกันสองเครื่อง ตรวจ Guest Migration, Logout/Login, Refresh และ Offline บัญชีอีเมลพักไว้ |
| 04 | P1 | PASS | ตรวจ D1 แบบอ่านอย่างเดียว การขายปิด Shell Club ไม่มีหมวดที่เปิด และมีช่วง Early Islander เดิม เทสต์ D1 แยกรางวัล 100 Shells, ความซ้ำ, กดพร้อมกัน, รับข้ามเซสชัน, สิทธิ์ Office, โค้ดหมดอายุ/เต็มและช่วงวันกรุงเทพฯ งานรอบนี้ไม่มีการแจกหรือแก้ข้อมูล Production |
| 04 | P1 | NOT TESTED | ยืนยันยอด Welcome หลัง Login บนมือถือจริงสองเครื่อง และทดสอบ Offline/Sync ของ Shell Club ด้วยบัญชีจริงในสภาพแวดล้อมแยก |
| 05 | P1 | PASS | Chromium ทดสอบ Import และเล่นหลัง reload ทั้งแบบ Blob ปกติและจำลองการเขียน Blob ล้มเหลว ทั้งบน Worker ทดสอบและ Production workers.dev สี่ขนาดหน้าจอทดสอบ Radio เปิดจากเมนูเดิม ทดสอบ Preset ทั้งห้าที่ 390px โดย Midnight ยังเล่นหลังปิดแผง และพบ Web Audio เล่นและหยุดได้ครบ 15 ไฟล์ |
| 05 | P1 | NOT TESTED | ฟังเสียง 15 ไฟล์ด้วยหูและตรวจรอยต่อ ความดัง เสียงซ้อน และพฤติกรรมล็อกจอบน iPhone Safari และ Android จริง |
| 06 | P1 | PASS | Chromium 390px กู้รอบหลังรีโหลดแล้วบันทึกครั้งเดียว รวมถึงโหลดเกมจาก cache ขณะออฟไลน์ ชุดเทสต์ครอบคลุม Timer, Save, ร้านค้า, Inventory, Garden, ความคืบหน้าเกาะ, รางวัลรายวัน และการอ่าน backup เดิม |
| 06 | P1 | NOT TESTED | ทดสอบครบการเดินทางผู้เล่นใหม่บนเครื่องจริง โดยเฉพาะล็อกจอระหว่างโฟกัส รวมรางวัลข้ามเครื่อง และการกู้คืนเมื่อปิดแอปไม่ปกติ |
| 07 | P1 | PASS | เทียบ branch งานเก่าแล้ว ตารางสลับสัปดาห์, GPA, Flashcards, Focus Templates, Weekly Review, Custom Home และ Quiet Hours มีใน main ส่วน OCR, นำเข้าปฏิทิน, ภาพใน Flashcard และ UI ที่พึ่งฟีเจอร์เหล่านั้นแยกไว้ใน branch เดิม ข้อแก้ Radio ของ WebKit ถูกนำมาปรับเฉพาะส่วนที่จำเป็น Chromium 320/390 ทดสอบตั้งและเรียกใช้ Focus Template, Quiet Hours, หน้าเริ่มต้น, ลำดับเมนู และรับเป้าหมายสัปดาห์หน้า |
| 08 | P1 | PASS | Chromium สอง Guest ทดสอบ Ready, Shared Timer, Reaction, History, ภาพหมู่สองขนาด และรับ Reaction ใหม่หลังออฟไลน์แล้วรีโหลด ทดสอบหน้า Preview ให้ผู้มาเยือนกดเข้าห้องเอง |
| 08 | P1 | BLOCKED | ต้องใช้บัญชี Google จริงสองบัญชีสำหรับ Friend, Visit, Postcard, Gift, Block/Report และทดสอบ Host ออกจากห้อง สแกน QR และแชร์ลิงก์จริง |
| 09 | P1 | PASS | Chromium 390px: ใช้ชื่อเกาะและสัตว์ภาษาไทยจากข้อมูลทดสอบ ตรวจ Branding ใน Preview ดาวน์โหลด PNG ครบ 12 เทมเพลต × 3 ขนาด และภาพกลุ่ม 1080×1920 กับ 1080×520 สำหรับสองคน |
| 09 | P1 | NOT TESTED | ขอบและความตรงกับ Preview แบบตรวจทุกพิกเซล ชุดสัตว์ 3D ของบัญชีจริง การแสดงฟอนต์บน iPhone และ Native Share |
| 10 | P1 | PASS | Chromium ทดสอบ Radio และ Import ที่ 320, 390, 768 และ 1440px พร้อมภาพหน้าจอ หน้าแรกไทยและอังกฤษกับ Planner ไม่ล้นแนวนอนที่ 320, 375, 390, 430, 768, 1024, 1440 และ 1920px |
| 10 | P1 | NOT TESTED | คีย์บอร์ดมือถือจริง ทุก Modal, Loading/Error/Retry/Offline และการลองโดยผู้ใช้ใหม่ |
| 11 | P1 | PASS | Chromium ปิด WebGL ใช้โหมด Lightweight ได้ และ SwiftShader กลับมาวาดเกาะหลังจำลอง context loss ที่ 390px ทำซ้ำปัญหา Service Worker ลบไฟล์ของ offline shell รุ่นเดิมแล้วแก้ไข เทสต์อัปเดตสองรุ่นยืนยันว่าก่อนเปิดออนไลน์ยังบูตรุ่นเดิม หลังเปิดออนไลน์แล้วบูตรุ่นใหม่ขณะออฟไลน์ |
| 11 | P1 | NOT TESTED | FPS, แบตเตอรี่, Memory, ติดตั้ง และอัปเดต Service Worker บนเครื่องจริง Linux WebKit ที่มีเปิดไม่ได้เพราะขาดไลบรารีระบบ |
| 12 | P1 | PASS | Worker ทดสอบมี 70 URL ใน Sitemap ชุดเทสต์ตรวจ Canonical, Hreflang, HTML, Redirect, HTTP 404 และ noindex ของหน้าส่วนตัว |
| 12 | P1 | BLOCKED | ยังไม่มี Search Console ยืนยันว่ารับ Sitemap แล้วหรือจัดทำดัชนีหน้าใด รวมถึงทดสอบ Social Preview บนแอปจริง |
| 13 | P1 | PASS | เทสต์ Worker/D1 แยกสิทธิ์ Office, Feedback, Report และ rate-limit/authorization ในสภาพทดสอบ ตรวจ API สถานะและแผน Free ของ Zone แบบอ่านอย่างเดียว Production ปิดการขาย ซ้อม Restore จาก D1 จำลองลงไฟล์แยกแล้วผ่าน SQLite integrity check, foreign keys และจำนวนแถวที่เลือกเท่ากัน |
| 13 | P1 | NOT TESTED | ยังต้องซ้อม Cloudflare Time Travel Restore บนสำเนาที่ได้รับอนุญาต ตรวจโควตาจริงระดับบัญชี การส่งสัญญาณเตือน และทบทวนเนื้อหา Privacy, Terms และ Guidelines กับเจ้าของ |
| 14 | P0 | PASS | Build และ Typecheck ผ่าน Vitest 679/679 ใน 56 ไฟล์ รวม Worker/D1 สภาพทดสอบ E2E ของ Radio และ Service Worker ผ่าน Chromium |
| 14 | P0 | BLOCKED | รอผ่านเงื่อนไข P0 และยืนยันอนุญาตให้ Deploy ก่อนเปิด Open Beta |
| 14 | P2 | NOT TESTED | Nominal Performance บนอุปกรณ์สเปกต่ำและการใช้งานจริงระยะยาว รวมถึงการลองใช้กับผู้เล่นใหม่ 5–10 คน |

## ก่อนเปลี่ยนกฎ Cloudflare

เทียบ Ray ID ของคำขอจากผู้ใช้จริงกับ Security Events โดยเก็บเวลา โดเมน เส้นทาง และอุปกรณ์ หากยืนยันว่าเป็น False Positive ให้ทดสอบเงื่อนไขเฉพาะ host, method และ path ที่มีหลักฐาน รวมถึงเฉพาะกฎที่เกี่ยวข้องตามความสามารถของแผน Free ขออนุมัติก่อนแก้ไข เก็บผลก่อนและหลังทั้งคำขอผู้ใช้และการป้องกันส่วนอื่น หากพบแต่การบล็อก AI agent ให้คงกฎเดิม

## อนุญาต Deploy และ Rollback

1. ยืนยัน P0 ทั้งการเข้าถึงและ Google Login/Cloud Sync แล้วจึงอนุญาต Deploy รุ่นที่ผ่าน Build และเทสต์ ให้ owner ทดสอบสิทธิ์ Office และสถานะ Shell Club ก่อนเปิดกิจกรรม
2. หลัง Deploy ตรวจ Worker rollout และเปิดหน้าแรก `/play`, `/sitemap.xml`, `/api/status` และ `/api/email-account` จากเครือข่ายผู้ใช้ ทดสอบลงชื่อเข้าใช้, ซิงก์ และ Import เพลงอีกครั้ง
3. หากพบ regression ให้ตรวจรุ่นก่อน Deploy อีกครั้ง รุ่นที่ยืนยันล่าสุดคือ `0732ad0f-da9e-4f4c-a08e-c128630e4256` ใช้หน้า Deployments ของ `focus-island` เพื่อย้อน Worker แพตช์นี้ไม่มี migration จึงย้อนเฉพาะ Worker โดยเก็บ D1 เดิม
