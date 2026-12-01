# Grace Giving — Table Acceptance Checklist

วันที่: 2026-12-01
สถานะรวม: **ยังไม่ผ่านเกณฑ์ครบ.** ผลด้านล่างเป็นสถานะ "ก่อนแก้" จากการตรวจ Source และ Query Plan.

คำอธิบายสถานะ:
- **PASS (Source)** = ยืนยันจาก Source Code หรือ Test ที่รันแล้ว. ยังไม่ใช่ค่าที่วัดใน Browser.
- **FAIL** = Source แสดงว่าไม่ตรงเกณฑ์.
- **PARTIAL** = ตรงเกณฑ์บางส่วน.
- **NOT MEASURED** = ไม่มีหลักฐาน. ห้ามถือว่าผ่าน.

## สภาพแวดล้อมที่ใช้ตรวจ

| รายการ | ค่า |
|---|---|
| Branch / Commit | `claude/vigilant-goodall-3bmckx` / `a6173fa` |
| Runtime | Cloud container (Linux 6.18), pnpm 10.4.1, Vitest 2.1.9 (jsdom) |
| DB | Supabase `graceful-giving`, PostgreSQL 17.11, ap-southeast-1 |
| ข้อมูลใน DB | offerings 9, expenses 0, members 0, line_slips 3 (ดู Audit หัวข้อ 2) |
| Chrome DevTools (CPU 4x, Fast 4G) | **ไม่ได้รัน** (ดูเหตุผลใน Audit หัวข้อ 7) |
| ค่าวัดเวลา/Payload/DOM | **ไม่มี** |

## ผลต่อเกณฑ์

### ข้อ 8 — Performance Acceptance Criteria

| เกณฑ์ | สถานะ | หลักฐาน / เหตุผล |
|---|---|---|
| Default Page Size 20 | **FAIL** | `limit: 50` ที่ `Transactions.tsx:124`, `Offerings.tsx:109` (F-08) |
| DOM Rows ≤ จำนวนข้อมูลที่แสดง | NOT MEASURED | โครงสร้างแสดงเฉพาะ `items` ของหน้า (Source) แต่ไม่ได้นับ DOM. Mobile Feed และ Desktop Table Render พร้อมกันใน DOM (ซ่อนด้วย CSS `hidden md:block`/`md:hidden`) จึงอาจมีโหนดสองชุด. ต้องนับจริง |
| Search Debounce ≈ 250ms | PARTIAL | 300ms (F-16). Test ยืนยันว่าไม่ส่ง Query ก่อน Debounce: `LedgerSearchDebounce.test.tsx` 33 test ผ่าน |
| Old Requests ยกเลิกหรือกันผลเก่า | PARTIAL | ผลเก่าไม่เขียนทับ Key ใหม่ (React Query Key ตาม Input) จากโครงสร้าง. การยกเลิก Request (AbortSignal) NOT MEASURED |
| Loading ไม่ทำให้ตารางว่างระหว่างเปลี่ยนหน้า | **FAIL** | ไม่มี `keepPreviousData` (F-02) |
| Cache: กลับหน้าที่เคยโหลดแล้วเร็ว | NOT MEASURED | Cache ทำงานตาม React Query default (gcTime 5 นาที) แต่ไม่ได้วัด. `staleTime=0` ทำให้ Refetch ทุกครั้ง (F-13) |
| URL: Refresh และ Share สถานะค้นหา | **FAIL** | State ใน `useState` (F-03) |

### ข้อ 4A — Data Loading

| เกณฑ์ | สถานะ | หลักฐาน |
|---|---|---|
| ไม่โหลดทั้งตารางมา Browser (Ledger 3 หน้า) | PASS (Source) | SQL `LIMIT n+1` + Cursor (`db.ts:840-880`, `1395-1435`); Transactions รวมสองตารางด้วย `limit+1` ต่อฝั่ง |
| ไม่โหลดทั้งตารางมา Browser (Members) | **FAIL** | โหลดสูงสุด 500 + กรองที่ Browser (F-05) |
| Server-side Pagination ทำงานจริง (ไม่ใช่แค่มีปุ่ม) | PASS (Source + Plan) | `EXPLAIN` แสดง `Limit` ที่ Plan; Query ใช้ `LIMIT`/`WHERE` Cursor. ไม่ได้วัด Network |
| ค้นหา/กรอง/เรียงที่ DB | PARTIAL | ค้นหาและกรองที่ DB สำหรับ Ledger. Members/Counting กรองที่ Browser. ไม่มีการเรียงที่ผู้ใช้ควบคุม |
| SQL และ Index | **FAIL** | ไม่มี Composite Index. `EXPLAIN`: Seq Scan + Sort (F-06). ตารางเล็กจึงยังไม่เป็นปัญหาที่วัดได้ |
| Cursor Pagination สำหรับข้อมูลมาก | PASS (Source) | ใช้ใน 3 Ledger. ความถูกต้องของ Cursor ระดับไมโครวินาที ยังไม่ยืนยัน (F-19) |
| Virtual List เฉพาะกรณีจำเป็น | N/A | ไม่จำเป็นที่ 20–100 แถว/หน้า |

### ข้อ 4B — Search

| เกณฑ์ | สถานะ |
|---|---|
| Debounce 250ms | PARTIAL (300ms) |
| AbortController ยกเลิก Request เก่า | NOT MEASURED |
| ผลเก่าไม่ทับผลใหม่ | PASS (Source) โดยโครงสร้าง Query Key |
| `/` ค้นหา, `Esc` ล้าง | **FAIL** (F-12) |

### ข้อ 4C — Loading UX

| เกณฑ์ | สถานะ |
|---|---|
| Initial Loading ใช้ Skeleton | PASS (Source) — `LoadingSkeleton` ใน 3 Ledger |
| Keep Previous Data | **FAIL** |
| ไม่แทนทั้งตารางด้วย Loading | **FAIL** |
| Cache และ Prefetch | PARTIAL / NOT MEASURED — ไม่มี Prefetch |
| Loading Indicator เหมาะสม | PARTIAL — ปุ่ม Export มี Spinner. KPI แสดง ฿0 ระหว่างโหลด (F-01) |

### ข้อ 4D — Readability

| เกณฑ์ | สถานะ | หลักฐาน |
|---|---|---|
| ตัวเลขชิดขวา | PASS (Source) | `text-right` ที่คอลัมน์จำนวนเงิน (`Transactions.tsx:413,452`) |
| `tabular-nums` | PASS (Source) | `.money` (`index.css:434`). ไม่ได้ตรวจว่า `MoneyDisplay` ใส่คลาสนี้ทุกจุด |
| รูปแบบ ฿1,565.50 | PARTIAL | ใช้ `฿ 1,565.50` (ช่องว่างแคบ). ตั้งใจ (F-21) |
| วันที่ภาษาไทย | PASS (Source) | `formatThaiDate`, ปฏิทินเกรกอเรียน (ตั้งใจ) |
| Badge สีอ่อนภาษาไทย | PASS (Source) | `StatusBadge` |
| ชื่อยาว Overflow | PARTIAL | Mobile `truncate`. Desktop ไม่ตัด (F-20) |
| Sticky Table Header | **FAIL** (Desktop) (F-17) |
| Sorting มีตัวบอกทิศทาง | **FAIL** (ไม่มี Sorting) (F-15) |

### ข้อ 4E — Usability

| เกณฑ์ | สถานะ |
|---|---|
| Multi-select | **FAIL** โดยการออกแบบ (F-18) |
| Select All / Indeterminate | **FAIL** (เหมือนกัน) |
| Bulk Actions ตามสิทธิ์ | N/A — ไม่แนะนำสำหรับสลิปและ Void |
| Search/Filter/Sort/Page ใน URL | **FAIL** (F-03) |
| Empty State + ปุ่มล้างตัวกรอง | **FAIL** (F-09) |
| Page Scroll ไม่มี Nested Scroll ที่ไม่จำเป็น | PARTIAL (F-14) |

## เกณฑ์ที่ต้องผ่านก่อนปิดงาน (Definition of Done)

เมื่อแก้ครบตามแผน ต้องมีหลักฐานต่อไปนี้แนบในเอกสารนี้ก่อนเปลี่ยนสถานะเป็น PASS:

1. ผล `pnpm check` และ `pnpm test` ทั้งหมดผ่าน (แนบ Output).
2. ตารางค่าวัดจาก T-08: CPU 4x + Fast 4G, ข้อมูลสังเคราะห์ 10,000 และ 100,000 แถวบน Branch ทดสอบ. ระบุสภาพแวดล้อมและจำนวนครั้งที่รัน.
3. `EXPLAIN (ANALYZE, BUFFERS)` ก่อนและหลัง Index (T-09) บน DB ทดสอบ.
4. จำนวน Request ต่อการค้นหา 1 ครั้ง และ Request ที่ถูกยกเลิก (จาก Network Panel).
5. Screenshot ที่ 375px, 768px, 1280px ของ 3 Ledger, Members, GivingInbox.
6. Golden-file CSV เหมือนเดิมทุกไบต์.
7. ยืนยันว่ายอดรวมในทุกหน้าเท่ากับ `SUM` ใน DB สำหรับชุดข้อมูลเดียวกัน.
8. ยืนยัน Kiosk (GivingStation), LIFF (Give), PromptPay และ OCR (`givingInbox`) ผ่าน Test ที่มีอยู่โดยไม่แก้.
9. รายงานตรวจสิทธิ์: ผู้ไม่มีสิทธิ์ไม่เห็นชื่อผู้ถวายในหน้า, Export, และ URL ที่แชร์.

ห้ามรายงานว่า "Performance ดีขึ้น" จนกว่าข้อ 2–4 มีตัวเลข.
