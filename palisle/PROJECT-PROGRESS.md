# Palisle

## Final Polish จาก `918dd2f`

- ปรับ Music Studio ให้เห็นฉากผ่านแผงเล่น เพิ่มมุมกล้องสูงขึ้น รองรับการแตะเครื่องดนตรี 3D และเปิดจากแถบภายในอาคารได้ ปุ่มร้านค้าและวางบนเกาะอยู่ในเมนูเพิ่มเติมบนจอเล็ก
- แก้การดีดข้ามสายเร็ว การเล่นคอร์ดสูงให้ครบสามเสียง และเปิดฝึกสเกลบนเครื่องสายได้จากโหมดคอร์ดเดิม
- การแจ้งรางวัลรายวันใช้แถบแจ้งเตือนพร้อมปุ่มเปิดบัตรรางวัล ทำให้กล่องรางวัลไม่บัง Timeline ระหว่างอ่านประวัติเกาะ
- Google Calendar อ่านต่อหลายหน้า คงสิทธิ์อ่านอย่างเดียว แสดงข้อความเมื่อถึงขีดจำกัด และใช้ตัวตรวจคาบซ้ำเดิมก่อนบันทึก
- ตรวจด้วย WebGL บนซอฟต์แวร์แล้วทั้งคู่หูหกชนิดในชุดท่ากลองและไซโลโฟน รวมถึงหน้า Music Studio บนมือถือ แท็บเล็ต และ Desktop
- ดูสถานะ Release Gate และผลแยกตามสภาพแวดล้อมที่ [OPEN-BETA-CHECKLIST.md](OPEN-BETA-CHECKLIST.md)

## Palisle Music Studio

- ต่อยอดโต๊ะ Music Corner เดิม ใช้เปียโนเดิม เพิ่มโมเดล Cozy Pastel อีกห้าชิ้นใน `art/blender/instruments.py` และเปิดสตูดิโอจากของที่วางแล้วหรือจากกระเป๋า
- ใช้ร้านค้า Shells และตัวแต่งเกาะเดิมสำหรับทดลองวาง ซื้อ ย้าย หมุน เปลี่ยนสี และปรับขนาด อูคูเลเล่เริ่มต้นหนึ่งชิ้นต่อเกาะ รวมถึงเกาะเดิม ผ่าน Inventory เดิม
- เล่นผ่านคีย์บอร์ดหรือจอสัมผัส ใช้หลายโน้ต คอร์ด อ็อกเทฟ เมโทรนอม และฝึกสเกล สตูดิโอใช้ปุ่มระดับเสียงของตัวเองร่วมกับช่องดนตรีและระดับเสียงทั้งหมดใน Mixer
- บันทึกจังหวะและโน้ตเพลงแต่งเองได้ 8 เพลง ใช้พื้นที่เซฟและ Cloud Sync ชุดเดิม ให้คู่หูเล่นหรือแสดงที่ Music Corner ได้ และส่งโน้ตให้สมาชิกที่เลือกเข้าวงในกลุ่ม Study Together เดิม
- ใช้เสียงสังเคราะห์ของ Palisle จาก `src/studio-voice.ts` ไม่มีเพลงหรือเสียงเครื่องดนตรีจากผู้ให้บริการภายนอก การเล่นเดี่ยวใช้แบบออฟไลน์ได้หลังแอปเก็บไฟล์แล้ว วงดนตรีต้องมีอินเทอร์เน็ต
- ยังต้องตรวจคุณภาพเสียง ความหน่วง และท่าทาง 3D บน iPhone, Android และคอมพิวเตอร์จริงก่อนใช้ผลทดสอบเป็นหลักฐานสำหรับ Production


## รอบต่อยอดเกาะจาก `75f14a6`

- **แผนที่และเฟอร์นิเจอร์** เพิ่มปุ่มลองพื้นที่ขยายบนเกาะฝัน และให้เปิดปิดโคมไฟกับชวนคู่หูงีบในบ้านเดิม
- **คู่หูและประวัติเกาะ** เพิ่มประโยคตัวอย่างตามนิสัย ปุ่มคืนนิสัยเดิม และรายการจุดสำคัญที่กดข้ามไปดูได้จากเกาะวันวาน แม้ปิด WebGL
- **กระเป๋า** เพิ่มทางเข้าเกาะน่าแวะและแท็บข่าวอัปเดตจากระบบเดิม พร้อมนาฬิกาโฟกัสที่ใช้รอบเดียวกับหน้าหลักและเปิดจากทางลัดของ PWA
- **ตั้งค่า** เพิ่ม Storage Manager แสดงพื้นที่ตามที่เบราว์เซอร์รายงานและจำนวนไฟล์ในเครื่อง ลิงก์ไปจัดการเพลง อัลบั้ม แฟลชการ์ด หรือสำรองเซฟจากหน้าตั้งค่าเดิม ไฟล์เพลงและรูปยังเก็บบนอุปกรณ์
- Typecheck, Production Build, Vitest 735 รายการ และ E2E ที่มีอยู่ผ่าน รัน Chromium ตรวจฟีเจอร์ที่เพิ่มทั้งแปดบน Worker ทดสอบแล้ว ดูผลและรายการบัญชีหรืออุปกรณ์จริงที่ [OPEN-BETA-CHECKLIST.md](OPEN-BETA-CHECKLIST.md)


## รอบต่อจาก c7aecbc

- ใช้การตรวจบัญชีในคำขอซิงก์ ป้องกันคำขอจากแท็บเดิมไปเปลี่ยนเกาะเมื่อ cookie สลับบัญชี เพิ่มลองส่งใหม่อัตโนมัติและปุ่มซิงก์เอง เก็บเซฟที่ยังค้างไว้ในเครื่องเมื่อออกจากเซสชันหมดอายุ
- ตรวจชนิดของแต่งและคำนวณการซื้อครั้งเดียวภายใน D1 เพิ่มขอบเขตเวลาจบรอบ วันที่ และนาทีที่นำเข้าบน Worker ระบบออฟไลน์ยังเก็บประวัติเดิม และการตรวจขอบเขตฝั่งเซิร์ฟเวอร์ยืนยันพฤติกรรมการโฟกัสจริงไม่ได้
- Study Together เปิด socket ใหม่เองด้วยช่วงรอที่เพิ่มตามจำนวนครั้ง และดึง snapshot หลังเชื่อมต่อสำเร็จ คง polling และข้อมูลสมาชิกในฐานข้อมูลเดิม
- Room Designer ขยับและหมุนเฟอร์นิเจอร์พื้นผ่านตัวควบคุมที่ใช้คีย์บอร์ดได้ ดูตัวอย่างก่อนบันทึก ผังห้องเก็บตำแหน่งด้วย Photo Mode เพิ่มท่ายืดตัว ฟิลเตอร์แสง กรอบ และสติกเกอร์
- เพิ่มความคืบหน้าแผนที่ขยายเกาะและคอลเลกชันฤดูกาล โดยใช้ที่ดิน ไอเทม และร้านเดิม Today แนะนำงานที่ยังค้าง วันสอบใกล้ถึง หรือทบทวนหลังเรียนจากข้อมูลที่มี
- ใช้ [Release Gate](docs/RELEASE-CHECKLIST.md) และ [ผล Open Beta](OPEN-BETA-CHECKLIST.md) ก่อน Deploy


## การแต่งเกาะ Photo Mode และงานเรียนจาก a5b309a

- ปรับหิมะให้คำนวณขนาดจากพิกัดโลกและความละเอียดที่ Adaptive Graphics ใช้ ลดการซ้อนและจำนวนเกล็ดจริงตามตัวเลือก ปรับความยาวฝนตามระยะในฉาก
- เพิ่มลากชุดในกระจกด้วยโหมดย้าย หมุน และขนาด ใช้แถบปรับเดิมกับคีย์บอร์ดได้ ยกเลิกและ Undo/Redo ไม่เขียนเซฟก่อนยืนยัน เพิ่มลากหมุนและขยายของบนเกาะ ลองของและเช็กการจ่ายจากเส้นทางเดิม
- เพิ่มชุดที่บันทึกและผังห้องสามช่องต่อสัตว์ มีตัวอย่างก่อนใช้ ตรวจกรรมสิทธิ์จาก Inventory เดิม และเก็บข้อมูลข้อความใน Things สำหรับ sync ภาพถ่ายอยู่ในอัลบั้มบนอุปกรณ์ มีปุ่มดูรูป ดาวน์โหลด และแชร์แยก พร้อมมุมกล้องเกาะและห้อง
- เพิ่มเพลง Quiet Harbor ใน Radio ผ่านเครื่องเล่นเดิม เก็บเพลงนำเข้า เพลย์ลิสต์ Mixer และ Presets เดิม ดู [AUDIO-LICENSES.md](docs/AUDIO-LICENSES.md)
- เลือกเฉพาะ OCR, CSV/ICS, Google Calendar และภาพ Flashcard จาก `focus/academic-integration` มาต่อกับ Planner และสำรับปัจจุบัน รูป Flashcard เก็บในเครื่อง Google Calendar ซ่อนจนกว่าจะตั้ง OAuth ดู [CALENDAR-AND-OCR.md](docs/CALENDAR-AND-OCR.md)
- ทดสอบตาม [OPEN-BETA-CHECKLIST.md](OPEN-BETA-CHECKLIST.md) โดยระบุ Chromium และฐานข้อมูลทดสอบแยกจากอุปกรณ์จริง

### แนวทางขยายในรอบถัดไป

ที่ดินปลดล็อกจาก `src/plots.ts` และ `src/world/layout.ts` มีระบบเจ้าของและตำแหน่งอยู่แล้ว เก็บโดยระบบวางของและผังเกาะเดิม การเพิ่มเกาะใหม่ต้องแยกตำแหน่งวาง สวน อาคาร และกล้องตามรหัสเกาะ โดยอ่านข้อมูลเดิมเป็นเกาะแรกและใช้กระเป๋าไอเทมชุดเดียวกับระบบซื้อ ปริมาณวางที่อนุญาตต้องรวมทุกเกาะก่อนตรวจสิทธิ์ เพื่อป้องกันใช้ไอเทมหนึ่งชิ้นซ้ำหลายเกาะ ทดลองแปลงข้อมูลบนฐานทดสอบก่อนเปลี่ยนรูปแบบ Cloud Sync ร่างเก่าที่ `a285312` แตะระบบเหล่านี้พร้อมกันและเคยถูกถอนเพราะยังมี type error จึงใช้ศึกษาแนวทาง

ห้องใช้จุดวางคงที่และบันทึกชุดสีพร้อมผังได้แล้ว ทางต่อสำหรับวางอิสระคือเพิ่ม transform แบบเลือกใช้เฉพาะเฟอร์นิเจอร์ที่ผ่านขอบเขตห้อง และให้ผังเก่าที่ยังไม่มี transform เปิดด้วยตำแหน่งเดิม


ฐานงาน `a8c008e` จาก `claude/lucid-mccarthy-pawhjv` แยกทำใน `focus/mobile-study`
ใช้ [แผนเดิม](docs/PLAN.md) และ [รายการค้าง](docs/REMAINING.md) เพราะไม่พบ Master Prompt, PROJECT-PROGRESS.md หรือ FEATURE-AUDIT.md ในประวัติที่ดึงมา เลขเฟสและงานที่ผู้อื่นกำลังทำยังไม่ได้รับการยืนยัน

## หน้าแรกและคู่หู

- บอกวิธีแตะทักทายคู่หูทั้งหก จัดตำแหน่งข้อความใหม่เมื่อขนาดพื้นที่เปลี่ยน
- เปิดสมุดงานและกลุ่มอ่านจากหน้าแรกทั้งสองภาษา ใช้หน้าต่างเดิมในเกม
- Chromium จำลองสัมผัส 360×800 ภาษาไทย และ 390×800 ภาษาอังกฤษ ผ่านทั้งหกปุ่ม ข้อความอยู่ในจอ หน้าไม่ล้นแนวนอน และลิงก์ทั้งสองเปิดถูกหน้าต่าง
- npm run build ผ่านทั้ง TypeScript ฝั่งเว็บและ Worker

## สมุดงานวันนี้และกลุ่มอ่าน

- แสดงนาทีเทียบเป้ารายวันจากข้อมูลเดิม เปิดตั้งเป้าหรือดูสถิติและเข้ากลุ่มอ่านได้จากหน้าวันนี้
- Chromium จำลองสองภาษาขนาดเดียวกับหน้าแรก เพิ่มงาน ตั้งเป้า 30 นาที แล้วเปิดหน้าอีกครั้ง ข้อมูลยังอยู่ทั้งสองภาษา
- 375×812 สองบริบทแยกกันบน Worker และ D1 ทดสอบที่ลง migrations แล้ว สร้างกลุ่ม เข้าด้วยรหัส เห็นสถานะโฟกัสของอีกคน และตรวจสมาชิกหลังรีโหลด ผ่าน
- npm test ครั้งแรกผ่าน 534/552 มีการ build ซ้อนขณะชุด server ยังทำงานและไฟล์ output หายชั่วคราว หลัง build เสร็จและเพิ่มเทสต์หน้าแรก รัน node_modules/.bin/vitest run --maxWorkers=1 ผ่าน 553/553 ใน 41 ไฟล์
- ใช้โหมดปิด WebGL ในการทดสอบขั้นตอนบนมือถือเพราะการจำลอง 3D ช้าเกินเวลาทดสอบ ยังไม่ปิดเฟสมือถือหรือ release ดู [ผลตรวจ](FEATURE-AUDIT.md) ไม่มีการ deploy หรือแก้ D1 จริง

## Master Prompt 01 และ 14 · Phase 1 ยังเปิดอยู่

ตรวจ Git ล่าสุดแล้ว ฐานเดิม a8c008e ไม่มี commit ใหม่จาก remote ในขณะเริ่ม งาน 56dd535 และ 0a920aa อยู่ใน branch นี้แล้ว
โหมดไม่มี WebGL เดิมแสดงเฉพาะรูปคู่หู ใช้ภาพเกาะตัวอย่างตามจำนวนรอบจริง 0/15/60/150/320 ใน src/scenery.ts และ src/main.ts ใช้สีตามเวลาใน src/styles.css เพิ่มรายการภาพที่ SW เก็บได้ใน vite.config.ts และ src/offline.ts ภาพยังไม่สะท้อนตำแหน่งของตกแต่งรายคน
Build ผ่านและทดสอบ 59 รายการรวม timer, save, sync, scenery, styles, english ผ่าน เริ่มจับเวลาเมื่อปิด WebGL ได้ ปรับขอบภาพหลังดูจอ 375px แล้วตรวจซ้ำในรอบถัดไป ยังต้องทดสอบ context loss, Google จริงและอุปกรณ์จริง

## Phase 2 · หน้าแรกและการทดลอง

web/home.ts, web/gadgets.ts, web/tools.ts และ web/site.css ใช้ตัวจับเวลาเดิมแยกคีย์ practice จาก pal เลือกสัตว์จากหน้าแรกและใช้ท่าอ่าน กิน นอน ทักทายและฉลองจากภาพจริง ไม่มีการให้รางวัลในเดโม
Build ผ่าน เทสต์เว็บ 34 รายการผ่าน Chromium จำลอง 320 ไทยและ 390 อังกฤษ เปิด reduced motion เลือกจิ้งจอก เปลี่ยนสามท่า เริ่มจาก 25:00 ถึง 24:59 รีโหลด พักและรีเซ็ตผ่าน ยังไม่มี interaction รายหู อุ้งเท้า ดอกไม้ หรือท่าหาว และยังต้องปรับ navigation กับ onboarding

## Phase 3 · ตารางเรียนในหน้าวันนี้

src/classes.ts, src/ui/plan.ts, src/styles.css และ i18n/en.json แสดงวันที่ ข้อความคู่หูตามเป้าและงาน เพิ่มคาบครั้งเดียว รายสัปดาห์ สลับสัปดาห์ ระบุห้อง เตือนเวลาชนกัน ลบชุดและยกเลิกการลบผ่าน undo เดิม เก็บข้อมูล lesson:<id> ผ่าน things ไม่เปลี่ยน schema
Build ผ่าน 54 tests รวม test/classes.test.ts ผ่าน Chromium 320 ไทย 390 อังกฤษ เพิ่มคาบสลับสัปดาห์ แจ้งชนกับ Algebra รีโหลดและลบผ่าน ยังขาดแก้ไข ข้อยกเว้นรายวัน วันหยุด อาจารย์ หน่วยกิต มุมมองสัปดาห์ Export และยืนยันซิงก์คาบข้ามอุปกรณ์

## Phase 4 · ห้องอ่านร่วมกัน

src/ui/group.ts, src/styles.css, i18n/en.json ใช้สมาชิกและสถานะเดิมจาก Worker แสดงท่าอ่าน พักและทักทายในฉากริมทะเล สวน หรือใต้แสงดาว เลือกฉากเฉพาะหน้าต่างตนเอง ไม่เพิ่ม polling หรือฐานข้อมูล
Build และเทสต์กลุ่ม ภาษา สไตล์ 16 รายการผ่าน Chromium 375 สอง guest คนแรกเริ่มโฟกัส คนที่สองเข้าด้วยรหัส รีโหลดและเห็นคนแรกในท่าอ่านทั้งสามฉาก ไม่มี shared timer, รูปหมู่, ready หรือห้องสาธารณะในรอบนี้

## Phase 1 ตรวจซ้ำ · บัญชีและความต่อเนื่อง

play.html, src/main.ts, src/ui/me.ts, src/ui/still.ts, help/articles.json, i18n/en.json แสดงล็อกอินในแถบหลักผู้เยี่ยมชมเมื่อเปิดระบบบัญชี เปลี่ยนกลับเป็นบัตรเมื่อมีบัญชี แก้คำอธิบายภาพนิ่ง
ทดสอบเพิ่ม Geometry เป็น guest แล้วล็อกอินผ่าน Google จำลองใน e2e/serve.ts โหลดซ้ำและเปิดจากบริบท Chromium แยกอีกตัวด้วยบัญชีเดิม คาบยังอยู่ทั้งคู่ ป้ายเปลี่ยนจากล็อกอินเป็นบัตร Build และ 36 tests ที่เกี่ยวข้องผ่าน

## Phase 5 · เพลงส่วนตัว

เพิ่ม src/ui/localMusic.ts เชื่อมเมนูเสียงใน play.html, src/main.ts, src/styles.css และ i18n/en.json เปิด media-src blob: เฉพาะแอปใน vite.config.ts ทดสอบสถานะการเล่นจริงด้วยเสียงฝนเดิมและไฟล์เสียตาม docs/AUDIO-AUDIT.md ไม่รองรับการดึงไลฟ์

## Phase 6 · เครื่องมือสาธารณะและเส้นทาง

แก้ 404 ด้วย /study-together ตรวจรหัสแล้วใช้หน้าเชิญเดิม /exam-countdown คำนวณบทต่อวัน /gpa-calculator คำนวณถ่วงหน่วยกิตและปรับสเกลได้ /login และ /class-schedule พาเข้าบัตรและสมุดเดิม รองรับ /en เพิ่ม OG 1200×630 และลิงก์ท้ายเว็บ
Build ผ่าน 42 tests ผ่าน Chromium ตรวจ GPA 3.50 วันสอบอนาคตและรหัสผิดผ่าน ยังไม่เก็บเกรดรายเทอมหรือปรับสูตรปัดเศษตามสถาบัน

## จุดส่งต่อหลัง Master Prompt

อ่าน FEATURE-AUDIT.md, docs/TEST-REPORT.md และ docs/RELEASE-CHECKLIST.md ก่อนทำต่อ หัวข้อด้านบนเป็นงานย่อย ไม่ได้ปิดทั้งหกเฟส รอบสุดท้ายผ่าน build และ 558/558 tests ใน 44 ไฟล์ D1 local ใช้ migrations 0001–0012 แล้ว ตรวจ Preview ส่วนตัวบนพอร์ต 3000 ไม่มีการ deploy Cloudflare Production
ลำดับที่ยังค้างคือทดสอบบัญชีและอุปกรณ์จริง ปรับ onboarding และเมนูมือถือ เพิ่มปฏิสัมพันธ์คู่หูเฉพาะจุด แก้ไขและส่งออกคาบเรียน ขยายฟีเจอร์สอบและงาน ตรวจสิทธิ์กับต้นทุนก่อนพัฒนานาฬิการ่วมและภาพหมู่ ดูรายการคงเหลือเดิมใน docs/REMAINING.md ด้วย

## ตรวจ Production 26 ธันวาคม 2569 · Worker รุ่น 40

- Cloudflare ส่งทราฟฟิก 100% ไป dd378c66-7f5e-4e5d-8fb5-210a84b9d709 ก่อนการตรวจนี้ SHA-256 ของ index.js จาก Worker ตรงกับไฟล์ที่ build จาก 419f4d4 ทั้งสอง worktree (099063105f07c520ec7d5699e3ee853a62a525a2bf68201e554f1167b73980a4) ไม่ได้อัปโหลด Worker ซ้ำ
- ดัน main จาก 06107ba เป็น 419f4d4 แบบ fast-forward รวมเคลียร์กล่องแจ้งเตือนและของขวัญต้อนรับ 100 เปลือกหอย ตรวจ D1 จริงพบ 0011_app, 0011_finding, 0012_tally, 0012_showcase แล้ว ไม่ได้เขียนฐานจริง
- npm run typecheck, npm run build, npm test ผ่าน 625/625 ใน 51 ไฟล์ Chromium จำลองตรวจหน้าแรกและสมุด 8 ความกว้าง เปิดกล่องแจ้งเตือนที่ 375px เห็นของขวัญในระบบทดสอบ
- Production robots.txt ตอบ 200 มี sitemap หน้าแรก /play และ /study-together ตอบ 403 จากเครือข่ายทดสอบ ยังไม่ยืนยัน static assets ทุกไฟล์บนเว็บจริง
- ณ เวลาตรวจ focus/island-radio มี 360f128 เพิ่มภายหลัง ปรับ robots, CORP และขอบเขต rate limit ซ้อนกับการแก้ของ main แต่มีค่า header ต่างกัน เก็บแยกเพราะยังมีการพัฒนา ไม่ลบ remote branch ใด

## ตารางเรียนต่อจาก 4050917

ต่อจากตัวแก้ไขเดิม เพิ่มอาจารย์ หน่วยกิต วันหยุด คาบงด แก้เฉพาะวันที่และคืนคาบเดิมใน things เพิ่มตารางเจ็ดวันและส่งออกสัปดาห์ที่เลือกเป็น PNG กับ ICS เวลาเครื่อง ไม่ส่งข้อมูลออกนอกอุปกรณ์
Build และ 27 tests ผ่าน Chromium จำลองไทย 320 อังกฤษ 390 เพิ่มคาบ เปลี่ยนห้องเฉพาะวัน คาบสัปดาห์ถัดไปคงเดิม เปิดปิดวันหยุด ดาวน์โหลด PNG กว้าง 1080 และ ICS ที่มีห้องใหม่ งดและคืนคาบผ่าน ยังไม่ได้ทดสอบ import บนปฏิทินเครื่องจริง

### Phase 3 – transcript and quiz (in progress)
Extended existing study storage with credit-weighted cumulative GPA and typed quiz, persisted mistakes and retry. Typecheck and 11 academic/English tests passed. Browser coverage pending.

### Phase 2 – companion interaction
Extended the landing page's existing six selectable companions. Tap a selected companion by height or use focusable ear, pet, paw and flower controls. Idle sleep after 45s following interaction skips reading, sleeping and offscreen companions. Reuses wave/sleep poses with CSS tilt, not individual 3D ear or finger tracking. Production build and Chromium touch controls passed at 320 and 390.

### Phase 3 – browser follow-up
Tested wrong answer, retry and weighted 3.50 GPA across two terms on Thai 320 and English 390 Chromium emulation. First rapid second English submission did not register, retested with a pause before submit. Two browser contexts using local simulated Google identity and local D1 carried a guest class into a second session. Real Google and physical devices still need verification.

### Phase 4 – Study Together readiness
Member-scoped toggle, count, per-seat labels, server expiry at 10 minutes and atomic trigger clearing readiness on shared start. Existing 20s open-room polling remains. Build and 631/631 Vitest passed including local Worker/D1, cross-member isolation, invalid input and active room rejection. Deploy requires 0014_group_ready.sql first. Back up D1 before migration. Roll back Worker first and leave additive column/trigger intact. No remote migration performed.

### Phase 3 – exam preparation and Today
Reused the public planner's spread function in src/revision.ts. Optional chapter count creates scheduled tasks with review days, using all days for exams 1–400 days ahead. Tasks remain independently editable after deleting an exam. Today shows the first unfinished task with a companion prompt and a flashcards/grades shortcut. Production build and 25 targeted tests passed. Local Chromium with WebGL disabled, Thai 320 and English 390, verified 4 chapters, first task on Today, countdown and study shortcut. Not a physical device test. Availability preferences for in-game planning and automatic replanning remain open.

### Release checks
Six GitHub branches checked. No branch deleted. Production returned 403 from the test network, Deckii 200. Cloudflare reported Worker 53eb71a6 and D1 through 0013. No live release verified. CLI device authorization needed. Pending real-device push, waitlist delivery, real email registration/recovery, audio listening, indexing, instant room updates, Story integration and full journey regression.

### Release verification – 0cbf529
Remote main confirmed at 0cbf529. Final production build and 25 targeted tests passed after copy changes. Local Chromium landing page (reduced motion, WebGL disabled) had no document overflow at 320, 375, 390, 430, 768, 1024, 1440 or 1920. Keyboard flower interaction worked at each width. D1 site settings have no override row, so push and waiting are enabled by default in source. This does not establish real device delivery. Public HTTP recheck returned 403 from this environment. No live Worker update or D1 changes made.

### Phase 4 – live room updates
RoomLive uses a hibernating Cloudflare SQLite Durable Object for refresh signals only. D1 remains authoritative. Same-origin WebSocket upgrade and current membership required. Fallback polling retained. Free plan pricing reviewed (100,000 DO requests/day, not unlimited). Local Chromium two independent 375px touch contexts, disabled WebGL, saw ready and 25-minute start propagate in 0.36s each before fallback polling. Requires new Worker export and D1 migration 0014. No paid plan selected.

### Phase 4 – Story
Group Story exports 1080×1920 without room or member names. Shared focus uses reading poses without altering individual timers. Rechecked with two Chromium mobile contexts at 375px. Ready propagated in 0.20s and shared start in 0.50s. Both reading poses and both downloads verified (Story 1080×1920, regular 1080×520 for two members). Native share sheet still needs physical device verification.

### Semester Wrapped
Added selectable start month and duration (1–6 months) to statistics and recap images. Previous period starts six months earlier. Selection is transient, not an institutional calendar. Build, typecheck and 19 recap/English tests passed, including a term crossing New Year. Chromium 320 TH and 390 EN both showed four months from August with no horizontal overflow. Export with a populated real account remains unverified.

### Phase 5 – ambient sound
Measured all 15 ambient MP3s using FFmpeg EBU R128 (see docs/AUDIO-AUDIT.md). Trimmed waves, rain including drizzle, and fireplace before compressor. Build and mixer test passed. Machine measurements only. Listening and device playback checks remain.

### Phase 2 – gestures and onboarding
Horizontal head strokes and a return greeting for visible companions outside a running demo. The last onboarding step can open Today or Study Together directly. Build and 34 targeted tests passed. On Chromium touch 320 TH / 390 EN with WebGL off, mouse strokes changed poses and guest walkthroughs opened planner / room respectively. Immediate second tap after account choice was guarded, retained the double-tap safety and verified with a pause. Direct guest entry on the first screen remains available.

### Lightweight mode and release
Reused milestone island artwork. Companion now waves when idle, reads during focus and naps on pause or break. Added slow cloud drift with reduced-motion support. Prevented duplicate resize observers when returning to fallback. Full 633/633 Vitest run before final fallback changes, then typecheck and production build passed. Verified idle / start / pause in local Chromium emulation with WebGL disabled at 320 TH and 390 EN. Confirmed island URL, decoded companion, widths and captured screenshots. No claim of physical Safari coverage or individual building parity.

### Cloudflare release — b779dbd
CLI login and deploy dry run passed. Recorded D1 Time Travel recovery point before applying 0014_group_ready.sql. Remote migration list now empty. Production deploy completed, 44 files uploaded, 563 reused. Cloudflare API confirmed 100% traffic on 41266191-ff8b-4804-8bc6-e3221dd0df5c and D1 migration 0014. From this test network /robots.txt returned 200, /, /play, /api/status and /sitemap.xml returned 403. Public end-to-end and live socket behaviour remain unverified. Rollback target Worker 53eb71a6-67ed-46a4-bc0f-50cbeed6deaa, leave additive schema intact.

### Release priorities — HTTP access, SEO, sync and mobile
- Production custom domain returned 403 for the landing page, game, sitemap and health endpoint from the test network. Cloudflare Request Trace reached the Worker and returned 200 for all four URLs. Custom WAF rules did not match the simulated browser request. The workers.dev hostname returned 200 with curl. The exact source of the network-specific denial remains unconfirmed.
- Checked all 70 sitemap entries on the local Worker. Each returned 200, declared its matching production canonical and had a title, description and single H1 in server-rendered HTML. Titles were unique and none of the entries declared noindex. Google Search Console inspection and index status remain unverified.
- Guest class migrated and synced across two Chromium sessions using local D1 and a simulated Google identity. Real Google login and migration remain unverified.
- At 390px with Chromium at 4× CPU slowdown and 1.6 Mbps download, the mobile hero transferred about 55 kB instead of 115 kB. Three same-server runs per variant had median LCP 1.72 s vs 2.95 s. Lab measurement only. When WebGL was off, the client rendered the island fallback without requesting the GLB files or 3D engine chunks.
- No physical iPhone or Android was connected. Linux Playwright WebKit could not start because system libraries were missing, so Safari and physical low-end hardware are still pending.

Released code commit 1ab33f4 on Worker 693d18c1-4caf-485e-afd8-90925605c4cb and verified 100% rollout. Build and all 633 Vitest tests passed. Chromium confirmed the game canvas with SwiftShader and timer start in both rendering modes. The workers.dev response includes the new mobile picture source. Post-deploy Cloudflare Trace returned 200 for the custom homepage while direct requests from this network still returned 403. No D1 migration or firewall change was required for the performance update.

### Monetization preparation
Created a private Premium Sandbox for owners and explicitly enabled test accounts on the existing Worker and D1. Migration 0015 is additive and the current game inventory is independent. Sandbox supports private catalog and price management, test orders, renewals, cancellation, refunds, restore, beta grants and limited-use gift/redeem codes. Prices are sourced server-side from immutable price IDs. Live payment adapters are closed and the sale setting records intent only. Early Islander is an optional permanent award. Full price and rollout proposal is in MONETIZATION-PLAN.md.

Build and all 636 tests passed. Chromium mobile at 320 and 390 tested the owner panel, private preview, new product and price, and a simulated purchase. Local landing, game and sitemap returned 200 with no private panel links. No live transaction or production migration was made for this phase. Promo/Seasonal configuration, staged provider interfaces and D1 lifecycle records are ready for later integration. Production HTTP 403 investigation, Google Indexing and the remaining Master Prompt tasks stay on the launch backlog.

### Early Islander, Radio and study follow-up
- Early Islander can be configured by the Owner in Premium Sandbox. The first two calendar months use Bangkok midnight, include the first day and exclude the end. The start is locked once reached. The server grants one permanent award per qualifying account and shows it in the owner's Islander ID. Account signup time determines eligibility. Existing founder awards are kept.
- Radio opens on cover, transport, local import and recommended sound mixes. The latest imported track is playable from this view. Playlist, Mixer, sleep timer and queue are in expandable settings.
- Study Together rooms support member-scoped reaction stickers and retain the last 30 shared rounds without participant names in the history. Flashcards can be created in decks, moved and filtered. Removing a deck keeps its cards. Today panels can be reordered or hidden with synced preferences.
- Chromium mobile at 320 and 390 verified dashboard customization, an every-other-week class, deck filtering and Radio import. A 375px signed-in test showed the badge on Islander ID. Server tests cover range boundaries, concurrent award claims, group reactions and room history.
- FFmpeg decoded all 15 ambient files end to end. The audio inspection tool detected an audio track but the current model could not receive its audio stream, so human listening is still pending.
- Email registration and password reset remain pending. The production domain has no configured Cloudflare Email Sending subdomain. The Cloudflare Free plan only sends to verified recipients, which is insufficient for public signup or account recovery. A verified delivery service that can send to arbitrary users is still needed.

Final build passed and all 637 Vitest tests passed. Latest mobile smoke also played the imported track from Radio's opening view.

### Release verification and room history reads
Cloudflare confirmed 100% rollout of a6fa35e2 and production D1 through 0017. The launch configuration is empty, so automatic Early Islander awards have not started. The commerce sales flag remains off. Custom domain root, play, sitemap and account status returned 403 from the test network. The corresponding workers.dev URLs returned 200. Cloudflare Request Trace returned 200 for the custom sitemap, so public-network and Search Console verification remain open.

Changed room snapshots to fetch at most 30 history rows from the selected room only when its History view is open. Membership is still checked within the D1 query. Two local 375px Chromium sessions saw a reaction update and an early-stopped round in History. Both group image exports still worked.

The actual ambient mixer started all 15 recordings individually in Chromium at 390px. Each produced a nonzero-duration AudioBufferSource in a running AudioContext, showed no mixer load error, and stopped through the mixer controls. This verifies browser playback. Human listening, loop perception and real mobile audio testing still need verification.

Public email signup and password reset still need an approved provider and working delivery. Cloudflare Workers Free can only send to verified destinations. Firebase Authentication Spark is a candidate for managed verification and recovery, with documented daily limits of 1,000 verification emails and 150 reset emails. No project was created or connected. Before integrating, confirm project ownership and allowed domains, test provider verification and recovery, and keep existing Google identities independent unless the user explicitly links both credentials.

Build, typecheck and all 637 Vitest tests passed after narrowing the room history query. No D1 migration was added.

Early Islander was activated on production for accounts created from 27 December 2026 at 00:00 Bangkok time through the end of 26 February 2027. The welcome gift of 100 shells is the only item visible when opening the notification panel by default. The other notices stay available in a collapsed section. Build and 16 bell and language tests passed. Chromium at 390px verified the default view, claiming the gift, and opening the other notifications.

### Open Beta stability pass
See MASTER-PLAN.md for all 38 checks. Fixed Radio's manual ambience lifetime independently of its settings popover and reused the Mixer Midnight levels. Grouped Radio navigation and kept Import on the opening view. Added backup envelope validation before restore. Local Chromium at 320, 390, 768 and 1440 checked responsive Radio with screenshots. Five presets played through instrumented Web Audio, including Midnight after closing the panel. At 390, Quick Focus preserved a running deadline, reload recovered one round, and the cached game loaded offline. Local Google stand-in verified migration and sync. Two guest browsers exercised Study Together, Reaction, history and PNG exports. All 70 local sitemap URLs passed canonical, title, description and H1 checks. Deckii was checked on its public entry page. Main and the in-progress academic branch remain distinct. Keep Google Indexing, network-specific 403, human audio listening, physical mobile and uncoached Beta testing on the release backlog.

Release f375d22 deployed as cd9364bb, verified at 100%. Production workers.dev Radio passed the 390px preset smoke. Custom domain HTTP 403 persists from this network. Local audio-fetch failure and retry, room re-entry after a network toggle, and 638 Vitest tests passed.

### Shell Club
One page for everything about shells, and the desk for it in the office. Codes, letters with gifts, 3 to 5 shells on the beach each day, gifts from the companion, three missions a day, weekly challenges, first-time rewards and events the owner sets ahead. All of it is closed by default and in production.

- Migration 0018 only adds six tables. The balance is still worked out from rounds, marks and receipts. New rewards are receipts that only the Worker writes, with a UNIQUE key per account, source and period.
- One focused minute is still one shell. Shop prices, milestones, the 28-day card, the 100-shell welcome and festival gifts are unchanged.
- Chromium with test accounts on a local Worker and D1: a code typed three ways, used twice, wrong and offline; two devices pressing collect at the same moment were paid once; shells picked in 3D and in lightweight mode stayed picked after a reload; the companion's gift after a round; English at 360px; the whole office as owner, and a player refused with 403.
- Not tested: real Google accounts, physical phones, screen readers, and hearing the pick-up sound. Focus rounds are still reported by the browser, so faked rounds are limited and not impossible.
- The map and the floating clock in the bag, and groups in the top menu, have pictures of their own now. A test keeps two entries from sharing one.
- 671 Vitest tests passed with the production build and typecheck.
- Released as Worker version 52 (`37e157ae`) from `736a18e` at 100%. D1 backed up, migration tried on a copy first, then applied: users 4, things 51 and rounds 4 before and after, `club_pays` empty. Both addresses answer 200, the club endpoints answer 401 to a visitor, and Chromium at 390px on the custom domain showed no error. No shells were given.

### Study tools and email provider
Added Firebase-managed registration, email verification and password reset behind an optional binding. Existing Google identities remain separate. Firebase delivery is not connected to production. Existing D1 session handling remains unchanged for Google. Managed email sessions expire in one hour. See docs/EMAIL-AUTH.md for activation and verification.

Settings in the timer sheet now cover combined Focus Templates, Custom Home, and Quiet Hours for in-game reminders. Weekly Review can set a suggested goal for next Monday. Study Together adds a member-visible invitation QR and preview link. Chromium 320/390 exercised the timer settings and startup layout. Room preview metadata and the explicit guest join were verified at 390. No outside-game reminder delivery or physical QR scanning was tested.

Rebased these changes onto the repository's Palisle rename and Shell Club release. Both domains remain on the existing Worker and D1. The email migration is 0019, after Shell Club 0018. Production snapshot recorded before applying it. Build and typecheck passed, all 679 tests passed, and Chromium 320/390 plus room preview passed on the renamed build. Worker 863813da is at 100%. The fallback Worker confirms email remains disabled. Direct requests to both custom domains still received 403 from this test network.

### Final Open Beta gate

ตัวบล็อก P0 และผลตรวจทั้ง 14 ส่วนอยู่ใน [OPEN-BETA-CHECKLIST.md](OPEN-BETA-CHECKLIST.md) สถานะ NOT READY จนกว่าจะมีหลักฐานจากผู้ใช้จริงบนโดเมนใหม่และ Google Login/Cloud Sync สองเครื่อง

- เทียบ Cloudflare Security Events กับคำขอที่ตอบ 403 พบกฎ Block OpenAI personal AI agent บนสองโดเมน Analytics พบหน้าแรกและเกมตอบ 200 จากไทยด้วย จึงคง WAF เดิม การตรวจจากเครือข่ายนี้ยังได้ 403 ทั้งห้าเส้นทาง และ workers.dev ตอบ 200
- ระหว่างตรวจ `main` ได้ `cc8d92f` ซึ่งมีแพตช์ WebKit Radio และขึ้น Production จากงานอีกชุดเป็น Worker `0732ad0f` ที่ 100% นำงานรอบนี้มาต่อจาก commit นั้น เพิ่ม fallback สำหรับคลังเพลงตอนย้ายโดเมน และทดสอบย้ายข้าม origin ด้วยข้อมูลทดสอบ พบข้อมูล Save, อัลบั้ม, เพลงและ playlist ที่ปลายทาง โดยต้นทางยังอยู่
- แก้ Service Worker รุ่นใหม่ลบไฟล์ของ offline shell เก่าก่อนพร้อมใช้งาน เทสต์ Chromium สองรุ่นยืนยันว่าเปิดเวอร์ชันเก่าแบบออฟไลน์ได้จนกว่าจะเปิดเวอร์ชันใหม่ออนไลน์ จากนั้นเปิดรุ่นใหม่แบบออฟไลน์ได้โดย Save ยังอยู่ เพิ่ม `favicon.ico` จากไอคอนเดิม เพราะพบ 404 ที่ path มาตรฐาน
- Chromium ทดสอบหน้าแรกสองภาษาและ Planner ที่ 320–1920px แปดขนาด Radio ที่สี่ขนาด เครื่องเล่นบันทึกและอ่านไฟล์แม้จำลอง IndexedDB ปฏิเสธ Blob ทดสอบ Preset ทั้งห้าและเล่น/หยุดไฟล์บรรยากาศ 15 ไฟล์ ตรวจ Focus Recovery, โหมดไม่มี WebGL, WebGL context recovery ด้วย SwiftShader, Story 12 เทมเพลต 36 ไฟล์ และห้องอ่านสองบริบทพร้อม QR, Reaction, History และกลับเข้าห้องหลังออฟไลน์
- เทียบ `focus/academic-integration` แล้วเก็บ OCR, นำเข้าปฏิทิน และภาพ Flashcard อยู่ใน branch เดิม รอบนี้เก็บระบบที่มีแล้วและคงชื่อ Palisle ไว้
- ตรวจ D1 Production แบบอ่านอย่างเดียว ถึง migration 0019 การขายยังปิด และไม่มีหมวด Shell Club เปิด ซ้อมสำรองและกู้คืนด้วยสำเนา D1 ที่มีเฉพาะข้อมูลทดสอบแล้วผ่าน integrity, foreign keys และการเปรียบเทียบจำนวนแถว ไม่มีการแก้ WAF, แจกของ หรือ Deploy รุ่น Open Beta จากรอบนี้
- รอบสุดท้าย Build พร้อม Typecheck ฝั่งแอปและ Worker ผ่าน Vitest 679/679 ใน 56 ไฟล์ เทสต์ความจุห้องรอบแรกชน timeout 5 วินาทีภายใต้โหลดพร้อมกัน จึงกำหนด timeout เฉพาะกรณีที่ส่งมากกว่า 100 คำขอ ผลรันแยกและรันเต็มผ่าน ชุด E2E ของ Radio และ Service Worker ผ่านใน Chromium

### Final verification after 702cd1ea

- Production ใช้ Worker `53784402` ที่ 100% ตามข้อมูล Cloudflare และ rollout ระบุ commit `702cd1e` ในข้อความกำกับ `main` ไม่มี commit ใหม่กว่าเมื่อเริ่มตรวจ เทียบการเปลี่ยน Radio ใน `e67648d` และ `33bb8d1` รวมกับการเยี่ยมเกาะและลองวางของก่อนซื้อ
- Analytics 24 ชั่วโมงพบ 522 จำนวน 6 ครั้งที่ `/` และ `/favicon.ico` เวลาไทย 16:05–16:23 น. เกิดก่อน Worker รุ่นปัจจุบัน และไม่เห็นสถานะตอบกลับจาก origin ยังยืนยันสาเหตุเฉพาะไม่ได้ Ray ID ที่ทดสอบ 403 ตรงกับกฎบล็อก AI agent ส่วน Cloudflare มีคำขอจากไทยตอบ 200 ที่ทั้งหน้าแรกและหน้าเกม WAF คงเดิม
- แก้การยืนยันตำแหน่งเดิมยังค้างเมื่อเลื่อนของ ป้องกันการตัดเปลือกหอยเมื่อจุดวางใช้ไม่ได้ ตรวจจำนวนกระถางและรายการแต่งบ้านก่อนจ่ายอีกครั้ง และบันทึกใบซื้อพร้อมตำแหน่งในครั้งเดียว แก้การทิ้งทรัพยากรของคู่หูที่โหลดเสร็จหลังออกจากเกาะเพื่อน ไม่มี migration
- Chromium และ Worker/D1 จำลองตรวจยกเลิก ทดลองเปลี่ยนสี ซื้อ วาง Undo/Redo และรีโหลด ตรวจคำตอบของกิจกรรมเยี่ยมเกาะทั้งห้า ไม่มีการส่งผลกิจกรรมไปเปลี่ยนข้อมูลเพื่อน Radio เล่น Preset ทั้งห้าและทดสอบ Import หลังรีโหลด รวมกรณี Storage ปฏิเสธ Blob การตรวจและเงื่อนไขค้างล่าสุดอยู่ที่ [OPEN-BETA-CHECKLIST.md](OPEN-BETA-CHECKLIST.md)
- แก้ทางกลับจาก Mixer ไปคลังเพลงที่ปิด Radio เพราะทั้งสองเป็น popover ซ้อนกัน รุ่นแก้ผ่าน Build/Typecheck และ Chromium ตรวจทางเข้า Import, Volume หลัง reload รวมถึงนำเข้าเพลงได้ภายใต้ Blob ปกติและสองแบบที่จำลองความล้มเหลว
- ฉบับทดสอบ D1 เปิด Shell Club แยกทั้ง 8 หมวดด้วยสิทธิ์ Owner แล้วปิดกลับ บัญชีทั่วไปได้ 403 ไม่มีแจกของในสภาพทดสอบนี้ Production ยังปิดทุกหมวดและการขายจริง D1 อยู่ที่ 0019
- รัน Build/Typecheck และ Vitest เต็มใหม่ผ่าน 684/684 ใน 58 ไฟล์ รวม Worker/D1 136 การทดสอบ แพตช์ Mixer ทำ Build/Typecheck ใหม่ รันชุดเกี่ยวข้อง 17/17 และ E2E ผ่าน หน้าแรกสองภาษาและ Planner ผ่าน Chromium 8 ขนาด ทดสอบ SEO 70 หน้า/70 รูปแชร์ และซ้อม Restore บนฐานข้อมูลทดสอบผ่าน

## วิทยุ ของแต่งตัว หิมะ และกล้อง

- สถานี YouTube เล่นในหน้าเกมได้ (โหมดไม่ตั้งคุกกี้) ติดต่อ YouTube เมื่อกดเล่นเท่านั้น มีปุ่มพัก ความดัง และปิด หน้าความเป็นส่วนตัวบอกแล้ว
- ปุ่มคลังเพลง ตั้งค่าเพลง และเสียงธรรมชาติ อยู่ใต้เครื่องเล่น มีรูปกับข้อความ
- ปรับของแต่งตัว X/Y/Z หมุน ขนาด รีเซ็ต ย้อน ทำใหม่ เก็บแยกแต่ละชิ้นแต่ละตัว (`wear:fit:<ใคร>:<ชิ้น>`) และดันออกเมื่อจะจมเข้าตัว
- ของบนเกาะปรับขนาดและความสูงได้ (ไม่รวมของที่ปูราบ) ใช้กติกากันชนและย้อนของเดิม
- หิมะอยู่ในพื้นที่ของเกาะ เม็ดเล็กลง เลือก ปกติ บางเบา หรือปิด ได้ในตั้งค่า
- ปุ่มคืนมุมกล้อง โผล่เมื่อหมุนหรือซูม
- ยังไม่ได้ตรวจ: เสียงจริงจาก YouTube (เครื่องทดสอบเข้า YouTube ไม่ได้ ใช้ตัวแทน) มือถือเครื่องจริง และ FPS บนเครื่องจริง

## แก้ภาพเบลอ และเอาวิทยุข้างนอกออก

- โหมดอัตโนมัติคืนความคมชัดเมื่อลื่นต่อเนื่อง ไม่ตัดสินช่วง 4 วินาทีแรก จอมือถือไม่ลดต่ำกว่า 1.25
- เอาวิทยุข้างนอก (YouTube) ออกทั้งส่วน เพราะเจ้าของเว็บแจ้งว่าฟังไม่ได้ สถานีที่เคยบันทึกยังอยู่ในเครื่องและไฟล์สำรอง ไม่ถูกลบ

## จิ้มน้องแล้วมีชีวิตขึ้น

- บทพูดใหม่ 278 ประโยคต่อภาษา และกติกาอารมณ์อยู่ใน `src/banter.ts` (เทสต์ `test/banter.test.ts`) ไม่ซ้ำ 20 ประโยคล่าสุด
- ปฏิกิริยาเปลี่ยนตามความถี่ที่จิ้ม เวลา อากาศ นิสัย และตอนโฟกัส (ตอนโฟกัสมีแค่พยักหน้า ส่ายหัว หรือเงยมอง)
- ท่าหันหนี ส่ายหัว พยักหน้า กระโดด หมุน ทำด้วยโค้ดบนโมเดลเดิม หน้าใช้กระดูกหน้าที่มีอยู่
- รูปน้องบนหน้าภาพนิ่งเปลี่ยนจากเปิดหน้าต่างคู่หูเป็นการจิ้มเล่น หน้าต่างคู่หูยังเปิดได้จากปุ่มมุมซ้ายบน
- ยังไม่ได้ลองบนมือถือจริง

## เพลงจาก YouTube กลับมาแบบวางลิงก์

- รับลิงก์วิดีโอ ไลฟ์ และเพลย์ลิสต์ ไม่รับลิงก์ช่อง ซึ่งเป็นแบบที่รุ่นก่อนใช้แล้วฟังไม่ได้
- อ่านสถานะจริงจากเครื่องเล่น บอกเหตุผลเมื่อเล่นไม่ได้ และพักกับเล่นต่อตามนาฬิกาโฟกัส
- ยังไม่ได้ลองกับ YouTube จริงและ iPad จริง เทสต์ใช้เครื่องเล่นจำลอง
- เลือกจากเพลย์ลิสต์ของตัวเองได้ (สิทธิ์ `youtube.readonly` ใช้ client เดียวกับปฏิทิน) ต้องเปิด YouTube Data API v3 และเพิ่มผู้ทดสอบใน Google Cloud สิทธิ์อยู่ในหน่วยความจำของหน้าเท่านั้น
