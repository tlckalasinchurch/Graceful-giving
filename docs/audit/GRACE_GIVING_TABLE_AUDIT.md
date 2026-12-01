# Grace Giving — Data Table Audit

วันที่ตรวจ: 2026-12-01
Branch: `claude/vigilant-goodall-3bmckx` (HEAD `a6173fa` = `main`, merge PR #163)
โหมด: AUDIT ONLY. ไม่มีการแก้ Source Code, Schema หรือ Business Logic.

## 1. วิธีตรวจ และสิ่งที่ใช้เป็นหลักฐาน

| แหล่งหลักฐาน                                         | รายละเอียด                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Source Code                                          | อ่านตรง: `Transactions.tsx`, `Offerings.tsx` (ส่วน query/ summary), `Members.tsx` (ส่วน query/ filter), `Counting.tsx` (ส่วน query), `GivingInbox.tsx` (ส่วน query), `Home.tsx` (ส่วน query), `CommonUI.tsx`, `format.ts`, `useCursorPagination.ts`, `useDebouncedValue.ts`, `main.tsx`; `server/db.ts` (ฟังก์ชัน list/paged/summary/export); `server/routers.ts` (procedure list/paged/exportCsv); `drizzle/schema.ts` |
| ฐานข้อมูลจริง (Supabase `graceful-giving`, PG 17.11) | Query แบบอ่านอย่างเดียว: จำนวนแถว (`pg_stat_user_tables`), รายการ Index (`pg_indexes`), `EXPLAIN` (ไม่มี ANALYZE). ไม่อ่านข้อมูลรายแถว.                                                                                                                                                                                                                                                                                 |
| Test ที่มีอยู่                                       | รัน `LedgerSearchDebounce.test.tsx`, `client/src/hooks/*`, `Counting.list.test.tsx`: 47 test ผ่าน (Vitest 2.1.9, jsdom)                                                                                                                                                                                                                                                                                                 |

Page ที่อ่านเฉพาะ query (ไม่ได้อ่านทั้งไฟล์): Expenses, Approvals, Funds, Budgets, Ministries, Notifications, Settings, MemberDetail, CountingDetail tabs. ข้อสรุปของหน้าเหล่านี้มาจาก grep ของ query และ limit เท่านั้น.

## 2. ขนาดข้อมูลจริงใน Production (วัดเมื่อ 2026-12-01)

| ตาราง               | แถว |
| ------------------- | --- |
| offerings           | 9   |
| expenses            | 0   |
| members             | 0   |
| line_slips          | 3   |
| counting_sessions   | 0   |
| offering_envelopes  | 0   |
| withdrawal_requests | 0   |
| audit_logs          | 47  |
| notifications       | 16  |

**ข้อสรุป:** ข้อมูลจริงมีน้อยเกินไป. ไม่สามารถวัดผลกระทบด้านความเร็วของข้อมูลจำนวนมากได้. ทุกข้อด้าน Performance ในรายงานนี้เป็น **ความเสี่ยงจาก Source และ Query Plan** ไม่ใช่ค่าที่วัดได้.

## 3. รายการตารางที่ตรวจสอบ

รวม 17 รายการ: 3 Ledger แบบ Server Pagination, 11 List/Table อื่น, 3 CSV Export.

| #   | ตาราง / รายการ                                                                     | ไฟล์                                           | Data Source                        | วิธีแบ่งหน้า           | Limit                        | อ่านลึก |
| --- | ---------------------------------------------------------------------------------- | ---------------------------------------------- | ---------------------------------- | ---------------------- | ---------------------------- | ------- |
| 1   | Giving Transactions / Transaction History                                          | `pages/Transactions.tsx`                       | `transactions.paged` + `summary`   | Cursor (server)        | 50                           | ใช่     |
| 2   | Offerings (รายการถวาย)                                                             | `pages/Offerings.tsx`                          | `offerings.paged` + `summary`      | Cursor (server)        | 50                           | บางส่วน |
| 3   | Expenses                                                                           | `pages/Expenses.tsx`                           | `expenses.paged` + `summary`       | Cursor (server)        | 50                           | grep    |
| 4   | Donor / Members                                                                    | `pages/Members.tsx`                            | `members.list`                     | ไม่มี. กรองที่ Browser | 500 (cap เงียบ)              | ใช่     |
| 5   | ประวัติถวายต่อสมาชิก                                                               | `pages/MemberDetail.tsx`                       | `offerings.list`                   | ไม่มี                  | 500                          | grep    |
| 6   | Counting Sessions                                                                  | `pages/Counting.tsx`                           | `counting.list`                    | ไม่มี. กรองที่ Browser | 52                           | บางส่วน |
| 7   | Counting Detail (Envelopes, Bank, Deductions, Cash, Carry-forward, Reconciliation) | `pages/CountingDetail/components/*`            | `counting.get`                     | ไม่มี (ต่อ 1 รอบ)      | ไม่จำกัด                     | grep    |
| 8   | Slip Verification (Giving Inbox)                                                   | `pages/GivingInbox.tsx`                        | `givingInbox.list`                 | Offset (ไม่ส่ง offset) | 100                          | บางส่วน |
| 9   | Dashboard — Recent Transactions                                                    | `pages/Home/components/RecentTransactions.tsx` | `offerings.list` + `expenses.list` | ไม่มี                  | 30 + 30                      | บางส่วน |
| 10  | Approvals (Withdrawals)                                                            | `pages/Approvals.tsx`                          | `withdrawals.list`                 | ไม่มี                  | 50 (hard-code ใน db.ts:2212) | grep    |
| 11  | Notifications                                                                      | `pages/Notifications.tsx`                      | `notifications.list`               | ไม่มี                  | 50                           | grep    |
| 12  | Audit Log                                                                          | `pages/Settings.tsx`                           | `audit.list`                       | ไม่มี                  | ≤200                         | grep    |
| 13  | Users (Settings/Profile)                                                           | `pages/Settings.tsx`, `Profile.tsx`            | `auth.listUsers`                   | ไม่มี                  | ไม่ยืนยัน                    | grep    |
| 14  | Funds / Budgets / Ministries / Bank Signers                                        | หลายไฟล์                                       | list ขนาดเล็ก                      | ไม่มี                  | ไม่ยืนยัน                    | grep    |
| 15  | CSV Export — Transactions                                                          | `routers.ts:1563`, `db.ts:1772`                | `transactions.exportCsv`           | Keyset batch 1000      | ไม่จำกัด                     | ใช่     |
| 16  | CSV Export — Offerings                                                             | `routers.ts:1069`                              | `offerings.exportCsv`              | Keyset batch           | ไม่จำกัด                     | บางส่วน |
| 17  | CSV Export — Expenses                                                              | `routers.ts:1338`                              | `expenses.exportCsv`               | Keyset batch           | ไม่จำกัด                     | บางส่วน |

หมายเหตุ: ในโปรเจกต์ไม่มีหน้า "Donor Management" แยก. ใช้หน้า Members (#4) เป็นตัวแทน.

## 4. สรุปจำนวนปัญหา

| Severity | จำนวน  |
| -------- | ------ |
| Critical | 0      |
| High     | 5      |
| Medium   | 10     |
| Low      | 6      |
| **รวม**  | **21** |

Critical = 0 เพราะไม่พบหลักฐานว่ายอดเงิน ประวัติธุรกรรม หรือสิทธิ์ผิดพลาดในทุกกรณีที่ตรวจ. ไม่ได้หมายความว่าไม่มีความเสี่ยง. หน้าที่ไม่ได้อ่านลึกอาจมีปัญหาเพิ่ม.

## 5. สิ่งที่ทำงานถูกต้องแล้ว (มีหลักฐาน)

1. Ledger 3 หน้าใช้ Cursor Pagination ที่ SQL: `ORDER BY date DESC, id DESC LIMIT n+1` (`db.ts:840-880`, `1395-1435`). ไม่โหลดทั้งตารางมา Browser.
2. ยอดรวม (`summary`) คำนวณด้วย `SUM/COUNT` ที่ DB ตาม Filter เดียวกับรายการ (`db.ts:1586-1630`). ไม่ได้รวมจากหน้าที่แสดง.
3. ชื่อผู้ถวายถูกปิดที่ชั้น DB layer ตาม `showDonorNames` (`db.ts:~805-870`). CSV Export ใช้ Flag เดียวกัน.
4. Search มี Debounce และ Reset กลับหน้า 1 ใน Render เดียวกับที่ Filter เปลี่ยน (`useCursorPagination.ts`). ปุ่ม Export ถูกปิดขณะ Search ยังไม่ Settle (`Transactions.tsx:199`).
5. CSV มีการป้องกัน Formula Injection (`format.ts:101-107`).
6. `.money` ใช้ `tabular-nums` (`index.css:434`). ยอดเงินชิดขวาในตาราง Desktop. วันที่ใช้ `formatThaiDate`. สถานะใช้ Badge สีอ่อนภาษาไทย (`StatusBadge`).
7. ตาราง Desktop มี `<caption class="sr-only">`, `scope="col"`, `scope="row"`. มุมมอง Mobile เป็น Feed แยกวัน. ปุ่มสัมผัส `min-h-11` (44px).
8. Test ที่มีผ่านทั้งหมด (47/47): Debounce 250-300ms, Reset Page, Cursor Pagination.

## 6. Findings

รูปแบบ: ไฟล์ · หลักฐาน · ผลต่อผู้ใช้ · สาเหตุ · แนวทางแก้ · ความเสี่ยงต่อ Business Logic · Test

### HIGH

#### F-01 ตัวเลขสรุป KPI แสดง ฿0 ระหว่างโหลดและเมื่อ Error

- **ไฟล์:** `client/src/pages/Transactions.tsx:134-139` (ค่า default `?? 0`), การ์ด KPI `:285-347` Render โดยไม่ตรวจ `isLoading`/`isError`. Offerings ใช้รูปแบบเดียวกัน (`totalAmount = summaryData?.totalAmount ?? 0` ใช้ใน `bannerAmount`). Expenses ยังไม่ได้อ่านลึก.
- **หลักฐาน:** Source. ยังไม่ได้ Render ใน Browser.
- **ผลต่อผู้ใช้:** ผู้ใช้เห็น "฿0.00" และ "0 รายการ" ขณะโหลดหรือเมื่อ Query ล้มเหลว. ในระบบการเงิน ค่า 0 ที่ไม่จริงอาจถูกอ่านเป็นยอดจริง.
- **สาเหตุ:** ใช้ค่า default `0` แทนสถานะ "ยังไม่มีข้อมูล".
- **แนวทาง:** แสดง Skeleton หรือ "—" เมื่อ `summaryData` เป็น `undefined`. ไม่เปลี่ยนวิธีคำนวณ.
- **ความเสี่ยง Business Logic:** ต่ำ. แก้เฉพาะการแสดงผล.
- **Test:** Component test: Mock `summary` ให้ Pending แล้วยืนยันว่าไม่มีข้อความ "฿0.00". Mock Error แล้วยืนยันว่าไม่แสดง 0.

#### F-02 ตารางทั้งตารางถูกแทนด้วย Skeleton ทุกครั้งที่เปลี่ยน Filter/Search/หน้า

- **ไฟล์:** `Transactions.tsx:187,374`; Offerings และ Expenses ใช้รูปแบบเดียวกัน (`isLoading = loadingSummary || loadingPaged`). `grep keepPreviousData|placeholderData` ในโปรเจกต์: ไม่พบ.
- **หลักฐาน:** Source + grep. `client/src/main.tsx:11` ใช้ `new QueryClient()` ค่า default.
- **ผลต่อผู้ใช้:** ทุกครั้งที่ Query Key ใหม่ยังไม่มี Cache (พิมพ์ค้นหา, เปลี่ยนช่วงเวลา, กด "ถัดไป") ตารางหายแล้วขึ้น Skeleton. หน้าจอกระพริบ.
- **สาเหตุ:** React Query v5 ให้ `isLoading = true` เมื่อ Key ใหม่ไม่มีข้อมูล. ไม่ได้ตั้ง `placeholderData: keepPreviousData`.
- **แนวทาง:** ใส่ `placeholderData: keepPreviousData` ที่ `paged` และ `summary`. ใช้ `isPlaceholderData` ทำ `aria-busy` และลด Opacity. ใช้ Skeleton เฉพาะโหลดครั้งแรก (`isPending && !data`).
- **ความเสี่ยง Business Logic:** ต่ำ. ต้องกัน Action บนแถวเก่าไม่ให้ใช้ขณะ `isPlaceholderData` (ปัจจุบันตารางเป็น Link อ่านอย่างเดียว).
- **Test:** Test ว่าระหว่างเปลี่ยน Filter ยังมีแถวเดิมใน DOM และมี `aria-busy="true"`. Test ว่า Cursor เก่าไม่ถูกส่งกับ Filter ใหม่ (มีอยู่แล้วใน `useCursorPagination.test.ts` ให้คงไว้).

#### F-03 Search, Filter, Period, หน้า ไม่อยู่ใน URL

- **ไฟล์:** `Transactions.tsx:55-59` (`useState`). Offerings, Expenses เหมือนกัน. `grep URLSearchParams|useSearch` พบเฉพาะ Login, Give, Settings (tab).
- **หลักฐาน:** Source + grep.
- **ผลต่อผู้ใช้:** Refresh แล้ว Filter หาย. ส่งลิงก์ผลค้นหาให้ผู้อื่นไม่ได้. ปุ่ม Back ออกจากหน้าแทนที่จะย้อน Filter.
- **สาเหตุ:** State อยู่ใน React ภายในเท่านั้น.
- **แนวทาง:** Hook เล็ก `useUrlState` ใช้ `wouter` + `URLSearchParams` (ไม่เพิ่ม Library). เก็บ `q`, `type`, `fund`, `period`, `size`. ใช้ `replace` สำหรับ `q`, `push` สำหรับ Filter/หน้า. Cursor เข้ารหัส Base64 ใน `cursor` (ดูข้อจำกัดใน Improvement Plan T-04).
- **ความเสี่ยง Business Logic:** ต่ำ. ต้อง Validate ค่าจาก URL ด้วย Zod (ห้ามส่งค่าดิบเข้า Query).
- **Test:** Round-trip URL ↔ State. ค่าไม่ถูกต้องใน URL ต้องถอยเป็น Default. Refresh ต้องได้ Query Input เดิม.

#### F-04 Slip Verification: ดึงได้สูงสุด 100 รายการ ไม่มีหน้าถัดไป และเซ็น URL ทุกแถว

- **ไฟล์:** `GivingInbox.tsx:157-160` (`limit: 100`, ไม่ส่ง `offset`); `routers.ts:3143-3152` (รับ `offset`); `db.ts:4297-4347` (`listLineSlips`, `Promise.all` เรียก `resolveSlipImageUrl` ต่อแถว).
- **หลักฐาน:** Source. ปัจจุบันมี 3 แถว (ไม่กระทบ).
- **ผลต่อผู้ใช้:** เมื่อสลิปในสถานะเดียวกันเกิน 100 รายการ รายการเก่ากว่านั้นเข้าไม่ถึงจาก List. สลิปรอตรวจที่เก่าอาจถูกมองข้าม. ทุกครั้งที่ List โหลดหรือ Invalidate จะมีการเซ็น Signed URL สูงสุด 100 ครั้ง.
- **สาเหตุ:** ไม่มี UI แบ่งหน้า. `listLineSlips` ทำงานกับ Offset. เซ็น URL ตอนโหลด List ไม่ใช่ตอนเปิดดู.
- **แนวทาง:** ใส่ Cursor `(createdAt, id)` ใช้ Index `line_slips_status_idx` ที่มีอยู่. เซ็น URL เฉพาะสลิปที่เลือก (`getById` มีอยู่แล้ว). List ส่งเฉพาะข้อมูลที่ใช้แสดง.
- **ความเสี่ยง Business Logic:** กลาง. หน้านี้มี Flow Approve/Reject และ Auto-advance ไปสลิปถัดไป (ใน `onSuccess` ของ approve และ reject ที่ `GivingInbox.tsx`). ต้องรักษาลำดับ Auto-advance. ห้ามเปลี่ยนกฎ Duplicate/Match/OCR.
- **Test:** Test Auto-advance ข้ามขอบหน้า. Test Cursor ไม่ข้าม/ไม่ซ้ำสลิปที่ `createdAt` เท่ากัน. Test ว่า List ไม่เรียก `resolveSlipImageUrl`.

#### F-05 Members: โหลดทั้งหมดมาที่ Browser, Cap 500 เงียบ, ไม่มี Pagination

- **ไฟล์:** `Members.tsx:51-65` (กรองด้วย `Array.filter` ที่ Browser); `db.ts:2722-2731` (`listMembers`, `limit = 500`). `members.list` ถูกใช้ซ้ำใน `NewOffering.tsx:40`, `CountingDetail.tsx:71`, `TransactionDetail.tsx:185`, `GivingInbox.tsx:168`.
- **หลักฐาน:** Source. ปัจจุบัน `members` มี 0 แถว (ไม่กระทบวันนี้).
- **ผลต่อผู้ใช้:** เมื่อสมาชิกเกิน 500 คน คนลำดับที่ 501 ขึ้นไป (เรียงตามชื่อ) ไม่ปรากฏทั้งในหน้า Members และใน Dropdown เลือกผู้ถวาย. ไม่มีข้อความเตือน. Search ไม่พบสมาชิกที่มีอยู่จริง. ข้อมูลติดต่อ (โทร, อีเมล) ของทุกคนถูกส่งมาทุกหน้าที่ใช้.
- **สาเหตุ:** API ไม่มี Search/Pagination. Cap อยู่ในค่า default ของฟังก์ชัน.
- **แนวทาง:** (ก) ทันที: แสดงข้อความเมื่อผลลัพธ์ = 500. (ข) เพิ่ม `members.search` (ILIKE + Cursor) สำหรับหน้า Members และ Combobox. คง `members.list` ไว้ให้ Flow เดิมจนย้ายครบ.
- **ความเสี่ยง Business Logic:** กลาง. การผูกผู้ถวายกับสมาชิกกระทบประวัติธุรกรรม. ต้องไม่เปลี่ยนผลของ `donorMemberId`.
- **Test:** Test กับข้อมูล 501 คน (ใช้ DB ทดสอบที่แยก Tenant `test-*` ตามที่ `setupTenant.ts` กำหนด).

### MEDIUM

#### F-06 ไม่มี Composite Index สำหรับ Query ของ Ledger

- **ไฟล์:** `drizzle/schema.ts:369-410` (offerings: มีเพียง `offerings_ref_active_uniq`), `:414-436` (expenses: ไม่มี Index), `:555+` (counting_sessions: ไม่มี), `withdrawal_requests` ไม่มี.
- **หลักฐาน (วัดจริง):** `pg_indexes` ของ Production: offerings มีแค่ `offerings_pkey` และ `offerings_ref_active_uniq`; expenses มีแค่ `expenses_pkey`. `EXPLAIN` ของ Query Ledger:
  `Limit → Sort (receiptDate DESC, id DESC) → Seq Scan on offerings (Filter: status <> 'voided' AND churchId = …)`
- **ผลต่อผู้ใช้:** ยังไม่เห็น เพราะตาราง 9 แถว (Planner เลือก Seq Scan ถูกต้องสำหรับตารางเล็ก). เมื่อข้อมูลโตขึ้น ทุกหน้า Ledger ต้อง Sort ทั้งตารางต่อ Tenant ก่อน LIMIT. Cursor Pagination ไม่ให้ประโยชน์เต็มที่ถ้าไม่มี Index ที่ตรงกับ ORDER BY.
- **สาเหตุ:** Schema ไม่มี Index ที่ตรง `WHERE churchId` + `ORDER BY date DESC, id DESC`.
- **แนวทาง:** Index `offerings (churchId, receiptDate DESC, id DESC) WHERE status <> 'voided'`; ทำนองเดียวกันกับ `expenses (churchId, expenseDate DESC, id DESC)`, `counting_sessions (churchId, serviceDate DESC)`, `withdrawal_requests (churchId, createdAt DESC)`. วัดด้วย `EXPLAIN ANALYZE` บน DB ทดสอบก่อนตัดสินใจ.
- **ความเสี่ยง Business Logic:** ไม่มี (Index ไม่เปลี่ยนผลลัพธ์). **ความเสี่ยงด้าน Deploy:** ขั้น Migration บน Vercel Production ปิดอยู่ (`SKIP_DB_MIGRATE=1`, ดู CLAUDE.md). ต้องใช้ Runbook ใน `drizzle/README.md`. ต้องขออนุมัติก่อน. สร้างด้วย `CREATE INDEX CONCURRENTLY` ในการรันมือ.
- **Test:** Test Schema/Migration. `EXPLAIN` ที่เห็น Index Scan บน DB ที่มีข้อมูลทดสอบจำนวนมาก (Branch แยก ไม่ใช่ Production).

#### F-07 Search ใช้ `ILIKE '%…%'` และยิง 4 Query ต่อการค้นหา 1 ครั้ง

- **ไฟล์:** `db.ts:788-800` (offerings: reference, notes, donorName), `:1345-1355` (expenses: description, details, payee, receiptRef). Transactions เรียก `summary` (2 Query: offerings + expenses) และ `paged` (2 Query + `listFinanceAccounts`) ต่อการค้นหา.
- **หลักฐาน:** Source.
- **ผลต่อผู้ใช้:** ยังไม่วัด. Pattern ที่ขึ้นต้นด้วย `%` ใช้ B-tree ไม่ได้. ข้อมูลมากขึ้น Search จะช้าลงเป็นเส้นตรง.
- **แนวทาง:** วัดหลังทำ F-06. ถ้าช้า ใช้ `pg_trgm` GIN Index (ต้องตรวจว่า Supabase เปิด Extension ได้ และผลต่อ Transaction Pooler). ไม่เพิ่ม Library ฝั่ง Client.
- **ความเสี่ยง Business Logic:** ต่ำ ถ้าคงความหมายของ Search เดิม (Substring, Case-insensitive).
- **Test:** Test ว่าผลค้นหาก่อน/หลังเพิ่ม Index เท่ากันทุกกรณี (รวมภาษาไทยและตัวพิมพ์ใหญ่-เล็ก).

#### F-08 ขนาดหน้า 50 แถว ไม่ใช่ 20 และผู้ใช้เปลี่ยนไม่ได้

- **ไฟล์:** `Transactions.tsx:124`, `Offerings.tsx:109` (`limit: 50`). Server รับ 1–200.
- **หลักฐาน:** Source.
- **ผลต่อผู้ใช้:** DOM มี 50 แถวต่อหน้า (Mobile: 50 รายการ Feed). ไม่ใช่ปัญหาความเร็วที่วัดได้. ไม่ตรงเป้าหมาย 20 แถวของงานนี้.
- **แนวทาง:** Default 20. ตัวเลือก 20/50/100 เก็บใน URL. ยังไม่ต้องใช้ Virtual List (50–100 แถวไม่เกินเกณฑ์).
- **ความเสี่ยง Business Logic:** ไม่มี. ยอดรวมมาจาก `summary` ไม่ขึ้นกับขนาดหน้า.
- **Test:** Query Input `limit` ตรงกับค่าที่เลือก. จำนวนแถวใน DOM ≤ ขนาดหน้า.

#### F-09 Empty State ไม่มีปุ่ม "ล้างตัวกรอง"

- **ไฟล์:** `Transactions.tsx:384-390` (ปุ่มเดียวคือ "บันทึกการถวายใหม่" เฉพาะผู้มีสิทธิ์สร้าง). ผู้ดูอย่างเดียวไม่มีปุ่มใดเลย.
- **หลักฐาน:** Source.
- **ผลต่อผู้ใช้:** ผู้ใช้ที่กรองจนไม่พบผลต้องรีเซ็ต Filter ทีละตัว.
- **แนวทาง:** ถ้ามี Filter ใช้งาน ให้แสดงปุ่ม "ล้างตัวกรอง" ที่รีเซ็ต `q`, `type`, `fund`, `period`.
- **ความเสี่ยง Business Logic:** ไม่มี. **Test:** Component test.

#### F-10 CSV Export สร้างไฟล์ทั้งหมดในหน่วยความจำและส่งใน Response เดียว

- **ไฟล์:** `db.ts:1772+` (`exportTransactionsCsvData`, `fetchAll…InBatches` ดึงครั้งละ 1000 แล้วต่อใน Array), `routers.ts:1563-1585` (`.query`, คืน `csv` เป็น String). `vercel.json` ไม่ตั้ง `maxDuration`.
- **หลักฐาน:** Source. ยังไม่ได้วัดเวลา/หน่วยความจำ.
- **ผลต่อผู้ใช้:** ที่ข้อมูลมาก Export อาจ Timeout ของ Vercel Function หรือกิน Memory. ผู้ใช้เห็นข้อความ Error ทั่วไป.
- **แนวทาง:** วัดก่อน (T-14). ถ้าจำเป็น: จำกัดแถวต่อไฟล์พร้อมข้อความ หรือ Stream ผ่าน Express Route แยกที่ตรวจสิทธิ์เท่ากัน. ห้ามเปลี่ยนคอลัมน์หรือรูปแบบ CSV ที่ผ่านการตรวจแล้ว (ดู `PHASE_6A_*` ใน `docs/`).
- **ความเสี่ยง Business Logic:** กลาง. ต้องรักษาความครบถ้วนของแถวและกฎซ่อนชื่อผู้ถวาย.
- **Test:** Golden-file test: CSV ก่อน/หลังต้องเหมือนกันทุกไบต์สำหรับชุดข้อมูลเดียวกัน.

#### F-11 List หลายหน้ามี Cap แบบเงียบและไม่มีวิธีดูรายการที่เก่ากว่า

- **ไฟล์/ค่า:** Withdrawals `db.ts:2212` (`.limit(50)` เรียงตาม `createdAt DESC`, Filter `status` ไม่ได้ใช้ใน Query); Counting `db.ts:3395` (52 รอบ); Notifications `db.ts:2844` (50); MemberDetail `offerings.list limit 500`.
- **หลักฐาน:** Source.
- **ผลต่อผู้ใช้:** คำขอถอนเงินที่ยังรออนุมัติแต่เก่ากว่า 50 รายการล่าสุดจะไม่ปรากฏในหน้า Approvals. รอบนับเงินที่เก่ากว่า 52 รอบมองไม่เห็น. ไม่มีข้อความบอกว่าถูกตัด.
- **แนวทาง:** กรองสถานะที่ต้องดำเนินการที่ SQL (ไม่ตัดรายการ Pending). แสดงข้อความ "แสดง N รายการล่าสุด" และเพิ่ม "โหลดเพิ่ม".
- **ความเสี่ยง Business Logic:** กลาง (Flow อนุมัติเงิน). ต้องไม่เปลี่ยนกฎผู้ลงนามและลำดับอนุมัติ.
- **Test:** Test กับ 51 คำขอ โดยคำขอ Pending อยู่ลำดับที่ 51.

#### F-12 ไม่มีคีย์ลัด `/` เพื่อค้นหา และ `Esc` เพื่อล้าง

- **ไฟล์:** `CommonUI.tsx:379-384` (`type="search"`). `grep "keydown"` ใน `client/src`: ไม่พบ Handler คีย์ลัด.
- **หลักฐาน:** Source + grep. (`type="search"` ให้ปุ่มล้างในบางเบราว์เซอร์ ไม่ใช่ทุกตัว.)
- **แนวทาง:** `/` โฟกัสช่องค้นหาเมื่อไม่ได้พิมพ์ในช่องกรอก. `Esc` ล้างค่า. Debounce 250ms.
- **ความเสี่ยง Business Logic:** ไม่มี. **Test:** Component test ด้วย `userEvent.keyboard`.

#### F-13 Cache/Prefetch ใช้ค่า default ทั้งโปรเจกต์

- **ไฟล์:** `main.tsx:11` (`new QueryClient()`). `staleTime` ตั้งเฉพาะบาง Query (`finance.accounts` 60s, Home 15–30s). Query ของ `paged` และ `summary` ใช้ `staleTime = 0`. ไม่มี `prefetchQuery`.
- **หลักฐาน:** Source + grep.
- **ผลต่อผู้ใช้:** กลับไปหน้าที่เคยโหลดจะเห็นข้อมูล Cache ก่อน (gcTime 5 นาที) แล้ว Refetch ทันที. ไม่มี Prefetch หน้าถัดไป. ยังไม่ได้วัดความเร็ว.
- **แนวทาง:** `staleTime` 15–30s สำหรับ Ledger. Prefetch หน้าถัดไปเมื่อ `hasMore`. ต้อง Invalidate หลัง Mutation เหมือนเดิม (มี `utils.*.invalidate()` อยู่แล้ว).
- **ความเสี่ยง Business Logic:** ต่ำ-กลาง: `staleTime` ที่ยาวเกินไปอาจแสดงยอดเก่าหลังมีการบันทึกจากอุปกรณ์อื่น. ใช้ค่าสั้น.
- **Test:** Test ว่า Mutation แล้ว List Refetch.

#### F-14 Nested Scroll ในหน้าตรวจสลิปและผู้จัดการข่าว

- **ไฟล์:** `GivingInbox.tsx:823` (`max-h-[calc(100vh-280px)] overflow-y-auto`), `Updates/components/AdminManager.tsx:325,406` (`max-h-[380px] overflow-y-auto`).
- **หลักฐาน:** Source. ยังไม่ได้ทดสอบบนอุปกรณ์จริง.
- **ผลต่อผู้ใช้:** บน Mobile มี Scroll ซ้อนกับ Page Scroll (ติดขณะเลื่อน). ส่วนของ Dialog (`max-h-[calc(100dvh-2rem)]`) ถือว่าเหมาะสม.
- **แนวทาง:** ใช้ Page Scroll บน Mobile. คง Panel Scroll บน Desktop ที่เป็น Master-Detail เท่านั้น (ต้องตัดสินใจร่วมกับ UX).
- **ความเสี่ยง Business Logic:** ไม่มี. **Test:** Visual/E2E บน Viewport 375px.

#### F-15 ไม่มีการเรียงลำดับและไม่มีตัวบอกทิศทาง

- **ไฟล์:** ทุกตาราง. `grep "aria-sort|sortable"` ใน `pages/`: ไม่พบ. ลำดับถูกกำหนดที่ SQL (`date DESC, id DESC`).
- **หลักฐาน:** Source + grep.
- **ผลต่อผู้ใช้:** เรียงตามจำนวนเงินหรือชื่อไม่ได้. ลำดับตามเวลาถูกต้องสำหรับสมุดบัญชี.
- **แนวทาง:** อย่าทำให้ทุกคอลัมน์เรียงได้. ถ้าเพิ่ม ให้ทำที่ SQL เฉพาะ `date`/`amount` พร้อม Cursor ที่รองรับ Key นั้น และ `aria-sort`. การเรียงตามยอดต้องเปลี่ยน Cursor ของ `transactions.paged` ซึ่งรวมสองตาราง. ความเสี่ยงสูงกว่าที่ดูเหมือน.
- **ความเสี่ยง Business Logic:** กลาง (Cursor ผิด = แถวหายหรือซ้ำ).
- **Test:** Property test: เดินครบทุกหน้า ผลรวม ID ต้องเท่ากับ Query ไม่แบ่งหน้า.

### LOW

| ID   | ปัญหา                                                                                       | ไฟล์ / หลักฐาน                                   | แนวทาง                                                                                                                                        |
| ---- | ------------------------------------------------------------------------------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| F-16 | Debounce 300ms (เป้าหมาย ~250ms)                                                            | `Transactions.tsx:72`                            | ปรับเป็น 250. แก้ Test `LedgerSearchDebounce.test.tsx` ให้ตรง                                                                                 |
| F-17 | Header ตาราง Desktop ไม่ Sticky (มีเฉพาะหัววันที่ใน Mobile Feed `:472`)                     | `Transactions.tsx:399`                           | `sticky top-[offset]` ใต้ App Header. ต้องวัดความสูง Header ก่อน. ระวัง `overflow-x-auto` บน Wrapper ที่ทำให้ Sticky ไม่ทำงาน                 |
| F-18 | ไม่มี Multi-select / Select All / Bulk Action                                               | ทุกตาราง (`grep indeterminate\|selectAll` ไม่พบ) | ออกแบบโดยเจตนา. **ไม่แนะนำ** Bulk Approve สลิปหรือ Bulk Void ธุรกรรม (ต้องตรวจทีละรายการ). อาจเพิ่ม "ส่งออกเฉพาะที่เลือก" ภายหลัง             |
| F-19 | ความเสี่ยง Cursor เมื่อ Timestamp ใน DB มีความละเอียดไมโครวินาที แต่ JS Date มีมิลลิวินาที  | `db.ts:809-815` (`lt(receiptDate, cursor.date)`) | **ยังไม่ยืนยัน.** ต้อง Test กับแถวที่ `receiptDate` ต่างกันระดับไมโครวินาที. ถ้าเป็นจริง แถวอาจถูกข้ามระหว่างหน้า. ห้ามเปลี่ยนจนกว่าจะมี Test |
| F-20 | ชื่อ/ผู้ถวายยาวในตาราง Desktop ไม่ตัด (Wrap เพิ่มความสูงแถว). Mobile ใช้ `truncate`         | `Transactions.tsx:430-445`                       | `max-w` + `truncate` + `title`                                                                                                                |
| F-21 | รูปแบบเงิน `฿ 1,565.50` ใช้ช่องว่างแคบ (U+202F) หลัง ฿ ต่างจากตัวอย่าง `฿1,565.50` ในงานนี้ | `format.ts:39-48`                                | เป็นการตัดสินใจที่มีเหตุผลใน Source (กันกลีฟ ฿ ทับตัวเลข). **ไม่แก้** เว้นแต่เจ้าของระบบสั่ง                                                  |

## 7. สิ่งที่ตรวจสอบไม่ได้

| รายการ                                                              | เหตุผล                                                                                                                                                 |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Chrome DevTools: CPU 4x, Fast 4G, Performance, Network, Console     | Production ต้อง LINE Login. ไม่มี Session ในสภาพแวดล้อมนี้. ข้อมูลจริงมี 9 แถวในตารางหลัก ไม่ให้ผลแทนข้อมูลจำนวนมาก. ห้ามสร้าง Mock Data บน Production |
| จำนวน DOM Nodes, Render ซ้ำ, Memory/CPU                             | ต้องใช้ Browser ที่ล็อกอินแล้วและข้อมูลจำนวนมาก                                                                                                        |
| `EXPLAIN ANALYZE` / เวลาจริงของ Query                               | ตารางเล็กเกินไป. ไม่รัน ANALYZE บน Production                                                                                                          |
| Latency ของ Search และขนาด Payload                                  | เหตุผลเดียวกัน                                                                                                                                         |
| ยกเลิก Request เก่า (AbortSignal) ทำงานจริงหรือไม่                  | ต้องดู Network Tab. จากโครงสร้าง React Query ผลลัพธ์เก่าไม่เขียนทับ Key ใหม่ (Key ต่างกันตาม Input) แต่การยกเลิก Request ยังไม่ได้ยืนยัน               |
| หน้า Expenses, Approvals, Budgets, Funds, CountingDetail แบบอ่านลึก | อ่านเฉพาะ Query/Limit (ดูหัวข้อ 1)                                                                                                                     |
| Database Advisors (Supabase)                                        | ไม่ได้รัน ไม่อยู่ในขอบเขตข้อมูลตาราง                                                                                                                   |
| Kiosk, LIFF, PromptPay, OCR                                         | ไม่ได้แตะ. ไม่มีข้อเสนอใดในรายงานนี้เปลี่ยนส่วนเหล่านี้                                                                                                |
| `pnpm check` (tsc)                                                  | ไม่ได้รัน เพราะไม่มีการแก้ Source                                                                                                                      |

## 8. สิ่งที่เปลี่ยนในสภาพแวดล้อม

- รัน `pnpm install --frozen-lockfile` (สร้าง `node_modules` ในเครื่อง Cloud Session). ไม่แก้ `package.json` หรือ Lockfile.
- ไม่มีการเขียนลง Database. มี Query อ่านอย่างเดียว 4 ครั้งไปยัง Supabase Production (นับแถว, Index, `EXPLAIN` ×1, รายการโปรเจกต์).

## 9. Re-verification (2026-12-01, before implementation)

ตรวจ Finding ทั้ง 21 ข้อกับ Source อีกครั้ง และอ่านไฟล์ที่ค้างอยู่ ผลคือ:

- F-01, F-02, F-03, F-08, F-09: **ยืนยันซ้ำ** ใน `Transactions.tsx`, `Offerings.tsx`, `Expenses.tsx` (รูปแบบเดียวกันทั้ง 3 หน้า).
- F-11: **ยืนยันเพิ่ม.** `Approvals.tsx:67-87` เรียก `withdrawals.list` แล้วกรองสถานะและนับจำนวนแท็บที่ Browser จากข้อมูล ≤50 แถว. ตัวเลขนับของแต่ละแท็บจึงนับเฉพาะ 50 รายการล่าสุด.
- `Budgets.tsx:137` กรองที่ Browser ตามปีที่เลือก (`budgets.list({ year })`). ขนาดเล็ก ไม่ต้องแก้.
- `Funds.tsx`, `BudgetDetail.tsx`, `CountingDetail.tsx`: Query เดียวต่อหน้า ไม่มีตารางแบ่งหน้า.

**Finding ใหม่จากการตรวจซ้ำ:**

- **F-22 (High, แก้แล้วใน Phase B):** `Expenses.tsx` การ์ด "หมวดที่ใช้จ่ายมากที่สุด" คำนวณจากแถวของหน้าปัจจุบัน (≤50) แต่ข้อความระบุ "ของรายจ่ายในช่วงที่เลือก". เมื่อมีรายจ่ายเกิน 1 หน้า เปอร์เซ็นต์และชื่อหมวดอาจไม่ตรงกับทั้งช่วง. แก้เฉพาะถ้อยคำเป็น "ในหน้านี้". ไม่เปลี่ยนการคำนวณ. (การคำนวณทั้งช่วงที่ DB เป็นงานแยก ต้องเพิ่ม Procedure.)
- **F-23 (Medium):** `FundDetail.tsx:72-102` ใช้ `transactions.paged` พร้อมตัวจัดการ Cursor ของตัวเอง (`cursorHistory`) ไม่ใช้ `useCursorPagination`. เป็นตารางที่ 4 ที่ใช้ Server Pagination. ต้องรับ T-02 และ T-04 ด้วย.
- **จำนวนรวมใหม่:** Critical 0, High 6, Medium 11, Low 6 = 23.

## 10. Phase C — status and privacy review (2026-12-01)

### Findings closed in Phase C

| ID               | สถานะ    | หมายเหตุ                                                                                                                              |
| ---------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| F-03 URL State   | แก้แล้ว  | Transactions, Offerings, Expenses, FundDetail, Members, Counting. **คำค้นไม่อยู่ใน URL ของ Transactions และ Offerings** (ดูหัวข้อ 11) |
| F-08 Page size   | แก้แล้ว  | Default 20. ตัวเลือก 20/50/100. Server รับสูงสุด 100                                                                                  |
| F-12 คีย์ลัด     | แก้แล้ว  | `/` และ `Esc` ใน `FilterBar` และช่องค้นหาของ Counting                                                                                 |
| F-16 Debounce    | แก้แล้ว  | 250 ms                                                                                                                                |
| F-23 FundDetail  | แก้แล้ว  | ใช้ Hook, `keepPreviousData`, ตัวแบ่งหน้า และ Error State เดียวกับ Ledger                                                             |
| F-09 Empty state | ขยายแล้ว | เพิ่ม "ล้างตัวกรอง" ใน Members และ Counting                                                                                           |

### Cursor: Client และ Server

- **Server** (`shared/ledgerPaging.ts`, ใช้ใน `routers.ts` ของ 3 Procedure `paged`): `limit` 1–100, `id` เป็นจำนวนเต็ม 1–2,147,483,647, `date` ต้องเป็นวันที่จริงช่วงปี 2000 ถึงปัจจุบัน+366 วัน, `type` ต้องเป็น `income` หรือ `expense`, คำค้นไม่เกิน 100 ตัวอักษร. ค่าผิดตอบ `BAD_REQUEST` (test: `server/ledger.paging.validation.test.ts`, 55 test).
- **Client** (`client/src/lib/ledgerUrl.ts`): ตรวจ Cursor ด้วย Schema เดียวกัน และตรวจ "Context Tag" ที่ผูกกับคำค้น, Filter, ขนาดหน้า (และกองทุนในหน้า FundDetail). Cursor ที่สร้างไว้สำหรับ Filter อื่นถูกทิ้งก่อนส่ง Query แล้ว URL ถูกแก้ให้ไม่มี `cursor`.
- **ข้อจำกัดที่ต้องรู้:** Server ไม่มีสถานะ จึงตรวจ "Context" ของ Cursor ไม่ได้. Cursor ข้าม Filter ที่ส่งตรงมาที่ API จะได้ผลแบบ Keyset ที่ถูกต้องตาม Filter ที่ส่งมา และไม่เปิดข้อมูลเกินสิทธิ์ (สิทธิ์ตรวจทุกคำขอ). การป้องกัน "ข้าม Context" จึงเป็นการป้องกันความถูกต้องของหน้าจอ ไม่ใช่มาตรการความปลอดภัย. Context Tag ไม่ใช่ลายเซ็น ใครก็สร้างได้.
- **"Expired Cursor":** Keyset Cursor ไม่หมดอายุ. แถวที่ถูก Void หลังสร้าง Cursor ไม่ทำให้ตำแหน่งผิด. การหมดอายุที่เป็นไปได้คือ Cursor เก่าที่ตกอยู่นอกช่วง `date` ที่ยอมรับ ซึ่งถูกปฏิเสธเหมือน Cursor ผิดรูป.

### Back / Forward / Refresh

- ค้นหา: แทนที่รายการประวัติ (Replace) หลังหยุดพิมพ์ 250 ms. Back ไม่เดินทีละตัวอักษร. ล้างกล่องค้นหามีผลทันที.
- Filter, ช่วงเวลา, ขนาดหน้า, หน้าถัดไป: เพิ่มรายการประวัติ (Push). Back คืนมุมมองก่อนหน้า. Forward ทำซ้ำ. ทุกการเปลี่ยน Filter, ค้นหา, ขนาดหน้า ล้าง Cursor ในขั้นเดียวกัน (test: `ledgers.urlstate.test.tsx`).
- ปุ่ม "ก่อนหน้า": เรียก Back ของ Browser เมื่อหน้านี้เปิดผ่านปุ่ม "ถัดไป". ถ้าเปิดมาจากลิงก์ที่มี Cursor จะไปหน้าแรกและไม่แสดงเลขหน้า (เพราะเลขหน้าไม่รู้).

### Privacy review ของ URL

| ประเด็น                   | หลักฐาน                                                                                                                                                                                                                                                                                        | ผล                                                                                                                                                                                                                  |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ข้อมูลใน URL              | `ledgerUrl.ts`: เขียนเฉพาะ `q`, ค่า Filter ในรายการ, `size`, `cursor`. Test ยืนยันว่า Key อื่นไม่ถูกเขียน. Cursor = วันที่ + เลขแถว + ชนิด + Tag. ไม่มีชื่อ จำนวนเงิน หรือรหัสสมาชิก                                                                                                           | **ปรับแล้ว (หัวข้อ 11):** Transactions และ Offerings ไม่เขียน `q` ลง URL. **Expenses, Members และ Counting ยังเขียน `q` ได้** (ยังไม่ได้รับคำสั่งให้เปลี่ยน)                                                        |
| Analytics                 | `grep` ใน `client/index.html`, `client/src`, `package.json` ไม่พบ GA, GTM, Umami, Plausible, PostHog, Mixpanel, Sentry, Hotjar, Clarity, LogRocket, `@vercel/analytics`, `speed-insights`. `index.html` โหลดเฉพาะ `/theme-init.js` และ `/src/main.tsx`                                         | ไม่มีตัวส่ง URL ไปบริการภายนอกใน Source                                                                                                                                                                             |
| Referrer                  | `vercel.json`: `Referrer-Policy: strict-origin-when-cross-origin`. ลิงก์ภายนอก (`target="_blank"`) ใช้ `rel="noopener noreferrer"` เกือบทุกจุด. รูปภายนอกบางจุดใช้ `referrerPolicy="no-referrer"`                                                                                              | คำขอข้ามต้นทางส่งเฉพาะ Origin ไม่ส่ง Path หรือ Query. **ไม่ได้ตรวจ** `NewExpense.tsx:635` และ `MemberFeed.tsx:370` (มี `target="_blank"` แต่ `grep` ไม่เห็น `rel` ในบรรทัดที่ตรวจ) — ค่า Policy ระดับเว็บยังคุมอยู่ |
| Server log ในแอป          | `grep` ใน `server/`: ไม่มี `morgan` และไม่มีโค้ดที่ Log `req.url`/`originalUrl`. `createExpressMiddleware` ไม่ตั้ง `onError`                                                                                                                                                                   | แอปไม่ Log URL หรือ Input ของ tRPC                                                                                                                                                                                  |
| Log ของแพลตฟอร์ม (Vercel) | **ตรวจไม่ได้จาก Source.** โดยทั่วไปแพลตฟอร์มบันทึก Path และ Query ของคำขอ. การเปิดหน้า `/transactions?q=ชื่อ` (Refresh หรือเปิดลิงก์) ทำให้คำค้นปรากฏใน Request Log ของหน้า HTML. **ก่อน Phase C ก็เป็นอยู่แล้ว** เพราะ `/api/trpc/transactions.paged?input=…` เป็น GET ที่มีคำค้นอยู่ใน Query | ความเสี่ยงใหม่คือคำค้นอยู่ในประวัติ Browser, ในลิงก์ที่แชร์ และใน Log หน้า HTML เพิ่มจากเดิม. ต้องให้เจ้าของระบบตรวจ Log Retention ของ Vercel. ไม่ได้อ่าน Log จริงเพราะอาจมีข้อมูลบุคคล                             |
| การเข้ารหัส               | Cursor เป็น Base64URL                                                                                                                                                                                                                                                                          | **ไม่ใช่มาตรการความปลอดภัย** ใครก็ถอดได้. ใช้เพื่อให้ URL สั้นและปลอดภัยต่อตัวอักษรพิเศษเท่านั้น                                                                                                                    |

คำแนะนำนี้ถูกนำไปใช้แล้วสำหรับ Transactions และ Offerings (หัวข้อ 11).

### ข้อจำกัดที่ยังเหลือหลัง Phase C

- ไม่ได้เปิดหน้าจริงใน Browser (ต้องล็อกอิน). การทดสอบใช้ jsdom กับ `window.history` จริง.
- `useUnsavedChanges.ts:76,94` เรียก `history.pushState(null, "", location.href)` ขณะฟอร์มมีการแก้ไขที่ยังไม่บันทึก. หน้า Ledger ไม่ใช้ Hook นี้ในหน้าเดียวกัน จึงไม่ชนกับตัวนับหน้า. ยังไม่ได้ทดสอบ Flow ที่ผู้ใช้เปิดฟอร์มจากหน้า Ledger แล้วกด Back.
- ไม่ได้ทำ Sorting (T-18), `staleTime`/Prefetch (T-13), Index (T-09).

## 11. Decision: search text is not kept in the URL (Transactions, Offerings)

วันที่: 2026-12-01 · สถานะ: นำไปใช้แล้วใน commit ใหม่ (ดู `git log`)

**เหตุผล:** คำค้นอาจเป็นชื่อบุคคล. หน้า Transactions และ Offerings แสดงชื่อผู้ถวาย. ชื่อใน URL จะอยู่ในประวัติ Browser, ลิงก์ที่แชร์ และ Request Log ของหน้า HTML ที่แพลตฟอร์ม.

**พฤติกรรม**

- คำค้นเป็น State ใน Hook (`spec.searchInUrl === false`). ไม่ถูกเขียนลง URL, `history.state` หรือ Cursor.
- Refresh แล้วช่องค้นหาว่าง. Filter, ช่วงเวลา, ขนาดหน้า ยังอยู่ใน URL ตามเดิม.
- URL เก่าที่มี `?q=` ถูกละเว้นและลบออกจากแถบที่อยู่ (Replace ไม่เพิ่มประวัติ). Filter อื่นใน URL เดิมคงอยู่.
- Cursor ผูกกับ "epoch" แบบสุ่มของคำค้นปัจจุบัน ไม่ได้สร้างจากข้อความ จึงไม่เปิดเผยข้อมูลของคำค้น (Hash ของข้อความอาจถูกเดาย้อนกลับได้). เมื่อคำค้นเปลี่ยน, ล้างคำค้น หรือ Refresh, Cursor เดิมถูกปฏิเสธและหน้าแรกถูกโหลด. ดังนั้น Cursor จากผลค้นหาหนึ่งไม่ถูกใช้กับอีกคำค้นหนึ่ง แม้ผ่าน Back/Forward หรือลิงก์ที่วางไว้.
- Search ที่ส่งไป Server เหมือนเดิม. API และตรรกะการค้นหาไม่เปลี่ยน.

**ยังไม่เปลี่ยน (ตามขอบเขตที่สั่ง)**

- `/api/trpc/...?input=` ยังมีคำค้นใน Query ของคำขอ GET เหมือนก่อน Phase C.
- ~~Expenses, Members, Counting ยังเก็บ `q` ใน URL.~~ เจ้าของระบบตัดสินใจ (2026-12-01, รีวิว PR #167): ใช้กติกาเดียวกันทั้ง 3 หน้า (`searchInUrl: false`). ไม่มีหน้า List ใดเก็บคำค้นใน URL แล้ว.
- ผล Refresh/Share: ลิงก์ที่แชร์จะไม่มีคำค้น. ผู้รับเห็นรายการตาม Filter เท่านั้น.

**Test:** `ledgers.urlstate.test.tsx` (Transactions และ Offerings: คำค้นไม่อยู่ใน URL/`history.state`/Cursor, Refresh ลืมคำค้นและปฏิเสธ Cursor, ไม่ใช้ Cursor ข้ามคำค้น, ละเว้นและลบ `q` เก่า) และ `ledgerUrl.test.ts` (หน่วย: ไม่เขียน `q`, Cursor ผูกกับ epoch, URL ไม่ขึ้นกับข้อความ).

## 12. T-07 — lists cut at a limit (2026-12-01)

**ทำแล้ว:** ข้อความเตือนเมื่อ list ถูกตัดที่ limit. ไม่เปลี่ยน query, limit, สิทธิ์ หรือ API.

| list                 | limit | ลำดับที่ตัด      | หน้า          |
| -------------------- | ----- | ---------------- | ------------- |
| สมาชิก               | 500   | 500 คนแรกตามชื่อ | Members       |
| รอบนับเงิน           | 52    | ล่าสุด           | Counting      |
| คำขอถอนเงิน          | 50    | ล่าสุด           | Approvals     |
| การแจ้งเตือน         | 50    | ล่าสุด           | Notifications |
| สลิป                 | 100   | ล่าสุด           | GivingInbox   |
| ประวัติถวายต่อสมาชิก | 500   | ล่าสุด           | MemberDetail  |

ค่า limit อยู่ที่ `shared/listCaps.ts` ที่เดียว. `server/db.ts` ใช้ค่าเดียวกัน (ค่าเท่าเดิม). ข้อความขึ้นเมื่อจำนวนแถว ≥ limit และใช้คำว่า "อาจมี" เพราะ list ที่มีแถวพอดี limit แยกจาก list ที่ถูกตัดไม่ได้.

**Finding ใหม่ (F-24, High เมื่อสมาชิกมีรายการถวายเกิน 500):** `MemberDetail.tsx` คำนวณ "ยอดถวายสะสม" จากรายการที่โหลดมา (≤500). ถ้ามีรายการมากกว่านั้น ยอดต่ำกว่าความจริงแต่ใช้ป้ายว่า "สะสม". แก้เฉพาะป้ายเมื่อ list ถูกตัด เป็น "ยอดจาก 500 รายการล่าสุด" พร้อมข้อความเตือน. **วิธีคำนวณไม่เปลี่ยน.** การหายอดรวมจริงต้องเพิ่ม Procedure สรุปยอดต่อสมาชิกที่ DB (ยังไม่ทำ).

**ยังไม่ทำ:** ข้อความเตือนในตัวเลือกสมาชิกของ NewOffering, CountingDetail, TransactionDetail, GivingInbox (รอการตัดสินใจ). การแก้ที่ต้นเหตุ: T-10 (Withdrawals), T-11 (Slip Inbox), T-12 (Members).

**Test:** `client/src/pages/listCaps.test.tsx` (19) และ `server/list.caps.test.ts` (4). Test หน้าล้มเหลว 7 รายการเมื่อรันกับหน้าเดิม.

## 13. T-17 — sticky header, long names, nested scroll (2026-12-01)

### Method and limits of the evidence

- Real Chromium (Playwright) opens the built client (`pnpm exec vite build`) at 375, 768, 1024, 1280 and 1440 px. Script: `scripts/verify-table-layout.cjs`. It is not a project dependency. Playwright must be installed on the machine.
- Every `/api/trpc/*` call is answered by the script with a **synthetic test fixture** (20 rows per list; one row has a name of about 110 characters). No database, no production data, no login. The fixture is in the script and labelled.
- The check measures the layout: computed `position`, header position after scrolling 600 px, row height, whether the amount column is inside its card, page overflow, computed `overflow-y`. It does not measure speed.
- Chromium only. Safari and Firefox were not run. `overflow: clip` needs Chrome 90, Firefox 81 or Safari 16. In an older browser the card corners are not clipped and the header does not stick. The table still works.
- Same script, same fixture: **before 41 passed and 26 failed. After 67 passed and 0 failed.**

### Measured before and after

| check                                                                   | before                                                     | after                                       |
| ----------------------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------- |
| Header `position` at 1280 (Transactions, Expenses)                      | `static`                                                   | `sticky`                                    |
| Header top after scrolling 600 px at 1280                               | −600 px (scrolled away)                                    | 0 px                                        |
| Transactions row with a 110-character name, height at 1280 / 1024 / 768 | 298 / 860 / 629 px                                         | 87 / 87 / 84 px                             |
| Expenses table at 1280 vs its card (long name)                          | 193 px wider than the card; amount column outside the card | fits (0 px)                                 |
| Full name in a `title`                                                  | not present                                                | present                                     |
| Phone feed (375): day heading sticks to the top                         | no (`tops: 0`)                                             | yes                                         |
| Slip list at 375: `overflow-y`                                          | `auto` (nested scroll)                                     | `visible`                                   |
| Slip list at 1280: `overflow-y`                                         | `auto`                                                     | `auto` (unchanged, beside the detail panel) |
| Page scrolls sideways at any width                                      | no                                                         | no                                          |

### What changed

- `Transactions.tsx`, `Expenses.tsx`: the card uses `overflow-clip` instead of `overflow-hidden`. `overflow-hidden` makes a scroll container, which stops `position: sticky` from working, and it also stopped the existing phone day headings from sticking. The header sticks from `xl` (1280 px). The title column uses `w-full max-w-0` with `truncate`, and the full text is in `title`. Fund name (Transactions) is cut at 12 rem.
- `GivingInbox.tsx`: the slip list has its own scroll only from `lg`.

### Decision made while measuring

The first version used `lg` (1024 px) for sticky. The browser check showed that the table is 106–159 px wider than its card at 1024 px, and `overflow-x: clip` would have hidden the right-hand columns (amount, status). The breakpoint moved to `xl`. Below it the table keeps `overflow-x: auto`.

### Findings that remain

- **F-25 (Medium, not fixed):** from 768 to 1279 px the Transactions table is wider than its card (159 px at 1024, 93 px at 768 in the fixture) and the Expenses table too (106 px and 41 px). The amount and status columns need a sideways scroll inside the card, and the header does not stick there. The fixture is synthetic, so the exact numbers will differ with real rows. A fix is a design choice (fewer columns or less padding below `xl`). It is not part of T-17.
- `AdminManager.tsx` (two lists with `max-h-[380px] overflow-y-auto`) is unchanged. It was not decided.
- Settings and Reports tables were not changed. They hold few rows.
- The check does not cover Safari or Firefox, a real login, or a table with the real number of rows.

### Tests

- `client/src/pages/tableLayout.test.tsx` (6 tests): classes that make the layout work. All 6 fail on the old pages.
- `scripts/verify-table-layout.cjs --assert`: 67 checks in the browser. Run it after a change to these tables.
