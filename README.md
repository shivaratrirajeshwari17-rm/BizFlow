<div align="center">

# BizFlow

**Business Management ERP & CRM System**

An integrated business management platform designed to simplify customer relationships, sales operations, quotations, invoicing, inventory tracking, point-of-sale checkout, and payment tracking.

[![React](https://img.shields.io/badge/React-19.3-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5%20%2F%207-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8.4-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Ant Design](https://img.shields.io/badge/Ant%20Design-6.7-0170FE?logo=antdesign&logoColor=white)](https://ant.design/)
[![Redux Toolkit](https://img.shields.io/badge/Redux%20Toolkit-2.2-764ABC?logo=redux&logoColor=white)](https://redux-toolkit.js.org/)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-5.3-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%208-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-blue.svg)](./LICENSE)

**[Live Demo](https://biz-flow-xi-seven.vercel.app/)** · **[Backend API](https://bizflow-backend-8bfy.onrender.com)** · **[GitHub Repository](https://github.com/shivaratrirajeshwari17-rm/BizFlow)** · **[Technical Docs](./doc/01-architecture.md)**

*Frontend hosted on **Vercel** · Backend hosted on **Render** · Database hosted on **MongoDB Atlas***

</div>

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Live Application Links](#live-application-links)
3. [Key Features](#key-features)
4. [Technology Stack](#technology-stack)
5. [System Architecture](#system-architecture)
6. [Project Directory Structure](#project-directory-structure)
7. [Database Design](#database-design)
8. [Application Workflow](#application-workflow)
9. [Screenshots and Application Preview](#screenshots-and-application-preview)
10. [API Documentation](#api-documentation)
11. [Installation and Local Development](#installation-and-local-development)
12. [Environment Variables](#environment-variables)
13. [Deployment Architecture](#deployment-architecture)
14. [Security Implementation](#security-implementation)
15. [Error Handling and Validation](#error-handling-and-validation)
16. [Testing and Verification](#testing-and-verification)
17. [Future Enhancements](#future-enhancements)
18. [Learning Outcomes](#learning-outcomes)
19. [Author Information](#author-information)
20. [License and Attribution](#license-and-attribution)

---

## Project Overview

**BizFlow** is a full-stack **ERP & CRM web application** built with the MERN stack and TypeScript. It unifies core business operations—customer and lead management, product catalog and inventory tracking, quotations, sales orders, invoicing, payment recording, tax and payment-mode configuration, analytics dashboards, PDF export, and a Point of Sale (POS) module—inside a single platform backed by MongoDB.

- **Why it was developed:** Small and growing businesses frequently rely on disconnected spreadsheets and separate tools for customer tracking, stock levels, billing, and counter sales. BizFlow consolidates those workflows into one consistent system with a shared database and server-validated financial logic.
- **Problems it solves:**
  - Eliminates manual invoice/payment numbering collisions via atomic MongoDB counters.
  - Prevents overselling and negative available stock using atomic `$expr` check-and-update operations.
  - Keeps invoice totals, discounts, credits, and outstanding balances synchronized across ERP, POS, and Dashboard views.
  - Separates accounting invoices from parked/kitchen POS orders while settling completed POS sales into proper invoice and payment records.
- **Target users:** Solo business owners, retail stores, service businesses, and small cafes/restaurants running a single company instance (`Admin` currently models a single `owner` role with no multi-tenant isolation).
- **Engineering value:** Customized and hardened from the open-source [IDURAR ERP/CRM](https://github.com/idurar/idurar-erp-crm) foundation, adding inventory movement ledgers, sales order conversion, POS operations, real-time analytics aggregations, security hardening, and automated integration tests.

---

## Live Application Links

| Service | Platform | URL | Verification Status |
| --- | --- | --- | --- |
| **Frontend Application** | Vercel | https://biz-flow-xi-seven.vercel.app/ | Root `/` returns HTTP `200` (see SPA rewrite note below) |
| **Backend API** | Render | https://bizflow-backend-8bfy.onrender.com | Online — status endpoint returns HTTP `200` |
| **Status Endpoint** | Render | `GET /api/setup/status` | Verified HTTP `200` (`installed: true`, `configured: true`, `connected: true`, `app: BizFlow 4.1.0`) |
| **Database** | MongoDB Atlas | *(Private — connection string kept strictly in env vars)* | Verified connected via `/api/setup/status` |
| **Source Code** | GitHub | https://github.com/shivaratrirajeshwari17-rm/BizFlow | Public repository |

### How Frontend and Backend Communicate in Production
- The frontend reads `VITE_BACKEND_SERVER` in [`frontend/src/config/serverApiConfig.ts`](./frontend/src/config/serverApiConfig.ts) to build:
  - `API_BASE_URL` = `<VITE_BACKEND_SERVER>/api/`
  - `DOWNLOAD_BASE_URL` = `<VITE_BACKEND_SERVER>/download/`
- The Render backend enforces `CORS_ORIGINS` and was verified returning `access-control-allow-origin: https://biz-flow-xi-seven.vercel.app` and `access-control-allow-credentials: true`.
- Accessing authenticated views requires valid **owner account** credentials. No public demo credentials are stored in this repository.

> **Known Vercel routing note:** Direct navigation or browser refresh on client-side paths (such as `/login` or `/dashboard`) currently returns HTTP `404` on Vercel because no `vercel.json` SPA rewrite exists in `frontend/`. Adding a catch-all rewrite to `/index.html` resolves this (see [Deployment Architecture](#deployment-architecture)).

---

## Key Features

Status indicators: **Implemented** · **Partially Implemented** · **Planned**

### 1. Authentication and Authorization — *Implemented*
- **Purpose:** Protect all business APIs and restrict access to the business owner.
- **Functionality:** First-time web setup wizard (`/setup`) and CLI installer (`npm run setup`), login, logout, forgot-password/reset-password flow, profile updates with avatar upload, and password changes.
- **Relationships:** `Admin` links 1-to-1 with `AdminPassword`; all business documents store `createdBy` referencing `Admin`.
- **Business contribution:** Ensures only authenticated, enabled owner sessions can access or mutate company records, with immediate session revocation on logout or password change.

### 2. Dashboard — *Implemented*
- **Purpose:** Provide an executive snapshot of revenue, receivables, sales activity, and stock health.
- **Functionality:** KPI cards (monthly revenue with MoM change, invoice counts, outstanding and overdue balances, products/low-stock/out-of-stock, customers, sales orders, quotes), 12-month net revenue line chart, top products, low-stock alerts (out-of-stock, critical, warning), inventory valuation pie chart, payment method breakdown, top customers leaderboard, and clickable recent invoices/payments.
- **Relationships:** Aggregates across `Invoice`, `Payment`, `PaymentMode`, `Product`, `ProductCategory`, `Client`, `SalesOrder`, and `Quote`.
- **Business contribution:** Surfaces overdue receivables and stock shortages early using live server-side aggregations.

### 3. Customer Management (`Client`) — *Implemented*
- **Purpose:** Maintain the centralized directory of customers.
- **Functionality:** Full CRUD (soft delete via `removed: true`), debounced async search, pagination, filtering, and client summary statistics (`new` and `active` percentages excluding disabled/deleted records).
- **Relationships:** Referenced by `Quote`, `SalesOrder`, `Invoice`, `Payment`, and `POSOrder`.
- **Note:** A dedicated per-customer transaction history tab is **Planned**.

### 4. Product Management (`Product`) — *Implemented*
- **Purpose:** Manage sellable items, pricing, cost, taxes, and inventory settings.
- **Functionality:** Full CRUD, SKU, pricing/cost, unit, tax rate, `minStock`, `trackStock`, `allowBackorder`, KDS routing `station` (`kitchen`, `barista`, `counter`), `prepTime`, and POS `modifierGroups`. Creating a tracked product with initial `stockQuantity > 0` records an opening `InventoryStock` entry; direct stock overwrites on update are stripped so the ledger remains authoritative.
- **Relationships:** Belongs to `ProductCategory`; tracked in `InventoryStock`; referenced by `Quote`, `SalesOrder`, `Invoice`, and `POSOrder` line items.

### 5. Product Categories (`ProductCategory`) — *Implemented*
- **Purpose:** Organize products into logical groups for catalog filtering and POS menus.
- **Functionality:** Full CRUD, soft delete, search, pagination, and enable/disable toggles.
- **Relationships:** One-to-many with `Product` (uncategorized products still appear under an `Other` group in POS).

### 6. Quotations (`Quote`) — *Partially Implemented*
- **Purpose:** Issue pre-sale price estimates to customers.
- **Functionality:** Create, read, update, delete, list, summary, and server-side calculation of `subTotal`, `taxTotal`, and `total` with `draft`, `pending`, `sent`, `accepted`, `declined`, `expired` statuses. PDF export template exists (`backend/src/pdf/Quote.pug`).
- **Limitation:** Direct Quote-to-Invoice conversion (`GET /api/quote/convert/:id`) is mounted but currently returns a `"not implemented"` stub; email sending is also a stub.

### 7. Sales Orders (`SalesOrder`) — *Implemented*
- **Purpose:** Track confirmed customer orders before billing and fulfillment.
- **Functionality:** Full CRUD, customer and product selection, server-side totals, status lifecycle (`draft`, `pending`, `confirmed`, `shipped`, `delivered`, `cancelled`, `invoiced`), and **atomic conversion to Invoice** via the table action button (`Popconfirm`, loading guard, redirect to generated invoice).
- **Relationships:** Links to `Client`, `Product`, `InventoryStock` (reserves stock in `draft`/`pending`, confirms into deductions on conversion), and `convertedInvoice` (`Invoice`).
- **Note:** Email sending handler is a stub.

### 8. Invoices (`Invoice`) — *Implemented*
- **Purpose:** Bill customers accurately and track fulfillment/receivable lifecycle.
- **Functionality:** Create, read, update, soft delete, paginated list, search, date-filtered summary, atomic sequential numbering (`last_invoice_number`), server-side `subTotal`/`taxTotal`/`total` calculation, discount validation, due-date validation (`expiredDate >= date`), status management (`draft`, `pending`, `sent`, `refunded`, `cancelled`, `on hold`), stock reservation (draft) / deduction (active) / restoration (cancel/delete), and PDF generation/download via headless Chrome/Chromium/Edge.
- **Relationships:** Linked to `Client`, `Product`, `Payment[]`, `InventoryStock`, and optionally `Quote`/`SalesOrder`.
- **Note:** Email sending handler is currently a stub.

### 9. Payments (`Payment`) — *Implemented*
- **Purpose:** Record full and partial settlements against active invoices.
- **Functionality:** Create, read, update, soft delete, list, date-filtered summary, server-side sequential numbering (`last_payment_number`), atomic overpayment protection (`$expr` guard preventing `credit > total - discount`), automatic `Invoice.paymentStatus` transitions (`unpaid`, `partially`, `paid`), and PDF receipt template (`Payment.pug`).
- **Relationships:** Links to `Invoice`, `Client`, and `PaymentMode`.
- **Note:** A dedicated refund/void payment workflow is **Planned**.

### 10. Additional Implemented Modules

| Module | Status | Key Functionality |
| --- | --- | --- |
| **Inventory Stock (`InventoryStock`)** | Implemented | Immutable stock movement ledger (`in`, `out`, `adjustment`) with signed negative adjustments, atomic stock guards in `stockService.ts`, product name/SKU search, and summary counts. Ledger `update`/`delete` return `403`. |
| **Leads (`Lead`)** | Implemented | Prospect tracking (`new`, `reached`, `interested`, `not interested`), full CRUD, search, pagination, and summary. |
| **Taxes (`Taxes`)** | Implemented | Create, update, enable/disable, unique active default flag enforcement, and protection against disabling the last enabled tax. Deletion is intentionally blocked (`403`). |
| **Payment Modes (`PaymentMode`)** | Implemented | Create, update, enable/disable, unique active default flag enforcement, and protection against disabling the last enabled mode. Deletion is intentionally blocked (`403`). |
| **Point of Sale (`POS`)** | Implemented | Single-register setup (`/pos`, `/pos/:id`), category menu with modifiers, cart & hold/resume tabs, checkout creating `Invoice` + `Payment` + stock deduction, Kitchen Display System (`/pos/:id/kds`), floor-plan tables (`/pos/:id/tables`), cash shifts with `cashDrops` Z-report, customer lookup, and POS analytics (`/pos/:id/reports`). |
| **Loyalty (`POSLoyalty`) & Offline Queue** | Partially Implemented | Phone-based stamp accrual runs on fully paid positive POS orders; reward redemption UI and offline queue idempotency keys are **Planned**. |
| **Settings (`Setting`)** | Implemented | General, company, logo upload, finance numbering counters, and money format settings stored in MongoDB with `isPrivate` protection. |

---

## Technology Stack

Verified directly from [`frontend/package.json`](./frontend/package.json) and [`backend/package.json`](./backend/package.json).

### Frontend
| Category | Technology | Version | Role |
| --- | --- | --- | --- |
| Framework | React / React DOM | `^19.3.1` | Component-based SPA user interface |
| Language | TypeScript | `^5.9.3` | Static typing and compile-time checks |
| Build Tool | Vite (`@vitejs/plugin-react`) | `^8.4.0` / `^6.3.0` | Dev server (port `3000`) and production bundling |
| State Management | Redux Toolkit / React Redux / Reselect | `^2.2.1` / `^9.1.0` / `^5.1.0` | Global slices (`auth`, `crud`, `erp`, `adavancedCrud`, `settings`) |
| Routing | React Router DOM | `^6.22.0` | Client-side routing and lazy-loaded pages |
| UI Framework | Ant Design / `@ant-design/icons` | `^6.7.2` / `^6.3.4` | Tables, forms, drawers, modals, tabs, layout, icons |
| Form Handling | Ant Design `Form` | Built into `antd` | Client-side validation rules and dynamic forms |
| HTTP Client | Axios | `^1.6.2` | REST requests, Bearer token injection, error handling |
| Data Visualization | Recharts | `^2.12.0` | Dashboard revenue line chart and valuation pie chart |
| Date & Money Utils | Day.js / `currency.js` | `^1.11.10` / `2.0.4` | Formatting and decimal-safe financial math |
| Testing & Linting | Vitest / ESLint / Prettier | `^5.1.2` / `^8.56.0` / `3.1.0` | Unit tests, lint checks, and code formatting |

### Backend
| Category | Technology | Version | Role |
| --- | --- | --- | --- |
| Runtime | Node.js | `>=20` (`engines`: `24.12.0`) | JavaScript/TypeScript server runtime |
| Framework | Express | `^5.3.0` | REST API routing and middleware pipeline |
| Language | TypeScript / `tsx` | `^7.0.2` / `^4.23.15` | Type-safe source compiled to `dist/` and dev runner |
| Authentication | `jsonwebtoken` / `bcryptjs` | `^9.0.3` / `^2.4.3` | HS256 JWT tokens and salted password hashing |
| Validation | Joi | `^17.11.0` | Request payload schema validation |
| Security & Perf | `cors`, `compression`, `express-rate-limit`, `cookie-parser` | `^2.8.5`, `^1.7.4`, `^7.1.5`, `^1.4.6` | Cross-origin controls, gzip, brute-force limits, cookies |
| File Uploads | `multer` / `express-fileupload` | `^1.4.4` / `^1.4.3` | Multipart handling (local / S3 Spaces / img402) |
| PDF Generation | Pug + Headless Chrome/Chromium/Edge | `^3.0.2` | Server-side HTML template rendering printed to PDF |
| Utilities | `currency.js`, Moment, `glob`, `dotenv` | `2.0.4`, `^2.30.1`, `10.3.10`, `16.3.1` | Money math, dates, dynamic model discovery, env config |
| Testing | Node `node:test` + `mongodb-memory-server` | Built-in / `^10.4.3` | Unit, security, CLI, and integration tests |

### Database, Tools & Deployment
| Category | Technologies |
| --- | --- |
| Database | MongoDB, Mongoose `^8.1.1`, `mongoose-autopopulate` `^1.1.0`, MongoDB Atlas |
| Development Tools | Git, GitHub, VS Code, npm |
| Deployment | Vercel (Frontend), Render (Backend), MongoDB Atlas (Database) |

---

## System Architecture

### 8.1 High-Level Architecture

```mermaid
flowchart LR
  User["User (Browser)"] --> FE["React 19 Frontend (Vite + TypeScript)"]
  FE --> API["HTTPS API Requests (Axios + Bearer JWT)"]
  API --> BE["Node.js / Express 5 Backend"]
  BE --> MW["Middleware (CORS, JSON, Compression, Rate Limit, DB Gate, Auth)"]
  MW --> RC["Routes and Controllers (Core, CRUD Factory, POS, Dashboard)"]
  RC --> BL["Business Logic and Services (stockService, Joi, currency.js)"]
  BL --> DB["MongoDB Atlas (Mongoose 8)"]
  DB --> RES["API Response Envelope (success, result, message)"]
  RES --> UI["Frontend UI and Redux Store"]
```

BizFlow uses three convention-driven engines that minimize duplication:
1. **Entity discovery (`backend/src/models/utils/index.ts`):** Scans `models/appModels/*.ts` to generate entity names and routes automatically inside `routes/appRoutes/appApi.ts`. Internal POS sub-models (`postable`, `posshift`, `posorder`, `posloyalty`) are intentionally excluded from raw CRUD mounting so POS invariants cannot be bypassed.
2. **CRUD controller factory (`createCRUDController/`):** Generates standard `create`, `read`, `update`, `delete`, `list`, `listAll`, `search`, `filter`, and `summary` handlers, overridden selectively when custom domain logic is needed (e.g., `invoiceController`, `paymentController`, `salesOrderController`, `productController`, `inventoryStockController`, `taxesController`, `paymentModeController`, `posController`).
3. **Config-driven CRUD UI (`CrudModule` + `DynamicForm`):** Renders list, search, create, read, edit, and delete views from config objects, while complex flows (Dashboard, Invoice, Quote, SalesOrder, Payment, POS) use dedicated modules.

### 8.2 Frontend Architecture
- **Entry point:** `frontend/src/main.tsx` mounts [`RootApp.tsx`](./frontend/src/RootApp.tsx), which provides `BrowserRouter`, Redux `Provider`, and lazy-loads [`BizFlowOs.tsx`](./frontend/src/apps/BizFlowOs.tsx).
- **Boot sequence:** `BizFlowOs.tsx` calls `GET /api/setup/status`. If MongoDB is disconnected or unconfigured, it displays an error screen with Retry; if not installed yet, it redirects to `/setup`; if logged out, it renders `AuthRouter`; if logged in, it lazy-loads `ErpApp` with `AppRouter`.
- **Routing:** Split cleanly between [`AuthRouter.tsx`](./frontend/src/router/AuthRouter.tsx) (`/login`, `/setup`, `/forgetpassword`, `/resetpassword/:userId/:resetToken`) and [`routes.tsx`](./frontend/src/router/routes.tsx) (Dashboard, Customer, Lead, Product, ProductCategory, InventoryStock, Quote, SalesOrder, Invoice, Payment, PaymentMode, Taxes, POS nested under `/pos/:id`, Settings, Profile).
- **State management:** Redux store combines 5 slices in [`rootReducer.ts`](./frontend/src/redux/rootReducer.ts): `auth`, `crud`, `erp`, `adavancedCrud`, and `settings` (auth and settings persisted to `localStorage` via `storePersist`).
- **API service layer:** [`request.ts`](./frontend/src/request/request.ts) attaches the `Authorization: Bearer <token>` header from persisted auth state, configures `withCredentials: true`, and funnels results through `successHandler.ts` and `errorHandler.ts` (Ant Design notifications + expired-session redirect).
- **UI, forms & charts:** Built with Ant Design 6 components, `DynamicForm`, `AutoCompleteAsync` (debounced async dropdown with out-of-order response guard and refresh-on-open), `SelectAsync`, `useMoney`, `useDate`, and Recharts inside `pages/Dashboard/index.tsx`.

### 8.3 Backend Architecture
- **Initialization (`server.ts`):** Loads `.env`/`.env.local`, verifies Node `>= 20`, connects to MongoDB if `DATABASE` is set, dynamically loads all Mongoose models under `src/models/**`, and starts Express on `PORT` (default `8888`).
- **Express pipeline (`app.ts`):** Disables `x-powered-by`, sets security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`), configures `trust proxy`, `cors(createCorsOptions())`, `cookieParser`, `express.json`, `urlencoded`, and `compression`.
- **Route groups:**
  - `/api` → `coreAuth.ts` (setup, login, password reset, logout)
  - `/api` → `requireDatabase` + `adminAuth.isValidAuthToken` → `coreApi.ts` (admin, settings, dashboard) & `appApi.ts` (all business entities & POS)
  - `/download` → `requireDatabase` → `coreDownloadRouter.ts` (allowlisted PDF generation/download)
  - `/public` → `corePublicRouter.ts` (static uploads, blocking `.html` files)
- **Services:** [`backend/src/services/stockService.ts`](./backend/src/services/stockService.ts) centralizes atomic `deductStock`, `restoreStock`, `reserveStock`, `releaseStock`, `adjustStock`, and `confirmReservation`.
- **Error handling:** `catchErrors` maps Mongoose `ValidationError` and `CastError` to HTTP `400`; `notFound` returns `404`; `productionErrors` preserves `4xx` status codes without leaking stack traces or raw error objects.

### 8.4 Database Architecture
All models use Mongoose 8 with soft deletion (`removed: Boolean`, default `false`) on business documents and `mongoose-autopopulate` for linked references. See the complete schema breakdown and ER diagram in [Database Design](#database-design).

### 8.5 Authentication Architecture
1. **Login (`POST /api/login`):** Rate-limited (`30` requests / `15` min). Validates email/password with Joi, verifies `enabled === true`, checks salted `bcryptjs` hash in `AdminPassword`, signs an HS256 JWT containing `{ id, sessionVersion }`, and appends the token to `AdminPassword.loggedSessions`.
2. **Request verification (`isValidAuthToken.ts`):** Strictly parses `Authorization: Bearer <token>`, verifies signature with `algorithms: ['HS256']`, loads `Admin` and `AdminPassword`, rejects disabled accounts (`403`), and confirms the token exists in `loggedSessions` with a matching `sessionVersion`.
3. **Logout & Password change:** Logout pulls the token from `loggedSessions`; password changes and resets clear `loggedSessions` and increment `sessionVersion`, immediately invalidating all prior tokens.
4. **Role model:** Single `owner` role on `Admin` (`role: { enum: ['owner'], default: 'owner' }`). No multi-user staff RBAC is implemented.

---

## Project Directory Structure

Actual repository structure (excluding `node_modules/`, `dist/`, and generated artifacts):

```text
BizFlow/
├── backend/
│   ├── scripts/
│   │   └── copy-assets.mjs               # Copies pug/public assets into dist/ on build
│   ├── src/
│   │   ├── app.ts                        # Express app, headers, middleware, route mounts
│   │   ├── server.ts                     # Bootstrapping, env load, DB connect, model discovery
│   │   ├── helpers.ts                    # Decimal-safe calculate (currency.js) & timeRange
│   │   ├── registerAliases.ts            # Runtime @ alias registration
│   │   ├── config/                       # database.ts, cors.ts, trustProxy.ts
│   │   ├── controllers/
│   │   │   ├── appControllers/           # client, lead, product, productCategory, inventoryStock,
│   │   │   │                             #   quote, salesOrder, invoice, payment, taxes, paymentMode, pos
│   │   │   ├── coreControllers/          # setup, adminAuth, adminController, settingController, dashboardController
│   │   │   ├── middlewaresControllers/   # createAuthMiddleware, createCRUDController, createUserController
│   │   │   └── pdfController/            # Pug -> headless Chrome/Chromium/Edge PDF renderer
│   │   ├── handlers/                     # errorHandlers.ts, downloadHandler/downloadPdf.ts
│   │   ├── middlewares/                  # settings helpers, uploadMiddleware
│   │   ├── models/
│   │   │   ├── appModels/                # 16 business Mongoose models
│   │   │   ├── coreModels/               # Admin, AdminPassword, Setting, Upload
│   │   │   └── utils/                    # Dynamic entity/route table generator
│   │   ├── pdf/                          # Invoice.pug, Quote.pug, Payment.pug, Offer.pug
│   │   ├── routes/
│   │   │   ├── appRoutes/                # appApi.ts
│   │   │   └── coreRoutes/               # coreAuth.ts, coreApi.ts, coreDownloadRouter.ts, corePublicRouter.ts
│   │   ├── services/                     # stockService.ts
│   │   └── setup/                        # installer.ts, setup.ts, reset.ts, defaultSettings/
│   ├── test/                             # node --test unit, CLI, security, and integration suites
│   ├── tsconfig.json / tsconfig.build.json
│   └── package.json
├── frontend/
│   ├── public/                           # _redirects, robots.txt
│   ├── src/
│   │   ├── apps/                         # BizFlowOs.tsx, ErpApp.tsx, Header, Navigation
│   │   ├── auth/                         # auth.service.ts
│   │   ├── components/                   # AutoCompleteAsync, SelectAsync, CreateForm, UpdateForm,
│   │   │                                 #   DeleteModal, DataTable, SearchItem, PageHeader
│   │   ├── config/                       # serverApiConfig.ts
│   │   ├── context/                      # appContext, crud, erp, profileContext
│   │   ├── forms/                        # DynamicForm, SalesOrderForm, PaymentForm, LoginForm, etc.
│   │   ├── hooks/                        # useDebounce, useFetch, useOnFetch, useMail, useTimeoutFn
│   │   ├── locale/                       # Localization wrapper and translation maps
│   │   ├── modules/                      # CrudModule, ErpPanelModule, InvoiceModule, QuoteModule,
│   │   │                                 #   PaymentModule, ProfileModule, SettingModule
│   │   ├── pages/                        # Dashboard, Customer, Lead, Product, ProductCategory,
│   │   │                                 #   InventoryStock, SalesOrder, Quote, Invoice, Payment,
│   │   │                                 #   PaymentMode, Taxes, POS, POSShell, POSKDS, POSTables,
│   │   │                                 #   POSReports, Settings, Profile, Setup, Login, ForgetPassword, ResetPassword
│   │   ├── redux/                        # store.ts, rootReducer.ts, auth/crud/erp/adavancedCrud/settings
│   │   ├── request/                      # request.ts, successHandler.ts, errorHandler.ts
│   │   ├── router/                       # AuthRouter.tsx, AppRouter.tsx, routes.tsx
│   │   ├── settings/                     # useMoney.tsx, useDate.ts
│   │   ├── style/                        # Global CSS and partials
│   │   └── utils/                        # calculate.ts, currencyList.ts, statusTagColor.ts, dataStructure.tsx
│   ├── test/                             # Vitest unit tests
│   ├── vite.config.ts                    # Dev server on port 3000 with /api proxy to :8888
│   └── package.json
├── doc/                                  # Detailed developer & operator documentation (00-14)
├── CONTRIBUTING.md
├── LICENSE                               # GNU AGPL v3.0
├── SECURITY.md
└── README.md
```

---

## Database Design

Every Mongoose model verified in `backend/src/models/`:

### Core Models (`backend/src/models/coreModels/`)
| Model | Key Fields | References | Purpose |
| --- | --- | --- | --- |
| `Admin` | `email`, `name`, `surname`, `photo`, `role` (`owner`), `enabled`, `removed` | — | Single business owner account |
| `AdminPassword` | `user` (unique), `password`, `salt`, `resetToken`, `resetTokenExpires`, `sessionVersion`, `loggedSessions[]` | `Admin` | Separated credential & session store |
| `Setting` | `settingCategory`, `settingKey`, `settingValue` (Mixed), `valueType`, `isPrivate`, `isCoreSetting` | — | App config & atomic sequence counters (`last_invoice_number`, `last_payment_number`, `last_pos_order_number`) |
| `Upload` | `modelName`, `fieldId`, `fileName`, `fileType`, `isPublic`, `isSecure`, `path` | `userID` (ObjectId) | Uploaded file metadata *(note: registered internally as `'Upload '` with trailing space)* |

### Business Models (`backend/src/models/appModels/`)
| Model | Key Fields | References | Purpose |
| --- | --- | --- | --- |
| `Client` | `name`, `phone`, `email`, `address`, `country`, `enabled`, `removed` | `createdBy`/`assigned` -> `Admin` | Customer directory |
| `Lead` | `firstName`, `lastName`, `email`, `phone`, `company`, `jobTitle`, `status`, `source`, `notes` | `createdBy` -> `Admin` | Sales prospect tracking |
| `ProductCategory` | `name`, `description`, `enabled`, `removed` | `createdBy` -> `Admin` | Product & POS menu grouping |
| `Product` | `name`, `sku`, `price`, `costPrice`, `stockQuantity`, `reservedQuantity`, `minStock`, `unit`, `taxRate`, `trackStock`, `allowBackorder`, `station`, `prepTime`, `modifierGroups[]` | `category` -> `ProductCategory`, `createdBy` -> `Admin` | Catalog & stock state (`availableQuantity` virtual) |
| `InventoryStock` | `type` (`in`, `out`, `adjustment`), `quantity`, `unitCost`, `costTotal`, `reference`, `referenceModel`, `notes` | `product` -> `Product`, `createdBy` -> `Admin` | Immutable stock movement ledger |
| `Quote` | `number`, `year`, `date`, `expiredDate`, `items[]`, `taxRate`, `subTotal`, `taxTotal`, `discount`, `total`, `currency`, `status`, `pdf` | `client` -> `Client`, `items.product` -> `Product`, `createdBy` -> `Admin` | Customer quotations |
| `SalesOrder` | `number`, `year`, `date`, `expiredDate`, `items[]`, `taxRate`, `subTotal`, `taxTotal`, `discount`, `total`, `currency`, `status` | `client` -> `Client`, `items.product` -> `Product`, `convertedInvoice` -> `Invoice`, `createdBy` -> `Admin` | Pre-invoice orders with stock reservation |
| `Invoice` | `number`, `year`, `date`, `expiredDate`, `isGuest`, `items[]`, `taxRate`, `subTotal`, `taxTotal`, `discount`, `total`, `credit`, `currency`, `paymentStatus`, `status`, `pdf` | `client` -> `Client`, `items.product` -> `Product`, `payment[]` -> `Payment`, `converted.quote` -> `Quote`, `createdBy` -> `Admin` | Customer billing & receivables |
| `Payment` | `number`, `isGuest`, `date`, `amount`, `currency`, `ref`, `description`, `pdf` | `client` -> `Client`, `invoice` -> `Invoice`, `paymentMode` -> `PaymentMode`, `createdBy` -> `Admin` | Invoice payment settlements |
| `PaymentMode` | `name`, `description`, `ref`, `isDefault`, `enabled`, `removed` | — | Accepted payment methods |
| `Taxes` | `taxName`, `taxValue`, `isDefault`, `enabled`, `removed` | — | Configurable tax rates |
| `POS` | `name`, `type`, `config`, `categories[]`, `enabled` | `createdBy` -> `Admin` | Single register configuration |
| `POSOrder` | `orderNumber`, `orderType`, `items[]`, `subTotal`, `taxTotal`, `serviceCharge`, `discount`, `tip`, `total`, `payments[]`, `paidTotal`, `paymentStatus`, `status`, `kitchenStatus` | `posId` -> `POS`, `table` -> `POSTable`, `customer._id` -> `Client`, `invoice` -> `Invoice`, `shift` -> `POSShift`, `items.product` -> `Product` | Open/kitchen/completed POS orders |
| `POSTable` | `name`, `number`, `seats`, `section`, `status`, `shape`, `x`, `y` | `posId` -> `POS`, `currentOrder` -> `POSOrder` | Floor-plan table state |
| `POSShift` | `status`, `openedAt`, `closedAt`, `openingFloat`, `closingCash`, `expectedCash`, `difference`, `cashDrops`, sales breakdown | `posId` -> `POS`, `openedBy`/`closedBy` -> `Admin` | Cash-drawer shifts & Z-report |
| `POSLoyalty` | `name`, `phone`, `stamps`, `rewardThreshold`, `rewardsAvailable`, `totalOrders`, `totalSpent`, `favoriteItems[]` | `posId` -> `POS`, `createdBy` -> `Admin` | Phone-based stamp cards |

*(Note: `Invoice.converted.offer` also declares a legacy ref to `'Offer'`, though no `Offer` model exists in `appModels/`.)*

### Entity Relationship Diagram

```mermaid
erDiagram
  ADMIN ||--|| ADMIN_PASSWORD : secures
  ADMIN ||--o{ CLIENT : creates
  CLIENT ||--o{ QUOTE : receives
  CLIENT ||--o{ SALES_ORDER : places
  CLIENT ||--o{ INVOICE : billed_for
  CLIENT ||--o{ PAYMENT : makes
  PRODUCT_CATEGORY ||--o{ PRODUCT : categorizes
  PRODUCT ||--o{ INVENTORY_STOCK : tracks
  SALES_ORDER o|--o| INVOICE : converts_to
  INVOICE ||--o{ PAYMENT : settled_by
  PAYMENT_MODE ||--o{ PAYMENT : classifies
  POS ||--o{ POS_ORDER : records
  POS ||--o{ POS_TABLE : manages
  POS ||--o{ POS_SHIFT : tracks
  POS ||--o{ POS_LOYALTY : stores
  POS_ORDER o|--o| INVOICE : settles_into
  POS_TABLE o|--o{ POS_ORDER : assigned_to
  POS_SHIFT o|--o{ POS_ORDER : aggregates
```

**Canonical Invoice Pricing Contract:** `Invoice.total` stores the **gross total** (`subTotal + taxTotal`, plus `serviceCharge + tip` on POS sales). `Invoice.discount` is stored separately. Everywhere in the system, **net payable** is `max(0, total - discount)` and **balance due** is `max(0, total - discount - credit)`.

---

## Application Workflow

```mermaid
flowchart TD
  A["Login (/login)"] --> B["Dashboard (/dashboard)"]
  B --> C["Customer Management (/customer)"]
  B --> D["Product & Category Management (/product, /productcategory)"]
  D --> E["Inventory Stock Ledger (/inventorystock)"]
  C --> F["Create Quotation (/quote/create)"]
  F -.->|"Manual step (Quote convert is stub)"| G["Sales Order (/salesorder)"]
  C --> G
  D --> G
  G -->|"Atomic convert (confirms reserved stock)"| H["Invoice Generation (/invoice)"]
  C --> H
  D --> H
  H -->|"Record partial or full payment"| I["Payment Recording (/payment)"]
  H -->|"PDF export"| J["Invoice PDF (/download/invoice/...)"]
  D --> K["POS Register (/pos/:id)"]
  K -->|"process-sale creates Invoice + Payment"| H
```

- **Automated transitions:**
  - `Product (trackStock: true, stockQuantity > 0)` → automatically logs an opening `'in'` `InventoryStock` record.
  - `SalesOrder` → `Invoice` conversion atomically claims the order, confirms reserved stock into physical deductions, generates `last_invoice_number`, and links `convertedInvoice`.
  - `Invoice` creation reserves stock (`draft`) or deducts stock (active); cancelling/deleting restores or releases stock once.
  - `Payment` creation atomically checks balance due, updates `Invoice.credit`, and transitions `paymentStatus` (`unpaid` → `partially` → `paid`).
  - `POS` `process-sale` creates the `Invoice`, deducts stock, records `Payment` rows, completes the `POSOrder`, frees the table, and updates loyalty stamps on fully paid orders.
- **Manual / unsupported transition:** Direct `Quote` → `Invoice` conversion (`GET /api/quote/convert/:id`) is currently a stub; move accepted quotes manually to a Sales Order or Invoice.

---

## Screenshots and Application Preview

Real screenshots captured from the deployed **BizFlow** application (stored under [`docs/screenshots/`](./docs/screenshots/)).

### Dashboard — Overview & Revenue Trend
![BizFlow Dashboard Overview](./docs/screenshots/dashboard-overview.png)

### Dashboard — Inventory Valuation & Payment Methods
![BizFlow Dashboard Analytics](./docs/screenshots/dashboard-analytics.png)

### Dashboard — Top Customers Leaderboard
![BizFlow Dashboard Top Customers](./docs/screenshots/dashboard-top-customers.png)

### Dashboard — Recent Invoices & Payments
![BizFlow Dashboard Recent Activity](./docs/screenshots/dashboard-activity.png)

### Customers Management
![BizFlow Customers List](./docs/screenshots/customers.png)

### Products & Stock Tracking
![BizFlow Products List](./docs/screenshots/products.png)

### Sales Orders (with Invoice Conversion)
![BizFlow Sales Orders List](./docs/screenshots/sales-orders.png)

### Invoices Management
![BizFlow Invoices List](./docs/screenshots/invoices.png)

> **Optional additional screenshots to add later:** `docs/screenshots/login.png`, `docs/screenshots/categories.png`, `docs/screenshots/quotations.png`, `docs/screenshots/payments.png`, and `docs/screenshots/pos.png`.

---

## API Documentation

All business endpoints sit under `/api` and return `{ success, result, message }` (with `pagination` on `/list`). Protected routes require `Authorization: Bearer <jwt>`.

### Authentication & Users (`coreAuth.ts`, `coreApi.ts`)
| Method | Endpoint | Auth | Request / Params | Purpose |
| --- | --- | --- | --- | --- |
| `GET` | `/api/setup/status` | Public | — | DB configuration, connectivity & install status |
| `POST` | `/api/setup` | Public (10/15m limit) | `name`, `email`, `password`, `confirmPassword`, optional company fields | Initial owner & default settings install |
| `POST` | `/api/login` | Public (30/15m limit) | `email`, `password` | Authenticate owner & return JWT |
| `POST` | `/api/logout` | Bearer JWT | — | Revoke current token |
| `POST` | `/api/forgetpassword` | Public (20/15m limit) | `email` | Issue password reset token |
| `POST` | `/api/resetpassword` | Public (20/15m limit) | `userId`, `resetToken`, `password` | Reset password & revoke sessions |
| `GET` | `/api/admin/read/:id` | Bearer JWT | `:id` (own account only) | Read authenticated owner |
| `PATCH` | `/api/admin/profile/update` | Bearer JWT | Multipart (`photo` field) / profile fields | Update owner profile & avatar |
| `PATCH` | `/api/admin/profile/password` | Bearer JWT | `password`, `passwordCheck` | Update password & revoke sessions |
| `PATCH` | `/api/admin/password-update/:id` | Bearer JWT | `:id`, `password` | Update own password & revoke sessions |

### Standard Business CRUD Endpoints (`appApi.ts`)
Mounted for **`client`**, **`lead`**, **`product`**, **`productcategory`**, **`inventorystock`**, **`quote`**, **`salesorder`**, **`invoice`**, **`payment`**, **`taxes`**, **`paymentmode`**, and **`pos`** (all require Bearer JWT):

| Method | Endpoint Pattern | Query / Body | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/:entity/create` | Entity JSON body | Create document (with custom validation/stock/counters) |
| `GET` | `/api/:entity/read/:id` | `:id` (ObjectId) | Fetch single active document |
| `PATCH` | `/api/:entity/update/:id` | `:id`, partial JSON | Update document |
| `DELETE` | `/api/:entity/delete/:id` | `:id` | Soft delete (`removed: true`) — *blocked (`403`) on `inventorystock`, `taxes`, `paymentmode`* |
| `GET` | `/api/:entity/list` | `page`, `items` (max 100), `sortBy`, `sortValue`, `filter`, `equal`, `q`, `fields` | Paginated list |
| `GET` | `/api/:entity/listAll` | — | Fetch all non-removed documents |
| `GET` | `/api/:entity/search` | `q`, `fields`, `limit` | Regex-escaped search |
| `GET` | `/api/:entity/filter` | `filter`, `equal` | Filter documents by field |
| `GET` | `/api/:entity/summary` | Optional `type=week\|month\|year` | Module summary KPIs |

*(Internal POS sub-models `posorder`, `postable`, `posshift`, and `posloyalty` are intentionally excluded from generic CRUD routes.)*

### Custom Sales, POS, Dashboard, Settings & PDF Endpoints
| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/salesorder/convert/:id` | Bearer JWT | Atomically convert Sales Order to Invoice |
| `GET` | `/api/quote/convert/:id` | Bearer JWT | Stub endpoint (returns `"not implemented"`) |
| `POST` | `/api/invoice/mail`, `/api/quote/mail`, `/api/payment/mail`, `/api/salesorder/mail` | Bearer JWT | Email stub endpoints |
| `GET` | `/api/pos/:id/menu` | Bearer JWT | Categories, products (incl. uncategorized), tables, active shift |
| `POST` | `/api/pos/:id/process-sale` | Bearer JWT | Settle cart/order into Invoice + Payment + stock deduction |
| `GET` / `POST` | `/api/pos/:id/orders` | Bearer JWT | List orders / hold order |
| `POST` | `/api/pos/:id/orders/kitchen` | Bearer JWT | Send order to Kitchen Display System |
| `PATCH` | `/api/pos/:id/orders/:orderId/status` | Bearer JWT | Update active order/kitchen status |
| `PATCH` | `/api/pos/:id/orders/:orderId/items/:itemId` | Bearer JWT | Update item KDS prep status |
| `POST` | `/api/pos/:id/orders/:orderId/cancel` | Bearer JWT | Cancel open/held/preparing order (blocks completed) |
| `GET` / `POST` | `/api/pos/:id/tables` | Bearer JWT | List / create floor-plan tables |
| `PATCH` / `DELETE` | `/api/pos/:id/tables/:tableId` | Bearer JWT | Update / delete table (blocks tables with active orders) |
| `GET` | `/api/pos/:id/kds` | Bearer JWT | Kitchen tickets (`?station=`) |
| `POST` | `/api/pos/:id/shifts/open` | Bearer JWT | Open cash-drawer shift |
| `POST` | `/api/pos/:id/shifts/:shiftId/close` | Bearer JWT | Atomically close shift & compute Z-report |
| `GET` | `/api/pos/:id/shift-report` | Bearer JWT | Live open-shift sales & expected cash |
| `GET` | `/api/pos/:id/customer-lookup` | Bearer JWT | Lookup loyalty card & client (`?q=`) |
| `GET` | `/api/pos/:id/analytics` | Bearer JWT | POS sales analytics (`?from=&to=`) |
| `GET` | `/api/dashboard/overview` | Bearer JWT | Revenue, AR, overdue, stock, customers, orders, quotes, recent activity |
| `GET` | `/api/dashboard/revenue-chart` | Bearer JWT | Last 12 months net revenue |
| `GET` | `/api/dashboard/top-products` | Bearer JWT | Top products (`?limit=&days=`) |
| `GET` | `/api/dashboard/low-stock` | Bearer JWT | Low/out-of-stock alerts |
| `GET` | `/api/dashboard/inventory-valuation` | Bearer JWT | Cost/retail valuation & category breakdown |
| `GET` | `/api/dashboard/payment-breakdown` | Bearer JWT | Payments grouped by `PaymentMode` |
| `GET` | `/api/dashboard/top-customers` | Bearer JWT | Customer spend leaderboard (excludes guests) |
| `GET` | `/api/setting/listAll` | Bearer JWT | List public (`isPrivate: false`) settings |
| `PATCH` | `/api/setting/updateManySetting` | Bearer JWT | Batch update public settings |
| `PATCH` | `/api/setting/upload/:settingKey` | Bearer JWT | Upload logo/image (`settingValue` field) |
| `GET` | `/download/:directory/:file` | Allowlisted | Generate & stream PDF (`invoice`, `quote`, `payment`, `offer`) |

See [`doc/03-backend-api-reference.md`](./doc/03-backend-api-reference.md) for extended reference notes.

---

## Installation and Local Development

### Prerequisites
- **Node.js:** `>= 20` (`backend/package.json` targets `24.12.0`; `frontend/package.json` targets `22.12.0`)
- **npm:** `10+` (`backend`: `10.2.4`, `frontend`: `11.20.0`)
- **MongoDB Atlas account** (or local MongoDB server)
- **Git**
- *(Optional)* Chrome/Chromium/Edge installed locally for PDF export

### 1. Clone Repository
```bash
git clone https://github.com/shivaratrirajeshwari17-rm/BizFlow.git
cd BizFlow
```

### 2. Backend Setup
```bash
cd backend
npm install
```
Create `backend/.env` with safe local values (see [Environment Variables](#environment-variables)), then initialize the owner account and default settings (either via CLI or via the web `/setup` wizard):
```bash
# Option A: CLI setup (uses optional SETUP_ADMIN_EMAIL / SETUP_ADMIN_PASSWORD)
npm run setup

# Start backend development server (http://localhost:8888)
npm run dev
```
Production build & start:
```bash
npm run build
node dist/server.js
```

### 3. Frontend Setup
In a separate terminal:
```bash
cd frontend
npm install
```
Optionally create `frontend/.env` (by default in local dev, Vite proxies `/api` to `http://localhost:8888/`). Then start the dev server:
```bash
npm run dev
```
- **Local Frontend URL:** `http://localhost:3000`
- **Local Backend URL:** `http://localhost:8888`

---

## Environment Variables

All `.env` and `.env.*` files are excluded in `.gitignore` (root, `backend/.gitignore`, and `frontend/.gitignore`). Never commit actual credentials.

### Backend (`backend/.env`)
| Variable | Required | Placeholder Example | Purpose |
| --- | --- | --- | --- |
| `DATABASE` | Yes | `mongodb+srv://<username>:<password>@<cluster>/<database>` | MongoDB Atlas / local connection URI (env-only) |
| `JWT_SECRET` | Yes | `your_secure_random_jwt_secret` | Secret for HS256 JWT signing/verification |
| `PORT` | No | `8888` | HTTP server port (default `8888`) |
| `CORS_ORIGINS` | Recommended (Prod) | `https://biz-flow-xi-seven.vercel.app` | Comma-separated allowed origins (`ALLOWED_ORIGINS` also supported) |
| `TRUST_PROXY` | Recommended (Prod) | `1` | Reverse-proxy hop count for rate limiting |
| `SETUP_ADMIN_EMAIL` | Optional | `owner@example.com` | Initial owner email for `npm run setup` |
| `SETUP_ADMIN_PASSWORD` | Optional | `YourStrongPassword1` | Initial owner password for `npm run setup` |
| `PUBLIC_SERVER_FILE` | Optional | `https://bizflow-backend-8bfy.onrender.com` | Base URL for legacy relative logo paths in PDFs |
| `CHROME_BIN` | Optional | `/usr/bin/chromium` | Chromium binary path for PDF rendering (`PUPPETEER_EXECUTABLE_PATH`, `GOOGLE_CHROME_BIN` also checked) |
| `RESEND_API` | Optional | `re_your_api_key` | Resend email API key for password reset emails |
| `DEMO` | Optional | `false` | Disables password changes when set to `true` |
| `REGION`, `DO_SPACES_*` | Optional | `nyc3` | Optional S3/Spaces storage configuration |
| `OPENAI_API_KEY` | Optional | `sk_your_key` | Referenced in `server.ts` (not actively used by core routes) |

### Frontend (`frontend/.env`)
| Variable | Required | Placeholder Example | Purpose |
| --- | --- | --- | --- |
| `VITE_BACKEND_SERVER` | Production / Remote Dev | `https://bizflow-backend-8bfy.onrender.com` | Deployed Express API base URL |
| `VITE_DEV_REMOTE` | Optional | `remote` | Target `VITE_BACKEND_SERVER` during local `npm run dev:remote` |
| `VITE_FILE_BASE_URL` | Optional | `https://bizflow-backend-8bfy.onrender.com` | Optional base URL for uploaded assets |

---

## Deployment Architecture

```mermaid
flowchart TD
  U["User Browser"] --> V["Vercel Hosted React Application (biz-flow-xi-seven.vercel.app)"]
  V -->|"HTTPS API Requests (CORS + Bearer JWT)"| R["Render Hosted Express Backend (bizflow-backend-8bfy.onrender.com)"]
  R --> M["MongoDB Atlas"]
  M --> R
  R -->|"JSON Response"| V
```

- **Source & CI/CD:** GitHub (`master` branch) triggers automatic deployments on Vercel and Render on push.
- **Frontend (Vercel):**
  - Root directory: `frontend`, build command: `npm run build`, output directory: `dist`.
  - Set `VITE_BACKEND_SERVER=https://bizflow-backend-8bfy.onrender.com`.
  - **Recommended:** Add `frontend/vercel.json` with a catch-all rewrite to `/index.html` so direct loads/refreshes on `/login`, `/dashboard`, `/invoice/read/:id`, and `/pos/:id` return `200` instead of `404`.
- **Backend (Render):**
  - Root directory: `backend`, build command: `npm install && npm run build`, start command: `node dist/server.js` *(or `npm start`)*.
  - Environment variables: `DATABASE`, `JWT_SECRET`, `CORS_ORIGINS=https://biz-flow-xi-seven.vercel.app`, `TRUST_PROXY=1`.
  - Render's ephemeral disk clears local files on restart; store persistent uploads externally and ensure Chromium (`CHROME_BIN`) is available if server-side PDF printing is needed.
- **Database (MongoDB Atlas):** Hosted separately with network access restricted and credentials provided only via Render environment variables.

---

## Security Implementation

Controls verified in the actual codebase:
- **Authentication & Sessions:** HS256 JWT verified strictly via `Bearer ` header, checked against `AdminPassword.loggedSessions` and `sessionVersion`, and blocked for disabled accounts.
- **Password Protection:** Salted `bcryptjs` hashes stored separately in `AdminPassword`; password changes revoke all active sessions immediately.
- **Rate Limiting:** `express-rate-limit` on `/api/setup`, `/api/login`, `/api/forgetpassword`, and `/api/resetpassword`.
- **CORS:** Strict origin allowlist activated via `CORS_ORIGINS` (verified returning `https://biz-flow-xi-seven.vercel.app` in production).
- **HTTP Security Headers:** `x-powered-by` disabled; `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: strict-origin-when-cross-origin`.
- **Input & Query Protection:** Joi schemas on core sales/setup/auth payloads, ObjectId checks, escaped regex search, MongoDB operator rejection, and `removed`/`isPrivate` filter locks on generic CRUD and settings endpoints.
- **PDF & Receipt Safety:** Model allowlist on `/download/:directory/:file`, `http(s)`-only `company_logo` validation inside headless Chrome, `.html` files blocked from `/public`, and HTML escaping in POS thermal receipt printing.
- **Environment Security:** `.env` files are git-ignored and untracked; `DATABASE` is strictly env-only.

*(Note: `/download/:directory/:file` currently relies on an allowlist rather than Bearer JWT because the frontend opens downloads in a new tab; migrating to authenticated `fetch` + Blob is listed in Future Enhancements.)*

---

## Error Handling and Validation

- **Frontend validation:** Ant Design `Form` rules validate required fields, formats, min/max values, and matching passwords before submission. Submit buttons disable/show loading states to prevent double submission.
- **Backend validation:** Joi validates login, setup, reset-password, invoice, quote, and sales order payloads; domain controllers validate ObjectIds, stock availability, balance limits, and tax/discount ranges.
- **API error responses:** Consistent `{ success: false, result: null, message }` structure using appropriate `400`, `401`, `403`, `404`, `409`, `422`, `500`, and `503` codes. `productionErrors` suppresses stack traces and raw error objects.
- **Authentication errors:** `errorHandler.ts` detects `jwtExpired` responses, clears local auth state, and redirects to `/logout`.
- **Database errors:** `requireDatabase` returns HTTP `503` cleanly when MongoDB is disconnected; `/api/setup/status` masks database credentials in error messages.
- **User feedback:** Centralized `successHandler.ts` and `errorHandler.ts` display Ant Design notifications across API calls.

---

## Testing and Verification

Verified commands from `package.json`:

```bash
# Backend (from backend/)
npm run typecheck    # tsc --noEmit
npm run build        # tsc -p tsconfig.build.json && node scripts/copy-assets.mjs
npm test             # node --test test/*.test.mjs test/setup/*.test.mjs

# Frontend (from frontend/)
npm run typecheck    # tsc --noEmit
npm run build        # vite build
npm run lint         # eslint
npm test             # vitest run
```

Existing test suites:
- **Backend (`backend/test/`):** `admin-authorization`, `auth-session`, `cors`, `crud-update`, `formatters`, `helpers`, `model-registry`, `phase1-integrity`, `phase2-modules`, `phase3-dashboard`, `phase5-security`, `reset-password`, `route-table`, `trust-proxy`, and `setup/*`.
- **Frontend (`frontend/test/`):** `calculate`, `currencyList`, `erpReducer`, `serverApiConfig`, `settingsReducer`, and `statusTagColor`.

---

## Future Enhancements

Planned improvements separate from currently implemented functionality:
- Automated **Quote → Invoice** conversion (`quoteController.convert`).
- **Payment refund / void** workflow with automatic invoice balance reversal.
- **Customer transaction history** view consolidating invoices, quotes, payments, and sales orders.
- **Authenticated PDF downloads** via `fetch` + Blob to enforce Bearer JWT on `/download`.
- **Idempotency keys** for POS offline sync retries and payment submissions.
- **Email delivery** integration for invoices, quotes, and payment receipts.
- **Advanced analytics & AI-powered insights** (sales forecasting, demand prediction, automated reporting).
- **Multi-user role-based access control (RBAC)** beyond the single `owner` role.
- **Vercel SPA rewrite (`frontend/vercel.json`)** so direct reloads on deep routes return `200`.
- **Backend CI checks** (`typecheck`, `build`, `test`) added to `.github/workflows/ci.yml`.
- **Multilingual UI completion** and database unique/partial indexes on key fields.

---

## Learning Outcomes

Skills demonstrated through building, auditing, hardening, and deploying BizFlow:
- Full-stack TypeScript MERN application architecture and modularity.
- React 19, Vite, Ant Design 6, React Router 6, and Redux Toolkit state management.
- Designing REST APIs with Express 5, convention-driven CRUD factories, and Joi validation.
- MongoDB data modeling, aggregation pipelines, and atomic concurrency controls (`$expr`, `$inc`, locks) without replica-set transactions.
- Session-backed JWT authentication, `bcryptjs` hashing, CORS allowlisting, rate limiting, and error sanitization.
- Server-side PDF generation using Pug templates and headless Chromium.
- Automated integration testing with `node:test`, `mongodb-memory-server`, and Vitest.
- Multi-service cloud deployment across **Vercel** (frontend), **Render** (backend), and **MongoDB Atlas** (database).
- Git/GitHub engineering workflows, auditing, and technical documentation.

---

## Author Information

**Shivaratri Rajeshwari**
B.Tech – Artificial Intelligence and Machine Learning
Kommuri Pratap Reddy Institute of Technology, Hyderabad

- **GitHub:** https://github.com/shivaratrirajeshwari17-rm
- **LinkedIn:** `[Add your LinkedIn profile URL]`

---

## License and Attribution

**BizFlow** is a customized project built upon the open-source **[IDURAR ERP/CRM](https://github.com/idurar/idurar-erp-crm)** codebase (`https://www.idurarapp.com/`).

- **License:** **GNU Affero General Public License v3.0 (AGPL-3.0)** — full license text in [LICENSE](./LICENSE).
- All original copyright notices and AGPL-3.0 terms are preserved. Redistributed or network-hosted derivative works must remain compliant with AGPL-3.0.
