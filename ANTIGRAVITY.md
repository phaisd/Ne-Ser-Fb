# Antigravity Developer Guide: FB-service-sheets

ยินดีต้อนรับสู่โปรเจกต์ **FB-service-sheets (Faculty of Buddhism Academic & Student Services Portal — Google Sheets Edition)**

เอกสารนี้สรุปสถาปัตยกรรม โครงสร้างโฟลเดอร์ มาตรฐานความปลอดภัย และคำสั่งตรวจสอบคุณภาพ (Quality Gate) หลังการปรับโครงสร้าง (Refactor Phase 1–6) เพื่อให้นักพัฒนาและ Antigravity ทำงานต่อได้อย่างราบรื่นและปลอดภัย

---

## 1. วัตถุประสงค์ของโปรเจกต์ (Project Overview)

ระบบบริการนิสิต วิชาการ และกิจกรรมคณะพุทธศาสตร์ มจร โดยใช้ **Google Sheets API v4** เป็นฐานข้อมูลหลักร่วมกับ **Local JSON Fallback (`data/`)**:

1. **ระบบทะเบียนนิสิต & รับสมัคร (`/students`, `/admissions`):** ค้นหา กรอง เลื่อนชั้นปี จำหน่าย/เก็บประวัติ (`Students_Archive`) และรับสมัครนิสิตใหม่
2. **ระบบตารางเรียนและรายวิชา (`/courses`, `/workload`):** ตารางสอนรายสัปดาห์ ภาระงานสอน และใบแจ้งภาระงานสอนพร้อม QR Code
3. **ระบบเช็คชื่อเข้าเรียน & คะแนน (`/attendance`):** บันทึกเวลาเรียนรายคาบ, QR Check-in, ประเมินสิทธิ์เข้าสอบ และใบบันทึกคะแนน
4. **ระบบหนังสือรับรองและตรวจสอบเอกสาร (`/certificates`, `/verify`):** ยื่นคำร้อง ออกเลขที่เอกสาร อนุมัติ พิมพ์ A4/PDF และตรวจสอบความถูกต้องผ่าน QR Code
5. **ระบบโครงการ/กิจกรรม & วิปัสสนากัมมัฏฐาน (`/events`, `/events/seating`, `/admin?tab=EVENTS`):** จัดการโครงการ นำเข้าผู้เข้าร่วมแบบกลุ่ม จัดผังที่นั่ง 2D, สแกนเช็คอิน 4 ช่วงเวลา, สอบอารมณ์สติปัฏฐาน 4, ประเมินผล 2 มิติ, พิมพ์ผังที่นั่ง A4/PNG และออกวุฒิบัตรดิจิทัล
6. **ระบบผู้ดูแลและตั้งค่า (`/admin`):** จัดการบัญชีผู้ใช้ (Super Admin / Admin / Officer / Instructor / Vipassana Master), Branding, Signatories, LINE Webhook และซิงค์ Google Sheets

---

## 2. สถาปัตยกรรมระบบ (Architecture)

- **Framework:** Next.js 16.4 (App Router, Webpack build) + React 19 + TypeScript 5.6
- **Styling:** Tailwind CSS v4 + Dark Mode (`ThemeProvider`) + Lucide React Icons
- **Data Layer (`src/lib/data-store.ts` + `src/services/`):**
  - **Dual-Mode:** เชื่อมต่อ Google Sheets API v4 เมื่อกำหนดค่าใน `.env.local` และ fallback ไปยัง `data/*.json` ในโหมดทดสอบเครื่อง
  - **Google Sheets Client (`src/lib/google-sheets.ts`):** ใช้ Node.js `node:crypto` สร้าง Service Account JWT (RS256) โดยตรง
- **Security & Auth:**
  - Signed Session Cookie (`src/lib/session-manager.ts`, `src/lib/server-auth-guard.ts`) + bcrypt password hashing (`src/lib/auth-security.ts`)
  - **LINE Webhook Verification (`src/lib/line-webhook.ts`):** Fail-closed HMAC-SHA256 ตรวจ `x-line-signature` (คืน `503` หากไม่ได้ตั้ง `LINE_CHANNEL_SECRET` และ `401` หากลายเซ็นไม่ถูกต้อง)
  - ป้องกัน CSV Formula Injection (`toSafeCsvCell` ใน `src/lib/security.ts`) และตรวจสอบไฟล์อัปโหลด
- **Shared UX & Print Layer:**
  - **Toast & Confirm Dialog:** `@/lib/toast` + `@/lib/confirm` (`confirmDialog()`) ติดตั้ง `ToastContainer` และ `ConfirmDialogHost` ใน `src/components/AppShell.tsx`
  - **Shared A4 Print Styles (`src/lib/print/`):** `buildA4PrintCss()` และ `syncDynamicPrintStyle()` สำหรับพิมพ์เอกสาร A4 แนวตั้ง/แนวนอน
  - **API Helper (`src/lib/utils/api-client.ts`):** `apiFetchJson()` / `apiPostJson()`

---

## 3. แผนผังโฟลเดอร์หลัก (Directory Structure)

```text
FB-service-sheets/
├── data/                                # ฐานข้อมูล JSON/CSV สำหรับ Local Mode & Seed
├── eslint.config.mjs                    # Next.js 16 ESLint v9 Flat Config
├── src/
│   ├── app/
│   │   ├── admin/page.tsx               # Admin Console (แยก Modal stack ไปยัง AdminModalStack.tsx)
│   │   ├── attendance/page.tsx          # ระบบเช็คชื่อเข้าเรียน / สิทธิ์สอบ / คะแนน
│   │   ├── certificates/page.tsx        # ระบบคำร้องหนังสือรับรอง
│   │   ├── courses/page.tsx             # ตารางสอนและรายวิชา
│   │   ├── events/                      # กิจกรรมนิสิต & ผังที่นั่ง 2D (/events/seating)
│   │   ├── students/                    # ทะเบียนนิสิต & โปรไฟล์นิสิต
│   │   ├── verify/page.tsx              # ตรวจสอบหนังสือรับรอง/วุฒิบัตร
│   │   └── api/                         # 21 API Routes (100% มี route.test.ts)
│   │       ├── auth/handlers/           # sessionHelpers, loginHandlers, passwordResetHandlers
│   │       ├── events/handlers/         # eventAdminHandlers, vipassanaHandlers, seatingHandlers
│   │       ├── sheets-sync/handlers/    # sheetsSerializers
│   │       ├── users/handlers/          # selfUserHandlers, adminUserHandlers
│   │       └── line-webhook/route.ts    # HMAC-SHA256 verified webhook
│   ├── components/
│   │   ├── AppShell.tsx                 # Shell หลัก + ThemeProvider + ToastContainer + ConfirmDialogHost
│   │   ├── ui/ConfirmDialog.tsx         # Modal ยืนยันมาตรฐาน (default / warning / danger)
│   │   ├── admin/
│   │   │   ├── AdminModalStack.tsx      # Dynamic modal registry ของหน้า Admin
│   │   │   ├── tabs/events/             # EventCardGrid, EventOverviewDashboard, EventParticipantsTable
│   │   │   └── modals/
│   │   │       ├── vipassana/           # seat-map/, seat-map-print/, evaluation & attendance helpers
│   │   │       ├── cert-repo/           # CertTypeFormDrawer, CertTypeCsvPreviewDrawer
│   │   │       ├── cert-qr/             # qrCardCanvas, BoardCertQrSheet
│   │   │       ├── quick-access/        # QuickAccessPrintSheet, QuickAccessCoursesList
│   │   │       └── group-import/        # EventGroupDirectoryTab, EventGroupImportPreview
│   │   ├── attendance/                  # roll-call/, eligibility/, grades/
│   │   ├── certificates/                # form/ (CertExtendedProfileSection, certFormHelpers ฯลฯ)
│   │   └── events/seating/              # SeatingZoneGrid, seatingLookupHelpers
│   ├── hooks/
│   │   ├── admin/                       # useAdmin* + pure helpers (userManagement, studentPromotion, eventDashboard)
│   │   └── attendance/                  # useAttendanceWorkspace + attendanceWorkspaceCalc
│   ├── services/
│   │   ├── events/                      # eventRegistrationService, eventBatchImportService, seatingService, vipassanaService
│   │   └── instructors/                 # instructorAuthService, instructorCrudService, instructorProfileService,
│   │                                    # instructorDirectoryService, instructorProvisioningService, instructorArchiveService
│   ├── lib/
│   │   ├── print/                       # a4PrintStyles.ts (Shared A4 print CSS)
│   │   ├── confirm.ts / toast.ts        # Global UI feedback buses
│   │   ├── line-webhook.ts              # HMAC-SHA256 signature verification
│   │   └── utils/                       # formatters, csv/xlsx/pdf export, api-client, error
│   └── types/                           # Domain TypeScript interfaces (Zero `any` in core types)
└── package.json
```

---

## 4. คำสั่งพัฒนา & ตรวจสอบคุณภาพ (Commands & Quality Gate)

โปรเจกต์ตั้งค่าพอร์ตเริ่มต้นที่ `3020`:

```bash
# 1. รันโหมดพัฒนา (http://localhost:3020)
npm run dev

# 2. รันตรวจสอบครบชุดก่อน Commit / Push (TypeScript + ESLint + Vitest)
npm run check

# หรือแยกตรวจสอบทีละส่วน
npm run typecheck    # tsc --noEmit (ต้อง 0 errors)
npm run lint         # eslint src (ต้อง 0 errors)
npm test             # vitest run (89 test files / 403 tests)
npm run build        # next build --webpack (Production Build Gate)
```

> **หมายเหตุสำหรับ Windows PowerShell:** หาก ExecutionPolicy บล็อก `.ps1` ให้เรียกผ่าน `npm.cmd run ...` หรือ `node ./node_modules/...`

---

## 5. แนวทางมาตรฐานเมื่อพัฒนาต่อ (Conventions)

1. **Next.js 16 Route Exports:** ห้าม export helper ที่ไม่ใช่ HTTP handler (`GET`, `POST`, `PATCH`, `DELETE`) จากไฟล์ `src/app/api/**/route.ts` ให้แยกไปไว้ใน `handlers/` หรือ `src/lib/`
2. **UI Feedback:** ใช้ `toast.success/error/warning` จาก `@/lib/toast` และ `await confirmDialog(...)` จาก `@/lib/confirm` แทน `window.alert()` / `window.confirm()`
3. **Type Safety:** ห้ามใช้ `catch (err: any)` ให้ใช้ `catch (err: unknown)` คู่กับ `getErrorMessage(err)` จาก `@/lib/utils/error`
4. **Testability:** แยก pure logic (คำนวณ, filter, parser, serializer) ออกเป็นไฟล์ `*Helpers.ts` คู่กับ `*.test.ts` เพื่อรันด้วย Vitest ได้รวดเร็วโดยไม่ต้อง mount DOM
5. **Git Hygiene:** อย่า commit ไฟล์ข้อมูล runtime ชั่วคราวใน `data/*.json` หรือ `next-env.d.ts` ปะปนกับโค้ด
