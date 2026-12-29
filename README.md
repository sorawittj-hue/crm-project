# Nova CRM

ระบบจัดการงานขายภาษาไทยสำหรับทีมขาย IT: ดีล ลูกค้า นัดติดตาม ยอดขาย ใบเสนอราคา และเครื่องมือเลือกอุปกรณ์

Developed by **Sorawit Thunthakij**

## ทำอะไรได้

| หน้า | สิ่งที่ทำได้ |
| :-- | :-- |
| วันนี้ | คิวงานที่ต้องตาม ยอดเดือนนี้เทียบเป้า นัด 7 วันข้างหน้า |
| ดีล | บอร์ด ตาราง ทีละดีล และดีลที่ต้องต่ออายุ เพิ่มด่วนด้วยปุ่ม `C` นำเข้า CSV อ่านจาก PDF หรือพูด |
| ใบเสนอราคา | ออกจากดีล คำนวณ VAT และส่วนลด พิมพ์หรือบันทึกเป็น PDF |
| ลูกค้า | ผู้ติดต่อ ประวัติ สุขภาพความสัมพันธ์ นำเข้า CSV |
| ยอดขาย / รายงาน | ยอดรายเดือน เทียบเป้า แนวโน้ม เหตุผลที่ปิดได้และไม่ได้ เชื่อมไฟล์ Excel ของทีมได้ |
| ทีมขาย (ผู้ดูแล) | ยอด เป้า และดีลที่ค้างของทุกคนในหน้าเดียว |
| เครื่องมือ | คำนวณ UPS, RAID คู่มือเลือกฮาร์ดแวร์ และเช็กสเปกกับเกณฑ์ราคากลาง ICT |
| ตั้งค่า | บัญชี เป้า บริษัท ขั้นตอนดีล แจ้งเตือน สำรองข้อมูล ถังขยะ LINE / Telegram / Webhook สรุปทุกเช้า |

แต่ละคนเห็นเฉพาะข้อมูลของตัวเอง ผู้ดูแลเห็นทั้งหมด การแยกข้อมูลบังคับที่ฐานข้อมูล (Row Level Security)

## ให้ทีมเข้าใช้

ผู้ดูแลเปิด **ตั้งค่า > ผู้ใช้งาน** แล้วเลือกอย่างใดอย่างหนึ่ง

- **อนุมัติอีเมล** ทีมสมัครเองด้วยอีเมลนั้นและใช้งานเต็มได้ทันที คนที่ไม่ได้อนุมัติจะได้ทดลองใช้ 3 วัน
- **เพิ่มผู้ใช้** สร้างบัญชีพร้อมรหัสชั่วคราว เจ้าตัวตั้งรหัสเองเมื่อเข้าครั้งแรก

หน้าเดียวกันนี้ตั้งรหัสใหม่ โอนข้อมูล ระงับ และลบผู้ใช้ได้

## เชื่อมไฟล์ยอดขาย Excel

หน้า **ยอดขาย > เชื่อมไฟล์ Excel** บน Chrome หรือ Edge ในคอมที่มีไฟล์ (เช่นโฟลเดอร์ OneDrive ที่ซิงก์ไว้) แอพขอสิทธิ์อ่านอย่างเดียว ไม่เขียนลงไฟล์ เปิดแอพไว้แล้วแอพจะเช็คยอดใหม่ทุกนาที เครื่องอื่นเห็นยอดที่อ่านไว้ล่าสุด

ไฟล์ต้องมีชีตที่แต่ละเดือนเป็นหนึ่งแถว และมีหัวตาราง `ปี`, `เดือนที่`, `ยอด <ชื่อ>` และ `Target <ชื่อ>` ของแต่ละคน กับ `Last Year Sales` (ไม่บังคับ)

## Run locally

Node.js 22 or later.

```bash
npm install
cp .env.example .env.local   # fill in the Supabase URL and anon key
npm run dev                  # http://localhost:7777
```

`npm run lint`, `npm test`, `npm run build` and `npm run test:e2e` are the checks to run before a pull request. The functions in `api/` run on Vercel; plain `vite` does not serve them.

## Database

Run these in the Supabase SQL editor, in this order, on a new project:

1. `supabase_schema_complete.sql`
2. the other `supabase_*.sql` files that are not listed below
3. `supabase_team_access_migration.sql`: accounts, approved emails, admin tools, row security
4. `supabase_sales_sheet_migration.sql`: figures read from the team's Excel sales file
5. `supabase_sheet_check_migration.sql`: which won deals are already in that file
6. `supabase_ict_standards_migration.sql`: newer editions of the government ICT standard, uploaded from the Tools page
7. `supabase_products_migration.sql`: product library used to answer a customer's TOR (own products, plus the company's that an admin imports for everyone)
7. `supabase_morning_digest_migration.sql`: the morning summary, sent every hour on the hour by `pg_cron` and `pg_net`

Steps 3 to 7 can be run again safely.

Supabase settings to check:

- **Authentication > URL Configuration**: Site URL is the address of the app, and `https://<address>/**` is in the redirect list. Password reset links need both.
- **Authentication > SMTP**: the built-in sender only suits testing. Set up your own to send reset and confirmation mails to a whole team.

## Environment variables on Vercel

| Name | Used for |
| :-- | :-- |
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_KEY` | Supabase anon key |
| `GEMINI_API_KEY` | AI features. Leave out to run without AI |

## License

Proprietary software. All rights reserved. Unauthorized copying, modification or distribution is strictly prohibited.
