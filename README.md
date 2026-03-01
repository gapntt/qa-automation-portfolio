# QA Automation Portfolio

> 🇹🇭 [ภาษาไทยอยู่ด้านล่าง](#ภาษาไทย)

Full-cycle QA automation portfolio covering test planning, test execution, bug reporting, and automation scripting using Playwright.

---

## Projects

### 1. SecureApp — Web Application QA (Main Project)

A security-focused membership system with intentional bugs embedded for QA practice.

**Coverage:** 84 test cases across 4 modules + dedicated security tests

| Module | Test IDs | Cases |
|---|---|---|
| Registration | REG-001 – REG-054 | 54 cases |
| Login | LOG-001 – LOG-030 | 30 cases |
| Home | HOME-001 – HOME-010 | 10 cases |
| Profile | PROF-001 – PROF-015 | 15 cases |
| Security | SEC-001 – SEC-015 | 15 cases |

**Bugs Found: 18 bugs** (P1–P4 severity)

| Severity | Count | Examples |
|---|---|---|
| P1 Critical | 3 | XSS via innerHTML, CAPTCHA answer exposed in DOM |
| P2 High | 5 | Session never expires, Email case-sensitive login |
| P3 Medium | 6 | Attempt counter not reset, CAPTCHA not regenerated |
| P4 Low | 4 | UI/UX issues |

**Tech Stack:**
- **Test Framework:** Playwright (JavaScript)
- **Browsers:** Chromium, Firefox, WebKit, Mobile Chrome
- **Site:** Vanilla HTML/CSS/JS + localStorage

---

### 2. Excel Automation — Monthly Sales Report

Reads multiple Excel files from different branches → merges → generates summary report with charts.

- Input: 3 branch Excel files (~3,700+ rows total)
- Output: 4-sheet Excel report with bar/line/horizontal charts
- Optional: auto-send via Gmail

**Tech Stack:** Python, pandas, xlsxwriter

---

### 3. Clinic Booking System

Web-based appointment booking system for clinics/spas.

**Features:**
- Patient booking with real-time slot availability
- Admin dashboard (filter, status update, export)
- Booking ID generation + status tracking
- Export all bookings to Excel

**Tech Stack:** Python, Flask, Bootstrap 5

---

## QA Documentation

| File | Description |
|---|---|
| `docs/test-plan.csv` | Test plan with scope, objectives, schedule |
| `docs/test-cases.csv` | 84 detailed test cases with steps |
| `docs/test-results.csv` | Pass/Fail results with defect references |
| `docs/bug-report.csv` | 18 bug reports (severity, steps, expected vs actual) |
| `docs/bug-report-summary.csv` | Bug summary with Thai titles |

---

## Test Scripts

```
tests/
├── helpers.js           # Shared utilities (clearStorage, seedUser, seedSession)
├── registration.spec.js # REG-001 to REG-054
├── login.spec.js        # LOG-001 to LOG-030
├── home.spec.js         # HOME-001 to HOME-010
├── profile.spec.js      # PROF-001 to PROF-015
└── security.spec.js     # SEC-001 to SEC-015
```

---

## Run Tests

```bash
# Install
npm install

# Run all tests (headless)
npx playwright test

# Run with browser visible
npx playwright test --headed --workers=1

# Run slowly (demo mode)
SLOWMO=800 npx playwright test --headed --workers=1

# Run specific module
npx playwright test login --headed --workers=1

# View HTML report
npx playwright show-report
```

---

## Skills Demonstrated

- Test Planning & Strategy
- Test Case Design (boundary, negative, security)
- Bug Reporting with severity classification
- OWASP Top 10 security testing
- Playwright E2E automation (JavaScript)
- Python automation (Flask, pandas, Excel)
- CI/CD-ready test configuration

---

## Contact

GitHub: [gapntt](https://github.com/gapntt)

---
---

# ภาษาไทย

> 🇬🇧 [English version is above](#qa-automation-portfolio)

Portfolio งาน QA Automation ครบวงจร ตั้งแต่วางแผนการทดสอบ เขียน Test Case จนถึงเขียน Script อัตโนมัติด้วย Playwright

---

## โปรเจกต์

### 1. SecureApp — ทดสอบระบบสมัครสมาชิก (โปรเจกต์หลัก)

ระบบสมัครสมาชิกที่ออกแบบมาเพื่อฝึก QA โดยฝัง Bug ไว้จงใจ ครอบคลุมการทดสอบด้านความปลอดภัยระดับสูง

**ขอบเขตการทดสอบ:** 84 test cases ใน 4 module + Security tests

| Module | รหัส Test | จำนวน |
|---|---|---|
| Registration (สมัครสมาชิก) | REG-001 – REG-054 | 54 cases |
| Login (เข้าสู่ระบบ) | LOG-001 – LOG-030 | 30 cases |
| Home (หน้าแรก) | HOME-001 – HOME-010 | 10 cases |
| Profile (ข้อมูลส่วนตัว) | PROF-001 – PROF-015 | 15 cases |
| Security (ความปลอดภัย) | SEC-001 – SEC-015 | 15 cases |

**Bug ที่พบ: 18 bugs** (จัดระดับ P1–P4)

| ระดับความรุนแรง | จำนวน | ตัวอย่าง |
|---|---|---|
| P1 Critical | 3 | XSS ผ่าน innerHTML, คำตอบ CAPTCHA โชว์ใน DOM |
| P2 High | 5 | Session ไม่มีวันหมดอายุ, Login ตรวจ Email แบบ case-sensitive |
| P3 Medium | 6 | ตัวนับ Login ไม่รีเซ็ตหลัง Login สำเร็จ |
| P4 Low | 4 | ปัญหา UI/UX |

---

### 2. Excel Automation — รายงานยอดขายรายเดือน

อ่าน Excel หลายสาขา → รวมข้อมูล → สร้างรายงานสรุปพร้อมกราฟอัตโนมัติ

- Input: Excel 3 สาขา (~3,700+ แถว)
- Output: รายงาน Excel 4 sheet พร้อมกราฟแท่ง/เส้น/แนวนอน
- Optional: ส่งเมลอัตโนมัติผ่าน Gmail

---

### 3. ระบบจองคิวคลินิก

เว็บแอปจองคิวสำหรับคลินิก/สปา พร้อม Admin Dashboard

**ฟีเจอร์หลัก:**
- จองคิวออนไลน์ พร้อมเช็ค slot ว่างแบบ real-time
- Admin ดูรายการ กรองข้อมูล เปลี่ยนสถานะ Export Excel
- ระบบ Booking ID + ตรวจสอบสถานะ

---

## เอกสาร QA

| ไฟล์ | รายละเอียด |
|---|---|
| `docs/test-plan.csv` | Test Plan ครอบคลุม scope, วัตถุประสงค์, timeline |
| `docs/test-cases.csv` | 84 test cases พร้อม step-by-step |
| `docs/test-results.csv` | ผลการทดสอบ Pass/Fail พร้อมอ้างอิง Bug ID |
| `docs/bug-report.csv` | 18 Bug Reports ครบ severity, steps, expected vs actual |
| `docs/bug-report-summary.csv` | สรุป Bug พร้อม Title ภาษาไทย |

---

## วิธีรัน Test

```bash
# ติดตั้ง
npm install

# รันทุก test (headless)
npx playwright test

# รันพร้อมเปิด browser ให้ดู
npx playwright test --headed --workers=1

# รันแบบช้าๆ เห็นทุก action
SLOWMO=800 npx playwright test --headed --workers=1

# รัน module เดียว
npx playwright test login --headed --workers=1

# ดู HTML report
npx playwright show-report
```

---

## ทักษะที่แสดงในโปรเจกต์นี้

- วางแผนการทดสอบ (Test Planning & Strategy)
- ออกแบบ Test Case (Boundary, Negative, Security)
- เขียน Bug Report พร้อมจัดระดับความรุนแรง
- ทดสอบความปลอดภัย OWASP Top 10
- เขียน Playwright E2E automation (JavaScript)
- Python automation (Flask, pandas, Excel)
- Configuration พร้อมใช้กับ CI/CD

---

## ติดต่อ

GitHub: [gapntt](https://github.com/gapntt)
