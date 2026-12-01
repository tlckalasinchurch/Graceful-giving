# Grace Giving — Table Improvement Plan

วันที่: 2026-12-01 · อ้างอิง Finding จาก `GRACE_GIVING_TABLE_AUDIT.md`
สถานะ: แผนเท่านั้น. ยังไม่มีการแก้ Source, Schema หรือ Business Logic.

## หลักการของแผน

1. Task เล็ก. 1 Task = 1 PR. แต่ละ Task ย้อนกลับได้ด้วยการ Revert PR เดียว.
2. ไม่เพิ่ม Library. ใช้ React Query v5, wouter, tRPC v11, Drizzle ที่มีอยู่.
3. Task ฝั่ง Client ล้วนมาก่อน. Task ที่แตะ Database ต้องได้รับอนุมัติแยก.
4. ไม่เปลี่ยนการคำนวณยอด, สิทธิ์, หรือ Flow Kiosk/LIFF/PromptPay/OCR.
5. ทุก Task ต้องมี Test ที่ล้มเหลวก่อนแก้ แล้วผ่านหลังแก้.
6. Production Migration ถูกปิดอยู่ (`SKIP_DB_MIGRATE=1`). Task ที่เปลี่ยน `drizzle/` ต้องอ่าน "Production state" ใน `drizzle/README.md` ก่อน Merge.
7. CI รันใน Vercel Build (`pnpm run ci`). Typecheck หรือ Test ล้ม = ไม่ Deploy.

## ลำดับการทำ

| ลำดับ | Task | Finding | ชนิด | ความเสี่ยง |
|---|---|---|---|---|
| 1 | T-01 KPI ไม่แสดง 0 ปลอม | F-01 | Client | ต่ำ |
| 2 | T-02 Keep Previous Data | F-02 | Client | ต่ำ |
| 3 | T-03 Empty State + ล้างตัวกรอง | F-09 | Client | ต่ำ |
| 4 | T-04 URL State | F-03 | Client | ต่ำ-กลาง |
| 5 | T-05 ขนาดหน้า 20 + ตัวเลือก | F-08 | Client | ต่ำ |
| 6 | T-06 คีย์ลัด `/` `Esc`, Debounce 250 | F-12, F-16 | Client | ต่ำ |
| 7 | T-07 ข้อความเตือน Cap ของ List | F-05(ก), F-11 | Client | ต่ำ |
| 8 | T-08 Measurement Harness | ทุกข้อ Performance | Tooling | ต่ำ |
| 9 | T-09 Composite Index | F-06 | **DB** | กลาง (Deploy) |
| 10 | T-10 Withdrawals: Filter ที่ SQL | F-11 | Server | กลาง |
| 11 | T-11 Slip Inbox Cursor + Lazy Signed URL | F-04 | Server+Client | กลาง |
| 12 | T-12 Members Search + Pagination | F-05(ข) | Server+Client | กลาง |
| 13 | T-13 Cache/Prefetch | F-13 | Client | ต่ำ-กลาง |
| 14 | T-14 CSV Export วัดและกำหนดเพดาน | F-10 | Server | กลาง |
| 15 | T-15 Search Trigram (ถ้าวัดแล้วช้า) | F-07 | **DB** | กลาง |
| 16 | T-16 Cursor Precision Test | F-19 | Test | ต่ำ |
| 17 | T-17 Sticky Header, Truncate, Nested Scroll | F-17, F-20, F-14 | Client | ต่ำ |
| 18 | T-18 Sorting (ตัดสินใจก่อน) | F-15 | Server+Client | กลาง-สูง |

F-18 (Multi-select/Bulk) และ F-21 (รูปแบบ ฿) ไม่มี Task: ดูหมายเหตุท้ายเอกสาร.

---

## T-01 KPI ไม่แสดง 0 ปลอม (F-01)

- **Scope:** การ์ดสรุปและ Banner ยอดรวมใน Transactions, Offerings, Expenses แสดง Skeleton/"—" เมื่อไม่มีข้อมูล และข้อความ Error เมื่อล้มเหลว.
- **Acceptance:** ขณะ `summary` Pending ไม่มีข้อความ "฿0" หรือ "0 รายการ". เมื่อ Error ไม่แสดงตัวเลข. เมื่อมีข้อมูลจริงเป็น 0 แสดง "฿0.00" ตามปกติ.
- **Files:** `pages/Transactions.tsx`, `pages/Offerings.tsx`, `pages/Expenses.tsx`.
- **Regression Tests:** ตัวเลขเมื่อมีข้อมูลเหมือนเดิม. Test ใหม่สำหรับ Pending/Error/Zero จริง.
- **Verification:** `pnpm test`, `pnpm check`. ตรวจใน Browser ด้วย Network Throttle.

## T-02 Keep Previous Data (F-02)

- **Scope:** `placeholderData: keepPreviousData` บน `paged` และ `summary` ของ 3 Ledger. Skeleton เฉพาะโหลดครั้งแรก. ระหว่างโหลดต่อ: `aria-busy`, ลด Opacity, ตัวบอกเล็กใกล้ช่องค้นหา.
- **Acceptance:** เปลี่ยน Filter/Search/หน้า แล้วแถวเดิมยังอยู่ใน DOM จนข้อมูลใหม่มา. ไม่มี Skeleton เต็มตาราง. ปุ่ม "ถัดไป" ไม่ถูกกดซ้ำระหว่างโหลด. Cursor เก่าไม่ถูกส่งกับ Filter ใหม่.
- **Files:** 3 หน้า Ledger, `CommonUI.tsx` (`LedgerPagination` มี prop `loading` อยู่แล้ว).
- **Regression Tests:** `useCursorPagination.test.ts`, `LedgerSearchDebounce.test.tsx` ต้องผ่านเหมือนเดิม.
- **Verification:** Test ใหม่ + บันทึก Performance Trace (ผ่าน T-08).
- **ข้อควรระวัง:** KPI และตารางต้องไม่แสดงข้อมูลคนละ Filter พร้อมกันโดยไม่มีสัญญาณ. ใช้ `isPlaceholderData` ควบคุม.

## T-03 Empty State + ล้างตัวกรอง (F-09)

- **Scope:** `EmptyState` รับ `secondaryAction`. ถ้ามี Filter แสดง "ล้างตัวกรอง". ข้อความแยกระหว่าง "ยังไม่มีข้อมูล" กับ "ไม่พบตามตัวกรอง".
- **Acceptance:** ผู้ดูอย่างเดียวเห็นปุ่มล้างตัวกรอง. กดแล้ว Filter ทุกตัวกลับ Default.
- **Files:** `CommonUI.tsx`, 3 หน้า Ledger, `Members.tsx`, `Counting.tsx`.
- **Tests:** `CommonUI.test.tsx` + Component test ต่อหน้า.
- **Verification:** `pnpm test`.

## T-04 URL State (F-03)

- **Scope:** Hook `useUrlState` (wouter + `URLSearchParams`). Key: `q`, `type`, `fund`, `period`, `size`, `cursor`. Validate ด้วย Zod. ค่าไม่ถูกต้อง = Default.
- **ข้อจำกัดที่ต้องตัดสินใจ:** Cursor Pagination ไม่รู้จักเลขหน้า. ถ้าใส่ `cursor` ใน URL Refresh จะเปิดหน้านั้นได้ แต่ "ก่อนหน้า" ต้องใช้ History ของ Browser. ทางเลือก: (ก) ใส่ `cursor` ใน URL และใช้ Back ของ Browser สำหรับย้อนกลับ [แนะนำ]; (ข) ไม่ใส่ `cursor` ใน URL; Refresh กลับหน้า 1. ขอให้เจ้าของระบบเลือก.
- **Acceptance:** Refresh คืนสถานะเดิม. คัดลอก URL ให้ผู้อื่นเห็น Filter เดียวกัน (ผู้อื่นยังต้องมีสิทธิ์ตามปกติ). `q` ใช้ `replace` ไม่เพิ่ม History ทุกตัวอักษร.
- **Files:** Hook ใหม่ใน `client/src/hooks/`, 3 หน้า Ledger, `Members.tsx`, `Counting.tsx`.
- **Tests:** Round-trip URL↔State, ค่าเสียใน URL, Refresh, `cursor` ที่เสียต้องถอยเป็นหน้า 1.
- **ข้อควรระวัง:** URL ห้ามมีข้อมูลที่ไม่ควรเปิดเผย (ห้ามใส่ชื่อผู้ถวายที่ไม่ใช่คำค้นของผู้ใช้เอง). คำค้นอาจมีชื่อบุคคล. ประเมินว่าเป็นที่ยอมรับ (Referrer-Policy ตั้ง `strict-origin-when-cross-origin` แล้วใน `vercel.json`).

## T-05 ขนาดหน้า 20 (F-08)

- **Scope:** Default 20. ตัวเลือก 20/50/100 ใน `size`. Reset หน้า 1 เมื่อเปลี่ยนขนาด (ใส่ใน `useCursorPagination` Reset Keys).
- **Acceptance:** Query `limit` = ขนาดที่เลือก. DOM Rows ≤ ขนาดหน้า. ยอดรวมไม่เปลี่ยน.
- **Files:** 3 หน้า Ledger, `CommonUI.tsx` (`LedgerPagination` มี `pageSize` อยู่แล้ว).
- **Tests:** อัปเดต `LedgerSearchDebounce.test.tsx` ที่ยืนยัน `limit`.
- **Verification:** `pnpm test`. นับ `tr`/`li` ใน DOM.

## T-06 คีย์ลัดและ Debounce 250ms (F-12, F-16)

- **Scope:** `/` โฟกัสช่องค้นหา (ยกเว้นเมื่ออยู่ในช่องกรอก). `Esc` ล้างค่าเมื่อโฟกัสช่องค้นหา. ตั้ง Debounce 250ms. บอกคีย์ลัดใน `placeholder` หรือ `aria-keyshortcuts`.
- **Acceptance:** กด `/` ไม่พิมพ์ "/" ลงช่อง. `Esc` ล้างแล้วส่ง Query ใหม่ครั้งเดียว. ไม่ชนกับ Dialog/Radix.
- **Files:** `CommonUI.tsx` (`FilterBar`), `useDebouncedValue.ts` ใช้ค่า default เดิม (300), เปลี่ยนที่จุดเรียก.
- **Tests:** อัปเดตเวลาใน `LedgerSearchDebounce.test.tsx` (`wait(299)` → 249). Test คีย์ลัดใหม่.
- **Verification:** `pnpm test`.

## T-07 ข้อความเตือน Cap ของ List (F-05 ก, F-11)

- **Scope:** เมื่อผลลัพธ์ = Cap (Members 500, Counting 52, Withdrawals 50, Notifications 50, MemberDetail 500) แสดง "แสดง N รายการล่าสุด. มีรายการเก่ากว่านี้". ยังไม่เปลี่ยน API.
- **Acceptance:** ข้อความขึ้นเมื่อ `length === cap` เท่านั้น.
- **Files:** `Members.tsx`, `Counting.tsx`, `Approvals.tsx`, `Notifications.tsx`, `MemberDetail.tsx`. ต้องส่ง Cap ให้ Client ผ่าน `shared/` Constant เพื่อไม่ให้ตัวเลขสองที่ไม่ตรงกัน.
- **Tests:** Component test ต่อหน้า.
- **Verification:** `pnpm test`, `pnpm check`.

## T-08 Measurement Harness (ทุกข้อ Performance)

- **Scope:** สคริปต์ Playwright (ติดตั้งในเครื่องแล้ว, ไม่เพิ่ม Dependency) ใช้ CDP: `Emulation.setCPUThrottlingRate(4)` และ `Network.emulateNetworkConditions` (Fast 4G: 9 Mbps down, 1.6 Mbps up, 150 ms RTT). วัด: จำนวน `tr`/`li`, Request ต่อการค้นหา 1 ครั้ง, ขนาด Payload, เวลาถึงแถวแรก, Long Tasks, JS Heap, Console Error.
- **ข้อมูล:** ใช้ **Supabase Branch ที่แยกจาก Production** หรือ DB ทดสอบที่สร้างข้อมูลสังเคราะห์ 10,000 และ 100,000 แถว. รายงานต้องระบุชัดว่าเป็นข้อมูลสังเคราะห์. ห้ามเขียนลง Production. ห้ามใช้ผลเพื่อสรุปว่าระบบ Production เร็ว.
- **Session:** ต้องมีวิธีล็อกอินทดสอบที่ไม่ผ่าน LINE (เช่น Cookie ที่เซ็นด้วย `JWT_SECRET` ของ Environment ทดสอบ). ต้องขออนุมัติเรื่องนี้ก่อน. ห้ามลดทอนระบบตรวจสิทธิ์.
- **Acceptance:** ได้ตารางค่าวัดก่อนแก้ (Baseline) และหลังแก้ ต่อ Task. รายงานสภาพแวดล้อมครบ.
- **Files:** `scripts/perf/` (ใหม่), เอกสารผลใน `docs/audit/`.
- **Tests:** ไม่เกี่ยว. **Verification:** รันซ้ำ 3 ครั้ง รายงานค่ากลางและช่วง.

## T-09 Composite Index (F-06) — ต้องได้รับอนุมัติ

- **Scope:** Migration สร้าง Index:
  - `offerings (churchId, receiptDate DESC, id DESC) WHERE status <> 'voided'`
  - `expenses (churchId, expenseDate DESC, id DESC) WHERE status <> 'voided'`
  - `counting_sessions (churchId, serviceDate DESC)`
  - `withdrawal_requests (churchId, createdAt DESC)`
- **Acceptance:** `EXPLAIN (ANALYZE, BUFFERS)` บน DB ทดสอบ 100,000 แถวแสดง Index Scan ไม่มี Sort Node. ผลลัพธ์ Query เหมือนเดิมทุกแถว. Planner ยังเลือก Seq Scan บนตารางเล็กได้ ไม่ใช่ข้อผิดพลาด.
- **Files:** `drizzle/schema.ts`, `drizzle/migrations/*` (สร้างด้วย `pnpm db:push`, ห้ามเขียน SQL มือตาม CLAUDE.md), Runbook ใน `docs/runbooks/`.
- **Regression Tests:** `server/reports.integration.test.ts`, `server/counting.workflow.test.ts` (ต้องมี `DATABASE_URL` ทดสอบ). Test Ledger ทั้งหมด.
- **Verification:** วัดก่อน/หลังด้วย T-08. ตรวจว่า Index ไม่ทำให้ Insert ช้าอย่างมีนัยสำคัญ (ตารางเขียนน้อย คาดว่าไม่กระทบ แต่ต้องวัด).
- **Deploy:** ขั้น Migration อัตโนมัติปิดอยู่. ใช้ Runbook รันมือด้วย `CREATE INDEX CONCURRENTLY` ในบทบาทเจ้าของตาราง. ต้องสำรองตามที่ `drizzle/README.md` กำหนด. ห้าม Merge จนกว่าเจ้าของระบบอนุมัติแผน Deploy.

## T-10 Withdrawals: Filter ที่ SQL (F-11)

- **Scope:** `listWithdrawalRequests` รับ `status` และใช้ใน `WHERE` (พารามิเตอร์ `opts.status` มีอยู่แล้วแต่ไม่ได้ใช้ใน Query). Approvals ขอเฉพาะสถานะที่ต้องดำเนินการ แล้วขอประวัติแยกพร้อมหน้าถัดไป.
- **Acceptance:** คำขอ Pending ทุกรายการปรากฏเสมอ ไม่ว่ามีกี่รายการ. ประวัติ Cursor ตาม `createdAt, id`.
- **Files:** `server/db.ts:2193+`, `server/routers.ts` (withdrawals.list), `pages/Approvals.tsx`, `pages/Home.tsx` (ใช้ `withdrawals.list`).
- **Regression Tests:** Test สิทธิ์ผู้ลงนาม (`userId` Filter) ต้องผ่านเหมือนเดิม. Test ใหม่: 51 คำขอ, Pending เก่าสุดต้องปรากฏ.
- **Verification:** `pnpm test` (Integration ต้องมี DB). ห้ามเปลี่ยนกฎการอนุมัติ/ลงนาม.

## T-11 Slip Inbox: Cursor + Lazy Signed URL (F-04)

- **Scope:** (1) `givingInbox.list` เพิ่ม Cursor `(createdAt, id)`; คง `offset` เดิมไว้ชั่วคราวเพื่อ Backward Compatibility. (2) List ไม่เซ็น URL. `getById` เซ็นเฉพาะสลิปที่เลือก (มีอยู่แล้ว). (3) UI "โหลดเพิ่ม".
- **Acceptance:** เข้าถึงสลิปทุกรายการในสถานะนั้นได้. List ไม่เรียก `resolveSlipImageUrl`. Auto-advance หลัง Approve/Reject ทำงานข้ามขอบหน้า. ไม่กระทบ Flow Webhook/OCR/Duplicate/Match.
- **Files:** `server/db.ts:4297+`, `server/routers.ts:3125+`, `pages/GivingInbox.tsx`.
- **Regression Tests:** `server/line.inbox.test.ts` และ Test `GivingInbox.receiver.test.tsx` ต้องผ่าน. Test ใหม่ตามหัวข้อ Acceptance.
- **Verification:** `pnpm test`; ทดลอง Flow Approve บนสภาพแวดล้อมทดสอบ. Thumbnail ใน List (ถ้า UI ใช้) ต้องตรวจก่อนว่า UI แสดงรูปใน List หรือไม่. ถ้าใช่ ต้องออกแบบ Lazy-sign ตามแถวที่มองเห็น.

## T-12 Members Search + Pagination (F-05 ข)

- **Scope:** Procedure ใหม่ `members.search` (`q`, `status`, Cursor `(name, id)`, `limit`). Members.tsx ใช้ Procedure ใหม่. Combobox เลือกสมาชิกใน NewOffering/CountingDetail/TransactionDetail/GivingInbox ค้นหาที่ Server. คง `members.list` จนทุกที่ย้ายครบ.
- **Acceptance:** สมาชิกเกิน 500 ค้นพบได้ทุกคน. สิทธิ์เห็นข้อมูลติดต่อไม่เปลี่ยน. ผลค้นหาเทียบเท่าตรรกะเดิม (ชื่อ, เลขซอง, โทร, อีเมล; Case-insensitive).
- **Files:** `server/db.ts`, `server/routers.ts`, `pages/Members.tsx`, และ 4 หน้าที่ใช้ `members.list`.
- **Regression Tests:** การผูก `donorMemberId`, `members.create` + Invalidate. Test กับ 501 สมาชิกใน Tenant `test-*`.
- **Verification:** `pnpm test`; ตรวจว่า Combobox ใช้งานด้วยคีย์บอร์ดได้.

## T-13 Cache / Prefetch (F-13)

- **Scope:** `staleTime` 15–30s สำหรับ Ledger (ตามค่าที่ Home ใช้อยู่). `prefetchQuery` หน้าถัดไปเมื่อ `hasMore` และผู้ใช้เลื่อนถึงท้ายตาราง หรือเมื่อ Hover ปุ่ม "ถัดไป".
- **Acceptance:** กลับหน้าที่เคยดูแสดงทันทีจาก Cache. หลัง Mutation (บันทึกถวาย/รายจ่าย/Void) List แสดงข้อมูลใหม่ (มี Invalidate อยู่แล้ว ต้องไม่หาย).
- **Files:** `main.tsx` หรือ Option ต่อ Query, 3 หน้า Ledger.
- **Tests:** Test Invalidate หลัง Mutation. วัดด้วย T-08.
- **ความเสี่ยง:** ยอดค้างเก่าถึง `staleTime` เมื่อมีการบันทึกจากอุปกรณ์อื่น (เช่น Kiosk). ใช้ค่าสั้น.

## T-14 CSV Export (F-10)

- **Scope:** วัดเวลาและหน่วยความจำที่ 10,000/100,000 แถวด้วย T-08. ตัดสินใจจากผลวัด: ตั้ง `maxDuration`, หรือเพดานแถวพร้อมข้อความ, หรือ Stream. ยังไม่เปลี่ยนรูปแบบไฟล์.
- **Acceptance:** Golden-file: ไฟล์ CSV เหมือนเดิมทุกไบต์สำหรับชุดข้อมูลเดียวกัน. การซ่อนชื่อผู้ถวายตามสิทธิ์ไม่เปลี่ยน. ผู้ใช้ได้รับข้อความที่ชัดเจนเมื่อเกินเพดาน.
- **Files:** `server/db.ts:1772+`, `server/routers.ts` (3 Procedure), `vercel.json` (ถ้าตั้ง `maxDuration`).
- **Regression Tests:** Test Export ที่มีใน `server/` (ดู `PHASE_6A_*`). Test ใหม่: Golden-file.
- **Verification:** ผลวัดแนบใน `GRACE_GIVING_TABLE_ACCEPTANCE.md`.

## T-15 Trigram Search (F-07) — ทำเมื่อผลวัดแสดงว่าช้า

- **Scope:** ตรวจ T-08 หลัง T-09. ถ้า Search ช้ากว่าเกณฑ์ที่ตกลง: เปิด `pg_trgm`, สร้าง GIN Index บนคอลัมน์ Search.
- **Acceptance:** ผลค้นหาเหมือนเดิมทุกกรณี. เวลา Search ลดลงตามที่วัด.
- **ถ้าไม่ช้า:** ไม่ทำ.
- **Deploy:** แบบเดียวกับ T-09.

## T-16 Cursor Precision Test (F-19)

- **Scope:** Test Integration: แทรกแถวที่ `receiptDate` ต่างกันระดับไมโครวินาที (ผ่าน SQL ตรงใน Tenant `test-*`). เดินทุกหน้า. ตรวจว่าไม่มีแถวหายหรือซ้ำ.
- **ถ้าล้มเหลว:** เปิด Task แก้ (เช่น เปรียบเทียบด้วย `date_trunc('milliseconds', …)` หรือส่ง Cursor เป็น String ของ Timestamp ดิบ). ห้ามแก้ก่อนมี Test.
- **Files:** `server/*.test.ts` ใหม่.
- **Verification:** `pnpm exec vitest run <file>` กับ `DATABASE_URL` ทดสอบ.

## T-17 Sticky Header, Truncate, Nested Scroll (F-17, F-20, F-14)

- **Scope:** Sticky `thead` ใต้ App Header (ต้องย้าย `overflow-x-auto` ที่ทำลาย Sticky). `truncate` + `title` ชื่อยาวใน Desktop. GivingInbox Mobile ใช้ Page Scroll.
- **Acceptance:** Header ตารางอยู่เมื่อเลื่อนหน้า. ไม่มี Scroll ซ้อนที่ 375px. ไม่มี Horizontal Scroll ของหน้า.
- **Tests:** Visual check ที่ 375/768/1280px. (Playwright Screenshot.)
- **Verification:** ตรวจด้วยตาและ Screenshot แนบเอกสาร Acceptance.

## T-18 Sorting (F-15) — ตัดสินใจก่อนทำ

- **คำถามต่อเจ้าของระบบ:** ต้องการเรียงตามจำนวนเงินหรือไม่? สมุดบัญชีเรียงตามเวลาถูกต้องอยู่แล้ว.
- **ถ้าต้องการ:** เรียงที่ SQL เฉพาะ `date` และ `amount`. Cursor ต้องมี Sort Key. `transactions.paged` รวม 2 ตาราง จึงต้องออกแบบ Merge ใหม่. แนะนำเริ่มที่ `offerings.paged` และ `expenses.paged` ก่อน. เพิ่ม `aria-sort` และไอคอนทิศทาง.
- **Tests:** Property test: เดินทุกหน้าแล้วชุด ID เท่ากับ Query ไม่แบ่งหน้า. ลำดับถูกต้องทั้งสองทิศ.

---

## หมายเหตุสำหรับข้อที่ไม่มี Task

- **F-18 Multi-select / Bulk Actions:** ไม่แนะนำให้เพิ่ม Bulk Approve สลิปหรือ Bulk Void. กฎควบคุมการเงินต้องการให้ผู้มีสิทธิ์ตรวจทีละรายการ. ถ้าต้องการ ให้พิจารณา "ส่งออกเฉพาะที่เลือก" เท่านั้น แล้วจึงเพิ่ม Checkbox + Indeterminate. ต้องการการตัดสินใจจากเจ้าของระบบ.
- **F-21 รูปแบบ ฿:** รหัสใช้ช่องว่างแคบหลัง ฿ ด้วยเหตุผลด้านการอ่าน (`format.ts:39-48`). ไม่แก้ เว้นแต่เจ้าของระบบสั่ง.
- **Virtual List:** ไม่จำเป็น. หน้าละ 20–100 แถว. ประเมินใหม่เฉพาะถ้า T-08 แสดงว่า DOM Render เกินงบ.

## สิ่งที่ต้องขอความเห็นชอบก่อนเริ่ม

1. T-04: เลือกทางเลือก (ก) หรือ (ข) เรื่อง `cursor` ใน URL.
2. T-08: วิธีล็อกอินทดสอบและ Supabase Branch สำหรับข้อมูลสังเคราะห์.
3. T-09 และ T-15: แผน Deploy Migration เมื่อขั้น Migration อัตโนมัติปิดอยู่.
4. T-18: ต้องการ Sorting หรือไม่.
