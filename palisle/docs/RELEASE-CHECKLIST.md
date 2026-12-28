# Palisle Release Gate

GitHub Actions ตรวจเฉพาะ Palisle เมื่อมี Pull Request หรือ Push ที่เกี่ยวข้อง การขึ้น Production ใช้ workflow dispatch จาก `main` ผ่าน GitHub Environment `palisle-production`

## ก่อนอนุมัติรุ่น

- [ ] ระบุ SHA เต็มที่ตรวจแล้ว และยืนยันว่าเป็น HEAD ล่าสุดบน `main`
- [ ] ให้ Build, Typecheck, Vitest และ E2E ใน Actions ผ่าน ใช้ D1 ชั่วคราวของชุดทดสอบและ Google token issuer จำลอง
- [ ] เปิดโดเมนใหม่และโดเมนเดิมจาก Wi-Fi และมือถือจริง เช็กหน้าแรก `/play`, `/sitemap.xml` และสถานะหน้าเว็บ
- [ ] ทดสอบ Google Login จริง, Guest Migration, ซิงก์และกู้คืนสำเนาเกาะบนสองอุปกรณ์ ตรวจกรณีปิดเน็ตและบัญชีหมดอายุ
- [ ] ทดสอบ iPhone Safari และ Android จริง ตรวจเล่นเสียงหลังล็อกจอ, PWA, ภาพ Story และความลื่นของ 3D
- [ ] เช็ก Cloudflare usage, WAF, D1 migration และแผนถอย Worker รุ่นนี้ไม่มี migration และไม่เปิดบริการเสียเงิน

## ให้สิทธิ์กับ Release ที่ผ่านแล้ว

- ตั้ง `PALISLE_RELEASE_SHA` เป็น SHA ที่ผ่าน Gate และ `PALISLE_BASE_VERSION` เป็น UUID ของ Worker รุ่นที่รับทราฟฟิก 100% ในขณะอนุมัติ
- ตั้ง `CLOUDFLARE_ACCOUNT_ID` และเก็บ `CLOUDFLARE_API_TOKEN` เป็น secret ของ Environment กำหนดสิทธิ์เท่าที่จำเป็นสำหรับ Worker เดิม และใช้ผู้ตรวจอนุมัติ Environment ถ้าแผน GitHub รองรับ
- กด Run workflow จาก `main` โดยใส่ SHA เดียวกับที่อนุมัติ Workflow อ่าน GitHub HEAD ซ้ำหลัง Build และเปรียบเทียบ Worker ที่ใช้งานก่อนอัปโหลด ถ้าค่าใดเปลี่ยนต้องตรวจ Release Gate อีกครั้ง
- ตรวจโดเมนจริงจากเครือข่ายผู้ใช้ และบันทึก UUID ที่รับทราฟฟิกหลัง Deploy หาก Smoke Test ไม่ผ่าน ให้ย้อน Worker ไปยัง UUID ที่ยืนยันไว้เมื่อ schema ยังรองรับ

## โควตาที่เกี่ยวกับเกม

Workers Free จำกัด 100,000 คำขอต่อวัน, 10 ms CPU ต่อการเรียก และ 50 subrequests ต่อการเรียก D1 Free จำกัด 5 ล้านแถวที่อ่านและ 100,000 แถวที่เขียนต่อวัน รวมพื้นที่ 5 GB ต่อบัญชี ค่าจาก Analytics ของ Worker เกมใช้ประเมินโหลดของโครงการ และต้องตรวจการใช้รวมของบัญชีก่อนขยาย Beta ด้วย ระวัง D1 ที่คิดตามจำนวนแถวและการดึงข้อมูลจากหลายเครื่องพร้อมกัน [Worker limits](https://developers.cloudflare.com/workers/platform/limits/) · [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)

## ไฟล์ในเครื่อง

Backup JSON เก็บเซฟและข้อมูลเกม รูปแฟลชการ์ด รูปอัลบั้ม และเพลงที่นำเข้าอยู่ในเบราว์เซอร์เดิม สำรองไฟล์ต้นฉบับของสื่อแยกต่างหากเมื่อย้ายเครื่อง
