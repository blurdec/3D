# ก่อนเผยแพร่

- [x] แยก branch focus/mobile-study จาก a8c008e ตรวจ diff และสถานะงาน
- [x] npm run build ตรวจ TypeScript เว็บและ Worker, ใช้ migrations 0001 ถึง 0012 บน D1 local
- [x] ตรวจ Preview ส่วนตัวใน Cloud ที่พอร์ต 3000 พร้อม /play และหน้าสาธารณะ
- [ ] ตรวจความเปลี่ยนแปลงบน branch ที่กำลังพัฒนาก่อนรวม ห้ามรวมเข้าหน้าแผ่นดินไหวโดยตรง
- [ ] ตรวจ Google consent และ callback ด้วยบัญชีทดสอบบนโดเมนที่ได้รับอนุญาต ทดสอบสิทธิ์และข้อมูลผู้เยี่ยมชม
- [ ] ตรวจ WebGL จริง, Safari, Android, PWA, เสียง, export และ Core Web Vitals
- [ ] ใช้ docs/REMAINING.md และ SEO-LAUNCH-CHECKLIST.md ตรวจประวัติ migration จริง สำรอง D1 ก่อนลงเฉพาะ migration ที่ยังขาด ตรวจ 0011 และ 0012 ก่อน deploy Worker เดิม
- [ ] ตรวจการเข้าถึงเว็บจากภายนอก เส้นทาง private และ sitemap หลัง deploy เก็บหมายเลข Worker รุ่นเดิมและรุ่นใหม่ไว้
- [ ] หากมีปัญหา ให้ย้อน Worker ไปยังเวอร์ชันที่ยืนยันว่าเข้ากันกับ schema เดิม ห้ามล้าง D1 หรือย้อนข้อมูลผู้ใช้โดยอัตโนมัติ ชุดเปลี่ยนแปลงนี้ไม่เพิ่ม migration คาบที่บันทึกใน things ต้องคงไว้
