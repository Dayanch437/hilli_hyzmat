# Saýlan Mebel CRM — Backend Architecture, Database Schema & API Specification

> **Purpose:** Complete backend implementation blueprint for **Saýlan Mebel CRM** (10 internal roles + dynamic custom roles, 78 frontend kernels, Global Team Chat, Boss AI Assistant external API stubs, and Logo Tiger ERP sync). Designed to be fed directly into Claude / backend engineering workflows.

---

## 1. Tech Stack & Core Architecture

* **Runtime & Language:** Node.js (v20+) + TypeScript (Strict Mode)
* **Framework:** NestJS (recommended for modular RBAC/DI) or Express/Fastify with modular domain structure
* **Database:** PostgreSQL 16+ with Prisma ORM (or Drizzle ORM)
* **Cache & Real-Time:** Redis (session revocation, online presence, rate limiting) + Socket.IO / native WebSockets (`/ws/chat`, `/ws/notifications`)
* **Auth & Security:** JWT (Access + Refresh tokens), bcrypt/argon2 password hashing, WhatsApp 2FA OTP support, Device Session tracking (`revoke-others`), Strict RBAC Guard + Dynamic Role/User Kill-Switch.
* **File Storage:** S3-compatible storage (MinIO / AWS S3) for Invoices (PDF), Packing Lists (XLSX/CSV), Payment Receipts, Discrepancy Acts, and Employee Documents.
* **PDF / Excel Generation:** PDFKit / Puppeteer (for Discrepancy Acts, PO blanks, Valuation reports, Payroll) & ExcelJS (for Packing List parsing and report exports).

---

## 2. System Roles & Dynamic RBAC Model

### 2.1 Core System Roles (10 Roles)
| Role Code | Turkmen Title | Default Redirect | Core Responsibility |
| :--- | :--- | :--- | :--- |
| `BOSS` | Başlyk (Eýesi) | `/boss/dashboard` | Full system control, RBAC Control Center, Retail Pricing Valuation, Payment Approvals, Directives, AI Assistant. |
| `COMMERCIAL_DIRECTOR` | Kommersiýa Direktory | `/commercial/dashboard` | Sales team KPIs, Logo Tiger Operator oversight, discount approvals (up to 10%), pricing catalog. |
| `SELLER` | Satyjy | `/seller/dashboard` | Customer orders, quotes, showroom sales, order tracking. |
| `CASHIER` | Kassir & Kassa | `/cashier/dashboard` | Cash register, daily shift open/close, customer payments, receipts. |
| `ACCOUNTANT` | Buhgalter & Maliýe | `/accountant/dashboard` | Financial ledger, bank transfers, payroll, supplier/customs payment execution, Logo Tiger reconciliation. |
| `DELIVERY` | Eltip beriji & Ussa | `/delivery/dashboard` | Delivery queue, GPS live location tracking, assembly confirmation, customer sign-off. |
| `HR` | Otdel Kadr (HR) | `/hr/dashboard` | Attendance tracking, employee records, recruitment/vacancies, bonuses/penalties. |
| `WAREHOUSE` | Skladçy & Ammar | `/warehouse/dashboard` | Stock balances, receiving from Logistics & Procurement, low-stock requisitions (`#TL`), dispatch to Delivery. |
| `LOGISTIKACY` | Logistika we Import Müdiri | `/logistics/dashboard` | Foreign factory orders (`#IMP`), Invoice & Packing List uploads, item-by-item Reconciliation, Customs/Freight costs, Landed Cost submission to Boss. |
| `UPJUNCILIK` | Satyn Alyjy (Snabženets) | `/procurement/dashboard` | Warehouse requisitions (`#TL`), 3-quote Supplier comparison, Purchase Orders (`#PO`), Invoice/Payment routing (`#HF`), Warehouse receiving acts (`#ACT`). |

### 2.2 Strict RBAC & Real-Time Enforcement Rules
1. **Role Kill-Switch:** When `BOSS` toggles any role `is_active = false` in `/boss/management`, the Auth/RBAC middleware MUST immediately reject all API requests for that role with `HTTP 403` and payload `{ code: "PANEL_DISABLED", message: "Bu panel wagtlaýynça ýapyk" }`.
2. **Employee Kill-Switch:** When `BOSS` toggles an employee `is_active = false`, immediately invalidate their Redis session/refresh tokens.
3. **Individual Permission Overrides:** Effective permissions = `Role.permissions` merged with `User.permission_overrides`.
4. **Hard Business Locks (Non-Negotiable):**
   * `LOGISTIKACY` can calculate Landed Cost (`Öz bahasy`), **NEVER** set final retail prices (strictly locked to `BOSS`).
   * `UPJUNCILIK` orders exceeding `procurement_settings.max_order_limit` (default `50,000 TMT`) **MUST** require `BOSS` approval before `ACCOUNTANT` can release funds.
   * `AI Assistant` endpoints are strictly restricted to `user.role === 'BOSS'`.

---

## 3. End-to-End Cross-Role Business Pipelines

1. **Import & Logistics Pipeline:**
   `LOGISTIKACY` creates Foreign Order (`#IMP`) -> uploads Invoice PDF + Packing List Excel -> runs Item-by-Item Reconciliation (generates Shortage Act PDF if qty differs) -> logs Customs & TIR Freight expenses -> submits Landed Cost (`Öz bahasy`) to `BOSS` -> `BOSS` sets Retail Prices (`Tassyklanan ✓`) -> pushes to `COMMERCIAL_DIRECTOR` catalog, `WAREHOUSE` receiving queue, and `Logo Tiger ERP`.
2. **Procurement (Snabženets) Pipeline:**
   `WAREHOUSE` (`Myrat B.`) triggers Low-Stock Requisition (`#TL`) -> `UPJUNCILIK` (`Guwanç M.`) collects >= 3 supplier quotes -> creates Purchase Order (`#PO`) -> uploads Supplier Invoice (`#HF`) -> routes to `BOSS` (if > limit) & `ACCOUNTANT` for payment -> upon delivery, `UPJUNCILIK` & `WAREHOUSE` sign Receiving Act (`#ACT`) -> updates `WAREHOUSE` stock & `Logo Tiger ERP`.
3. **Sales & Fulfillment Pipeline:**
   `SELLER` creates Sale Order -> `CASHIER` processes payment -> `WAREHOUSE` reserves & packs stock -> `DELIVERY` delivers & assembles (with live GPS) -> `ACCOUNTANT` & `BOSS` view real-time revenue & margin.

---

## 4. PostgreSQL Database Schema (Core Tables)

```sql
-- ============================================================================
-- 1. AUTH, RBAC & BOSS DASHBOARD CONFIG
-- ============================================================================
CREATE TABLE roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(50) UNIQUE NOT NULL, -- e.g. 'BOSS', 'LOGISTIKACY', 'CUSTOM_01'
    name VARCHAR(120) NOT NULL,
    is_system BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    phone VARCHAR(30),
    password_hash TEXT NOT NULL,
    role_id UUID REFERENCES roles(id) NOT NULL,
    permission_overrides JSONB DEFAULT '{}'::jsonb,
    avatar_url TEXT,
    is_active BOOLEAN DEFAULT true,
    two_fa_enabled BOOLEAN DEFAULT false,
    hire_date DATE,
    work_schedule VARCHAR(100),
    documents JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE user_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    refresh_token_hash TEXT NOT NULL,
    device_info VARCHAR(200),
    ip_address VARCHAR(50),
    is_active BOOLEAN DEFAULT true,
    last_active_at TIMESTAMP DEFAULT NOW(),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE boss_dashboard_config (
    id SERIAL PRIMARY KEY,
    boss_user_id UUID REFERENCES users(id) UNIQUE,
    chart_type VARCHAR(20) DEFAULT 'bar', -- 'bar' | 'line' | 'pie'
    widgets JSONB NOT NULL DEFAULT '{
        "salesChart": true,
        "gpsMap": true,
        "attendanceTable": true,
        "directivesBox": true,
        "profitKpi": true,
        "hrVacancies": false
    }'::jsonb,
    updated_at TIMESTAMP DEFAULT NOW()
);

-- ============================================================================
-- 2. GLOBAL TEAM CHAT & DIRECTIVES
-- ============================================================================
CREATE TABLE chat_channels (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type VARCHAR(20) NOT NULL, -- 'GROUP' | 'DIRECT'
    name VARCHAR(120),
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE chat_channel_members (
    channel_id UUID REFERENCES chat_channels(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    last_read_at TIMESTAMP DEFAULT NOW(),
    PRIMARY KEY (channel_id, user_id)
);

CREATE TABLE chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    channel_id UUID REFERENCES chat_channels(id) ON DELETE CASCADE,
    sender_id UUID REFERENCES users(id),
    content TEXT NOT NULL,
    tagged_order_ref VARCHAR(50), -- e.g. '#1024', '#PO-2026-108'
    attachment_url TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE boss_directives (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_by UUID REFERENCES users(id),
    target_user_id UUID REFERENCES users(id), -- NULL means 'All Staff'
    content TEXT NOT NULL,
    due_time VARCHAR(50),
    sent_via_whatsapp BOOLEAN DEFAULT false,
    status VARCHAR(30) DEFAULT 'PENDING', -- 'PENDING' | 'DONE'
    created_at TIMESTAMP DEFAULT NOW()
);

-- ============================================================================
-- 3. LOGISTICS & IMPORT MODULE (LOGISTIKACY)
-- ============================================================================
CREATE TABLE import_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_code VARCHAR(40) UNIQUE NOT NULL, -- '#IMP-2026-48'
    invoice_code VARCHAR(40),               -- '#INV-TR-208'
    factory_name VARCHAR(150) NOT NULL,
    country VARCHAR(80) NOT NULL,
    transport_type VARCHAR(50),             -- 'TIR' | 'SEA_CONTAINER'
    container_or_tir_no VARCHAR(80),
    driver_info VARCHAR(120),
    total_sets INT NOT NULL,
    invoice_total_usd NUMERIC(12,2) NOT NULL,
    payment_status VARCHAR(50) DEFAULT 'PAID_100',
    stage VARCHAR(30) DEFAULT 'ORDER',      -- 'ORDER' | 'LOADED' | 'CUSTOMS' | 'WAREHOUSE'
    expected_arrival DATE,
    invoice_pdf_url TEXT,
    packing_list_url TEXT,
    weight_kg NUMERIC(10,2),
    volume_m3 NUMERIC(10,2),
    reconciliation_status VARCHAR(30) DEFAULT 'PENDING', -- 'PENDING' | 'MATCHED' | 'DISCREPANCY' | 'FINALIZED'
    valuation_status VARCHAR(30) DEFAULT 'NOT_SUBMITTED', -- 'NOT_SUBMITTED' | 'PENDING_BOSS' | 'APPROVED'
    boss_note TEXT,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE import_order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    import_order_id UUID REFERENCES import_orders(id) ON DELETE CASCADE,
    sku VARCHAR(60) NOT NULL,
    product_name VARCHAR(200) NOT NULL,
    invoice_qty INT NOT NULL,
    actual_loaded_qty INT,
    unit_invoice_usd NUMERIC(10,2) NOT NULL,
    allocated_customs_usd NUMERIC(10,2) DEFAULT 0,
    landed_cost_tmt NUMERIC(12,2) DEFAULT 0,
    boss_retail_price_tmt NUMERIC(12,2), -- Editable ONLY by BOSS
    valuation_approved BOOLEAN DEFAULT false,
    discrepancy_resolution VARCHAR(100)  -- e.g. 'DEDUCT_FROM_FACTORY'
);

CREATE TABLE customs_expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    declaration_code VARCHAR(50) NOT NULL, -- '#DEK-2026-042'
    import_order_id UUID REFERENCES import_orders(id) ON DELETE CASCADE,
    customs_duty_usd NUMERIC(10,2) DEFAULT 0,
    freight_tir_usd NUMERIC(10,2) DEFAULT 0,
    broker_terminal_usd NUMERIC(10,2) DEFAULT 0,
    other_fees_usd NUMERIC(10,2) DEFAULT 0,
    paid_usd NUMERIC(10,2) DEFAULT 0,
    status VARCHAR(30) DEFAULT 'IN_CUSTOMS', -- 'IN_CUSTOMS' | 'INSPECTION' | 'CLEARED' | 'PAID'
    document_pdf_url TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

-- ============================================================================
-- 4. PROCUREMENT / SNABŽENETS MODULE (UPJUNCILIK)
-- ============================================================================
CREATE TABLE suppliers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    category VARCHAR(80) NOT NULL, -- 'MDF_WOOD' | 'FURNITURA' | 'FABRIC_PACKAGING'
    location VARCHAR(100),
    contact_person VARCHAR(120),
    phone VARCHAR(40),
    delivery_sla VARCHAR(50),
    payment_terms VARCHAR(80),
    rating NUMERIC(2,1) DEFAULT 5.0,
    on_time_rate NUMERIC(5,2) DEFAULT 100.0,
    contract_info VARCHAR(150),
    price_list_pdf_url TEXT,
    status VARCHAR(30) DEFAULT 'ACTIVE', -- 'ACTIVE' | 'HIGH_PRICE' | 'INACTIVE'
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE warehouse_requisitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    req_code VARCHAR(40) UNIQUE NOT NULL, -- '#TL-2026-44'
    requested_by UUID REFERENCES users(id),
    warehouse_name VARCHAR(100) DEFAULT '01 — Baş Mebel Sklady',
    sku VARCHAR(60) NOT NULL,
    item_name VARCHAR(200) NOT NULL,
    current_stock INT NOT NULL,
    min_limit INT NOT NULL,
    requested_qty INT NOT NULL,
    unit VARCHAR(30) DEFAULT 'toplum',
    estimated_cost_tmt NUMERIC(12,2),
    urgency VARCHAR(20) DEFAULT 'NORMAL', -- 'URGENT' | 'MEDIUM' | 'NORMAL'
    note TEXT,
    status VARCHAR(30) DEFAULT 'NEW', -- 'NEW' | 'CONVERTED_TO_PO' | 'ORDERED'
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE purchase_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    po_code VARCHAR(40) UNIQUE NOT NULL, -- '#PO-2026-108'
    requisition_id UUID REFERENCES warehouse_requisitions(id),
    supplier_id UUID REFERENCES suppliers(id),
    item_summary VARCHAR(250) NOT NULL,
    quantity INT NOT NULL,
    unit VARCHAR(30),
    total_amount_tmt NUMERIC(12,2) NOT NULL,
    payment_method VARCHAR(50), -- 'BANK_TRANSFER' | 'CASH' | 'ADVANCE_50'
    quotes_json JSONB DEFAULT '[]'::jsonb, -- Stores >= 3 supplier quotes & savings %
    savings_percent NUMERIC(5,2) DEFAULT 0,
    stage VARCHAR(30) DEFAULT 'REQUEST', -- 'REQUEST' | 'QUOTES' | 'APPROVAL' | 'WAREHOUSE'
    status VARCHAR(30) DEFAULT 'PENDING_APPROVAL',
    expected_delivery DATE,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE procurement_invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_code VARCHAR(40) UNIQUE NOT NULL, -- '#HF-2026-312'
    po_id UUID REFERENCES purchase_orders(id),
    supplier_id UUID REFERENCES suppliers(id),
    payment_method VARCHAR(50),
    amount_tmt NUMERIC(12,2) NOT NULL,
    due_date DATE,
    approval_step VARCHAR(30) DEFAULT 'BOSS_APPROVAL', -- 'BOSS_APPROVAL' | 'ACCOUNTANT' | 'PAID'
    pdf_url TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE procurement_receiving_acts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    act_code VARCHAR(40) UNIQUE NOT NULL, -- '#ACT-2026-084'
    po_id UUID REFERENCES purchase_orders(id),
    warehouse_receiver_id UUID REFERENCES users(id),
    ordered_qty INT NOT NULL,
    received_qty INT NOT NULL,
    quality_ok BOOLEAN DEFAULT true,
    status VARCHAR(30) DEFAULT 'RECEIVING', -- 'RECEIVING' | 'INSPECTION' | 'RECEIVED' | 'DISCREPANCY'
    act_pdf_url TEXT,
    confirmed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW()
);

-- ============================================================================
-- 5. EXTERNAL AI WEBHOOKS & MODULE SETTINGS
-- ============================================================================
CREATE TABLE external_web_orders_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    external_order_id VARCHAR(60) UNIQUE NOT NULL, -- '#WEB-409'
    payload JSONB NOT NULL,
    status VARCHAR(30) DEFAULT 'RECEIVED',
    received_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE module_settings (
    module_key VARCHAR(50) PRIMARY KEY, -- 'LOGISTICS' | 'PROCUREMENT' | 'GLOBAL'
    config JSONB NOT NULL,
    updated_by UUID REFERENCES users(id),
    updated_at TIMESTAMP DEFAULT NOW()
);
```

*(Note: Standard tables for `sales_orders`, `cash_shifts`, `cash_transactions`, `warehouse_stock`, `delivery_trips`, `hr_attendance`, and `payroll_records` follow the same relational pattern linked to `users.id` and `sku`.)*

---

## 5. REST API & WebSocket Endpoints Contract

### 5.1 Auth & Sessions (`/api/v1/auth`)
* `POST /api/v1/auth/login` — Authenticate email/phone + password (+ optional 2FA OTP). Returns JWT + user role + effective RBAC permissions + active panel status.
* `POST /api/v1/auth/refresh` — Rotate refresh token.
* `POST /api/v1/auth/logout` — Revoke current session.
* `POST /api/v1/auth/sessions/revoke-others` — Terminate all other active device sessions.

### 5.2 Boss Management Center & RBAC (`/api/v1/boss`) — `[BOSS ONLY]`
* `GET /api/v1/boss/rbac/roles` — List all roles (system + custom), staff counts, permission counts, active flags.
* `PATCH /api/v1/boss/rbac/roles/:id/toggle` — Live ON/OFF role kill-switch.
* `PUT /api/v1/boss/rbac/roles/:id/permissions` — Save RBAC matrix toggles.
* `POST /api/v1/boss/rbac/roles` — Create or clone custom role/panel.
* `DELETE /api/v1/boss/rbac/roles/:id` — Delete custom role (guarded for `is_system = true`).
* `GET /api/v1/boss/employees?search=` & `POST /api/v1/boss/employees`
* `PATCH /api/v1/boss/employees/:id/toggle-status` — Live ON/OFF employee access.
* `PUT /api/v1/boss/employees/:id/permissions` — Individual permission overrides.
* `GET / PATCH /api/v1/boss/dashboard-config` — Syncs `chartType` (`bar` | `line` | `pie`) and 6 widget visibility toggles to `/boss/dashboard`.

### 5.3 Global Team Chat (`/api/v1/chat` & `/ws/chat`) — `[ALL ROLES]`
* `GET /api/v1/chat/channels` — Group channels (`#Umumy`, `#Satuw & Sklad`, `#Kassa`) + DMs + unread counts.
* `GET /api/v1/chat/channels/:id/messages` — Paginated message history.
* `POST /api/v1/chat/channels/:id/messages` — Send message (supports `#order` tags & attachments).
* `WS /ws/chat` — Real-time events: `message:new`, `presence:update`, `unread:sync`.

### 5.4 Boss AI Assistant & External Server Stubs (`/api/v1/ai` & Webhooks) — `[BOSS ONLY]`
* **Environment Variables:** `EXTERNAL_AI_API_URL=""`, `EXTERNAL_AI_API_KEY=""`
* `GET /api/v1/boss/ai/web-orders-summary` — Proxies to `${EXTERNAL_AI_API_URL}/boss/web-orders-summary` (returns clean `{ status: "AWAITING_CONNECTION", items: [] }` stub if URL is empty).
* `GET /api/v1/boss/ai/daily-staff-digest` — Proxies to `${EXTERNAL_AI_API_URL}/boss/daily-staff-digest` (stubbed until configured).
* `POST /api/v1/boss/ai/query` — Proxies `{ prompt, contextDate }` to external AI server.
* `POST /api/v1/webhooks/external-web-order` — Secured webhook receiver stub for incoming website orders (`#WEB-*`).

### 5.5 Logistics & Import (`/api/v1/logistics`) — `[LOGISTIKACY / BOSS]`
* `GET /api/v1/logistics/dashboard` — KPIs + active shipments summary.
* `GET / POST /api/v1/logistics/orders` & `PATCH /api/v1/logistics/orders/:id/stage`
* `GET /api/v1/logistics/invoices` & `POST /api/v1/logistics/invoices/upload` (parses XLSX/CSV Packing List rows into `import_order_items`).
* `GET /api/v1/logistics/reconciliation/:batchId`
* `PATCH /api/v1/logistics/reconciliation/:batchId/items/:sku` — Update actual loaded qty & resolution.
* `POST /api/v1/logistics/reconciliation/:batchId/discrepancy-act` — Generate Shortage Act PDF.
* `POST /api/v1/logistics/reconciliation/:batchId/finalize` — Lock actual qty & forward to Valuation/Warehouse.
* `GET /api/v1/logistics/valuations/:batchId` & `POST /api/v1/logistics/valuations/:batchId/submit-to-boss`
* `PATCH /api/v1/boss/valuations/:batchId/approve-prices` — **`[BOSS ONLY]`** Sets retail prices and triggers Logo Tiger + Warehouse sync.
* `GET / POST /api/v1/logistics/customs/expenses` & `PATCH /api/v1/logistics/customs/:id/confirm-payment`
* `GET / PATCH /api/v1/logistics/settings` & `GET / PATCH /api/v1/logistics/profile`

### 5.6 Procurement / Snabženets (`/api/v1/procurement`) — `[UPJUNCILIK / BOSS]`
* `GET /api/v1/procurement/dashboard`
* `GET / POST /api/v1/procurement/requests` — Sklad requisitions (`#TL`).
* `POST /api/v1/procurement/requests/:id/convert-to-po` & `POST /api/v1/procurement/requests/merge-urgent`
* `GET / POST /api/v1/procurement/orders` & `PATCH /api/v1/procurement/orders/:id/quotes` (validates min 3 quotes rule).
* `GET / POST /api/v1/procurement/suppliers` & `GET /api/v1/procurement/suppliers/price-compare?sku=`
* `POST /api/v1/procurement/rfq` — Broadcast price inquiry.
* `GET /api/v1/procurement/payments` & `POST /api/v1/procurement/payments/upload`
* `POST /api/v1/procurement/payments/:id/remind-approvers`
* `GET / POST /api/v1/procurement/receiving`
* `POST /api/v1/procurement/receiving/:id/confirm-handover` — Confirms `#ACT`, increments Warehouse stock, syncs Logo Tiger.
* `POST /api/v1/procurement/receiving/:id/discrepancy-act`
* `GET / PATCH /api/v1/procurement/settings` & `GET / PATCH /api/v1/procurement/profile`

---

## 6. Implementation Checklist for Claude (Backend Generation Order)

1. **Bootstrap:** Initialize NestJS + TypeScript + Prisma + PostgreSQL + Redis + Swagger (`/api/docs`).
2. **Auth & RBAC Kernel:** Implement JWT Auth, Device Sessions, Dynamic Role/User Kill-Switch Guard, and Seed Script with all 10 system roles and demo users (`Döwran S.`, `Aman G.`, `Begenç A.`, `Guwanç M.`, `Myrat B.`, etc.).
3. **Boss Control Center:** Build `/api/v1/boss/rbac/*` and `/api/v1/boss/dashboard-config`.
4. **Core Operations Modules:** Build Logistics (`/api/v1/logistics/*`) and Procurement (`/api/v1/procurement/*`) with Excel/PDF helpers and strict Boss approval locks.
5. **Remaining Role Modules:** Wire Seller, Cashier, Accountant, Delivery (GPS), HR, Warehouse, and Commercial Director endpoints.
6. **Real-Time & External Stubs:** Mount Socket.IO `/ws/chat` + Boss AI Assistant empty API proxy & webhook receiver.
