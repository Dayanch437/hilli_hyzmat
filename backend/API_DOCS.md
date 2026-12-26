# Hilli Hyzmat — Backend API Guide (Frontend Handoff)

> **Base URL (Local Dev):** `http://127.0.0.1:8000`
> **Interactive Swagger UI:** `http://127.0.0.1:8000/api/docs/`
> **ReDoc:** `http://127.0.0.1:8000/api/redoc/`
> **OpenAPI JSON/YAML Schema:** `http://127.0.0.1:8000/api/schema/`
> **Logo Tiger Tables Reference:** [backend/LOGO_TIGER_TABLES.md](LOGO_TIGER_TABLES.md)
> **Temporary Baslyk Preview UI (`DEBUG=True`):** `http://127.0.0.1:8000/preview/`

---

## 1. Quick Status Overview

| Module | Prefix | Status | Notes |
|---|---|---|---|
| **Auth & Profile** | `/api/v1/users/` | **Ready** | JWT Login, Refresh (with rotation), Logout (blacklisted), `/me/`, Change Password |
| **Roles & Permissions** | `/api/v1/users/` | **Ready** | `Baslyk`-only dynamic role & per-user permission management |
| **Staff CRUD** | `/api/v1/users/staff/` | **Ready** | Create, search, filter, edit roles, reset password, deactivate |
| **HR Tasks** | `/api/v1/hr/tasks/` | **Ready** | Multi-staff tasks, public tasks, `take`, `leave`, `finish`, object-level visibility |
| **CRM (Leads & Deliveries)** | `/api/v1/crm/` | **Ready** | Pre-sale leads + zero-double-entry Delivery dispatch linked directly to live Logo Tiger invoices |
| **Internal Chat** | `/api/v1/chat/rooms/` | **Ready** | 1-on-1 DM (auto-reused) & group rooms, messages, unread count, mark read (REST) |
| **Logo Tiger Dashboards** | `/api/v1/tiger/` | **Ready** | Live read-only MSSQL dashboards (**`Baslyk` only**) |
| **NFC Attendance & Leave** | `/api/v1/attendance/` | **Planned** | Models & Admin are ready; REST endpoints coming next |

---

## 2. Authentication & Headers

All endpoints (except `/login/`, `/refresh/`, `/api/docs/`, `/api/redoc/`, `/api/schema/`) require a JWT Bearer token:

```http
Authorization: Bearer <access_token>
Content-Type: application/json
```

- **Time zone:** datetimes are returned in Turkmenistan time with an explicit offset (`+05:00`)
- **Access token lifetime:** `60 minutes`
- **Refresh token lifetime:** `7 days` (rotated & old refresh token blacklisted on every `/refresh/`)
- **Dev Superuser / Baslyk Account:** create your own with `uv run python manage.py createsuperuser`

### Frontend Role & Permission Gating
`/api/v1/users/login/` and `/api/v1/users/me/` return:

```json
{
  "id": 7,
  "username": "admin",
  "email": "",
  "phone_number": null,
  "first_name": "",
  "last_name": "",
  "roles": ["Baslyk"],
  "is_baslyk": true,
  "tiger_salesman_ref": null,
  "tiger_account_code": "",
  "permissions": [],
  "is_staff": true,
  "is_active": true,
  "date_joined": "2026-12-22T06:17:00Z"
}
```

- Show the **Logo Tiger Executive Dashboard** and **Roles/Permissions Management** tabs **only when `user.is_baslyk === true`**.
- For other sections, check `user.is_baslyk || user.roles.includes(...) || user.permissions.includes("app.codename")`.

### Standard Error Codes
- `400 Bad Request` — validation error or invalid query param
- `401 Unauthorized` — missing/expired access token (call `/api/v1/users/refresh/`, or redirect to login)
- `403 Forbidden` — authenticated, but missing role/permission (e.g., non-`Baslyk` calling `/api/v1/tiger/*`)
- `404 Not Found` — record does not exist or is outside user's object-level scope
- `503 Service Unavailable` — Logo Tiger SQL Server is temporarily unreachable (only on `/api/v1/tiger/*`)

---

## 3. Ready Endpoints Reference

### 0. Saýlan App Contract — Step 1 (no trailing slash)

Paths and fields follow `frontend/saylan-crm/BACKEND_API_CONTRACT.md`. The login token lasts 12 hours.

| Method | Path | Access | Body / Response |
|---|---|---|---|
| `POST` | `/api/v1/auth/login` | Public | `{"username", "password"}` (username or phone) → `{"success", "token", "user"}` |
| `GET` | `/api/v1/auth/me` | Auth | `AuthUser` + `panels`, `permissions`, `mustChangePassword` |
| `POST` | `/api/v1/auth/change-password` | Auth | `{"currentPassword", "newPassword"}`; ends the person's other sessions |
| `POST` | `/api/v1/auth/sessions/revoke-others` | Auth | Ends every session except this one |
| `GET`, `POST` | `/api/v1/boss/rbac/roles` | `Baslyk` | `POST`: `{"name", "permissions", "clonedFromId?"}` → `{"success", "role"}` |
| `DELETE` | `/api/v1/boss/rbac/roles/{id}` | `Baslyk` | Custom roles without staff only |
| `PATCH` | `/api/v1/boss/rbac/roles/{id}/toggle` | `Baslyk` | `{"enabled"}`; staff whose roles are all off cannot sign in |
| `PUT` | `/api/v1/boss/rbac/roles/{id}/permissions` | `Baslyk` | `{"permissions": {...10 switches}}` |
| `GET`, `POST` | `/api/v1/boss/employees` | `Baslyk` | `?search=`; `POST`: `{"fullName", "phone", "roleKey"}` → `{"success", "employee", "temporaryPassword"}` |
| `PATCH` | `/api/v1/boss/employees/{id}/toggle-status` | `Baslyk` | `{"active"}` |
| `PUT` | `/api/v1/boss/employees/{id}/permissions` | `Baslyk` | Personal switches; they replace the role's switches |
| `GET`, `PATCH` | `/api/v1/boss/dashboard-config` | `Baslyk` | `{"chartType", "widgets"}` |

**Step 2: home, tasks, chat**

| Method | Path | Access | Body / Response |
|---|---|---|---|
| `GET` | `/api/v1/boss/dashboard` | `Baslyk` | `kpi`, `recent_sales` (Tiger), `live_staff` (empty until attendance). `net_profit` = today's sales minus cost of goods; `0` with `cost_missing: true` while Tiger has no cost prices |
| `GET` | `/api/v1/sales/weekly` | `Baslyk` | Last 7 days ending today: `{day, date, amount, label, highlight}` |
| `GET`, `POST` | `/api/v1/boss/directives` | `Baslyk` | `POST`: `{"employee_id", "text", "priority", "deadline", "whatsapp_sync"}`; `employee_id` is a staff id, `all`, or `dept-satyjy`, `dept-kassir`, `dept-delivery`, `dept-warehouse`, `dept-accountant`, `dept-commercial`, `dept-logistics`, `dept-hr`, `dept-procurement`, `dept-tiger` |
| `GET` | `/api/v1/seller/directives` | Auth | The signed-in person's own directives, for any role; marks them as seen |
| `PATCH` | `/api/v1/seller/directives/{id}/status` | Recipient | `{"status": "Ýerine ýetirilýär" \| "Tamamlandy"}` |
| `POST` | `/api/v1/seller/directives/{id}/report` | Recipient | `{"note", "sub_steps", "photo_name"}`; completes the directive |
| `GET` | `/api/v1/chat/channels` | Auth | `{channels, staff, onlineCount, totalUnread}` |
| `GET`, `POST` | `/api/v1/chat/channels/{id}/messages` | Members | Ids: `ch-general`, `ch-sales-warehouse`, `ch-cashier`, `dm-{staffId}`, `room-{id}` |

A directive for several people completes when all of them finish. Tiger being down returns `503` with `code: "tiger_unavailable"`, never zeros. WhatsApp messages are not sent.

**Step 3: one order through four panels**

`pending_payment` → `paid` → `prepared` → `loaded` → `on_way` → `installed` → `completed` (or `rejected` by the cashier). A step out of order returns `409` with `code: "order_state"`.

| Method | Path | Panel | Notes |
|---|---|---|---|
| `GET` | `/api/v1/inventory`, `/inventory/{code}` | Seller, warehouse, commercial | Products in stock (all matches with `?search=`); `?category=`, `?status=`. Stock = Tiger minus app sales not yet entered in Tiger |
| `GET`, `POST` | `/api/v1/seller/sales` | Seller | Own sales. The price always comes from Tiger. `address` is optional and separate from `note` |
| `GET` | `/api/v1/seller/dashboard` | Seller | `plan_tmt` is one day's share of the month's plan; `bonus_earned` follows `Baslyk`'s rule; `bonus_missing` when Tiger is down |
| `POST` | `/api/v1/seller/quick-lead`, `/seller/customers` | Seller | Quick sale, visit or price inquiry |
| `GET` | `/api/v1/cashier/dashboard`, `/pending-payments`, `/transactions`, `/x-report`, `/z-report` | Cashier | Own shift; `Baslyk` sees everyone's |
| `POST` | `/api/v1/cashier/payments/{id}/accept`, `/confirm`, `/reject`, `/payments/manual` | Cashier | |
| `POST` | `/api/v1/cashier/z-report/close` | Cashier | Closes own shift; opening balance is always 0 |
| `GET` | `/api/v1/warehouse/dashboard`, `/warehouse/loading` | Warehouse | Waiting orders and those loaded today |
| `PATCH` | `/api/v1/warehouse/loading/{id}/checklist` | Warehouse | `{"itemId", "checked"}` |
| `POST` | `/api/v1/warehouse/loading/{id}/dispatch`, `/warehouse/orders/{id}/prepare` | Warehouse | |
| `GET` | `/api/v1/delivery/dashboard`, `/delivery/orders` | Driver | Free loaded orders plus own ones |
| `PATCH` | `/api/v1/delivery/orders/{id}/step` | Driver | `loaded` or `departed` makes the order theirs; `photo_uploaded` needs an uploaded photo first |
| `POST` | `/api/v1/delivery/orders/{id}/complete`, `/signature` | Driver | The signature is a name and time, no image |

**Other pages of these four panels**

| Path (`/api/v1/...`) | Notes |
|---|---|
| `seller/checklist`, `seller/tasks`, `cashier/checklist`, `delivery/checklist/{id}` | Daily duties; everyone gets a fresh copy each day. `Baslyk` edits them in the admin site |
| `seller/profile`, `cashier/profile`, `warehouse/profile`, `delivery/profile` | Name, phone (also the login), email and preferences |
| `cashier/settings`, `warehouse/settings`, `delivery/settings` | Saved per person. Switches nothing implements (2FA, auto-sync, WhatsApp, GPS) always stay off |
| `seller/bonuses`, `cashier/bonuses`, `delivery/bonuses` | The sales bonus by `Baslyk`'s rule and awards given by hand |
| `cashier/tiger-sync`, `/run`, `warehouse/logo-tiger/status`, `/sync`, `/test-connection` | Show what the operator has entered; sync only checks that Tiger answers |
| `warehouse/inventory`, `warehouse/inventory/{code}/location` | Tiger stock plus shelf places. Changing stock or adding a product is refused |
| `warehouse/movements`, `warehouse/inbound` | Notes for the Tiger operator; they do not change stock |
| `warehouse/supplier-order` | Every product becomes a purchasing request; `Satyn Alma` and `Logistikacy`, or `Baslyk` if there are none, also get a task |
| `warehouse/audit`, `/scan`, `/{id}/finalize` | Inventory count against Tiger; the first scan starts one |
| `delivery/photos`, `delivery/orders/{id}/photos` | Upload is `multipart/form-data` with `file` (JPG, PNG, WEBP, max 10 MB) |
| `delivery/photos/{id}/file` | The picture; only for the driver, the seller and `Baslyk` |
| `delivery/vehicle-tools`, `/tools/confirm`, `/vehicle/report-issue` | Vehicles are entered in the admin site |
| `delivery/route`, `delivery/vehicles` | Empty lists: no map positions or GPS |

Not possible yet, always `409` with `code: "not_available"`: every `export` and `export-pdf`, `waybill-pdf`, `cashier/printer/test`, `delivery/route/optimize`, `POST warehouse/inventory`.

**Step 4: accountant** (`cashRegister` switch; payroll and profit also need `accountingPayroll`)

| Path (`/api/v1/accountant/...`) | Notes |
|---|---|
| `dashboard`, `expenses` | `hidden` lists the figures this person may not see; their value is then `0` |
| `balance`, `accounts` | Tiger cashboxes and bank accounts. USD accounts carry `balanceUsd` and stay out of the TMT totals |
| `transactions`, `sales-revenue`, `expenses` | This month from Tiger, after the entries still waiting for the operator |
| `POST transactions`, `transfers`, `revenue`, `expenses`, `payroll/advance` | Saved as a note for the Tiger operator; balances do not change until it is entered |
| `payroll`, `payroll/approve` | Tiger accounts `335.*`. Approving records a check; it pays nobody |
| `reports-tax`, `tax/submit` | Taxes paid this quarter. The tax owed is not calculated; submitting only makes a note |
| `report/send` | Sends the month's figures to every `Baslyk` in the team chat |
| `tiger-sync` | Compares each app sale with the invoice number and total the operator entered |
| `tiger-sync/force`, `tiger-test` | Only check that Tiger answers |
| `settings`, `profile` | Tiger's address and login are never sent |

Always `409` `not_available`: `POST accounts`, `backup`, `tiger-sync/export`.

**Step 5: commercial director** (`salesOrders` switch; prices, discounts and contracts also need `pricesDiscounts`; cost and profit need `accountingPayroll`)

| Path (`/api/v1/commercial/...`) | Notes |
|---|---|
| `dashboard` | Month sales from Tiger, sellers, Tiger operators, waiting approvals |
| `approvals/{id}/approve`, `/reject` | `{"note"}`. Ids: `d12` is a discount, `p5` a price proposed by the operator. A second answer returns `409` `already_decided` |
| `discounts/{id}/decision` | `{"decision": "approve" \| "reject", "note"}` |
| `sellers?month=2026-12` | Tiger sellers plus app sellers. Id is the staff id, or `t{number}` for a Tiger seller without an app account |
| `sellers/{id}/target` | `{"planTmt"}`, this month unless `?month=`; `0` removes the plan |
| `directives`, `sellers/{id}/directive` | Only to sellers and Tiger operators who have an account. A plan sent along is saved for this month |
| `pricing`, `?search=` | Products in stock. `hidden` lists what this person may not see; the value is then `0` |
| `PATCH pricing/{sku}` | `{"salePriceTmt", "maxDiscountPercent"}`. The limit works at once; the price waits for the operator and sales keep the old one until then |
| `customers?segment=vip\|new&status=&search=` | At most 500, latest buyers first. Tiger has no VIP mark: posting a phone it knows marks that customer |
| `contracts` | Waits for the operator |
| `reports?period=2026-12` | `costMissing: true` when Tiger has costs for less than 90% of the sales; profit is then `0` |
| `reports/send-to-boss` | Sends the month's sales to every `Baslyk` in the team chat, without profit |
| `logo-tiger/operations` | What the operator entered and what waits |
| `logo-tiger/price-lists/{id}/approve`, `/reject` | Also under `logo-tiger/operations/{id}/...`; prices only |
| `logo-tiger/refresh-prices`, `/sync`, `/test-connection` | Only check that Tiger answers |
| `settings`, `profile` | The rules chosen in settings are notes; the discount limit is fixed |

Always `409` `not_available`: `reports/export`.

**Discounts.** The director may approve up to 10% (or the product's lower limit); above that only `Baslyk`. Nobody approves their own request.

| Method | Path | Notes |
|---|---|---|
| `GET`, `POST` | `/api/v1/seller/discount-requests` | `{"item_id", "quantity", "percent", "customer_name", "reason"}` |
| `POST` | `/api/v1/seller/sales` | Add `discount_request_id` of an approved request: one sale, same product, no more pieces than asked |

**Step 6: logistics.** One shipment is both the "order" and the "batch". Its id is `IMP-2026-48`; the invoice number works too.

`orders` → `invoices/upload` → `reconciliation/{id}/finalize` → `valuations/{id}/submit-to-boss` → `boss/valuations/{id}/approve`. A step out of order returns `409` `shipment_state`, and `detail` says what is missing.

| Path (`/api/v1/logistics/...`) | Notes |
|---|---|
| `dashboard`, `orders`, `invoices`, `customs` | Lists and figures |
| `POST orders`, `POST batches` | `batches` with `orderId` gives an invoice to an order made earlier. `customsLogisticsUsd` is a plan; the first real expense replaces it |
| `PATCH orders/{id}/stage` | `1` factory, `2` on the road, `3` customs, `4` warehouse |
| `POST invoices/upload` | JSON with `parsedLineItems`, or `multipart/form-data` with `invoice` (PDF) and `packingList` (XLSX, CSV; max 10 MB) |
| `batches/{id}/files/invoice`, `/packing-list` | The uploaded files |
| `reconciliation/{id}` | An unknown id answers with the next shipment to count |
| `reconciliation/{id}/items/{sku}`, `/discrepancy-act`, `/finalize` | With a difference, `finalize` needs the act and every differing line confirmed. The act is recorded; there is no PDF, so `actFileName` is empty |
| `valuations/{id}`, `/submit-to-boss`, `/remind-boss` | Submitting needs a product list, not only a total quantity |
| `batches/{id}/submit-valuation`, `/notify-warehouse` | The first is the same as `submit-to-boss`; the second gives the warehouse a task |
| `customs/expenses`, `customs/{id}/confirm-payment` | Paying notes the sum in TMT for the accountant, who sees it as a waiting expense |
| `settings` | One set for the company. A new rate or rule recalculates every shipment Baslyk has not approved |
| `integrations/test`, `profile` | |

Columns of the product file: `sku`, `name`, `invoice_qty`, `packing_qty`, `price_usd`, and `weight_kg` and `volume_m3` of one piece. A later file with only `sku` and `qty` counts what was loaded.

**Step 7: HR** (salaries need `accountingPayroll`)

| Path (`/api/v1/hr/...`) | Notes |
|---|---|
| `dashboard`, `employees`, `employees/{id}` | Active people except `Baslyk`. `hidden` lists empty fields: `attendance` and `leave` for everyone, `salary` without the switch |
| `POST employees` | A seller, warehouse worker or driver gets a login and a `temporaryPassword`, shown once. For any other position `temporaryPassword` is `null`, and `Baslyk` gives the role |
| `PATCH employees/{id}` | Also `department`, `hiredDate`, `contractNumber`. A new title does not change the role |
| `documents/upload` | `multipart/form-data`: `file` (PDF, JPG, PNG; max 10 MB), `title`, `employeeId`, `kind` (`passport`, `contract`, `other`) |
| `documents/{id}/file`, `candidates/{id}/resume` | Only for HR and `Baslyk` |
| `recruitment`, `POST vacancies`, `PATCH vacancies/{id}` | `{"status": "Aktiw" \| "Ýapyk"}` opens or closes a vacancy |
| `POST candidates` | `{"vacancyId", "fullName", "phone", "experience", "city"}` and an optional `resume` file |
| `candidates/{id}/interview`, `/hire`, `/reject` | Hiring creates the employee and may return `temporaryPassword` |
| `payroll-kpi?month=` | KPI is the plan completion of sellers; other people have `0` |
| `payroll-kpi/send-to-accountant` | Freezes the month's KPI, without salaries, and gives the accountant a task. The accountant sees it as `hrSheet` in `accountant/payroll` |
| `settings`, `profile` | Working rules are notes |

Attendance, leave and `tabel/export` answer `409` `not_available`.

**Baslyk's pages**

| Method | Path (`/api/v1/boss/...`) | Notes |
|---|---|---|
| `GET` | `bonuses?period=2026-12` | Sellers and staff with the month's bonus |
| `POST` | `bonuses` | Award by hand: `{"period", "rowId", "amountTmt", "reason"}` |
| `POST` | `bonuses/{rowId}/approve` | `{"period"}`; freezes the amount |
| `PUT` | `bonus-rule` | `{"tiers": [{"minPlanPercent", "ratePercent"}]}`; this month and later |
| `GET` | `sales-archive?period=`, `monthly-report?period=` | Tiger figures; `costMissing` when Tiger has no cost prices yet |
| `GET`, `PATCH` | `settings`, `profile` | Settings are one set for the company |
| `POST` | `tiger-sync`, `integrations/{id}/test` | Reads Tiger only |
| `POST` | `backup` | Runs `BACKUP_COMMAND`; `409` when it is not set |
| `PATCH` | `directives/{id}/status` | `{"status": "Tamamlandy"}` closes a task for everyone |

**Import prices** (`Baslyk`)

| Method | Path | Notes |
|---|---|---|
| `GET` | `/api/v1/boss/valuations` | `{pendingCount, batches: [{batch, items}]}`: waiting ones, then this month's approved ones |
| `POST` | `/api/v1/boss/valuations/{id}/approve` | `{"items": [{"sku", "bossPriceTmt"}]}` for every product. New prices go to the operator's list and the warehouse gets a task |
| `POST` | `/api/v1/boss/valuations/{id}/return` | `{"note"}`: back to logistics for correction |

**Purchasing** (panel `UPJUNCILIK`, role `Satyn Alma`). Ids look like `PO-2026-108`, `TL-…` (request), `HF-…` (invoice), `ACT-…` (goods). A step out of order returns `409` `order_state`.

| Path (`/api/v1/procurement/...`) | Notes |
|---|---|
| `dashboard`, `orders`, `suppliers`, `payments`, `profile` | Purchasing and `Baslyk` |
| `requests`, `receiving`, `receiving/{id}/...` | The warehouse too |
| `requests/{id}/convert-to-po`, `requests/merge-urgent` | The order starts with the estimated cost and the cheapest known supplier |
| `POST orders/{id}/quotes`, `PATCH orders/{id}/quotes` | Add an offer; choose one with `{"recommendedQuoteId"}`. Only before the order is sent |
| `orders/{id}/submit-approval` | Waits for `Baslyk`, then for the commercial director |
| `suppliers/price-compare?sku=` | Suppliers with a price for the same code |
| `payments/upload` | Needs an approved order. Goes to the accountant, or to `Baslyk` when the invoices exceed the order. `50% Awans` pays half |
| `receiving/{id}/confirm-handover` | Goods go to the operator's list as a movement |
| `settings` | Only `Baslyk` may change `maxOrderLimitTmt`; it has no effect, every order needs approval |
| `rfq`, `rfq/broadcast`, `orders/{id}/send-whatsapp` | `409` `not_available`: the server cannot write to suppliers |

| Method | Path | Access | Notes |
|---|---|---|---|
| `GET` | `/api/v1/boss/purchase-orders` | `Baslyk` | `{pendingCount, items}`; every order that was ever sent |
| `POST` | `/api/v1/boss/purchase-orders/{id}/decision` | `Baslyk` | `{"decision": "approve"\|"reject", "reason"}`; `reject` needs a reason |
| `GET` | `/api/v1/commercial/purchase-orders` | Commercial director | Orders `Baslyk` approved |
| `POST` | `/api/v1/commercial/purchase-orders/{id}/decision` | Commercial director | `{"decision": "accept"\|"return", "reason"}` |
| `GET` | `/api/v1/boss/purchases` | `Baslyk` | `{payments}`: invoices above their order |
| `POST` | `/api/v1/boss/purchase-payments/{id}/approve`, `/reject` | `Baslyk` | `{"note"}`, required for `reject` |
| `GET` | `/api/v1/accountant/purchase-payments` | Accountant | Invoices to pay |
| `POST` | `/api/v1/accountant/purchase-payments/{id}/pay` | Accountant | Notes an expense for the operator |
| `PATCH` | `/api/v1/procurement/suppliers/{id}` | Purchasing | Not in the contract |

**Live events:** `ws://<server>/ws/chat?token=<login token>`. The server sends `message`, `unread`, `presence` and `notification`; it accepts nothing. A wrong or ended login is refused, and an open connection closes with `4401` within 30 seconds. While connected a person is online; when the last tab closes they are offline at once. Without a live connection, activity in the last five minutes counts as online.

It runs as its own service (`deploy/hilli-live.service`) next to Gunicorn, with Redis between them. If it stops, everything still works by asking the API. For development: `uv run uvicorn core.asgi:application --port 8080`.

**Notifications** (the bell; everyone sees only their own)

| Method | Path | Notes |
|---|---|---|
| `GET` | `/api/v1/notifications` | `{unreadCount, items}`; the latest 50 with `kind` (`chat`, `task`, `order`, `approval`) and `target` |
| `POST` | `/api/v1/notifications/{id}/read`, `/notifications/read-all` | |

New sale: cashiers. Paid: warehouse. Loaded: drivers. Direct message or task: its recipients. Discount or price proposal: whoever may decide. Supplier invoice: accountants. There is no push outside the app.

**For the Tiger operator** (the `TIGER_OPERATOR` panel or the `logoTigerErp` switch):

| Method | Path | Notes |
|---|---|---|
| `GET` | `/api/v1/crm/tiger-queue/` | Paid sales not in Tiger yet; `?entered=true` for finished ones |
| `POST` | `/api/v1/crm/tiger-queue/{id}/entered/` | `{"fiche_no"}` after typing the sale into Tiger |
| `GET` | `/api/v1/crm/tiger-queue/movements/` | Goods noted by the warehouse; same `/{id}/entered/` |
| `GET` | `/api/v1/crm/tiger-queue/finance/` | Income, expenses, transfers and advances noted by the accountant; same `/{id}/entered/` |
| `GET`, `POST` | `/api/v1/crm/tiger-queue/prices/` | Approved new prices; same `/{id}/entered/`. `POST {"item_code", "new_price", "note"}` proposes one to the commercial director |
| `GET` | `/api/v1/crm/tiger-queue/customers/` | New customers; `fiche_no` is their account code in Tiger |
| `GET` | `/api/v1/crm/tiger-queue/contracts/` | Contracts; same `/{id}/entered/` |

**Enforced now:** `salesOrders` (leads, Tiger invoices, seller panel), `warehouseStock` (stock, warehouse panel), `cashRegister` (cashier panel), `logoTigerErp` (Tiger queue), `pricesDiscounts` (approvals, prices, contracts), `accountingPayroll` (payroll, profit), `createEdit` (saving in those panels), `deleteData` (deleting leads, deliveries, tasks). The other switches take effect when their modules are built.

### A. Auth & Profile (`/api/v1/users/`)

| Method | Path | Access | Body / Response |
|---|---|---|---|
| `POST` | `/api/v1/users/login/` | Public | Body: `{"username", "password"}` → `{"access", "refresh", "user"}` |
| `POST` | `/api/v1/users/refresh/` | Public | Body: `{"refresh"}` → `{"access", "refresh"}` |
| `POST` | `/api/v1/users/logout/` | Auth | Body: `{"refresh"}` → `{"detail": "Successfully logged out."}` |
| `GET`, `PATCH` | `/api/v1/users/me/` | Auth | Current profile; `PATCH` accepts only `first_name`, `last_name`, `email`, `phone_number` |
| `POST` | `/api/v1/users/change-password/` | Auth | Body: `{"old_password", "new_password"}` |

---

### B. Roles, Permissions & Staff CRUD (`/api/v1/users/`)

| Method | Path | Access | Query / Body |
|---|---|---|---|
| `GET` | `/api/v1/users/permissions/` | `Baslyk` | Lists assignable permissions (`id`, `app_label`, `model`, `codename`, `code`, `name`) |
| `GET`, `POST` | `/api/v1/users/roles/` | `Baslyk` | Create role: `{"name": "Manager", "permissions": ["hr.view_task"]}` |
| `GET`, `PATCH`, `DELETE` | `/api/v1/users/roles/{id}/` | `Baslyk` | Update role name or `permissions` list (`["app_label.codename", ...]`) |
| `PATCH` | `/api/v1/users/staff/{id}/permissions/` | `Baslyk` | Grant/revoke direct permissions on a staff user: `{"permissions": [...]}` |
| `GET` | `/api/v1/users/staff/` | `Baslyk` / HR / `users.view_staff` | Query: `?search=`, `?role=Suruji`, `?is_active=true\|false` |
| `POST` | `/api/v1/users/staff/` | `Baslyk` / HR / `users.add_staff` | Body: `{"username", "password", "first_name", "last_name", "phone_number", "email", "role_ids": [1, 2], "tiger_salesman_ref", "tiger_account_code"}` |
| `GET`, `PATCH`, `DELETE` | `/api/v1/users/staff/{id}/` | `Baslyk` / HR / `users.*` | `DELETE` soft-deactivates (`is_active=false`). Only `Baslyk` can modify `Baslyk`/superuser accounts, assign the `Baslyk` role, or change `is_staff` |
| `POST` | `/api/v1/users/staff/{id}/reset-password/` | `Baslyk` / HR (finance staff: `Baslyk` only) | Body: `{"new_password"}`, or `{}` to get a `temporary_password` back |

---

### C. HR Tasks (`/api/v1/hr/tasks/`)

**Statuses:** `pending` | `in_progress` | `completed` | `cancelled`

| Method | Path | Access | Query / Body |
|---|---|---|---|
| `GET` | `/api/v1/hr/tasks/` | Auth (scoped) | Query: `?status=`, `?is_public=true\|false`, `?mine=true`, `?search=` |
| `POST` | `/api/v1/hr/tasks/` | Auth | Body: `{"title", "description", "deadline", "is_public", "assigned_to_ids": [2, 3]}` |
| `GET`, `PATCH`, `DELETE` | `/api/v1/hr/tasks/{id}/` | Assignee / Creator / `Baslyk` (public tasks: `GET` for everyone) | `DELETE` soft-deletes (`is_deleted=true`) |
| `POST` | `/api/v1/hr/tasks/{id}/take/` | Auth (public or participant) | Adds current user to `assigned_to`, sets `in_progress` & initial `taken_at` |
| `POST` | `/api/v1/hr/tasks/{id}/leave/` | Assignee / Manager | Removes current user from `assigned_to` |
| `POST` | `/api/v1/hr/tasks/{id}/finish/` | Assignee / Creator / Manager | Marks `completed` and sets `finished_at` |

---

### D. CRM — Leads & Zero-Double-Entry Deliveries (`/api/v1/crm/`)

**Lead Sources:** `instagram` | `phone` | `walk_in` | `referral` | `other`
**Lead Stages:** `new` | `contacted` | `negotiation` | `won` | `lost`
**Delivery Statuses:** `pending` | `picked_up` | `in_transit` | `delivered` | `cancelled`

| Method | Path | Access | Query / Body |
|---|---|---|---|
| `GET`, `POST` | `/api/v1/crm/leads/` | Auth (scoped) | Query: `?stage=`, `?source=`, `?search=` |
| `GET`, `PATCH`, `DELETE` | `/api/v1/crm/leads/{id}/` | Owner / Manager | `Kommersial Direktor` & `Baslyk` see all |
| `GET` | `/api/v1/crm/tiger-invoices/` | `Satyjy` / `Operator Tiger` / Manager | Live recent Logo Tiger sales invoices (`?date_from`, `?date_to`, `?search`, `?branch`) annotated with `delivery_id` & `delivery_status` |
| `GET` | `/api/v1/crm/tiger-invoices/{invoice_ref}/` | Dispatcher or Assigned Driver | Single Logo Tiger invoice header + exact line `items` read live from `STLINE` |
| `GET`, `POST` | `/api/v1/crm/deliveries/` | `GET`: Auth (scoped); `POST`: `Satyjy` / `Operator Tiger` / Manager / `crm.add_delivery` | `POST` body: `{"tiger_invoice_ref": 12345, "assigned_staff_ids": [5], "delivery_address": "...", "note": "..."}` — auto-fills fiche #, customer name, phone & address from Logo Tiger |
| `GET`, `PATCH`, `DELETE` | `/api/v1/crm/deliveries/{id}/` | Assigned Staff / Creator / Manager | Detail response includes live `items` & `invoice_total` from Logo Tiger. `tiger_invoice_ref` cannot be changed after creation |
| `POST` | `/api/v1/crm/deliveries/{id}/pickup/` | Assigned Staff / Manager | Marks `picked_up` & sets `picked_up_at` |
| `POST` | `/api/v1/crm/deliveries/{id}/deliver/` | Assigned Staff / Manager | Marks `delivered` & sets `delivered_at` |

---

### E. Internal Chat (`/api/v1/chat/rooms/`)

| Method | Path | Access | Body / Notes |
|---|---|---|---|
| `GET` | `/api/v1/chat/rooms/` | Participant | Returns user's chats with `participants`, `last_message`, and `unread_count` |
| `POST` | `/api/v1/chat/rooms/` | Auth | DM: `{"is_group": false, "participant_ids": [2]}` (reuses existing DM if found); Group: `{"is_group": true, "name": "Warehouse", "participant_ids": [2, 3]}` |
| `GET`, `PATCH`, `DELETE` | `/api/v1/chat/rooms/{id}/` | Participant | Soft-delete on `DELETE` |
| `GET`, `POST` | `/api/v1/chat/rooms/{id}/messages/` | Participant | `POST` body: `{"text": "Salam!"}` |
| `POST` | `/api/v1/chat/rooms/{id}/read/` | Participant | Marks unread messages as read → `{"marked_read": 3}` |

---

### F. Logo Tiger Live Dashboards (`/api/v1/tiger/`) — **`Baslyk` Only**

All endpoints below are live read-only MSSQL queries with 30s server-side caching and return **`403`** for non-`Baslyk` users:

| Method | Path | Query Params | Returns |
|---|---|---|---|
| `GET` | `/api/v1/tiger/dashboard/cashflow/` | `date_from`, `date_to` (`YYYY-MM-DD`) | `cashboxes` (7 active TMT/USD), `summary` (income/outcome/net TMT & USD), `by_category`, `daily` |
| `GET` | `/api/v1/tiger/dashboard/sales/` | `date_from`, `date_to`, `branch` (`0`\|`1`\|`2`) | `summary` (net revenue, returns, invoices, cost), `by_branch`, `by_salesperson`, `daily` |
| `GET` | `/api/v1/tiger/stock/` | `search`, `warehouse`, `in_stock_only`, `limit`, `offset` | `warehouses` (14 locations) + `results` (`item_code`, `item_name`, `barcode`, `unit`, `price`, `warehouse_name`, `onhand`) |
| `GET` | `/api/v1/tiger/clients/balances/` | `type` (`all`\|`customer`\|`supplier`), `search`, `non_zero_only`, `limit`, `offset` | `summary` (receivables & payables TMT/USD) + `results` (`code`, `name`, `phone`, `balance_tmt`, `balance_usd`) |
| `GET` | `/api/v1/tiger/alerts/` | `limit` | `negative_stock_count`, `negative_stock`, `cashbox_errors_count`, `cashbox_errors` |
| `GET` | `/api/v1/tiger/staff/` | `search`, `active_days` (e.g. `60`), `non_zero_only`, `limit`, `offset` | `results` (`335.*` payroll staff with balances & `last_payroll_date`) + `salespeople` (`LG_SLSMAN`) |
| `GET` | `/api/v1/tiger/staff/{account_code}/ledger/` | `limit` | Single `335.*` employee salary & `AWANS` ledger history (`staff` + `entries`) |

---

## 4. Coming Next (Not Yet Exposed on API)
- **NFC Attendance (`/api/v1/attendance/`)**:
  - `POST /api/v1/attendance/nfc/tap/` (tap card UID → auto check-in/out with 60s anti-double-tap cooldown)
  - `nfc-cards/`, `schedules/`, `records/` (+ `my/`), `leaves/` (+ `approve/`, `reject/`)
- **CORS (`django-cors-headers`)**: Will be enabled once the frontend app origin (e.g., `http://localhost:5173` or `http://localhost:3000`) is created in `frontend/`.
