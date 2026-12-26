# ASO roadmap

ยังไม่ได้สมัคร Apple Developer Program หรือ Google Play Console และยังไม่มีแอปในสโตร์ เว็บจึงไม่มีปุ่มดาวน์โหลดจากสโตร์
ช่วงนี้ชวนให้ติดตั้งแบบ PWA จาก `/install` ซึ่งฟรี

## ข้อความที่เตรียมไว้

จำนวนตัวอักษรนับรวมสระและวรรณยุกต์ ซึ่งสโตร์นับแบบเดียวกัน

| ช่อง | จำกัด | ไทย | อังกฤษ |
|---|---|---|---|
| ชื่อแอป | 30 | Focus Island: จับเวลาอ่าน (25) | Focus Island: Study Timer (25) |
| Subtitle (iOS) | 30 | อ่านหนังสือกับสัตว์ สร้างเกาะ (29) | Cozy pets, grow an island (25) |
| Short description (Android) | 80 | จับเวลาอ่านหนังสือกับสัตว์คู่หู ฟังเสียงธรรมชาติ แล้วดูเกาะของคุณค่อย ๆ โต (74) | Study beside a cozy animal, listen to nature, and watch your little island grow (79) |
| Keywords (iOS) | 100 | โพโมโดโร,สมาธิ,ตารางสอบ,เสียงฝน,สัตว์เลี้ยง,น่ารัก,นาฬิกา,เตรียมสอบ,เพื่อนอ่าน (78) | pomodoro,focus,cute,pet,rain,sounds,planner,exam,homework,aesthetic,cat,kawaii,habit,friends (92) |

ไม่ใส่ชื่อแอปคู่แข่งใน Keywords เพราะผิดกติกาของ Apple

### คำอธิบายเต็ม ไทย

> เลือกสัตว์หนึ่งตัวมานั่งอ่านหนังสือเป็นเพื่อน กดเริ่ม แล้ววางมือถือ
> ทุกรอบที่ครบ เกาะของคุณได้ของใหม่หนึ่งชิ้น จากดอกไม้ดอกแรกจนเป็นหมู่บ้าน มีประภาคาร และปราสาท
>
> จับเวลาแบบ Pomodoro นับขึ้น หรือตั้งเอง แยกวิชาและงานได้
> ผสมเสียงฝน คลื่น ป่า และคาเฟ่จากเสียงบันทึกจริง
> จดงาน วางตารางสอบ และดูสถิติย้อนหลัง
> เพิ่มเพื่อนด้วยลิงก์หรือ QR แวะไปเที่ยวเกาะ และส่งโปสการ์ดหากัน
> ทำบัตรชาวเกาะและรูป Story ของตัวเอง
>
> ใช้ได้โดยไม่ต้องสมัคร ไม่มีโฆษณา

### Full description, English

> Pick an animal to study beside you, press start, and put the phone down.
> Every round you finish brings your island one new thing: first a flower, one day a village, a lighthouse and a castle.
>
> Pomodoro rounds, a count-up timer, or your own times, kept by subject and task.
> Mix rain, waves, forest and café from real recordings.
> A planner, exam dates and a look back at your days.
> Add friends with a link or a QR code, visit their islands and send postcards.
> Make your own islander card and story picture.
>
> No account needed. No ads.

## รูป

| ของ | ขนาด | สถานะ |
|---|---|---|
| ไอคอน | 1024x1024 (iOS), 512x512 (Android) | มีแล้ว เกาะบ้านแมว `art/blender/islandicon.py` และ `art/appicon.py` ตัว iOS ต้องไม่มีมุมโค้งและไม่โปร่งใส |
| Feature graphic (Android) | 1024x500 | ยังไม่ทำ ใช้ภาพเกาะของ `/og/home` มาจัดใหม่ |
| Screenshot | iPhone 6.9 นิ้ว, iPad 13 นิ้ว, โทรศัพท์ Android | มีวิธีถ่ายจากแอปจริงแล้ว ยังไม่ได้ถ่ายตามขนาดสโตร์ |

ลำดับ screenshot: จับเวลากับสัตว์คู่หู, เกาะที่โตแล้ว, ผสมเสียง, เกาะเพื่อน, บัตรชาวเกาะ, สมุดงาน
ตรวจขนาดล่าสุดจากหน้าเอกสารของสโตร์อีกครั้งในวันที่จะส่ง

## ลิงก์ที่สโตร์ขอ

- Privacy policy: `https://island.blurdec.homes/privacy` และ `/en/privacy`
- Support: `https://island.blurdec.homes/faq` (ในเกมมีตู้รับความเห็นและดูคำตอบได้)
- ลบบัญชี: ทำได้ในแอป และอธิบายไว้ในหน้า privacy

## ลำดับงาน

1. **ตอนนี้ ฟรี** ชวนติดตั้ง PWA เก็บคำถามและคำที่คนใช้เรียกเกม
2. **เมื่อมีคนใช้ประจำ** ห่อเว็บเดิมด้วย Capacitor ต้องแก้ก่อน: Google login ใน WebView ใช้ไม่ได้ ต้องใช้ปลั๊กอินของเครื่อง, แจ้งเตือนครบเวลาตอนปิดจอ, เสียงเล่นต่อเมื่อปิดจอ, รูปแชร์ผ่านหน้าต่างของเครื่อง
3. **ก่อนส่งสโตร์ ต้องได้รับอนุมัติจากเจ้าของก่อน เพราะเสียเงิน** Google Play เก็บครั้งเดียว Apple เก็บรายปี และถ้ามี Google login บน iOS ต้องดูข้อกำหนดเรื่องทางเลือกล็อกอินอื่นของ Apple ด้วย
4. **หลังขึ้นสโตร์** ค่อยใส่ปุ่มสโตร์ในเว็บ และตอบรีวิวทุกอันในเดือนแรก
