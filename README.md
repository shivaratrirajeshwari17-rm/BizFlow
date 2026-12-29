<div align="center">

# BizFlow ERP

**Integrated Business Management Platform — ERP · CRM · Inventory · Invoicing · Payments · POS**

A full-stack, single-owner business management system built on React 19, Vite, TypeScript, Ant Design, Redux Toolkit, Node.js, Express 5, and MongoDB.

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Ant Design](https://img.shields.io/badge/Ant%20Design-6-0170FE?logo=antdesign&logoColor=white)](https://ant.design/)
[![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%208-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-blue.svg)](./LICENSE)

**[Live Demo](https://bizflow-frontend-2raq.onrender.com)** · **[GitHub Repository](https://github.com/shivaratrirajeshwari17-rm/BizFlow)** · **[Technical Docs](./doc/01-architecture.md)** · **[Report an Issue](https://github.com/shivaratrirajeshwari17-rm/BizFlow/issues)**

</div>

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Live Demo](#live-demo)
3. [Screenshots](#screenshots)
4. [Key Features](#key-features)
5. [System Architecture](#system-architecture)
6. [Technology Stack](#technology-stack)
7. [Project Folder Structure](#project-folder-structure)
8. [Installation and Setup (Windows)](#installation-and-setup-windows)
9. [Environment Variables](#environment-variables)
10. [Application Workflows](#application-workflows)
11. [API Documentation](#api-documentation)
12. [Database Design](#database-design)
13. [Security](#security)
14. [Testing](#testing)
15. [Deployment (Render)](#deployment-render)
16. [Future Improvements](#future-improvements)
17. [Contributing](#contributing)
18. [License and Attribution](#license-and-attribution)
19. [Contact and Project Information](#contact-and-project-information)

---

## Project Overview

**BizFlow ERP** is a full-stack Business Management System that brings **ERP, CRM, Inventory Management, Sales, Invoicing, Payments, and Point of Sale (POS)** into a single web application.

It is customized from the open-source [IDURAR ERP/CRM](https://github.com/idurar/idurar-erp-crm) codebase and extended with inventory tracking, stock movement ledgers, sales order management, dashboard analytics, and a complete POS workflow (register, kitchen display, floor-plan tables, cash-drawer shifts, and sales reports).

- **Why it was developed:** Small businesses and solo operators often juggle separate spreadsheets and disconnected tools for customer records, billing, stock counts, and counter sales. BizFlow unifies those workflows behind one interface and one database.
- **Problems it solves:** Duplicate document numbering, overselling unreserved inventory, disconnected POS and accounting totals, inconsistent tax/discount handling, and manual stock reconciliation.
- **Who can use it:** Solo business owners, retail shops, cafes/restaurants, and service businesses operating as a single company (`Admin` has a single `owner` role with no multi-tenant isolation).
- **Main business benefits:** Centralized customer and lead records, atomic stock reservation/deduction, automated invoice numbering, partial and full payment tracking, real-time dashboard KPIs, printable invoice/quote/payment PDFs, and integrated POS checkout that feeds directly into invoicing and inventory.

---

## Live Demo

- **Deployed Frontend:** https://bizflow-frontend-2raq.onrender.com

> Access to the live application requires an authenticated **owner account**. No public demo credentials are published in this repository. For local evaluation, follow the [Installation and Setup](#installation-and-setup-windows) section to create your own owner account via the setup wizard or CLI.

---

## Screenshots

> Add real screenshots under `doc/screenshots/` and replace the placeholders below with Markdown image links (e.g., `![Dashboard](./doc/screenshots/dashboard.png)`). No fabricated screenshots or external mockups are included here.

| Screen | Preview |
| --- | --- |
| **Login** | _Placeholder — add `doc/screenshots/login.png`_ |
| **Dashboard** | _Placeholder — add `doc/screenshots/dashboard.png`_ |
| **Customers** | _Placeholder — add `doc/screenshots/customers.png`_ |
| **Products and Inventory** | _Placeholder — add `doc/screenshots/products-inventory.png`_ |
| **Sales Orders** | _Placeholder — add `doc/screenshots/sales-orders.png`_ |
| **Invoices** | _Placeholder — add `doc/screenshots/invoices.png`_ |
| **Payments** | _Placeholder — add `doc/screenshots/payments.png`_ |
| **POS** | _Placeholder — add `doc/screenshots/pos.png`_ |

---

## Key Features

Status legend: **✅ Implemented** · **🟡 Partially Implemented** · **🗺️ Planned**

### CRM
| Feature | Status | Notes |
| --- | --- | --- |
| Customer management (`Client`) | ✅ Implemented | Create, read, update, soft delete, async search, pagination, summary |
| Lead management (`Lead`) | ✅ Implemented | Create, read, update, soft delete, search, pagination, summary |
| Customer transaction history tab | 🗺️ Planned | Dedicated per-customer invoices/quotes/payments/orders view |

### Inventory
| Feature | Status | Notes |
| --- | --- | --- |
| Product management (`Product`) | ✅ Implemented | SKU, pricing, cost, unit, tax rate, `trackStock`, `allowBackorder`, POS modifiers |
| Product categories (`ProductCategory`) | ✅ Implemented | Full CRUD and POS menu grouping |
| Stock management | ✅ Implemented | `stockQuantity`, `reservedQuantity`, computed `availableQuantity`, opening stock ledger entry |
| Stock movement tracking (`InventoryStock`) | ✅ Implemented | Immutable movement ledger (`in`, `out`, `adjustment`) with atomic stock guards in `stockService.ts` |

### Sales
| Feature | Status | Notes |
| --- | --- | --- |
| Quotations (`Quote`) | ✅ Implemented | Create, read, update, delete, list, summary |
| Quote → Invoice conversion | 🟡 Partially Implemented | Route `GET /api/quote/convert/:id` is wired, but handler currently returns `"not implemented"` |
| Sales orders (`SalesOrder`) | ✅ Implemented | Customer/product selection, totals, status lifecycle, safe atomic conversion to invoice |
| Invoice generation (`Invoice`) | ✅ Implemented | Atomic numbering, line items, tax, discount, due dates, status tracking, stock reservation/deduction |
| PDF downloads | ✅ Implemented | Pug templates printed to PDF via headless Chrome/Chromium/Edge (requires browser binary on host) |
| Email sending (Invoices/Quotes/Payments) | 🟡 Partially Implemented | Routes exist; handlers currently return an upgrade/stub notice |

### Finance
| Feature | Status | Notes |
| --- | --- | --- |
| Payment tracking (`Payment`) | ✅ Implemented | Partial and full payments, server-side numbering, atomic overpayment guard |
| Payment modes (`PaymentMode`) | ✅ Implemented | Create, edit, enable/disable, unique default protection |
| Tax management (`Taxes`) | ✅ Implemented | Create, edit, enable/disable, unique default protection |
| Outstanding & overdue balances | ✅ Implemented | Computed net of `discount` and `credit` on backend and dashboard |
| Refunds / void payment workflow | 🗺️ Planned | Not yet implemented as a dedicated workflow |

### Dashboard
| Feature | Status | Notes |
| --- | --- | --- |
| Business statistics | ✅ Implemented | Revenue (week/month/year & % change), invoice counts, customers, sales orders, quotes |
| Sales information | ✅ Implemented | 12-month revenue trend chart, top products, top customers, payment breakdown, recent activity |
| Inventory information | ✅ Implemented | Low-stock/out-of-stock alerts, cost/retail valuation, profit margin, category breakdown |

### Point of Sale (POS)
| Feature | Status | Notes |
| --- | --- | --- |
| Register and checkout | ✅ Implemented | Category menu, modifiers, tips, discounts, split payments, receipt modal, invoice & payment creation |
| Cart management | ✅ Implemented | Add/edit/remove items, hold/park orders, resume open orders, load previous order into editable cart |
| Kitchen display (KDS) | ✅ Implemented | Station-filtered tickets (`/pos/:id/kds`) with item-level prep statuses |
| Table management | ✅ Implemented | Floor-plan tables (`/pos/:id/tables`) with occupancy status and active-order delete guard |
| Cash shifts | ✅ Implemented | Open/close register shifts, `cashDrops` deduction, expected vs closing cash Z-report |
| Sales reporting | ✅ Implemented | POS analytics (`/pos/:id/reports`) by payment method, order type, and date range |
| Loyalty stamp cards (`POSLoyalty`) | 🟡 Partially Implemented | Phone lookup and stamp accrual on paid orders; reward redemption UI is planned |
| Offline sales queue | 🟡 Partially Implemented | Browser queue exists in POS; idempotency keys for retries are planned |

---

## System Architecture

BizFlow uses a decoupled SPA + REST API architecture backed by MongoDB. Most entities run through three convention-driven engines:

1. **Auto-discovery route engine** — `backend/src/models/utils/index.ts` scans `backend/src/models/appModels/*.ts` and derives routes in `backend/src/routes/appRoutes/appApi.ts`.
2. **Generic CRUD controller factory** — `backend/src/controllers/middlewaresControllers/createCRUDController/` provides standard `create`, `read`, `update`, `delete`, `list`, `listAll`, `search`, `filter`, and `summary` handlers, overridden per module when custom business logic is required.
3. **Config-driven frontend CRUD UI** — `CrudModule` and `DynamicForm` render tables, search, drawers, and forms from entity config files, while Invoice, Quote, SalesOrder, Dashboard, and POS use dedicated pages/modules.

```mermaid
flowchart LR
  User["Owner (Browser)"] --> Frontend["React 19 + Vite SPA<br/>(Ant Design · Redux Toolkit)"]
  Frontend -->|"HTTPS / JSON + Bearer JWT"| API["Express 5 API<br/>(Node.js + TypeScript)"]
  API --> Auth["Authentication & DB Gate<br/>(requireDatabase · isValidAuthToken)"]
  Auth --> Core["Controllers & Services<br/>(Core · CRUD · POS · stockService · Dashboard)"]
  Core --> DB[("MongoDB<br/>(Mongoose 8)")]
  API --> PDF["PDF Generator<br/>(Pug → Headless Chrome/Edge)"]
  API -.-> Ext["Optional Services<br/>(Resend Email · img402 / S3)"]
```

---

## Technology Stack

### Frontend (`frontend/package.json`)
| Technology | Version | Purpose |
| --- | --- | --- |
| React & React DOM | `^19.3.1` | Component-based single-page application UI |
| Vite | `^8.4.0` | Fast development server and production bundler |
| TypeScript | `^5.9.3` | Static type checking (`npm run typecheck`) |
| Ant Design | `^6.7.2` | Enterprise UI components, tables, forms, modals, layout |
| Redux Toolkit & React Redux | `^2.2.1` / `^9.1.0` | Global state management (`auth`, `crud`, `erp`, `adavancedCrud`, `settings`) |
| React Router DOM | `^6.22.0` | Client-side routing and lazy-loaded pages |
| Axios | `^1.6.2` | HTTP API client with centralized interceptors/handlers |
| Recharts | `^2.12.0` | Dashboard revenue line chart and valuation pie chart |
| Day.js & `currency.js` | `^1.11.10` / `2.0.4` | Date formatting and decimal-safe money calculations |
| Vitest | `^5.1.2` | Frontend unit testing |

### Backend (`backend/package.json`)
| Technology | Version | Purpose |
| --- | --- | --- |
| Node.js | `>=20` (`engines`: `24.12.0`) | Server runtime |
| Express | `^5.3.0` | REST API framework and middleware pipeline |
| TypeScript | `^7.0.2` | Type safety and compiled build to `dist/` |
| MongoDB & Mongoose | `^8.1.1` | Document database and ODM schemas/aggregations |
| Joi | `^17.11.0` | Request payload validation |
| JSON Web Token (`jsonwebtoken`) | `^9.0.3` | Stateless Bearer token signing and verification |
| `bcryptjs` | `^2.4.3` | Password hashing |
| `express-rate-limit` | `^7.1.5` | Rate limiting on setup, login, and password reset endpoints |
| Pug + Headless Chrome/Edge | `^3.0.2` | HTML template rendering and PDF export (`pdfController`) |
| `currency.js` & Moment | `2.0.4` / `^2.30.1` | Server-side financial math and date ranges |
| `tsx` | `^4.23.15` | TypeScript execution in development and setup scripts |
| `mongodb-memory-server` | `^10.4.3` | In-memory MongoDB for automated backend integration tests |

> **Hosting / Deployment:** Render (Frontend Static Site + Backend Web Service) and MongoDB Atlas (or self-hosted MongoDB).

---

## Project Folder Structure

```text
BizFlow/
├── backend/
│   ├── scripts/                  # Build asset copy script (copy-assets.mjs)
│   ├── src/
│   │   ├── app.ts                # Express app setup, security headers, middleware, route mounts
│   │   ├── server.ts             # Entry point: env loading, DB connect, model discovery, listen
│   │   ├── helpers.ts            # Shared calculate (currency.js) and timeRange helpers
│   │   ├── config/               # database.ts, cors.ts, trustProxy.ts
│   │   ├── controllers/
│   │   │   ├── appControllers/   # Business controllers (invoice, payment, salesOrder, quote, product,
│   │   │   │                     #   productCategory, inventoryStock, client, lead, taxes, paymentMode, pos)
│   │   │   ├── coreControllers/  # setup, adminAuth, adminController, settingController, dashboardController
│   │   │   ├── middlewaresControllers/ # Auth middleware, generic CRUD factory, user password/profile
│   │   │   └── pdfController/    # Pug → headless Chrome/Edge PDF generator
│   │   ├── handlers/             # errorHandlers.ts, downloadHandler/downloadPdf.ts
│   │   ├── middlewares/          # settings helpers, upload middlewares
│   │   ├── models/
│   │   │   ├── appModels/        # Business Mongoose schemas (16 models)
│   │   │   ├── coreModels/       # Admin, AdminPassword, Setting, Upload
│   │   │   └── utils/            # Dynamic entity/route discovery
│   │   ├── pdf/                  # Pug templates (Invoice, Quote, Payment, Offer)
│   │   ├── routes/               # coreAuth, coreApi, coreDownloadRouter, corePublicRouter, appApi
│   │   ├── services/             # stockService.ts (centralized atomic stock engine)
│   │   └── setup/                # setup.ts, reset.ts, installer.ts, defaultSettings/
│   ├── test/                     # node --test unit, setup CLI, and integration tests
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── apps/                 # BizFlowOs.tsx, ErpApp.tsx, Header, Navigation
│   │   ├── auth/                 # auth.service.ts
│   │   ├── components/           # AutoCompleteAsync, SelectAsync, CreateForm, UpdateForm, DeleteModal, DataTable
│   │   ├── config/               # serverApiConfig.ts
│   │   ├── context/              # appContext, crud, erp, profileContext
│   │   ├── forms/                # DynamicForm, SalesOrderForm, PaymentForm, LoginForm, etc.
│   │   ├── hooks/                # useDebounce, useFetch, useOnFetch, useMail, useTimeoutFn
│   │   ├── locale/               # Localization wrapper and translations
│   │   ├── modules/              # CrudModule, ErpPanelModule, InvoiceModule, QuoteModule, PaymentModule,
│   │   │                         #   ProfileModule, SettingModule
│   │   ├── pages/                # Dashboard, Customer, Lead, Product, ProductCategory, InventoryStock,
│   │   │                         #   SalesOrder, Quote, Invoice, Payment, PaymentMode, Taxes,
│   │   │                         #   POS, POSShell, POSKDS, POSTables, POSReports, Settings, Profile, Setup, Login
│   │   ├── redux/                # store.ts, rootReducer.ts, auth/crud/erp/adavancedCrud/settings slices
│   │   ├── request/              # Axios client (request.ts), successHandler.ts, errorHandler.ts
│   │   ├── router/               # AppRouter.tsx, AuthRouter.tsx, routes.tsx
│   │   ├── settings/             # useMoney.tsx, useDate.ts
│   │   └── utils/                # calculate.ts, currencyList.ts, statusTagColor.ts, etc.
│   ├── test/                     # Vitest unit tests
│   ├── vite.config.ts            # Dev server on port 3000 with /api proxy to :8888
│   └── package.json
├── doc/                          # In-depth developer & operator guides (00–14)
├── CONTRIBUTING.md
├── INSTALLATION-INSTRUCTIONS.md
├── LICENSE                       # GNU AGPL v3.0
├── SECURITY.md
└── README.md
```

---

## Installation and Setup (Windows)

All commands below were verified against `backend/package.json` and `frontend/package.json` for **Windows PowerShell**.

### Prerequisites
- **Node.js 20+** (backend `engines` targets Node 24; `server.ts` enforces `>= 20`)
- **npm**
- **MongoDB** (local MongoDB Community Server or a MongoDB Atlas cluster)
- **Google Chrome, Chromium, or Microsoft Edge** (required only for server-side PDF generation)

### 1. Clone the repository
```powershell
git clone https://github.com/shivaratrirajeshwari17-rm/BizFlow.git
cd BizFlow
```

### 2. Install backend dependencies
```powershell
cd backend
npm install
```

### 3. Install frontend dependencies
```powershell
cd ..\frontend
npm install
```

### 4. Configure environment variables
Create `backend/.env` and `frontend/.env` using the safe placeholders listed in [Environment Variables](#environment-variables). Never commit real credentials or secrets.

### 5. Start MongoDB
- **Local MongoDB (Windows Service):**
  ```powershell
  net start MongoDB
  ```
- **MongoDB Atlas:** Ensure your cluster is running, network access allows your IP, and `DATABASE` in `backend/.env` uses your `mongodb+srv://` URI.

### 6. Run first-time database setup (choose one)
- **Option A — CLI setup** (creates the owner account and default settings):
  ```powershell
  cd ..\backend
  npm run setup
  ```
  *(Honours optional `SETUP_ADMIN_EMAIL` and `SETUP_ADMIN_PASSWORD` environment variables.)*
- **Option B — Web setup wizard:** Start both servers below and open `http://localhost:3000`. When the database is empty and connected, BizFlow redirects automatically to `/setup`.

### 7. Start the backend server
```powershell
cd backend
npm run dev
```
Runs `tsx watch src/server.ts --exclude public/` on `http://localhost:8888` (default `PORT`).

For a compiled production start locally:
```powershell
cd backend
npm run build
node dist/server.js
```

### 8. Start the frontend server
Open a second PowerShell window:
```powershell
cd frontend
npm run dev
```
Runs Vite on `http://localhost:3000` and proxies `/api` requests to `http://localhost:8888`.

---

## Environment Variables

> **Security notice:** Never commit real secrets. All values below are **safe placeholders**.

### Backend (`backend/.env`)
| Variable | Required | Example / Placeholder | Purpose |
| --- | --- | --- | --- |
| `DATABASE` | **Yes** | `mongodb://127.0.0.1:27017/bizflow` | MongoDB connection string (env-only; never stored in DB) |
| `JWT_SECRET` | **Yes** | `replace-with-a-long-random-secret` | Secret key for signing/verifying HS256 JWT tokens |
| `PORT` | No | `8888` | HTTP port for Express server (defaults to `8888`) |
| `CORS_ORIGINS` | Recommended (Prod) | `https://bizflow-frontend-2raq.onrender.com` | Comma-separated allowed browser origins (`ALLOWED_ORIGINS` also accepted) |
| `TRUST_PROXY` | Recommended (Prod) | `1` | Express `trust proxy` setting (use `1` behind Render's proxy) |
| `SETUP_ADMIN_EMAIL` | Optional | `owner@example.com` | Initial owner email for `npm run setup` |
| `SETUP_ADMIN_PASSWORD` | Optional | `ReplaceWithStrongPass1` | Initial owner password for `npm run setup` |
| `PUBLIC_SERVER_FILE` | Optional | `https://your-backend.onrender.com` | Base URL prepended to legacy relative `company_logo` paths in PDFs |
| `CHROME_BIN` | Optional | `/usr/bin/chromium` | Custom Chrome/Chromium binary path (`PUPPETEER_EXECUTABLE_PATH` / `GOOGLE_CHROME_BIN` also checked) |
| `RESEND_API` | Optional | `re_your_api_key` | Resend API key for password reset emails |
| `DEMO` | Optional | `false` | When `true`, blocks password changes on demo accounts |
| `REGION`, `DO_SPACES_*` | Optional | — | DigitalOcean Spaces S3 upload middleware (if enabled) |
| `OPENAI_API_KEY` | Optional | — | Reserved env variable (not actively used by core routes) |

### Frontend (`frontend/.env`)
| Variable | Required | Example / Placeholder | Purpose |
| --- | --- | --- | --- |
| `VITE_BACKEND_SERVER` | Production / Remote Dev | `https://your-backend.onrender.com` | Base URL of the deployed Express backend |
| `VITE_DEV_REMOTE` | Optional | `remote` | Set to `remote` with `npm run dev:remote` to target `VITE_BACKEND_SERVER` in dev |
| `VITE_FILE_BASE_URL` | Optional | `https://your-backend.onrender.com` | Optional base URL for uploaded assets |

---

## Application Workflows

### 1. Customer → Sales Order → Invoice → Payment
```mermaid
flowchart LR
  C[Customer] --> SO["Sales Order<br/>(draft/pending reserves stock)"]
  SO -->|"Convert (atomic lock)"| INV["Invoice<br/>(confirms reservation → deducts stock)"]
  INV --> PAY["Payment<br/>(atomic credit & balance update)"]
  PAY --> PDF["Receipt / Invoice PDF"]
```
- A **Customer** (`Client`) is selected via `AutoCompleteAsync` (debounced search with live refresh on open).
- Creating a `draft`/`pending` **Sales Order** reserves stock (`reservedQuantity`).
- Converting the Sales Order atomically locks it against duplicate conversions, confirms stock reservations into deductions, creates an **Invoice** with an atomic `last_invoice_number`, and links `convertedInvoice`.
- Recording a **Payment** validates payable invoice status, atomically checks `credit + amount <= total - discount`, generates `last_payment_number`, updates `Invoice.credit`, and transitions `paymentStatus` between `unpaid`, `partially`, and `paid`.

### 2. Product → Inventory → Sales → Stock Update
```mermaid
flowchart LR
  P["Product<br/>(trackStock: true)"] -->|"Opening stock"| LEDGER["InventoryStock Ledger<br/>(in / out / adjustment)"]
  LEDGER -->|"Atomic $expr guards"| STOCK["stockQuantity & reservedQuantity"]
  INV["Invoice / POS Sale"] -->|"stockService.deductStock"| LEDGER
  CANCEL["Cancel / Delete Invoice"] -->|"releaseStock / restoreStock"| LEDGER
```
- All stock mutations flow through `backend/src/services/stockService.ts`.
- `availableQuantity = stockQuantity - reservedQuantity`.
- Creating a `Product` with `trackStock: true` and `stockQuantity > 0` logs an opening `'in'` ledger entry. Direct `stockQuantity`/`reservedQuantity` updates via `PATCH /api/product/update/:id` are stripped so the ledger remains authoritative.
- Confirmed invoices and POS sales atomically deduct stock; `cancelled`/`refunded` invoices release/restore stock once and never re-deduct.

### 3. Quote → Sales Order → Invoice
```mermaid
flowchart LR
  Q[Quote] -.->|"Direct convert stub<br/>(not yet implemented)"| INV[Invoice]
  Q -.->|"Manual workflow"| SO[Sales Order]
  SO -->|"Implemented atomic convert"| INV
```
- Quotes capture pre-sale pricing and status lifecycle (`draft`, `pending`, `sent`, `accepted`, `declined`, `expired`).
- **Note:** Direct `GET /api/quote/convert/:id` is mounted but currently returns a stub message (`"Convert to Invoice not implemented"`). Today, automated conversion to an invoice is implemented from **Sales Order → Invoice**.

---

## API Documentation

All business API endpoints live under `/api` and return a consistent envelope: `{ success: boolean, result: ..., message: string }` (plus `pagination` on list endpoints).

- **Authentication:** Protected endpoints require `Authorization: Bearer <token>`.
- **Database gate:** Routes gated by `requireDatabase` return HTTP `503` when MongoDB is disconnected.

### Core & Auth Endpoints (`coreAuth.ts` & `coreApi.ts`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/setup/status` | Public | Check DB configuration, connection, and install status |
| `POST` | `/api/setup` | Public (rate-limited) | First-time owner & default settings installation |
| `POST` | `/api/login` | Public (rate-limited) | Authenticate owner and issue JWT |
| `POST` | `/api/logout` | Bearer JWT | Revoke current session token |
| `POST` | `/api/forgetpassword` | Public (rate-limited) | Request password reset token |
| `POST` | `/api/resetpassword` | Public (rate-limited) | Reset password and revoke old sessions |
| `GET` | `/api/admin/read/:id` | Bearer JWT | Read authenticated owner account |
| `PATCH` | `/api/admin/profile/update` | Bearer JWT | Update profile & avatar (`photo` multipart field) |
| `PATCH` | `/api/admin/profile/password` | Bearer JWT | Change password and revoke all sessions |
| `GET` | `/api/setting/listAll` | Bearer JWT | List public settings |
| `PATCH` | `/api/setting/updateManySetting` | Bearer JWT | Batch update public settings |
| `PATCH` | `/api/setting/upload/:settingKey` | Bearer JWT | Upload logo/image (`settingValue` multipart field) |
| `GET` | `/api/dashboard/overview` | Bearer JWT | KPI overview (revenue, invoices, AR, overdue, stock, quotes, orders) |
| `GET` | `/api/dashboard/revenue-chart` | Bearer JWT | 12-month net revenue series |
| `GET` | `/api/dashboard/top-products` | Bearer JWT | Top-selling products with computed `availableQuantity` |
| `GET` | `/api/dashboard/low-stock` | Bearer JWT | Out-of-stock, critical, and warning stock alerts |
| `GET` | `/api/dashboard/inventory-valuation` | Bearer JWT | Cost/retail valuation, profit, margin, category breakdown |
| `GET` | `/api/dashboard/payment-breakdown` | Bearer JWT | Collected payments grouped by `PaymentMode` |
| `GET` | `/api/dashboard/top-customers` | Bearer JWT | Customer revenue leaderboard (excludes guest sales) |

### Generic Entity CRUD Endpoints (`appApi.ts`)
Available for `client`, `lead`, `product`, `productcategory`, `inventorystock`, `quote`, `salesorder`, `invoice`, `payment`, `taxes`, `paymentmode`, and `pos`:
- `POST /api/:entity/create` · `GET /api/:entity/read/:id` · `PATCH /api/:entity/update/:id` · `DELETE /api/:entity/delete/:id`
- `GET /api/:entity/search` · `GET /api/:entity/list` · `GET /api/:entity/listAll` · `GET /api/:entity/filter` · `GET /api/:entity/summary`
- *(Note: `inventorystock` returns `403` on `update`/`delete` to keep the ledger immutable. Raw CRUD routes for internal POS models `posorder`, `postable`, `posshift`, and `posloyalty` are disabled.)*

### Custom Entity & PDF Endpoints
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/salesorder/convert/:id` | Bearer JWT | Atomically convert a Sales Order to an Invoice |
| `POST` | `/api/pos/:id/process-sale` | Bearer JWT | Settle cart/order into Invoice + Payment + stock deduction |
| `GET` | `/api/pos/:id/menu` | Bearer JWT | Categories, products (incl. uncategorized), tables, active shift |
| `GET/POST` | `/api/pos/:id/orders` | Bearer JWT | List orders / hold a new order |
| `POST` | `/api/pos/:id/orders/kitchen` | Bearer JWT | Send order to Kitchen Display System |
| `POST` | `/api/pos/:id/orders/:orderId/cancel` | Bearer JWT | Cancel an open/held/preparing order (blocks completed) |
| `GET/POST` | `/api/pos/:id/tables` | Bearer JWT | List / create floor-plan tables |
| `GET` | `/api/pos/:id/kds` | Bearer JWT | Active kitchen display orders |
| `POST` | `/api/pos/:id/shifts/open` | Bearer JWT | Open a cash-drawer shift |
| `POST` | `/api/pos/:id/shifts/:shiftId/close` | Bearer JWT | Atomically close shift and compute Z-report |
| `GET` | `/api/pos/:id/shift-report` | Bearer JWT | Live figures for current open shift |
| `GET` | `/api/pos/:id/customer-lookup` | Bearer JWT | Lookup loyalty card & client by phone/name |
| `GET` | `/api/pos/:id/analytics` | Bearer JWT | POS sales analytics |
| `GET` | `/download/:directory/:file` | Allowlisted | Generate & download PDF (`invoice`, `quote`, `payment`, `offer`) |

For the full reference, see [doc/03-backend-api-reference.md](./doc/03-backend-api-reference.md).

---

## Database Design

Core collections (`backend/src/models/coreModels/`): `Admin`, `AdminPassword`, `Setting`, `Upload`.

Business collections (`backend/src/models/appModels/`): `Client`, `Lead`, `ProductCategory`, `Product`, `InventoryStock`, `Quote`, `SalesOrder`, `Invoice`, `Payment`, `PaymentMode`, `Taxes`, `POS`, `POSOrder`, `POSTable`, `POSShift`, `POSLoyalty`.

```mermaid
erDiagram
  ADMIN ||--|| ADMIN_PASSWORD : has
  CLIENT ||--o{ QUOTE : receives
  CLIENT ||--o{ SALES_ORDER : places
  CLIENT ||--o{ INVOICE : billed
  CLIENT ||--o{ PAYMENT : pays
  SALES_ORDER o|--|| INVOICE : converts_to
  INVOICE ||--o{ PAYMENT : settled_by
  PAYMENT_MODE ||--o{ PAYMENT : method
  PRODUCT_CATEGORY ||--o{ PRODUCT : groups
  PRODUCT ||--o{ INVENTORY_STOCK : logs
  POS ||--o{ POS_ORDER : records
  POS ||--o{ POS_TABLE : manages
  POS ||--o{ POS_SHIFT : tracks
  POS ||--o{ POS_LOYALTY : holds
  POS_ORDER o|--o| INVOICE : creates
  POS_TABLE o|--o{ POS_ORDER : seats
  POS_SHIFT o|--o{ POS_ORDER : includes
```

### Canonical Invoice Pricing Contract
- `Invoice.total` stores the **gross total** (`subTotal + taxTotal`, plus `serviceCharge + tip` for POS invoices).
- `Invoice.discount` stores the discount amount separately.
- **Net payable** = `max(0, total - discount)`.
- **Balance due** = `max(0, total - discount - credit)`.

For complete schema details, see [doc/06-data-model-and-settings.md](./doc/06-data-model-and-settings.md).

---

## Security

Implemented controls verified in the codebase:
- **Authentication & Sessions:** HS256 JWT verified strictly via `Bearer ` header, checked against `AdminPassword.loggedSessions` and `sessionVersion`, and blocked when `user.enabled === false`. Logging out or changing passwords revokes existing sessions.
- **Password Storage:** Salted `bcryptjs` hashes stored in a separate `AdminPassword` collection.
- **Rate Limiting:** `express-rate-limit` on `/api/setup`, `/api/login`, `/api/forgetpassword`, and `/api/resetpassword`.
- **Input & Query Hardening:** Joi validation on invoices, quotes, sales orders, setup, and auth; ObjectId checks returning `400` instead of `500`; regex escaping in search/POS lookup; operator-object rejection and `removed`/`isPrivate` filter protection in CRUD/settings queries.
- **Headers, CORS & Error Handling:** `x-powered-by` disabled; `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`; configurable `CORS_ORIGINS` allowlist; production error handler suppresses stack traces and raw error objects.
- **PDF & File Hardening:** Allowlisted PDF models (`invoice`, `quote`, `payment`, `offer`), `http(s)`-only `company_logo` check inside headless Chrome, temp `.html` files blocked from `/public`, and HTML escaping in POS thermal receipt printing.
- **Environment-Only Database URI:** `DATABASE` is read strictly from environment variables and never accepted through the setup wizard or stored in MongoDB.

> **Important repository hygiene note:** Always ensure `.env` files are untracked (`git rm --cached`) and never committed with real credentials. If secrets were ever pushed, rotate them immediately. See [SECURITY.md](./SECURITY.md) and [doc/07-authentication-and-security.md](./doc/07-authentication-and-security.md) for hardening details.

---

## Testing

All commands below are verified directly against `backend/package.json` and `frontend/package.json`.

### Backend (`backend/`)
```powershell
npm run typecheck   # TypeScript type check (tsc --noEmit)
npm run build       # Compile dist/ and copy assets
npm test            # Node test runner: unit, setup CLI, security & integration tests (mongodb-memory-server)
```

Test suites inside `backend/test/`:
- Core & auth: `admin-authorization`, `auth-session`, `cors`, `crud-update`, `formatters`, `helpers`, `model-registry`, `reset-password`, `route-table`, `trust-proxy`, `setup/*`
- Business integrity & security: `phase1-integrity.test.mjs`, `phase2-modules.test.mjs`, `phase3-dashboard.test.mjs`, `phase5-security.test.mjs`

### Frontend (`frontend/`)
```powershell
npm run typecheck   # TypeScript type check (tsc --noEmit)
npm run build       # Production Vite build
npm run lint        # ESLint check
npm test            # Vitest unit tests (vitest run)
```

Test suites inside `frontend/test/`:
- `calculate.test.ts`, `currencyList.test.ts`, `erpReducer.test.ts`, `serverApiConfig.test.ts`, `settingsReducer.test.ts`, `statusTagColor.test.ts`

---

## Deployment (Render)

### Backend Web Service (`backend/`)
- **Root Directory:** `backend`
- **Build Command:** `npm install && npm run build`
- **Start Command:** `node dist/server.js` *(or `npm start`)*
- **Required Environment Variables:** `DATABASE`, `JWT_SECRET`, `CORS_ORIGINS=https://bizflow-frontend-2raq.onrender.com`, `TRUST_PROXY=1`
- **Optional:** `PUBLIC_SERVER_FILE`, `CHROME_BIN`, `RESEND_API`

### Frontend Static Site (`frontend/`)
- **Root Directory:** `frontend`
- **Build Command:** `npm install && npm run build`
- **Publish Directory:** `dist`
- **Required Environment Variables:** `VITE_BACKEND_SERVER=https://<your-backend-service>.onrender.com`
- **SPA Rewrite Rule:** Route `/*` → `/index.html` (`200`) so nested routes like `/invoice/read/:id` and `/pos/:id` work on reload.

### Production Considerations
- **PDF generation on Render:** Standard Node runtimes do not bundle Chromium; install Chromium (e.g., via Docker/custom build) and set `CHROME_BIN` if server-side PDF printing is required.
- **Ephemeral filesystem:** Local uploads/generated PDFs on Render disk are cleared on restarts/redeploys. Use external storage (e.g., S3/Spaces) for persistent assets.
- **Reverse proxy:** Keep `TRUST_PROXY=1` so rate limiters key on real client IPs behind Render's proxy.

For more details, see [doc/11-deployment-operations.md](./doc/11-deployment-operations.md).

---

## Future Improvements

Planned enhancements separate from current functionality:
- Implement **Quote → Invoice** automated conversion (`quoteController.convert`).
- Add **Payment refund / void** workflow with linked invoice balance reversal.
- Add **Customer transaction history** view (invoices, quotes, payments, sales orders).
- Move PDF downloads to authenticated `fetch` + Blob so `/download` can enforce Bearer JWT authentication directly.
- Add client-generated **idempotency keys** to the POS offline sync queue and payment submissions.
- Add **POS loyalty reward redemption** UI and cash-drop recording UI.
- Add MongoDB unique/partial indexes (`Admin.email`, `Setting.settingKey`, `Product.sku`, `{ number, year }` on documents, open `POSShift` per POS).
- Add backend `typecheck`, `build`, and `test` steps to `.github/workflows/ci.yml`.
- Replace legacy upstream branding references and complete Ant Design 6 prop cleanup (`Tag variant`, `Drawer size`, `Input` prefixes).

---

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](./CONTRIBUTING.md) and [CODE-OF-CONDUCT.md](./CODE-OF-CONDUCT.md) before submitting a pull request.

1. Fork the repository and create a feature/fix branch (`feat/short-name` or `fix/short-name`).
2. Keep changes focused and follow existing TypeScript and project conventions.
3. Run `npm run typecheck`, `npm run build`, and `npm test` in both `backend/` and `frontend/`.
4. Open a pull request with a clear description of the change and test results.

---

## License and Attribution

**BizFlow ERP** is a customized project based on the open-source **[IDURAR ERP/CRM](https://github.com/idurar/idurar-erp-crm)** codebase.

- Original project: **IDURAR** (https://www.idurarapp.com/)
- License: **GNU Affero General Public License v3.0 (AGPL-3.0)** — see the full text in [LICENSE](./LICENSE).
- All original copyright notices and AGPL-3.0 licensing terms are preserved. Any redistribution or network-hosted derivative work must comply with the AGPL-3.0 license.

---

## Contact and Project Information

- **Project Name:** BizFlow ERP
- **Repository:** https://github.com/shivaratrirajeshwari17-rm/BizFlow
- **Live Application:** https://bizflow-frontend-2raq.onrender.com
- **Issues & Feedback:** https://github.com/shivaratrirajeshwari17-rm/BizFlow/issues
- **Further Documentation:** [doc/00-first-time-setup.md](./doc/00-first-time-setup.md) · [doc/01-architecture.md](./doc/01-architecture.md) · [doc/12-troubleshooting-and-known-gaps.md](./doc/12-troubleshooting-and-known-gaps.md) · [doc/13-inventory-management.md](./doc/13-inventory-management.md) · [doc/14-point-of-sale.md](./doc/14-point-of-sale.md)
