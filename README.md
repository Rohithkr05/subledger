# SubLedger — Subscription & Recurring Expense Tracker

A full-stack **MERN** (MongoDB, Express.js, React.js, Node.js) application for tracking recurring subscriptions, normalizing spend across billing cycles, setting a monthly budget target, visualizing upcoming renewals on a calendar grid, and bulk importing/exporting records via CSV.

> Built for the **Technical Assessment** using MongoDB Atlas, Express.js, React.js (Vite), Node.js, and the **Code0 (CodeZero)** VS Code extension.

![SubLedger Cashflow Journal — Dashboard Overview](docs/dashboard.png)

---

## Table of Contents

- [Project Description & Problem Statement](#project-description--problem-statement)
- [Core Features](#core-features)
- [Technologies Used & Architecture](#technologies-used--architecture)
- [API Endpoints](#api-endpoints)
- [Installation & Execution](#installation--execution)
- [Screenshots](#screenshots)
- [Testing & Verification](#testing--verification)
- [Known Limitations](#known-limitations)
- [Code0 Usage Experience](#code0-usage-experience)

---

## Project Description & Problem Statement

Recurring charges across developer tools, streaming services, cloud hosting, domains, and memberships are easy to lose track of — especially when billed across **weekly**, **monthly**, **quarterly**, and **yearly** cycles.

**SubLedger** provides a single cashflow journal that:
- Normalizes every active subscription into exact **monthly** and **yearly** equivalents using UTC-safe date calculations.
- Tracks a persistent **monthly budget cap** with live utilization warnings.
- Flags **overdue** and **upcoming renewals** in both a chronological timeline and an interactive monthly calendar grid.
- Supports fast **CSV bulk import** (with row-by-row validation reporting) and **CSV export**.

---

## Core Features

- **Full CRUD Lifecycle** — Create, view, edit, and delete subscriptions with vendor, amount, currency, billing cycle, category, next renewal date, status, auto-renew flag, payment method, URL, and notes.
- **Billing Normalization Engine** — Pure helper module converts `weekly`, `monthly`, `quarterly`, and `yearly` amounts to `monthlyEquivalent` and `yearlyEquivalent`, rounds safely to 2 decimals, clamps month-end/leap-year renewals (`Jan 31 → Feb 28/29`), and prevents timezone drift using UTC midnight math.
- **Editorial Cashflow Dashboard** — Dark sidebar workspace navigation (**Overview**, **All Entries**, **Renewals**), dark hero burn-rate strip (Monthly Burn Rate, Annual Run-Rate, Active Plans, Action Needed), horizontal ranked **Spend Allocation** bars (click any category to filter), and date-stamped **Renewal Timeline**.
- **Monthly Budget Cap** — Set or clear a target monthly budget directly inside the hero strip (persisted in MongoDB via the `Settings` model) with a live color-coded progress bar (green → amber ≥85% → red over budget).
- **Renewal Calendar Grid** — Interactive monthly grid in the **Renewals** tab showing scheduled active & paused charges by day, currency-grouped monthly totals, overdue highlights, and click-to-edit drawer opening.
- **Quick Lifecycle Actions** — One-click **Mark Renewed** (advances `nextRenewalDate` by one cycle and reactivates paused plans) and **Pause / Resume** toggles.
- **Server-Side Search, Filter & Sort** — Debounced search across name, vendor, payment method, and notes (with regex escaping), plus filters by status, category, billing cycle, due window (`7d` / `30d`), and sorting.
- **CSV Import, Export & Sample Template** — Bulk-import up to 200 rows (`POST /api/subscriptions/import`) with per-row Zod validation and a detailed **Import Summary** error modal; download a ready-to-upload sample CSV template; export filtered entries to RFC-4180-escaped CSV.
- **Validation & Centralized Error Handling** — Client-side inline validation (with server error field mapping) paired with backend Zod schemas (strict ISO calendar dates, URL protocol/credential checks, non-destructive partial updates), Mongoose constraints, ObjectId checks, `413` oversized payload handling, and consistent `{ error: { message, details } }` JSON responses.

---

## Technologies Used & Architecture

### Tech Stack

| Layer | Technology |
| --- | --- |
| Database | MongoDB Atlas (Mongoose 8 ODM, indexed schemas & virtual properties) |
| Backend | Node.js 24, Express.js 4, Zod 3, Helmet, CORS, Morgan, dotenv |
| Frontend | React 18, Vite 6, Lucide React, custom editorial CSS (`Space Grotesk`, `DM Sans`, `JetBrains Mono`) |
| Testing | Node.js built-in test runner (`node:test`, `node:assert/strict`) |
| AI Dev Tool | Code0 / CodeZero VS Code Extension (`frigga.code0`) |

### System Flow

```mermaid
flowchart LR
    UI["React 18 + Vite UI<br/>(localhost:5173)"] -->|"/api/* (Vite proxy)"| API["Express.js API<br/>(localhost:5000)"]
    API --> VAL["Zod Validators &<br/>Centralized Error Handler"]
    VAL --> CTRL["Controllers<br/>(Subscriptions & Settings)"]
    CTRL --> UTIL["Pure Billing Engine<br/>(UTC dates & normalization)"]
    CTRL --> DB[("MongoDB Atlas<br/>subledger / subledger_test")]
```

### Key Architectural Decisions

- **Separated `app.js` and `server.js`:** Allows integration tests to mount the Express app directly on an ephemeral port without side effects.
- **Pure business-logic modules:** `billing.js` and `buildSummary()` are pure, deterministic functions tested independently of MongoDB or HTTP.
- **Dual-layer validation:** Frontend provides instant feedback in the slide-over drawer; backend enforces strict Zod validation and Mongoose schema rules as the single source of truth.
- **Two MongoDB models:** `Subscription` (with virtuals + compound/text indexes) and `Settings` (singleton workspace document for the monthly budget cap).
- **Currency-safe aggregation:** Mixed currencies are never silently added together; summary and calendar totals are grouped by currency code.

### Folder Structure

```text
.
├── .gitignore
├── package.json                          # Root convenience scripts
├── example-subscriptions.csv             # Ready-to-upload sample CSV (5 rows)
├── docs/                                 # Application screenshots for README
│   ├── dashboard.png
│   ├── renewals-calendar.png
│   ├── modal-preview.png
│   └── filtered-view.png
├── server/
│   ├── .env.example
│   ├── package.json
│   ├── src/
│   │   ├── config/db.js                  # MongoDB connection & graceful disconnect
│   │   ├── models/
│   │   │   ├── Subscription.js           # Schema, indexes & virtuals
│   │   │   └── Settings.js               # Workspace monthly budget model
│   │   ├── validators/
│   │   │   ├── subscriptionValidator.js  # Strict Zod schemas (create/update/query)
│   │   │   └── settingsValidator.js      # Budget settings Zod schema
│   │   ├── utils/billing.js              # Pure normalization & UTC date helpers
│   │   ├── middleware/errorHandler.js    # Centralized error & 404 handlers
│   │   ├── controllers/
│   │   │   ├── subscriptionController.js # CRUD, import, renew & buildSummary
│   │   │   └── settingsController.js     # Budget GET/PUT handlers
│   │   ├── routes/
│   │   │   ├── subscriptionRoutes.js
│   │   │   └── settingsRoutes.js
│   │   ├── app.js                        # Configured Express app (testable)
│   │   ├── server.js                     # Entry point & graceful shutdown
│   │   └── seed.js                       # Realistic sample data seeder (--reset)
│   └── tests/
│       ├── billing.test.js               # Billing & date edge-case unit tests
│       ├── validator.test.js             # Zod & errorHandler unit tests
│       ├── summary.test.js               # Summary & mixed-currency unit tests
│       ├── csv.test.js                   # CSV formula injection & parser tests
│       ├── settings.test.js              # Strict budget settings validator tests
│       └── api.test.js                   # End-to-end Atlas integration tests
└── client/
    ├── .env.example
    ├── index.html                        # Inline SVG favicon & Google Fonts
    ├── vite.config.js                    # Proxies /api to http://localhost:5000
    └── src/
        ├── api/subscriptions.js          # Centralized fetch wrapper + ApiError
        ├── utils/format.js               # Currency, date, cost preview & CSV I/O
        ├── components/
        │   ├── Header.jsx                # Dark sidebar navigation & quick actions
        │   ├── SummaryCards.jsx          # Hero burn-rate strip & budget bar
        │   ├── CategoryBreakdown.jsx     # Ranked horizontal Spend Allocation bars
        │   ├── UpcomingRenewals.jsx      # Date-stamped Renewal Timeline
        │   ├── RenewalCalendar.jsx       # Interactive monthly calendar grid
        │   ├── FilterBar.jsx             # Search, filter & sort controls
        │   ├── SubscriptionTable.jsx     # Monospace ledger register table
        │   ├── SubscriptionModal.jsx     # Slide-over Add/Edit drawer + live preview
        │   ├── DeleteConfirmModal.jsx    # Delete confirmation dialog
        │   ├── ImportResultModal.jsx     # CSV import row-level error report
        │   └── Toast.jsx                 # Action feedback notifications
        ├── App.jsx                       # Workspace state & API orchestration
        ├── index.css                     # Editorial design system & responsive grid
        └── main.jsx
```

---

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | API and MongoDB connection health check |
| `GET` | `/api/subscriptions` | List subscriptions (`search`, `status`, `category`, `billingCycle`, `dueWithinDays`, `sortBy`, `sortOrder`, `page`, `limit`) |
| `GET` | `/api/subscriptions/summary` | Normalized totals, currency breakdowns, status counts, category share, overdue & upcoming renewals |
| `GET` | `/api/subscriptions/:id` | Fetch a single subscription by ObjectId |
| `POST` | `/api/subscriptions` | Create a new subscription |
| `POST` | `/api/subscriptions/import` | Bulk-import subscriptions (max 200 rows) with per-row Zod validation |
| `PUT` | `/api/subscriptions/:id` | Update subscription fields (non-destructive partial updates) |
| `PATCH` | `/api/subscriptions/:id/status` | Update status (`active`, `paused`, `cancelled`) |
| `POST` | `/api/subscriptions/:id/renew` | Advance `nextRenewalDate` by one cycle (and reactivate if paused) |
| `DELETE` | `/api/subscriptions/:id` | Delete a subscription |
| `GET` | `/api/settings` | Fetch workspace monthly budget settings |
| `PUT` | `/api/settings` | Update monthly budget cap and currency |

---

## Installation & Execution

### Prerequisites

- **Node.js** 18+ (verified on Node `v24.16.0`)
- **MongoDB** (free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster or local MongoDB Community Server)

### 1. Install Dependencies

```bash
npm run install:all
```

### 2. Configure Environment Variables

Copy `server/.env.example` to `server/.env` and set `MONGODB_URI`:

```bash
cp server/.env.example server/.env
```

```env
PORT=5000
NODE_ENV=development
CLIENT_ORIGIN=http://localhost:5173
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/subledger?retryWrites=true&w=majority
```

> **DNS tip for restricted networks:** If `mongodb+srv://` fails locally with `querySrv ECONNREFUSED`, resolve the SRV/TXT records via Google DNS (`8.8.8.8`) and use the equivalent multi-host `mongodb://` replica-set URI. Both `server/src/server.js` and `server/tests/api.test.js` support either URI format.

### 3. Seed Sample Data

```bash
npm run seed
# Replace existing records with fresh sample data:
npm --prefix server run seed -- --reset
```

### 4. Start Backend & Frontend

Run in two terminals:

```bash
# Terminal 1 — Express API (http://localhost:5000)
npm run dev:server

# Terminal 2 — React Vite UI (http://localhost:5173)
npm run dev:client
```

### 5. Try CSV Import

Upload [example-subscriptions.csv](example-subscriptions.csv) (or click **Download sample CSV** in the sidebar) using the **Import CSV** button to test bulk import and row-level validation.

### 6. Build for Production

```bash
npm run build
```

---

## Screenshots

<p align="center">
  <strong>Dashboard Overview &amp; Monthly Budget Strip</strong><br/>
  <img src="docs/dashboard.png" alt="SubLedger dashboard overview with hero burn-rate strip, Spend Allocation bars, Renewal Timeline, and Ledger Register" width="100%" />
</p>

| Renewal Calendar Grid &amp; Full Timeline | Add / Edit Drawer (Live Cost Preview) |
| --- | --- |
| ![SubLedger monthly renewal calendar grid showing overdue, today, active, and paused charges](docs/renewals-calendar.png) | ![SubLedger slide-over drawer displaying live monthly and yearly normalized cost preview](docs/modal-preview.png) |

<p align="center">
  <strong>Filtered View (Category: Cloud &amp; Dev)</strong><br/>
  <img src="docs/filtered-view.png" alt="SubLedger ledger register filtered to Cloud & Dev category" width="100%" />
</p>

---

## Testing & Verification

### Automated Test Suite

```bash
npm test
```

| Test File | Coverage |
| --- | --- |
| `server/tests/billing.test.js` | Cycle normalization, floating-point rounding, negative/non-finite rejection, invalid dates, month-end clamping (`Jan 31 → Feb 28/29`), leap years, repeated month-end drift, DST UTC diffs, regex escaping |
| `server/tests/validator.test.js` | Strict ISO date & calendar validation (`2026-02-31` and naive datetimes rejected), partial updates without overwriting omitted fields to defaults, URL protocol/credential checks, `413` oversized payload handling, `res.headersSent` guard |
| `server/tests/summary.test.js` | Paused/cancelled exclusion from financial totals, single UTC date snapshot consistency, overdue vs. due-today boundary, mixed-currency separation |
| `server/tests/csv.test.js` | Spreadsheet formula-injection neutralization, malformed/unterminated CSV quote rejection, strict `autoRenew` parsing, and 200-row cap enforcement |
| `server/tests/settings.test.js` | Rejects coerced non-numbers (`null`, booleans, empty strings, numeric strings), unknown keys (`.strict()`), and negative budgets |
| `server/tests/api.test.js` | Live HTTP integration lifecycle against isolated `subledger_test` DB: health check, validation `400`, CRUD, search/filter, summary normalization, invalid ObjectId `400`, status toggle, renew, `POST /import` (valid + duplicate + invalid row reporting), `GET`/`PUT /settings`, and `404` after delete |

**Verified results:**
- **Backend & integration suite:** `23/23 passed`, `0 failed`, `0 skipped` (against live MongoDB Atlas).
- **Frontend production build:** `vite build` succeeded cleanly (`dist/` built in ~2.2s, 0 dependency vulnerabilities).
- **Live browser audit (Chrome DevTools):** `0` console errors, `0` warnings, `0` DevTools issues, `38/38` network requests returned `200`/`304`.

---

## Known Limitations

- **Single-user workspace (no authentication):** Scoped to core tracking, validation, and architecture; adding JWT auth and per-user data ownership is the next natural step for multi-user deployment.
- **No live FX currency conversion:** Active subscriptions in multiple currencies are kept separated (`currencyTotals`, `upcomingByCurrency`, `hasMixedCurrencies`) rather than converted with live exchange rates.
- **No scheduled email/push notifications:** Overdue and upcoming renewals are surfaced inside the dashboard, timeline, and calendar instead of dispatched via background cron jobs.
- **No table pagination bar in UI:** The backend supports `page` and `limit`, while the frontend currently loads up to 100 entries per view; pagination controls can be added for larger datasets.
- **Repeated month-end renewal drift:** Advancing `Jan 31 → Feb 28` and renewing again produces `Mar 28` (locked by unit test); preserving the original anchor day would require storing a separate `billingDay` field.

---

## Code0 Usage Experience

The [Code0 (CodeZero) VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) (`frigga.code0` v2.3.5) was used during development across **5 documented activities** (covering code audits, security review, edge-case discovery, and feature planning):

| # | Development Activity | How Code0 Helped | What I Independently Verified | Final Outcome |
| --- | --- | --- | --- | --- |
| 1 | Billing edge-case review (`server/src/utils/billing.js`, `server/tests/billing.test.js`) | Flagged inconsistent invalid-date behavior (`daysUntil` returning `NaN` vs. `advanceRenewalDate` throwing), silent zeroing of invalid amounts, local-time parsing of timezone-less strings, and repeated month-end drift (`Jan 31 → Feb 28 → Mar 28`). | Checked each finding against all callers and tests; confirmed subscription amounts are always positive finite numbers and kept `roundCurrency` safe for display rounding. | Hardened `startOfUtcDay` to throw on invalid dates (reused by `daysUntil` and `advanceRenewalDate`), added `normalizeValidAmount` checks, and added 4 regression tests (`12/12` passing in `billing.test.js`). |
| 2 | Validation & error-handling audit (`subscriptionValidator.js`, `errorHandler.js`) | Identified permissive JS `Date` parsing, missing `413` handling for oversized JSON payloads, missing `res.headersSent` guard, partial `PUT` schema behavior, and URL credential handling. | Independently inspected `updateSubscriptionSchema` and caught an additional Zod subtlety: `.partial()` on a schema with `.default()` silently resets omitted fields back to defaults during partial updates. | Extracted `baseSubscriptionFields` without defaults for safe partial updates, enforced strict ISO calendar date validation and no-credential HTTP(S) URLs, added `413` + `headersSent` handling, and added `validator.test.js` (`4/4` passing). |
| 3 | Summary aggregation review (`subscriptionController.js`) | Verified paused/cancelled exclusion and UTC overdue boundaries, flagged per-iteration `new Date()` skew across UTC midnight, and caught unconverted mixed-currency sums (`monthlyTotal`, `yearlyTotal`, `upcomingTotalNext30`). | Confirmed active-only filtering and boundary rules; verified that combining distinct currencies (e.g., `USD` + `INR`) without FX rates would misstate totals. | Extracted pure `buildSummary(all, referenceDate)` with one UTC `now` snapshot, scoped aggregate totals to `primaryCurrency`, added `upcomingByCurrency`, updated `SummaryCards` and `UpcomingRenewals`, and added `summary.test.js` (`2/2` passing). |
| 4 | Planning live cost preview (`SubscriptionModal.jsx`) | Generated and approved a structured work-item plan (`subscription-cost-preview.md`) with a scoped task to preview monthly and yearly equivalent cost live inside the subscription form. | When running **Run all**, discovered Code0's task runner reported the repository wasn't checked out/attached (local repo had no initial commit or remote yet); reviewed the plan spec independently and reused `formatCurrency`. | Added `calculateCostPreview` in `client/src/utils/format.js`, rendered the live preview block inside the slide-over drawer (`SubscriptionModal.jsx`), styled it in `index.css`, and verified via `npm run build`. |
| 5 | CSV import/export security review (`subscriptionController.js`, `format.js`) | Spawned Code0's `security-reviewer` subagent, which flagged spreadsheet formula injection on CSV export, permissive quote parsing, silent `autoRenew` coercion, missing client file-size/parser limits, batch duplicate handling, and partial unordered insert reporting. | Audited each finding against the server's `256 KB` body limit and Zod validator; confirmed `escapeCsvCell` and `parseCsvRows` needed hardening and `insertMany` needed batch deduplication + `BulkWriteError` handling. | Added formula-injection neutralization (`'`), strict CSV quote/cell/row-limit validation, strict `autoRenew` parsing, 250 KB client file check, batch duplicate rejection, partial-insert reporting, and `csv.test.js` (`3/3` passing). |
