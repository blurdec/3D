# Meet the Deep (ดำลงไปหกพันเมตร)

เว็บ 3D ที่เลื่อนหน้าแล้วกล้องดำจากผิวน้ำลงไปถึงพื้นทะเลลึก 6,000 เมตร (Vite, TypeScript, Three.js)

เปิดดูได้ที่ https://meet-the-deep.vercel.app ผลงานของ [blurdec](https://blurdec-studio.pages.dev/)

```bash
npm install
npm run dev        # http://localhost:5188
npm run typecheck
npm run build      # ได้โฟลเดอร์ dist
npm run preview    # เปิดดู dist
```

- ข้อความอังกฤษ (ภาษาหลัก) และที่มาของข้อมูล: `index.html` แต่ละช่วงผูกกับความลึกด้วย `data-depth`
- ข้อความไทยและปุ่มสลับภาษา: `src/lang.ts` ลิงก์แบบไทย: `?lang=th`
- ภาพตอนแชร์ลิงก์: `public/og.jpg`
- ชื่อและปุ่มติดต่อท้ายหน้า: `by` กับ `hire` ใน `index.html` (อังกฤษ) และ `src/lang.ts` (ไทย) ลิงก์ไป https://blurdec-studio.pages.dev/
- เผยแพร่: `vercel deploy --prod` (โปรเจกต์ meet-the-deep)
- ความลึกกับการเลื่อนหน้า: `src/dive.ts`
- กล้อง แสงตามความลึก และคุณภาพภาพ: `src/world/ocean.ts`
- เสียงน้ำ (สร้างด้วยโค้ด ไม่มีไฟล์เสียง) และความดังตามความลึก: `src/sound.ts` เปิดเสียงไว้ทุกครั้งที่เข้าเว็บ แต่เบราว์เซอร์ส่วนใหญ่เริ่มเสียงได้หลังคลิกหรือแตะครั้งแรก
- เสียงเฉพาะจุดใน `src/sound.ts`: เสียงคลิกของวาฬสเปิร์ม (ราว 300 ถึง 760 เมตร) และเสียงงับของปลาไวเปอร์ (1,500 เมตร) ซึ่งฉากส่งจังหวะมาทาง `src/cues.ts` โหมดลดการเคลื่อนไหวไม่มีการพุ่งงับจึงไม่มีเสียงนี้
- น้ำ ปลา สัตว์ พื้นทะเล: `src/world/` (รูปทรงทั้งหมดสร้างด้วยโค้ด ไม่มีไฟล์โมเดลหรือรูปภาพ)
- ทดสอบ: `?nowebgl` ดูหน้าสำรอง, `?still` ดูแบบลดการเคลื่อนไหว (กล้องนิ่ง น้ำกับสัตว์ยังขยับ)
- ฟอนต์: LINE Seed Sans TH (SIL Open Font License 1.1) จาก `@fontsource/line-seed-sans-th`
