# QA Automation Portfolio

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
