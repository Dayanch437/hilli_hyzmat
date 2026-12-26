# Saýlan Mebel CRM — Backend Integration & API Contract (`bahadev` → `main`)

This document is the authoritative **Frontend ↔ Backend Contract** for **Saýlan Mebel CRM** (`frontend/saylan-crm/`).  
Every endpoint, HTTP method, role enum, RBAC rule, cross-panel workflow, and TypeScript response contract expected by the frontend is documented below so the backend can match the frontend 1-to-1 without breaking any screen.

---

## 0. Backend Handoff & Changelog (For Backend Dev / Agent)

> **Instructions for Backend Developer & Backend AI Agent:**  
> Whenever the frontend adds, renames, or adjusts an endpoint, payload field, or role code, a dated row is added to the top of the table below with an explicit `Backend Action` status. Always check this section first after pulling `bahadev`.

### Current Sync Snapshot (`2026-12-26`)
- **Frontend `apiClient` calls**: `265` unique `(METHOD, PATH)` pairs (`243` before + `22` new Boss / approval / rights calls below; counted from the source code).
- **Routed in Backend (`backend/api/v1/app/urls.py` + `/users/staff/:id/`)**: `135 / 265` (`125` live + `10` stubbed `409 not_available`).
- **Pending Backend Implementation (`130 / 265`)**: Procurement (`29`), Commercial (`28`), HR (`25`), Logistics (`24`), Boss (`20`), plus shared (`GET /attendance`, `GET /bonuses`, `GET /employees`, `GET /checklists/:role`).
- With the mock fallback off, a screen whose endpoint is missing now shows an error with a retry button. It no longer shows made-up numbers or an endless spinner.

### Changelog & Action Items

| Date | Scope | Change (Old → New / Added) | Backend Action Required |
| --- | --- | --- | --- |
| `2026-12-26` | **Reclamations & Accountant 4-Way Reconciliation** | Added `GET/POST /reclamations`, `PATCH /reclamations/:id/resolve` (mounted in `/boss/approvals` 4th tab) and `GET /accountant/reconciliation` (4-way CRM ↔ 1 Kassa ↔ 1 Sklad ↔ Logo Tiger panel in `/accountant/tiger-sync`). | **Implement `Reclamation` & `GET /accountant/reconciliation` (`BACKEND_BUSINESS_PROCESS_SPEC.md` §1.6 & §4).** |
| `2026-12-26` | **City Dispatch & 3 Separate Crew Roles** | Added `logistics.dispatch` (`/logistics/dispatch`) + endpoints `GET /dispatch/orders`, `POST /dispatch/trips` (separate `driver_id`, `loader_ids[]`, `assembler_ids[]`), `PATCH /dispatch/orders/:id/reschedule`, `POST /delivery/trips/:id/load-confirm`, `POST /delivery/trips/:id/fuel-log`, `POST /delivery/orders/:id/assembly-complete`. No driver COD/cash collection. | **Implement `DeliveryTrip` & `DeliveryEvent` (`BACKEND_BUSINESS_PROCESS_SPEC.md` §1.5 & §4).** |
| `2026-12-26` | **Warehouse Box Complectation (`1/N..N/N`)** | `WarehouseLoadingOrder` accepts optional `packages[]` (`{ boxIndex, boxTotal, barcode?, status }`) and `statuses` (`payment`, `production`, `warehouse`, `delivery`, `tiger`); added `POST /warehouse/orders/:id/scan-package` (`{ box_index, barcode?, status? }`). Dispatch button locks while any box is missing. | **Implement `OrderItemPackage` & `POST /warehouse/orders/:id/scan-package` (`BACKEND_BUSINESS_PROCESS_SPEC.md` §1.2 & §4).** |
| `2026-12-26` | **Production & Custom Orders (`ONUMCILIK`)** | Added 12th panel `ONUMCILIK` (`/production/dashboard`, section `production.dashboard`) and endpoints `GET/POST /production/orders`, `PATCH /production/orders/:id/stage`, `POST /production/orders/:id/drawing` (`multipart/form-data`). | **Map `Operator Onumculik` / `Zamersik` to `ONUMCILIK` panel and implement `BACKEND_BUSINESS_PROCESS_SPEC.md` §1.3 & §4.** |
| `2026-12-26` | **2 Magazin, Zakaz görnüşi & Rezerv** | `POST /seller/sales` now sends optional `branch_code` (`MAG-1 \| MAG-2`) and `order_kind` (`stock \| production \| custom`); `SellerSaleItem` & `BossArchiveSaleRow` accept optional `branchCode`, `orderKind`; added `POST /inventory/reserve` & `DELETE /inventory/reserve/:id` (`InventoryItem` accepts `reservedStock`, `activeReservationId`). | **See `BACKEND_BUSINESS_PROCESS_SPEC.md` §1.1, §1.2, §1.4 & §4.** |
| `2026-12-26` | **Sales bonus rule** | The bonus comes from sales and only the Boss sets the rule, on `/boss/bonuses`. New `PUT /boss/bonus-rule`; `rules[]` → `salesTiers[]` in `GET /boss/bonuses`. Removed: `bonusRule` of `/commercial/settings` and `autoBonus` of `/boss/settings`. | **Implement Section 5.14**, ignore the two removed fields. |
| `2026-12-26` | **Rights by section and action** | The 10 general switches are replaced by `access` (56 sections × 5 actions). Menus, screens, buttons and requests follow it. The Boss composes it in `/boss/management`, per role and per person. | **Implement Sections 2.4 and 5.1**: store `access`, return it in `/auth/login` and `/auth/me`, enforce the table on every request. |
| `2026-12-26` | **Reporting lines** | New `managerId` on employees and `PUT /boss/employees/:id/assignment` (Section 2.5). | **Add the field and the endpoint.** There is no manager field in the backend now. |
| `2026-12-26` | **New employees wait for the Boss** | HR only enters the form. The person cannot sign in until the Boss gives a panel (Section 2.6). | **Implement `accessStatus`** and `403 awaiting_access`. |
| `2026-12-26` | **WhatsApp to the supplier is automatic** | When the director accepts an order, the server sends it to the supplier by itself. The button only sends again. `whatsappSent` → `whatsappStatus`, `whatsappStatusLabel` (Section 5.13). | **Implement Section 5.13.** Nothing is sent by the backend now, `whatsapp_sync` is only stored. |
| `2026-12-26` | **Purchase order approval (new flow)** | Every PO goes `UPJUNCILIK` → `BOSS` → `KOMMERSIYA_DIR`. New screens `/boss/approvals` and `/commercial/purchase-orders`, new endpoints in Section 5.12. `maxOrderLimitTmt` no longer decides whether the Boss is asked. | **Implement Section 5.12** together with `/procurement/*`. |
| `2026-12-26` | **Boss import prices** | The screen for `GET /boss/valuations` and `POST /boss/valuations/:batchId/approve` now exists (`/boss/approvals`, second tab). Shapes are fixed in Section 5.12. | **Implement** together with `/logistics/*`. |
| `2026-12-26` | **Cashier Z-report** | `POST /cashier/z-report/close` had no body. It now sends `{ actual_cash_tmt, difference_tmt, difference_reason? }`. The difference is counted against `breakdown.expected_cash_drawer_tmt` (opening + cash), not against cash sales only. | **Store the three fields**, recompute the difference on the server, answer `400` when it is not 0 and the reason is missing. Return them in the archive. |
| `2026-12-26` | **Boss screens without an API** | Bonuses, Sales archive, Monthly report, Settings and Profile were hardcoded. They now read and save through new endpoints (Section 5.1, types in `src/types/boss.ts`). | **Implement** the new `/boss/*` rows of Section 5.1. |
| `2026-12-26` | **Boss directives** | "Mark as done" by the Boss was only local. It now calls `PATCH /boss/directives/:id/status` `{ status: "Tamamlandy" }`. `/seller/directives/:id/status` works for the recipient only. | **Add the endpoint.** |
| `2026-12-26` | **Boss dashboard** | Customer, task, monthly profit, margin, vacancy and category numbers were hardcoded. They are now optional fields of `GET /boss/dashboard` (Section 5.1). The screen shows `-` until they arrive. | Add the optional fields. |
| `2026-12-26` | **Attendance** | `GET /attendance/today` → `GET /attendance?period=today\|yesterday\|week\|month`. | **Build the new path**; `/attendance/today` was never implemented and is no longer called. |
| `2026-12-26` | **Dates in query strings** | `GET /warehouse/movements?date=` sent `17 Dekabr 2026`, so the backend ignored it. It now sends `2026-12-17`, and no `date` for "all dates". `GET /hr/attendance?date=` sends `YYYY-MM-DD`; `GET /hr/payroll-kpi?month=` sends `YYYY-MM`. | None for warehouse (already ISO). Use ISO in HR. |
| `2026-12-26` | **File uploads** | `POST /logistics/invoices/upload` and `POST /procurement/payments/upload` sent only file names. They now send `multipart/form-data` with the real files (Sections 5.2, 5.11). | **Accept multipart**, check type and size (the client allows 5 MB a file), store the file, return a protected URL. |
| `2026-12-26` | **Accountant expense attachment** | The picked file name is real now, but `POST /accountant/expenses` takes only `attachmentName`. The user is told that the file itself is not stored. | Add a multipart `file` field, then tell the frontend. |
| `2026-12-26` | **Passwords** | Boss, Commercial and Logistics password forms showed success without a request. All of them now use `POST /auth/change-password` `{ currentPassword, newPassword }`, minimum 6 characters. | None. Keep returning `detail` for a wrong current password. |
| `2026-12-26` | **Role and staff switches** | A real session is no longer checked against the demo role list in the browser (it locked every driver out). Only `401` / `403` and `/auth/me` decide. Failed changes in `/boss/management` are undone on screen. | Enforce disabled roles and staff on every request. |
| `2026-12-26` | **Exports** | List exports (CSV) and prints (browser print / PDF) are made in the browser from the loaded rows. No endpoint is needed for them. | None. Server exports stay only where Sections 5.x list an `export` path. |
| `2026-12-26` | **Client timeout** | `6 s` → `15 s`, because a Logo Tiger query can take 5 s. | Answer within 15 s. Longer work: return `202` and a status. |
| `2026-12-26` | **Procurement (New Panel: `UPJUNCILIK`)** | Added 10th role enum `UPJUNCILIK` (`/procurement/dashboard`) and 29 `/procurement/*` endpoints (Section 5.11; types in `src/types/procurement.ts`). | **Add `UPJUNCILIK` panel enum** (map to `Satyn Alma` / procurement role) and implement `/procurement/*` after Logistics/HR. |
| `2026-12-26` | **Seller (`POST /seller/sales`)** | Added optional `address` field to sale creation payload (also merged into `note` for backward compatibility). | Optional: accept `address` in `SaleInput` so drivers see dedicated delivery address. |
| `2026-12-25` | **Commercial (Upcoming)** | Fixed contract paths to match live frontend code: `POST /commercial/logo-tiger/operations/:id/approve\|reject` → `POST /commercial/logo-tiger/price-lists/:id/approve` & `POST /commercial/logo-tiger/price-lists/:id/reject`. | **Use new `price-lists` paths** when building `/commercial/*`. |
| `2026-12-25` | **HR (Upcoming)** | Fixed contract paths to match live frontend code: `POST /hr/leave-documents/:id/:action` → `POST /hr/leaves/:id/:action` and `POST /hr/requests/:id/:action`; added `POST /hr/attendance/approve-monthly`; narrowed `/hr/settings` & `/hr/profile` to `PATCH`. | **Use these exact paths** when building `/hr/*`. |
| `2026-12-25` | **Auth & Session** | Documented backend fields `panels`, `permissions`, `mustChangePassword` on `AuthUser`, `401` on revoked/disabled active session (vs `403` on login), `409` (`order_state` / `not_available`), and `503` (`tiger_unavailable`). | None (synced with backend `dayanch_dev`). |
| `2026-12-25` | **Boss / Warehouse / Delivery** | Synced contract with live frontend + backend: `POST /boss/directives` uses `{ employee_id, text, priority, deadline, whatsapp_sync }`; `POST /boss/employees` returns `temporaryPassword`; `GET /warehouse/movements/:id/waybill-pdf`; `POST /delivery/orders/:id/photos` (`multipart/form-data`) + `GET /delivery/photos/:id/file`. | None (already matching backend). |
| `2026-12-25` | **Tiger Queue** | Documented `/api/v1/crm/tiger-queue/*` (with trailing slashes) and `PATCH /api/v1/users/staff/:id/`. | Decided `2026-12-26`: no panel code for `Operator Tiger`, the Boss composes the panel (Section 7, item 8). |
| `2026-12-25` | **Logistics → Boss Valuation** | Proposed Boss import price approval endpoints for upcoming Logistics module: `GET /boss/valuations` and `POST /boss/valuations/:batchId/approve` (`{ items: [{ sku, bossPriceTmt }] }`). | **Review proposal** before starting Logistics implementation. |

---

## 1. Base Configuration, Auth & Error Handling

| Item | Specification |
| --- | --- |
| **Base URL** | `EXPO_PUBLIC_API_URL` (default: `http://localhost:8080/api/v1`; dev server: `http://162.62.62.80/api/v1`) |
| **Trailing Slash Rule** | All `/api/v1/*` app contract paths have **no trailing slash** (e.g. `/auth/login`). Legacy DRF paths (`/users/staff/:id/`, `/crm/tiger-queue/*`) **keep** their trailing slash. |
| **Auth Header** | `Authorization: Bearer <jwt_token>` (12h token lifetime; no refresh — re-login on `401`). |
| **Locale Header** | `Accept-Language: tk-TM` |
| **Content-Type** | `application/json` (except `POST /delivery/orders/:id/photos`, `POST /logistics/invoices/upload` and `POST /procurement/payments/upload`, which use `multipart/form-data`). |
| **401 Unauthorized** | Returned when unauthenticated, account deactivated, or role switched off during an active session. Clears session and redirects user to `/login` (never masked by mock fallback). |
| **403 Forbidden** | Returned on login if role is disabled (`code: "panel_disabled"`) or has no panel (`code: "no_panel"`), or on restricted endpoints. Displays permission-denied toast (`Bu sahypa girmäge ygtyýaryňyz ýok`). |
| **400 / 422 Validation** | Surfaced directly to the UI (`detail` or field errors; never masked by mock fallback). |
| **409 Conflict** | `code: "order_state"` (order already moved to another stage — reload list) or `code: "not_available"` (feature/export not implemented yet — show message, never fake success). |
| **503 Service Unavailable** | `code: "tiger_unavailable"` when Logo Tiger MSSQL is unreachable (show error, never display `0` as real data). |
| **Mock Fallback** | Controlled by `EXPO_PUBLIC_ENABLE_MOCK_FALLBACK` (`false` in production/live testing). Only triggers on network failure / `404` / `5xx` via `src/lib/mockInterceptor.ts` while pending backend modules are being rolled out. |

### Canonical TypeScript Contract Files
Exact request/response TypeScript interfaces live in:
- `src/types/auth.ts` — `UserRole`, `AuthUser`, `LoginRequest`, `LoginResponse`
- `src/types/crm.ts` — Boss, Seller, Cashier, Accountant, Delivery contracts
- `src/types/boss.ts` — Boss bonuses, archive, report, settings, profile, purchase and import price approval
- `src/types/commercial.ts` — Commercial Director (Kernels 55–62)
- `src/types/warehouse.ts` — Warehouse / Skladçy (Kernels 47–54)
- `src/types/logistics.ts` — Logistics / Import Manager (Kernels 63–70)
- `src/types/procurement.ts` — Procurement / Üpjünçilik (Kernels 71–78)
- `src/lib/hrMockHandlers.ts` & `src/hooks/useHrQueries.ts` — HR / Otdel Kadr (Kernels 39–46)
- `src/lib/bossManagementApi.ts` — Boss Management Center v2 (RBAC & Live Dashboard Config)
- `src/lib/chatApi.ts` — Global Team Chat (`Işgärler çaty`)
- `src/config/externalAiApi.ts` — Decoupled External AI / Web-Order Server (Boss-only)

---

## 2. Roles (`UserRole`), Landing Routes & RBAC

### 2.1. Exact Role Enum (`UserRole`)
Backend JWT / `/auth/login` / `/auth/me` **MUST** return `user.role` using these exact uppercase strings:

| `UserRole` Enum | Turkmen Label | Default Landing Route | Demo User (Seed Reference) |
| --- | --- | --- | --- |
| `BOSS` | Başlyk (Eýesi) | `/boss/dashboard` | Döwran S. (`+993 65 10-00-01`) |
| `KOMMERSIYA_DIR` | Kommersiýa Dir. | `/commercial/dashboard` | Aman G. (`+993 65 90-00-02`) |
| `LOGISTIKACY` | Logistikaçy | `/logistics/dashboard` | Begenç A. (`+993 65 91-00-03`) |
| `SKLADCY` | Skladçy | `/warehouse/dashboard` | Myrat B. (`+993 65 88-99-00`) |
| `SATYJY` | Satyjy | `/seller/dashboard` | Merdan K. (`+993 65 12-34-56`) |
| `KASSIR` | Kassir | `/cashier/dashboard` | Aýna M. (`+993 65 22-44-66`) |
| `BUHGALTER` | Buhgalter | `/accountant/dashboard` | Maral O. (`+993 65 33-55-77`) |
| `ELTIP_BERIJI` | Eltip beriji / Ussa | `/delivery/dashboard` | Serdar N. (`+993 65 44-66-88`) |
| `HR` | Otdel Kadr | `/hr/dashboard` | Gözel M. (`+993 65 77-88-99`) |
| `UPJUNCILIK` | Üpjünçilik | `/procurement/dashboard` | Guwanç M. (`+993 65 92-00-04`) |

### 2.2. `AuthUser` Payload Shape
```json
{
  "id": "14",
  "name": "Begenç A.",
  "role": "LOGISTIKACY",
  "avatar": null,
  "phone": "+993 65 91-00-03",
  "titleTm": "Logistika we Import Müdiri",
  "panels": ["LOGISTIKACY"],
  "access": { "logistics.dashboard": ["view", "edit"], "logistics.orders": ["view", "edit", "export"] },
  "permissions": {
    "salesOrders": false,
    "pricesDiscounts": false,
    "logoTigerErp": false,
    "warehouseStock": false,
    "cashRegister": false,
    "accountingPayroll": false,
    "createEdit": true,
    "exportExcelPdf": false,
    "deleteData": false,
    "createPanel": false
  },
  "mustChangePassword": false
}
```

### 2.3. RBAC Enforcement Rules (`RoleGuard`)
1. Every panel layout (`app/<panel>/_layout.tsx`) opens a screen only when `access` holds `view` of its section (Section 2.4). Without `access` it falls back to `user.panels`, then `user.role`. A person with no open section sees a "no panel yet" screen.
2. **Panel ON/OFF Switch**: Controlled by Boss in `/boss/management`. If a role is toggled `enabled: false`, backend returns `403` (`code: "panel_disabled"`) on login and `401` on active sessions so frontend immediately signs out and redirects to `/login`. `BOSS` can never be disabled.
3. **Per-Employee Revocation**: If an employee is deactivated (`active: false`), backend rejects active sessions with `401` and login with `401`/`403`.
4. **10 older permission keys**, kept only until `access` is enforced:
   - `salesOrders`, `pricesDiscounts`, `logoTigerErp`, `warehouseStock`, `cashRegister`
   - `accountingPayroll`, `createEdit`, `exportExcelPdf`, `deleteData`, `createPanel`

### 2.4. Rights: section × action (decided by the Boss)
Source in the frontend: `src/lib/access.ts` (`ACCESS_SECTIONS`, `ACCESS_RULES`). **The browser only hides and stops things. The server has to check the same table on every request.**

**Shape.** `access` maps a section id to the granted actions:
```json
{ "cashier.dashboard": ["view"], "cashier.z-report": ["view", "approve"], "warehouse.inventory": ["view"] }
```
1. Actions: `view`, `edit` (add / change), `approve` (confirm, reject, close, dispatch), `export` (download / print), `delete`. No section has a `delete` function yet, so none lists it.
2. A section that is missing, or has no `view`, is closed. Drop unknown ids and actions that the section does not list.
3. One person may hold sections of several panels. `user.panels` = panels with at least one open section. `user.role` stays the main role.
4. Effective rights = the person's own `access` if the Boss saved one, otherwise the `access` of the role. The two are not merged.
5. `BOSS` always passes. `access` is not needed for that user.
6. **Only `BOSS` may change roles, rights, panels and managers.** `HR` and holders of a module permission must not be able to do it through `PATCH /users/staff/:id/` (`role_ids`) either, nor reset the password of a `BOSS` account.
7. A refused request gets `403` with `{ "detail": "Bu amala Başlyk rugsat bermedi", "code": "no_access" }`.
8. Rights are read on every request, not from the token. The client also re-reads `/auth/me` every 60 seconds, so a right the Boss takes away leaves the screen without a new login.
9. While `access` is missing from `/auth/me`, the client opens every section of `user.panels` and only the server decides.

**`GET` requests** without a row in the second table need `view` of the section whose screen uses them. If several screens read the same endpoint, `view` of any of them is enough. `/<panel>/settings`, `/<panel>/profile`, chat and the connection tests need any open section of that panel. `POST /accountant/backup` should be allowed to `BOSS` only on the server.

**The 10 older keys** (`permissions`) are still sent next to `access` in every save, derived from it. They can be dropped once the server enforces `access`.

| Section | Screen | Actions |
| --- | --- | --- |
| `commercial.dashboard` | Esasy | view, approve |
| `commercial.sellers` | Satyjylar | view, edit, export |
| `commercial.logo-tiger-operator` | Logo Tiger | view, edit, approve, export |
| `commercial.sales-pricing` | Bahalar | view, edit, approve, export |
| `commercial.customers` | Müşderiler | view, edit, export |
| `commercial.purchase-orders` | Buýruklar | view, approve |
| `commercial.reports` | Hasabatlar | view, edit, export |
| `seller.dashboard` | Esasy | view, edit |
| `seller.directives` | Görkezmeler | view, edit |
| `seller.checklist` | Gündelik iş | view, edit |
| `seller.sales` | Satuwlar & Zakazlar | view, edit |
| `seller.inventory` | Sklad & Bahalar | view, export |
| `seller.bonuses` | Bonuslarym | view, export |
| `cashier.dashboard` | Esasy | view, edit, export |
| `cashier.pending-payments` | Tölegler | view, approve |
| `cashier.tiger-sync` | Logo Tiger | view, edit, export |
| `cashier.z-report` | Z-Atçot | view, approve, export |
| `cashier.checklist` | Check-list | view, edit |
| `cashier.bonuses` | Bonuslarym | view, export |
| `accountant.dashboard` | Esasy | view, edit, export |
| `accountant.accounts` | Hasaplar | view, edit, export |
| `accountant.sales-revenue` | Satuwlar | view, edit, export |
| `accountant.expenses` | Çykdajylar | view, edit, export |
| `accountant.payroll` | Aýlyklar | view, edit, approve, export |
| `accountant.tiger-sync` | Logo Tiger | view, edit, export |
| `accountant.reports-tax` | Hasabatlar | view, edit, export |
| `warehouse.dashboard` | Esasy | view, edit, export |
| `warehouse.inventory` | Harytlar | view, edit, export |
| `warehouse.movements` | Giriş & Çykyş | view, edit, export |
| `warehouse.loading` | Ýüklemek | view, edit, approve, export |
| `warehouse.logo-tiger` | Logo Tiger | view, edit, export |
| `warehouse.audit` | Inwentarizasiýa | view, edit, approve, export |
| `delivery.dashboard` | Esasy | view, edit |
| `delivery.orders` | Sargytlar | view, edit |
| `delivery.route` | Marşrut | view, edit |
| `delivery.photos` | Fotolar | view, edit, export |
| `delivery.vehicle-tools` | Ulag & Gurallar | view, edit |
| `delivery.bonuses` | Bonuslarym | view, export |
| `hr.dashboard` | Esasy | view |
| `hr.employees` | Işgärler | view, edit, export |
| `hr.attendance` | Tabel | view, edit, approve, export |
| `hr.leave-documents` | Rugsatlar | view, edit, approve, export |
| `hr.recruitment` | Wakansiýalar | view, edit, approve, export |
| `hr.payroll-kpi` | Aýlyk & KPI | view, edit, export |
| `logistics.dashboard` | Esasy | view, edit |
| `logistics.orders` | Sargytlar | view, edit, export |
| `logistics.invoices` | Inwoýslar | view, edit, export |
| `logistics.reconciliation` | Swerka | view, edit, approve |
| `logistics.valuation` | Bahalandyrma | view, edit, export |
| `logistics.customs` | Gümrük | view, edit, approve, export |
| `procurement.dashboard` | Esasy (Üpjünçilik) | view, export |
| `procurement.requests` | Sklad talaplary | view, edit, export |
| `procurement.orders` | Satyn alyş sargytlary | view, edit, export |
| `procurement.suppliers` | Üpjünçiler & Bahalar | view, edit, export |
| `procurement.payments` | Töleg & Hasap-faktura | view, edit, export |
| `procurement.receiving` | Kabul ediş & Sklad | view, edit, approve, export |

| Request | Right |
| --- | --- |
| `POST /accountant/transactions` | `accountant.dashboard:edit` |
| `POST /accountant/report/send` | `accountant.dashboard:edit` |
| `POST /accountant/accounts` | `accountant.accounts:edit` |
| `POST /accountant/transfers` | `accountant.accounts:edit` |
| `POST /accountant/revenue` | `accountant.sales-revenue:edit` |
| `POST /accountant/expenses` | `accountant.expenses:edit` |
| `POST /accountant/payroll/advance` | `accountant.payroll:edit` |
| `POST /accountant/payroll/approve` | `accountant.payroll:approve` |
| `POST /accountant/tiger-sync/force` | `accountant.tiger-sync:edit` |
| `POST /accountant/tiger-sync/export` | `accountant.tiger-sync:export` |
| `POST /accountant/tax/submit` | `accountant.reports-tax:edit` |
| `POST /cashier/payments/manual` | `cashier.dashboard:edit` |
| `POST /cashier/payments/:id/accept` | `cashier.pending-payments:approve` |
| `POST /cashier/payments/:id/confirm` | `cashier.pending-payments:approve` |
| `POST /cashier/payments/:id/reject` | `cashier.pending-payments:approve` |
| `POST /cashier/tiger-sync` | `cashier.tiger-sync:edit` |
| `POST /cashier/tiger-sync/run` | `cashier.tiger-sync:edit` |
| `GET /cashier/tiger-sync/export` | `cashier.tiger-sync:export` |
| `GET /cashier/x-report` | `cashier.z-report:view` |
| `POST /cashier/z-report/close` | `cashier.z-report:approve` |
| `POST /cashier/checklist/:id/complete` | `cashier.checklist:edit` |
| `GET /cashier/bonuses/export-pdf` | `cashier.bonuses:export` |
| `POST /commercial/approvals/:id/approve` | `commercial.dashboard:approve` |
| `POST /commercial/approvals/:id/reject` | `commercial.dashboard:approve` |
| `POST /commercial/directives` | `commercial.sellers:edit` |
| `POST /commercial/sellers/:id/directive` | `commercial.sellers:edit` |
| `PATCH /commercial/sellers/:id/target` | `commercial.sellers:edit` |
| `POST /commercial/logo-tiger/sync` | `commercial.logo-tiger-operator:edit` |
| `POST /commercial/logo-tiger/refresh-prices` | `commercial.logo-tiger-operator:edit` |
| `POST /commercial/logo-tiger/price-lists/:id/approve` | `commercial.logo-tiger-operator:approve` |
| `POST /commercial/logo-tiger/price-lists/:id/reject` | `commercial.logo-tiger-operator:approve` |
| `PATCH /commercial/pricing/:id` | `commercial.sales-pricing:edit` |
| `POST /commercial/discounts/:id/decision` | `commercial.sales-pricing:approve` |
| `POST /commercial/customers` | `commercial.customers:edit` |
| `POST /commercial/contracts` | `commercial.customers:edit` |
| `POST /commercial/purchase-orders/:id/decision` | `commercial.purchase-orders:approve` |
| `POST /commercial/reports/send-to-boss` | `commercial.reports:edit` |
| `GET /commercial/reports/export` | `commercial.reports:export` |
| `PATCH /delivery/checklist/:id` | `delivery.dashboard:edit` |
| `PATCH /delivery/orders/:id/step` | `delivery.orders:edit` |
| `POST /delivery/orders/:id/complete` | `delivery.orders:edit` |
| `POST /delivery/orders/:id/signature` | `delivery.orders:edit` |
| `POST /delivery/orders/:id/photos` | `delivery.photos:edit` |
| `POST /delivery/route/optimize` | `delivery.route:edit` |
| `POST /delivery/tools/confirm` | `delivery.vehicle-tools:edit` |
| `POST /delivery/vehicle/report-issue` | `delivery.vehicle-tools:edit` |
| `GET /delivery/bonuses/export-pdf` | `delivery.bonuses:export` |
| `POST /hr/employees` | `hr.employees:edit` |
| `PATCH /hr/employees/:id` | `hr.employees:edit` |
| `POST /hr/attendance/mark` | `hr.attendance:edit` |
| `POST /hr/attendance/notify-late` | `hr.attendance:edit` |
| `PATCH /hr/attendance/schedule` | `hr.attendance:edit` |
| `POST /hr/attendance/approve-monthly` | `hr.attendance:approve` |
| `GET /hr/tabel/export` | `hr.attendance:export` |
| `POST /hr/leave-documents` | `hr.leave-documents:edit` |
| `POST /hr/documents/upload` | `hr.leave-documents:edit` |
| `POST /hr/requests/:id/:id` | `hr.leave-documents:approve` |
| `POST /hr/leaves/:id/:id` | `hr.leave-documents:approve` |
| `POST /hr/vacancies` | `hr.recruitment:edit` |
| `POST /hr/candidates/:id/:id` | `hr.recruitment:approve` |
| `POST /hr/payroll-kpi/send-to-accountant` | `hr.payroll-kpi:edit` |
| `POST /logistics/batches` | `logistics.dashboard:edit` |
| `POST /logistics/batches/:id/notify-warehouse` | `logistics.reconciliation:edit` |
| `POST /logistics/batches/:id/submit-valuation` | `logistics.valuation:edit` |
| `POST /logistics/orders` | `logistics.orders:edit` |
| `PATCH /logistics/orders/:id/stage` | `logistics.orders:edit` |
| `POST /logistics/invoices/upload` | `logistics.invoices:edit` |
| `PATCH /logistics/reconciliation/:id/items/:id` | `logistics.reconciliation:edit` |
| `POST /logistics/reconciliation/:id/discrepancy-act` | `logistics.reconciliation:edit` |
| `POST /logistics/reconciliation/:id/finalize` | `logistics.reconciliation:approve` |
| `POST /logistics/valuations/:id/submit-to-boss` | `logistics.valuation:edit` |
| `POST /logistics/valuations/:id/remind-boss` | `logistics.valuation:edit` |
| `POST /logistics/customs/expenses` | `logistics.customs:edit` |
| `PATCH /logistics/customs/:id/confirm-payment` | `logistics.customs:approve` |
| `POST /procurement/requests` | `procurement.requests:edit` |
| `POST /procurement/requests/merge-urgent` | `procurement.requests:edit` |
| `POST /procurement/requests/:id/convert-to-po` | `procurement.orders:edit` |
| `POST /procurement/orders` | `procurement.orders:edit` |
| `PATCH /procurement/orders/:id/quotes` | `procurement.orders:edit` |
| `POST /procurement/orders/:id/submit-approval` | `procurement.orders:edit` |
| `POST /procurement/orders/:id/send-whatsapp` | `procurement.orders:edit` |
| `POST /procurement/suppliers` | `procurement.suppliers:edit` |
| `POST /procurement/rfq` | `procurement.suppliers:edit` |
| `POST /procurement/rfq/broadcast` | `procurement.suppliers:edit` |
| `POST /procurement/payments/upload` | `procurement.payments:edit` |
| `POST /procurement/payments/:id/remind-approvers` | `procurement.payments:edit` |
| `POST /procurement/receiving` | `procurement.receiving:edit` |
| `POST /procurement/receiving/:id/discrepancy-act` | `procurement.receiving:edit` |
| `POST /procurement/receiving/:id/confirm-handover` | `procurement.receiving:approve` |
| `PATCH /seller/tasks/:id` | `seller.checklist:edit` |
| `PATCH /seller/checklist/:id/subtasks` | `seller.checklist:edit` |
| `POST /seller/checklist/:id/complete` | `seller.checklist:edit` |
| `PATCH /seller/directives/:id/status` | `seller.directives:edit` |
| `POST /seller/directives/:id/report` | `seller.directives:edit` |
| `POST /seller/quick-lead` | `seller.dashboard:edit` |
| `POST /seller/customers` | `seller.dashboard:edit` |
| `POST /seller/sales` | `seller.sales:edit` |
| `GET /seller/bonuses/export-pdf` | `seller.bonuses:export` |
| `POST /warehouse/orders/:id/prepare` | `warehouse.dashboard:edit` |
| `POST /warehouse/supplier-order` | `warehouse.dashboard:edit` |
| `POST /warehouse/inbound` | `warehouse.movements:edit` |
| `POST /warehouse/movements` | `warehouse.movements:edit` |
| `GET /warehouse/movements/:id/waybill-pdf` | `warehouse.movements:export` |
| `POST /warehouse/inventory` | `warehouse.inventory:edit` |
| `PATCH /warehouse/inventory/:id/location` | `warehouse.inventory:edit` |
| `PATCH /warehouse/loading/:id/checklist` | `warehouse.loading:edit` |
| `POST /warehouse/loading/:id/dispatch` | `warehouse.loading:approve` |
| `POST /warehouse/logo-tiger/sync` | `warehouse.logo-tiger:edit` |
| `GET /warehouse/logo-tiger/export` | `warehouse.logo-tiger:export` |
| `POST /warehouse/audit/scan` | `warehouse.audit:edit` |
| `POST /warehouse/audit/:id/finalize` | `warehouse.audit:approve` |

### 2.5. Who reports to whom
`managerId` is an employee id, or `null` for the Boss. Usual manager by role:

| Role | Reports to |
| --- | --- |
| `KOMMERSIYA_DIR`, `BUHGALTER`, `HR`, `LOGISTIKACY` | `BOSS` |
| `SATYJY`, `UPJUNCILIK`, Tiger operator | `KOMMERSIYA_DIR` |
| `KASSIR` | `BUHGALTER` |
| `SKLADCY` | `LOGISTIKACY` |
| `ELTIP_BERIJI` | `SKLADCY` |

1. Leave `managerId` out of the answer while nobody was chosen. The client then shows the only active person of the usual role (people with a `panelTitle` do not count), or the Boss if there is none or more than one.
2. Answer `400` when the new manager is the person or one of their subordinates.
3. When a manager is switched off, their people stay with `managerId` unchanged until the Boss moves them.
4. Being a manager gives no rights by itself. It decides who receives notices about whom.

### 2.6. New employee: HR form → Boss → login
1. `POST /hr/employees` stores the dossier and creates a staff record without a role, `accessStatus: "awaiting_boss"`. No password is made.
2. The person appears in `GET /boss/employees` with `roleKey: ""`. The Boss is notified.
3. Login of such a person: `403` `{ "detail": "Başlyk size entek panel bermedi", "code": "awaiting_access" }`.
4. `PUT /boss/employees/:id/permissions` sets `accessStatus: "granted"`, opens the account and returns `temporaryPassword` once. If no role was assigned before, the role is the panel of the first open section.
5. `PUT /boss/employees/:id/assignment` alone does not open the account.

---

## 3. Authentication & Session Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/auth/login` | Login with `{ username, password }` (phone `+993 ...` or Employee ID). Returns `{ success, token, user }`. |
| `GET` | `/auth/me` | Returns current authenticated `AuthUser`. |
| `POST` | `/auth/change-password` | Changes password `{ currentPassword, newPassword }`. |
| `POST` | `/auth/sessions/revoke-others` | Revokes all active sessions/devices except current token. |

---

## 4. Global Overlays (All Panels + Boss-Only AI)

### 4.1. Global Collapsible Team Chat (`Işgärler çaty`) — Mounted on ALL 10 Roles
| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/chat/channels` | Returns `{ channels, staff, onlineCount, totalUnread }` (supports General, Department, and Direct Message channels). |
| `GET` | `/chat/channels/:id/messages` | Fetches messages for channel `:id` and marks channel unread count as `0`. |
| `POST` | `/chat/channels/:id/messages` | Sends `{ text, attachmentLabel? }` to channel `:id`. |

### 4.2. Boss-Only External AI Assistant (`BossAiAssistantDrawer`)
- **Visibility**: Rendered **ONLY** when `user.role === "BOSS"`. Never mounted for any other role.
- **Separate Server Base URL**: `VITE_EXTERNAL_AI_API_URL` / `EXPO_PUBLIC_EXTERNAL_AI_API_URL` with `X-API-Key` + `Authorization: Bearer <key>`.
  - `GET ${EXTERNAL_AI_API_URL}/boss/web-orders-summary`
  - `GET ${EXTERNAL_AI_API_URL}/boss/daily-staff-digest`
  - `POST ${EXTERNAL_AI_API_URL}/boss/assistant/query`
- **Security, must change before go-live**: `EXPO_PUBLIC_EXTERNAL_AI_API_KEY` ends up in the browser bundle, so anyone can read it. Proposal: the CRM backend proxies the three calls under `/api/v1/boss/ai/*` (`BOSS` only) and keeps the key on the server.
- **Planned CRM Webhook**: `POST /api/v1/webhooks/external-web-order` (receives incoming website orders into CRM).

---

## 5. Complete Panel-by-Panel API Reference

### 5.1. Boss / Başlyk Panel (`BOSS` — `/boss/*`)
**Screens**: `/boss/dashboard`, `/boss/management`, `/boss/staff`, `/boss/directives`, `/boss/approvals`, `/boss/attendance`, `/boss/bonuses`, `/boss/sales-archive`, `/boss/monthly-report`, `/boss/settings`, `/boss/profile`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/boss/dashboard` | Executive KPIs, revenue summary, staff status, alerts. |
| `GET` | `/boss/directives` | List all directives assigned to staff. |
| `POST` | `/boss/directives` | Create new directive `{ employee_id, text, priority, deadline?, whatsapp_sync? }`. `employee_id` accepts a staff id, `"all"`, or `"dept-satyjy" \| "dept-kassir" \| "dept-delivery" \| "dept-warehouse" \| "dept-accountant" \| "dept-commercial" \| "dept-logistics" \| "dept-hr"`. |
| `GET` | `/boss/rbac/roles` | All roles `[{ id, roleKey?, name, staffSummary, enabled, isCustom, isCore, permissions, access }]`. A custom role is a template for composing a person's panel. |
| `POST` | `/boss/rbac/roles` | Create a custom role `{ name, access, permissions }` → `{ success, role }`. |
| `PATCH` | `/boss/rbac/roles/:id/toggle` | Toggle role panel ON/OFF `{ enabled }`. |
| `PUT` | `/boss/rbac/roles/:id/permissions` | `{ access, permissions }` → `{ success, id, access }`. **Return the stored `access`**: without it the screen warns that only the general rights were saved. |
| `DELETE` | `/boss/rbac/roles/:id` | Delete custom (non-core) role. |
| `GET` | `/boss/employees?search=` | Employees `[{ id, fullName, phone, roleKey, roleLabel, active, probation, managerId?, accessStatus, access, accessOverride?, panelTitle? }]`. `accessOverride` only when the person has their own rights. |
| `POST` | `/boss/employees` | Add employee `{ fullName, phone, roleLabel?, roleKey, managerId }`. Returns `{ success, employee, temporaryPassword }` (shown once). |
| `PATCH` | `/users/staff/:id/` | Edit existing employee details (`first_name`, `last_name`, `phone_number`, `role_ids`). Note trailing slash. |
| `PATCH` | `/boss/employees/:id/toggle-status` | Activate/revoke employee account `{ active }`. |
| `PUT` | `/boss/employees/:id/permissions` | Panel of one person `{ access, permissions, panelTitle? }` → `{ success, id, access, temporaryPassword? }`. Opens the account of a person who was waiting (Section 2.6). |
| `DELETE` | `/boss/employees/:id/permissions` | Remove the person's own rights, the role applies again *(pending backend)*. |
| `PUT` | `/boss/employees/:id/assignment` | `{ roleKey, managerId }`. Role and direct manager *(pending backend)*. |
| `GET` | `/boss/dashboard-config` | Get Boss dashboard widget/KPI layout configuration. |
| `PATCH` | `/boss/dashboard-config` | Save Boss dashboard live layout configuration. |
| `PATCH` | `/boss/directives/:id/status` | Boss marks a directive as done `{ status: "Tamamlandy" }` → `{ success, message }` *(pending backend)*. |
| `GET` | `/boss/bonuses?period=YYYY-MM` | `{ period, planPercent, salesTiers[], reasons[], rows[] }` (Section 5.14) *(pending backend)*. |
| `PUT` | `/boss/bonus-rule` | `BOSS` only. `{ tiers: [{ minPlanPercent, ratePercent }] }` → `{ success, message }` *(pending backend)*. |
| `POST` | `/boss/bonuses` | Extra bonus `{ period, rowId, amountTmt, reason }` → `{ success, message }` *(pending backend)*. |
| `POST` | `/boss/bonuses/:rowId/approve` | Approve one bonus `{ period }` → `{ success, message }` *(pending backend)*. |
| `GET` | `/boss/sales-archive?period=YYYY-MM` | `{ period, kpi, tabCounts, rows[], categories[], tiger }` *(pending backend)*. |
| `GET` | `/boss/monthly-report?period=YYYY-MM` | `{ period, kpi, weeks[], categories[], nonBuyReasons[], tiger }` *(pending backend)*. |
| `POST` | `/boss/tiger-sync` | Run the Logo Tiger check → `{ success, message }`; `503 tiger_unavailable` when it is down *(pending backend)*. |
| `GET` / `PATCH` | `/boss/settings` | `{ settings, integrations[] }`. `PATCH` sends the `settings` object and gets the same shape back *(pending backend)*. |
| `POST` | `/boss/integrations/:id/test` | Test one integration → `{ success, message }` *(pending backend)*. |
| `POST` | `/boss/backup` | Start a database backup on the server → `{ success, message }`. Never send the dump to the browser *(pending backend)*. |
| `GET` / `PATCH` | `/boss/profile` | `{ profile, createdLabel, lastLoginLabel, devicesLabel, stats, activity[] }`. `PATCH` sends the `profile` object and gets the full shape back *(pending backend)*. |
| `GET` | `/attendance?period=` | Company-wide attendance for `today` (default), `yesterday`, `week`, `month` *(pending backend)*. |
| `GET` | `/employees` | Full employee directory *(pending backend)*. |
| `GET` | `/sales/weekly` | 7-day sales chart data. |
| `GET` | `/bonuses` | Company-wide bonuses list *(pending backend)*. |
| `GET` | `/checklists/:role` | Legacy role checklist alias *(pending backend; use panel-specific checklist routes)*. |

**Optional fields of `GET /boss/dashboard`** (the screen shows `-` while a field is missing):
```ts
kpi: {
  sales_delta_percent?: number;
  customers?: { total: number; bought: number; asked: number };
  tasks?: { done: number; total: number };
  month_net_profit?: number;
  month_margin_percent?: number;
  open_positions?: number;
}
category_share?: { label: string; pct: number }[];
```

---

### 5.2. Logistics & Import Manager Panel (`LOGISTIKACY` — `/logistics/*`, Kernels 63–70)
**Screens**: `/logistics/dashboard`, `/logistics/orders`, `/logistics/invoices`, `/logistics/reconciliation`, `/logistics/valuation`, `/logistics/customs`, `/logistics/settings`, `/logistics/profile`.

**CRITICAL BUSINESS RULES**:
1. **End-to-End Pipeline**: Order (`#IMP-YYYY-XX`) → Invoice PDF & Packing List Excel → Item-by-Item Reconciliation (0 diff OR Shortage Act PDF switching accounting base to Actual Received Qty) → Customs & Logistics Expenses (allocated proportionally into Landed Cost) → Boss Valuation.
2. **Retail Price Lock**: `LOGISTIKACY` **NEVER** sets or edits final retail prices (`bossPriceTmt` is strictly read-only on `/logistics/valuation`). Only `BOSS` (Döwran S.) approves retail prices, which then pushes the batch to Commercial Director catalog, Logo Tiger ERP, and Warehouse (`Myrat B.`) receiving queue.
3. **Dynamic Recalculation**: Updating `exchangeRateTmt` or `costAllocationRule` via `PATCH /logistics/settings` MUST dynamically recalculate TMT landed costs in `/logistics/valuation`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/logistics/dashboard` | 4 KPIs (`inTransitContainers`, `pendingReconciliationCount`, `bossValuationCount`, `receivedThisMonthCount`), `pendingInvoicesBadgeCount`, and import batches table. |
| `POST` | `/logistics/batches` | Add new import shipment batch `{ invoiceNo, containerNo, country, factoryName, transportMode, invoiceQty, invoiceTotalUsd, customsLogisticsUsd }`. |
| `POST` | `/logistics/batches/:id/submit-valuation` | Submit reconciled batch landed cost to Boss for retail pricing. |
| `POST` | `/logistics/batches/:id/notify-warehouse` | Send receiving notification to Warehouse Manager (`SKLADCY` — Myrat B.). |
| `GET` | `/logistics/orders?status=&country=` | Foreign orders list, KPIs, country filter (`Türkiýe`, `Hytaý`), 4-stage progress. |
| `POST` | `/logistics/orders` | Create foreign factory order `{ supplierName, country, qty, transportType, totalUsd?, etaShort? }`. |
| `PATCH` | `/logistics/orders/:id/stage` | Advance/update shipment stage `{ stage: 1 \| 2 \| 3 \| 4 }` (`Sargyt` → `Ýüklendi` → `Gümrük` → `Sklad`). |
| `GET` | `/logistics/invoices?status=&supplier=` | Invoice PDF & Packing List Excel documents, KPIs, supplier filter. |
| `POST` | `/logistics/invoices/upload` | Upload/attach Invoice PDF & Packing List Excel/CSV; parses line items into reconciliation store. `multipart/form-data`: `batchId`, `invoiceFileName`, `packingListFileName`, `invoiceFile` (PDF), `packingListFile` (XLSX/XLS/CSV), `actualLoadedQty?`. |
| `GET` | `/logistics/reconciliation/:batchId` | Item-by-item Invoice vs Packing List comparison for `:batchId` (plus `availableBatches`). |
| `PATCH` | `/logistics/reconciliation/:batchId/items/:sku` | Confirm discrepancy resolution `{ resolution, actualLoadedQty?, actConfirmed? }`. |
| `POST` | `/logistics/reconciliation/:batchId/discrepancy-act` | Generate Shortage Act PDF claim for supplier. |
| `POST` | `/logistics/reconciliation/:batchId/finalize` | Finalize reconciliation `{ useActualQtyBase }` and route batch to `/logistics/valuation`. |
| `GET` | `/logistics/valuations/:batchId` | Landed cost breakdown (USD & TMT) + read-only Boss retail prices for `:batchId`. |
| `POST` | `/logistics/valuations/:batchId/submit-to-boss` | Submit landed cost + `{ note }` to Boss (Döwran S.). |
| `POST` | `/logistics/valuations/:batchId/remind-boss` | Send Chat/WhatsApp reminder to Boss for pending valuation. |
| `GET` | `/logistics/customs` | Customs declarations, duties, TIR freight, broker/terminal fees & breakdown. |
| `POST` | `/logistics/customs/expenses` | Add expense `{ recordId, category, amountUsd }` and sync into Landed Cost. |
| `PATCH` | `/logistics/customs/:id/confirm-payment` | Confirm customs payment; auto-syncs landed cost to Valuation and expense ledger to Accountant. |
| `GET` | `/logistics/settings` | Exchange rate, cost allocation rule, discrepancy alert rule, automation & ERP toggles. |
| `PATCH` | `/logistics/settings` | Save settings and recalculate `/logistics/valuation` TMT costs. |
| `POST` | `/logistics/integrations/test` | Test connectivity to Logo Tiger ERP (`192.168.1.50`) and Main Warehouse (`01`). |
| `GET` | `/logistics/profile` | Logistics Manager profile, KPIs, official PDF docs, RBAC list, active sessions. |
| `PATCH` | `/logistics/profile` | Update editable profile fields (`fullName`, `email`, `phone`, `workSchedule`). |

---

### 5.3. Commercial Director Panel (`KOMMERSIYA_DIR` — `/commercial/*`, Kernels 55–62)
**Screens**: `/commercial/dashboard`, `/commercial/sellers`, `/commercial/logo-tiger-operator`, `/commercial/sales-pricing`, `/commercial/customers`, `/commercial/purchase-orders`, `/commercial/reports`, `/commercial/settings`, `/commercial/profile`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/commercial/dashboard` | KPIs, subordinate staff (sellers & Logo Tiger operator), pending approvals, sync banner. |
| `POST` | `/commercial/approvals/:id/approve` | Approve discount / pricing / special order request. |
| `POST` | `/commercial/approvals/:id/reject` | Reject request with optional reason. |
| `POST` | `/commercial/directives` | Issue directive or monthly sales plan to subordinate. |
| `POST` | `/commercial/logo-tiger/refresh-prices` | Pull latest catalog prices from Logo Tiger ERP. |
| `GET` | `/commercial/sellers?month=` | Seller KPIs, targets, conversion rates, commission tiers. |
| `PATCH` | `/commercial/sellers/:id/target` | Update seller monthly sales target. |
| `POST` | `/commercial/sellers/:id/directive` | Send direct coaching/directive to specific seller. |
| `GET` | `/commercial/logo-tiger/operations` | Logo Tiger operator queue, invoice sync logs, error flags. |
| `POST` | `/commercial/logo-tiger/sync` | Trigger manual Logo Tiger ERP synchronization. |
| `POST` | `/commercial/logo-tiger/price-lists/:id/approve` | Approve Logo Tiger ERP price-list update. |
| `POST` | `/commercial/logo-tiger/price-lists/:id/reject` | Reject Logo Tiger ERP price-list update. |
| `GET` | `/commercial/pricing` | Price list, margin rules, pending discount requests. |
| `POST` | `/commercial/discounts/:id/decision` | Approve/reject discount `{ decision: "approve" \| "reject", note? }`. |
| `PATCH` | `/commercial/pricing/:sku` | Update catalog pricing policy for SKU. |
| `GET` | `/commercial/customers` | B2B/B2C CRM customer directory & corporate contracts. |
| `POST` | `/commercial/customers` | Create new customer record. |
| `POST` | `/commercial/contracts` | Create B2B/installment contract. |
| `GET` | `/commercial/reports?period=` | Commercial analytics, revenue by seller & category. |
| `POST` | `/commercial/reports/send-to-boss` | Send executive commercial report to Boss. |
| `GET` | `/commercial/reports/export?format=` | Export PDF/Excel commercial report. |
| `GET` | `/commercial/settings` | Commercial discount thresholds, Logo Tiger & notification settings. |
| `PATCH` | `/commercial/settings` | Update commercial settings. |
| `POST` | `/commercial/logo-tiger/test-connection` | Test Logo Tiger ERP connection. |
| `GET` | `/commercial/profile` | Commercial Director profile & RBAC summary. |
| `PATCH` | `/commercial/profile` | Update profile fields. |

---

### 5.4. Warehouse / Skladçy Panel (`SKLADCY` — `/warehouse/*`, Kernels 47–54)
**Screens**: `/warehouse/dashboard`, `/warehouse/inventory`, `/warehouse/movements`, `/warehouse/loading`, `/warehouse/logo-tiger`, `/warehouse/audit`, `/warehouse/settings`, `/warehouse/profile`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/warehouse/dashboard` | Warehouse KPIs, pending outbound orders, low stock alerts. |
| `POST` | `/warehouse/orders/:id/prepare` | Mark sales order as picked/prepared for loading. |
| `POST` | `/warehouse/inbound` | Receive inbound furniture batch into warehouse stock. |
| `POST` | `/warehouse/supplier-order` | Request replenishment order from supplier/logistics. |
| `GET` | `/warehouse/inventory` | Filterable stock list by zone/rack/category/status. |
| `POST` | `/warehouse/inventory` | Register new SKU/stock item. |
| `PATCH` | `/warehouse/inventory/:sku/location` | Update rack/zone/shelf location for SKU. |
| `GET` | `/warehouse/movements` | Inbound/outbound/transfer movement log. |
| `POST` | `/warehouse/movements` | Record stock movement. |
| `GET` | `/warehouse/movements/:id/waybill-pdf` | Generate/download waybill PDF (`Nakladnoý`) *(currently `409 not_available`)*. |
| `GET` | `/warehouse/loading` | Delivery vehicles loading queue & checklists. |
| `PATCH` | `/warehouse/loading/:id/checklist` | Toggle item loaded check on delivery vehicle. |
| `POST` | `/warehouse/loading/:id/dispatch` | Dispatch loaded vehicle to `ELTIP_BERIJI`. |
| `GET` | `/warehouse/logo-tiger/status` | Stock sync status with Logo Tiger ERP. |
| `POST` | `/warehouse/logo-tiger/sync` | Run warehouse-to-Logo Tiger sync. |
| `GET` | `/warehouse/logo-tiger/export` | Export stock reconciliation report. |
| `GET` | `/warehouse/audit` | Inventory audit / stocktaking session. |
| `POST` | `/warehouse/audit/scan` | Submit barcode/QR scanned count. |
| `POST` | `/warehouse/audit/:id/finalize` | Finalize audit and record variances. |
| `GET` | `/warehouse/settings` | Warehouse zones, barcode scanner & ERP settings. |
| `PATCH` | `/warehouse/settings` | Update warehouse settings. |
| `POST` | `/warehouse/logo-tiger/test-connection` | Test Logo Tiger ERP connection. |
| `GET` | `/warehouse/profile` | Warehouse Manager profile. |
| `PATCH` | `/warehouse/profile` | Update profile. |

---

### 5.5. Seller / Satyjy Panel (`SATYJY` — `/seller/*`)
**Screens**: `/seller/dashboard`, `/seller/sales`, `/seller/inventory`, `/seller/directives`, `/seller/checklist`, `/seller/bonuses`, `/seller/settings`, `/seller/profile`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/seller/dashboard` | Seller daily KPIs, sales target progress, recent orders. |
| `GET` | `/seller/sales` | Seller's orders & payment statuses. |
| `POST` | `/seller/sales` | Create new furniture sale order (queues payment to Cashier). |
| `POST` | `/seller/quick-lead` | Log quick walk-in customer lead. |
| `POST` | `/seller/customers` | Log customer visit/inquiry `{ type, phone, item_id? }`. |
| `GET` | `/inventory?category=&search=&status=` | Browse live showroom & warehouse inventory. |
| `GET` | `/inventory/:code` | Get single product details by SKU/code. |
| `GET` | `/seller/directives` | View directives assigned by Boss or Commercial Director. |
| `PATCH` | `/seller/directives/:id/status` | Update directive status. |
| `POST` | `/seller/directives/:id/report` | Submit directive completion report. |
| `GET` | `/seller/checklist` | Daily shift checklist & subtasks. |
| `PATCH` | `/seller/checklist/:id/subtasks` | Toggle checklist subtasks. |
| `POST` | `/seller/checklist/:id/complete` | Complete checklist task. |
| `GET` | `/seller/tasks` | Seller tasks list. |
| `PATCH` | `/seller/tasks/:id` | Update task state. |
| `GET` | `/seller/bonuses` | Monthly commission & bonus breakdown. |
| `GET` | `/seller/bonuses/export-pdf` | Export bonus statement PDF. |
| `GET` | `/seller/profile` | Seller profile. |
| `PATCH` | `/seller/profile` | Update seller profile. |

---

### 5.6. Cashier / Kassir Panel (`KASSIR` — `/cashier/*`)
**Screens**: `/cashier/dashboard`, `/cashier/pending-payments`, `/cashier/z-report`, `/cashier/tiger-sync`, `/cashier/checklist`, `/cashier/bonuses`, `/cashier/settings`, `/cashier/profile`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/cashier/dashboard` | Cash drawer balance, today's cash/card/transfer totals, pending queue. |
| `GET` | `/cashier/pending-payments` | Orders awaiting payment confirmation from sellers. |
| `POST` | `/cashier/payments/:orderId/accept` | Quick accept payment for order. |
| `POST` | `/cashier/payments/:orderId/confirm` | Confirm payment with method/split/receipt details. |
| `POST` | `/cashier/payments/:orderId/reject` | Reject pending payment with reason. |
| `POST` | `/cashier/payments/manual` | Record manual cash/card/terminal payment. **Proposal**: a retry after a timeout can book the money twice. Accept an `Idempotency-Key` header (and allow it in CORS), then the frontend will send it. |
| `GET` | `/cashier/transactions` | Confirmed cashier transactions list. |
| `GET` | `/cashier/z-report` | Z-report shift summary & archive. |
| `GET` | `/cashier/x-report` | Mid-shift X-report snapshot. |
| `POST` | `/cashier/z-report/close` | Close shift Z-report and post summary to Accountant. Body `{ actual_cash_tmt, difference_tmt, difference_reason? }`; the reason is required when the difference is not 0. |
| `GET` | `/cashier/tiger-sync` | Cashier receipts sync queue with Logo Tiger ERP. |
| `POST` | `/cashier/tiger-sync` / `/cashier/tiger-sync/run` | Push receipts to Logo Tiger ERP. |
| `GET` | `/cashier/tiger-sync/export` | Export Logo Tiger sync log. |
| `GET` | `/cashier/checklist` | Shift checklist (`/checklists/kassir` legacy alias). |
| `POST` | `/cashier/checklist/:id/complete` | Complete shift checklist task. |
| `GET` | `/cashier/bonuses` | Cashier bonus calculation. |
| `GET` | `/cashier/bonuses/export-pdf` | Export bonus PDF. |
| `GET` | `/cashier/settings` | Receipt printer, POS terminal & shift settings. |
| `PATCH` | `/cashier/settings` | Update cashier settings. |
| `POST` | `/cashier/printer/test` | Send test print command to thermal receipt printer. |
| `GET` | `/cashier/profile` | Cashier profile. |
| `PATCH` | `/cashier/profile` | Update cashier profile. |

---

### 5.7. Accountant / Buhgalter Panel (`BUHGALTER` — `/accountant/*`)
**Screens**: `/accountant/dashboard`, `/accountant/accounts`, `/accountant/sales-revenue`, `/accountant/expenses`, `/accountant/payroll`, `/accountant/reports-tax`, `/accountant/tiger-sync`, `/accountant/settings`, `/accountant/profile`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/accountant/dashboard` | Financial KPIs, cashflow, profit/loss overview. Includes `hidden` array listing restricted metric keys to hide in UI. |
| `GET` | `/accountant/balance` | Consolidated cash & bank balances (USD accounts include `balanceUsd`, excluded from TMT totals). |
| `GET` | `/accountant/transactions` | General ledger transactions (Tiger + pending operator notes). |
| `POST` | `/accountant/transactions` | Create ledger journal note for Tiger operator. |
| `GET` | `/accountant/accounts` | Cashboxes & bank accounts list (real Tiger bank names). |
| `POST` | `/accountant/accounts` | Create new cashbox/bank account *(currently `409 not_available`)*. |
| `POST` | `/accountant/transfers` | Internal transfer note for Tiger operator. |
| `GET` | `/accountant/sales-revenue` | Sales revenue ledger. |
| `POST` | `/accountant/revenue` | Record additional revenue note for Tiger operator. |
| `GET` | `/accountant/expenses` | Operating & import expenses ledger (includes `hidden` array). |
| `POST` | `/accountant/expenses` | Log new expense entry. |
| `GET` | `/accountant/payroll` | Staff payroll calculation (salary + bonuses − advances). |
| `POST` | `/accountant/payroll/approve` | Approve monthly payroll run. |
| `POST` | `/accountant/payroll/advance` | Issue salary advance (`Awans`) to employee. |
| `GET` | `/accountant/reports-tax` | Financial statements & tax filings. |
| `POST` | `/accountant/tax/submit` | Mark tax filing as submitted. |
| `POST` | `/accountant/report/send` | Send monthly financial report to Boss. |
| `GET` | `/accountant/tiger-sync` | Logo Tiger accounting sync status. |
| `POST` | `/accountant/tiger-sync/force` | Force full accounting sync with Logo Tiger ERP. |
| `POST` | `/accountant/tiger-sync/export` | Export Logo Tiger reconciliation file. |
| `POST` | `/accountant/tiger-test` | Test Logo Tiger DB/API connectivity. |
| `POST` | `/accountant/backup` | Trigger accounting database backup. |
| `GET` | `/accountant/settings` | Tax rates, fiscal year & ERP settings. |
| `PATCH` | `/accountant/settings` | Update accountant settings. |
| `GET` | `/accountant/profile` | Accountant profile. |
| `PATCH` | `/accountant/profile` | Update accountant profile. |

---

### 5.8. Delivery & Installer Panel (`ELTIP_BERIJI` — `/delivery/*`)
**Screens**: `/delivery/dashboard`, `/delivery/orders`, `/delivery/route`, `/delivery/photos`, `/delivery/vehicle-tools`, `/delivery/bonuses`, `/delivery/settings`, `/delivery/profile`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/delivery/dashboard` | Today's assigned deliveries, assembly progress, active vehicle. |
| `GET` | `/delivery/orders` | Full assigned delivery/installation orders list. |
| `PATCH` | `/delivery/orders/:orderId/step` | Advance delivery step (`Ýüklenýär` → `Ýolda` → `Gurnalýar` → `Tamamlandy`). |
| `PATCH` | `/delivery/checklist/:itemId` | Toggle assembly/delivery checklist item (`/checklists/eltip_beriji` alias). |
| `POST` | `/delivery/orders/:orderId/complete` | Mark delivery & furniture installation complete. |
| `POST` | `/delivery/orders/:orderId/signature` | Save customer digital handover signature. |
| `GET` | `/delivery/route` | Ordered delivery stops & distance summary. |
| `POST` | `/delivery/route/optimize` | Optimize stop order to minimize km. |
| `GET` | `/delivery/photos` | Photo proof archive per order. Each photo includes a protected `url` requiring `Authorization: Bearer <token>`. |
| `POST` | `/delivery/orders/:orderId/photos` | Upload installed furniture photo proof (`multipart/form-data`: `file` JPG/PNG/WEBP max 10 MB, `label`, `kind: "photo" \| "signature"`). |
| `GET` | `/delivery/photos/:id/file` | Download/stream protected photo binary (requires Bearer token; accessible to driver, seller, and `BOSS`). |
| `GET` | `/delivery/vehicle-tools` | Assigned vehicle info, mileage & tool kit checklist. |
| `GET` | `/delivery/vehicles` | Fleet vehicles list. |
| `POST` | `/delivery/vehicle/report-issue` | Report vehicle maintenance/fuel issue. |
| `POST` | `/delivery/tools/confirm` | Confirm daily tool kit handover. |
| `GET` | `/delivery/bonuses` | Per-delivery & installation bonus earnings. |
| `GET` | `/delivery/bonuses/export-pdf` | Export bonus PDF. |
| `GET` | `/delivery/settings` | Navigation & shift notification settings. |
| `PUT` | `/delivery/settings` | Update delivery settings. |
| `GET` | `/delivery/profile` | Delivery/installer profile. |
| `PUT` | `/delivery/profile` | Update delivery profile. |

---

### 5.9. HR / Otdel Kadr Panel (`HR` — `/hr/*`, Kernels 39–46)
**Screens**: `/hr/dashboard`, `/hr/employees`, `/hr/attendance`, `/hr/leave-documents`, `/hr/recruitment`, `/hr/payroll-kpi`, `/hr/settings`, `/hr/profile`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/hr/dashboard` | Headcount, attendance rate, open vacancies, pending leave requests. |
| `GET` | `/hr/employees` | Full HR employee roster with contract & department metadata. |
| `GET` | `/hr/employees/:id` | Single employee HR dossier. |
| `POST` | `/hr/employees` | Store the form of a new employee. Gives no login (Section 2.6). |
| `PATCH` | `/hr/employees/:id` | Update employee HR record. |
| `GET` | `/hr/attendance` | Daily/monthly attendance sheet (`Tabel`). |
| `POST` | `/hr/attendance/mark` | Mark check-in/check-out/late/absent status. |
| `POST` | `/hr/attendance/notify-late` | Send late-arrival warning notification. |
| `POST` | `/hr/attendance/approve-monthly` | Approve monthly attendance (`Tabel`) summary. |
| `PATCH` | `/hr/attendance/schedule` | Update shift schedule hours. |
| `GET` | `/hr/tabel/export` | Export monthly `Tabel` (Excel/PDF). |
| `GET` | `/hr/leave-documents` | Vacation/sick leave requests & HR documents. |
| `POST` | `/hr/leave-documents` | Create leave request or HR order. |
| `POST` | `/hr/leaves/:id/:action` | Approve/reject leave request (`action: "approve" \| "reject"`). |
| `POST` | `/hr/requests/:id/:action` | Approve/reject HR document/leave request (`action: "approve" \| "reject"`). |
| `POST` | `/hr/documents/upload` | Upload employee contract/ID document. |
| `GET` | `/hr/recruitment` | Open vacancies & candidate pipeline. |
| `POST` | `/hr/vacancies` | Publish new job vacancy. |
| `POST` | `/hr/candidates/:id/:action` | Advance/hire/reject candidate. |
| `GET` | `/hr/payroll-kpi` | HR KPI scores & payroll input sheet for Accountant. |
| `POST` | `/hr/payroll-kpi/send-to-accountant` | Submit finalized attendance/KPI sheet to Accountant (`BUHGALTER`). |
| `GET` | `/hr/settings` | Workday calendar, probation rules, HR notification toggles. |
| `PATCH` | `/hr/settings` | Update HR settings. |
| `GET` | `/hr/profile` | HR Manager profile. |
| `PATCH` | `/hr/profile` | Update HR profile. |

---

### 5.10. Logo Tiger Operator Queue (`/crm/tiger-queue/*` — Note Trailing Slashes)
Accessible to `Operator Tiger` role or any user with the `logoTigerErp` permission switch.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/crm/tiger-queue/` | Paid app sales waiting to be entered in Logo Tiger (`?entered=true` for completed). |
| `POST` | `/crm/tiger-queue/:id/entered/` | Mark sale as entered in Logo Tiger `{ fiche_no }`. |
| `GET` | `/crm/tiger-queue/movements/` | Warehouse stock movements waiting to be entered in Logo Tiger. |
| `POST` | `/crm/tiger-queue/movements/:id/entered/` | Mark stock movement as entered `{ fiche_no }`. |
| `GET` | `/crm/tiger-queue/finance/` | Accountant income/expense/transfer/advance notes waiting for Logo Tiger. |
| `POST` | `/crm/tiger-queue/finance/:id/entered/` | Mark finance note as entered `{ fiche_no }`. |

---

### 5.11. Procurement / Üpjünçilik Panel (`UPJUNCILIK` — `/procurement/*`, Kernels 71–78)
**Screens**: `/procurement/dashboard`, `/procurement/orders`, `/procurement/requests`, `/procurement/suppliers`, `/procurement/payments`, `/procurement/receiving`, `/procurement/settings`, `/procurement/profile`.

**CRITICAL BUSINESS RULES**:
1. **End-to-End Local Purchasing Pipeline**: Warehouse Requisition (`#REQ-...`) → RFQ Broadcast / Supplier Price Comparison (minimum `minQuotesRequired` quotes, default `3`) → Purchase Order (`#PO-...`) → Boss approval (every order) → Commercial director takes the order into work → Supplier Invoice & Payment (`BOSS` + `BUHGALTER` approval) → Material Receiving Act & Warehouse Handover (`SKLADCY` confirmation) or Discrepancy Act.
2. **Dynamic Policy Thresholds**: Updating `maxOrderLimitTmt`, `minQuotesRequired`, `priceCheckIntervalDays`, `mergeRequestsWindow`, or `urgentAlertRule` via `PATCH /procurement/settings` recalculates the quote and alert rules of `/procurement/orders` and `/procurement/payments`. `maxOrderLimitTmt` is saved but has no effect on approval now (see Open questions, Section 7).

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/procurement/dashboard` | Procurement KPIs, urgent warehouse requests, active purchase orders, pending approvals. |
| `GET` | `/procurement/orders?status=&supplier=` | Purchase orders list with status and supplier filters. |
| `POST` | `/procurement/orders` | Create new purchase order (PO). |
| `POST` | `/procurement/orders/:orderId/submit-approval` | Submit purchase order to the Boss (also again after a reject or return). Sets `approvalStage: "boss_pending"`. |
| `PATCH` | `/procurement/orders/:orderId/quotes` | Update supplier price quotes on a purchase order. |
| `POST` | `/procurement/orders/:orderId/send-whatsapp` | Send the order to the supplier again (the first time is automatic, Section 5.13). |
| `POST` | `/procurement/rfq` | Send Request for Quotation (RFQ) to a supplier. |
| `POST` | `/procurement/rfq/broadcast` | Broadcast RFQ to multiple suppliers at once. |
| `GET` | `/procurement/requests?urgency=&status=` | Warehouse replenishment requests list. |
| `POST` | `/procurement/requests` | Create new warehouse replenishment request. |
| `POST` | `/procurement/requests/:requestId/convert-to-po` | Convert warehouse request into a purchase order. |
| `POST` | `/procurement/requests/merge-urgent` | Merge multiple urgent requests into a single purchase order. |
| `GET` | `/procurement/suppliers?category=&search=` | Local & foreign supplier directory. |
| `POST` | `/procurement/suppliers` | Register a new supplier. |
| `GET` | `/procurement/suppliers/price-compare?sku=` | Compare supplier prices for a SKU. |
| `GET` | `/procurement/payments?status=&method=` | Supplier invoices & payment schedule. |
| `POST` | `/procurement/payments/upload` | Upload supplier payment invoice. `multipart/form-data`: `poCode`, `supplierName`, `amountTmt`, `paymentMethod`, `fileName`, `file` (PDF/JPG/PNG). |
| `POST` | `/procurement/payments/:paymentId/remind-approvers` | Remind Boss / Accountant to approve pending payment. |
| `GET` | `/procurement/receiving?status=&warehouse=` | Receiving & warehouse handover acts list. |
| `POST` | `/procurement/receiving` | Create new goods receiving act. |
| `POST` | `/procurement/receiving/:actId/confirm-handover` | Confirm handover of received goods to Warehouse (`SKLADCY`). |
| `POST` | `/procurement/receiving/:actId/discrepancy-act` | File discrepancy/shortage act for received goods. |
| `GET` | `/procurement/settings` | Procurement approval thresholds, currency & integration settings. |
| `PATCH` | `/procurement/settings` | Update procurement settings. |
| `POST` | `/procurement/integrations/test` | Test connectivity to Logo Tiger ERP & Warehouse sync. |
| `GET` | `/procurement/profile` | Procurement Manager profile & RBAC summary. |
| `PATCH` | `/procurement/profile` | Update procurement profile fields. |
| `POST` | `/procurement/profile/password` | Change procurement user password (alias for `/auth/change-password`). |
| `POST` | `/procurement/chat/send` | Send quick procurement coordination message to internal chat. |

---

### 5.12. Approvals: Boss → Commercial Director
**Screens**: `/boss/approvals` (purchase orders + import prices), `/commercial/purchase-orders`. All of it is *pending backend*.

**Rule**: the Boss approves first, then the order passes to the Commercial director as an instruction.

| Stage (`approvalStage`) | Meaning | Next step |
| --- | --- | --- |
| `boss_pending` | Submitted by `UPJUNCILIK` | Boss: `approve` → `commercial_pending`, `reject` → `boss_rejected` |
| `boss_rejected` | Boss said no, reason in `note` | `UPJUNCILIK` corrects and submits again |
| `commercial_pending` | Approved by the Boss | Director: `accept` → `accepted`, `return` → `commercial_returned` |
| `commercial_returned` | Director sent it back, reason in `note` | `UPJUNCILIK` corrects and submits again (starts from the Boss) |
| `accepted` | Taken into work | Invoice and payment |

| Method | Endpoint | Role | Purpose |
| --- | --- | --- | --- |
| `GET` | `/boss/purchase-orders` | `BOSS` | `{ pendingCount, items: PurchaseApprovalItem[] }`, all submitted orders. `pendingCount` counts `boss_pending`. |
| `POST` | `/boss/purchase-orders/:id/decision` | `BOSS` | `{ decision: "approve" \| "reject", reason? }` → `{ success, message }`. |
| `GET` | `/commercial/purchase-orders` | `KOMMERSIYA_DIR` | Same shape, only orders the Boss has approved. `pendingCount` counts `commercial_pending`. |
| `POST` | `/commercial/purchase-orders/:id/decision` | `KOMMERSIYA_DIR` | `{ decision: "accept" \| "return", reason? }` → `{ success, message }`. |
| `GET` | `/boss/valuations` | `BOSS` | `{ pendingCount, batches: [{ batch, items[] }] }`, batches sent by Logistics. |
| `POST` | `/boss/valuations/:batchId/approve` | `BOSS` | `{ items: [{ sku, bossPriceTmt }] }` for every SKU of the batch → `{ success, message }`. |

**Server must**:
1. Answer `400` when `reject` / `return` has no `reason`.
2. Answer `409` (`code: "order_state"`, `detail`) when the order is not at that role's stage any more. The screen shows `detail` and reloads.
3. Save who decided, when and why, and return the last change in `changedLabel` and `note`.
4. Lock price, supplier and quantity of the order from `boss_pending` on, until it is rejected or returned.
5. Return `approvalSubmitted: false` for orders never submitted, rejected or returned, and `true` for the rest. The "send to the Boss" button depends on it. Add `approvalStage`, `approvalNote`, `approvalChangedLabel` and the status `"Tassyklandy"` to orders of `GET /procurement/orders` and `GET /procurement/dashboard`.

### 5.13. Automatic WhatsApp
The browser cannot send WhatsApp messages by itself, so all of this is server work through a WhatsApp Business provider.

| Event | Receiver |
| --- | --- |
| Director accepts a purchase order (`accepted`) | The supplier: order number, items, quantities, term |
| `POST /procurement/rfq`, `POST /procurement/rfq/broadcast` | The chosen suppliers |
| `POST /boss/directives` with `whatsapp_sync: true` | The person who got the directive |

1. Put the message in a queue after the database commit. A WhatsApp failure must never undo the decision.
2. Fields on the order: `whatsappStatus: "queued" | "sent" | "failed"`, `whatsappStatusLabel` (time of sending, or a readable reason). Leave both out before the first attempt.
3. Retry three times (1, 5, 30 minutes), then `failed`. Send one accepted order once: use the order id and stage as the idempotency key.
4. `POST /procurement/orders/:orderId/send-whatsapp` answers `409` (`order_state`) before `accepted`, and `503` with `detail` while no provider is set up. It never answers success without sending.
5. A first message to a supplier needs a template approved by WhatsApp. Keep the token on the server only.

### 5.14. Sales bonus
The Boss sets tiers such as "plan 100% and above: 2% of sales". The numbers belong to the Boss: start with an empty list and put no default rate in the code.

1. `bonus = month sales × ratePercent / 100`, rounded to whole TMT. The highest tier with `planPercent >= minPlanPercent` applies to all sales of the month. No tier reached, or an empty list: 0. Same function in the frontend: `src/lib/bonus.ts`.
2. `planPercent` is the seller's sales divided by their own plan of the month, not rounded and not capped at 100. Without a plan it is 0.
3. Sales are those the cashier has confirmed, in the month of confirmation, minus returns. A return after approval lowers the next month.
4. A new rule applies to the current month and later. A bonus with status `Tassyklanan` and past months keep their amount. Store the rule with date and author.
5. Row fields for sellers: `salesTmt`, `planPercent`, `extraTmt` (awards by hand), `bonusTmt` = sales bonus + `extraTmt`. Other roles have only awards by hand, without `salesTmt`. An award leaves the status as it was.
6. `400` when `minPlanPercent < 0`, `ratePercent` is not in `(0, 100]`, or a `minPlanPercent` repeats.
7. `GET /seller/bonuses` (`rates[]`, `bonusRateLabel`), `/commercial/sellers` and `/accountant/payroll` must show the result of this rule, not one of their own.

---

## 6. Cross-Panel Data Flows (Must Stay Synchronized in Backend)

1. **Import → Valuation → Catalog & Warehouse**:
   - `LOGISTIKACY` creates order (`/logistics/orders`) → uploads Invoice + Packing List (`/logistics/invoices`) → reconciles (`/logistics/reconciliation`, generating Shortage Act if qty differs and switching base to Actual Received Qty) → logs customs & freight (`/logistics/customs`, synced to Accountant expenses) → submits Landed Cost to Boss (`/logistics/valuation`).
   - `BOSS` sets & approves final retail prices → unlocks items into `KOMMERSIYA_DIR` catalog, Logo Tiger ERP, and `SKLADCY` inbound queue.
2. **Sale → Payment → Warehouse → Delivery → Accounting**:
   - `SATYJY` creates sale (`/seller/sales`) → appears in `KASSIR` pending payments (`/cashier/pending-payments`) → upon confirmation, syncs to Logo Tiger ERP & `BUHGALTER` revenue ledger, and queues picking in `SKLADCY` (`/warehouse/dashboard`) → `SKLADCY` loads & dispatches (`/warehouse/loading`) → `ELTIP_BERIJI` delivers, installs, captures photo & signature (`/delivery/*`).
3. **HR → Accounting**:
   - `HR` tracks attendance (`Tabel`) and KPIs (`/hr/payroll-kpi`) → sends finalized sheet to `BUHGALTER` (`/accountant/payroll`) for salary & bonus payout.
4. **Warehouse Requisition → Procurement → Boss/Accountant → Warehouse Receiving**:
   - `SKLADCY` / `UPJUNCILIK` registers low-stock requisition (`/procurement/requests`) → `UPJUNCILIK` broadcasts RFQs (`/procurement/rfq/broadcast`), compares ≥3 quotes, and creates PO (`/procurement/orders`) → submits to `BOSS` (`/procurement/orders/:orderId/submit-approval`) → `BOSS` approves (`/boss/purchase-orders/:id/decision`) → `KOMMERSIYA_DIR` takes it into work (`/commercial/purchase-orders/:id/decision`) → `UPJUNCILIK` uploads supplier invoice (`/procurement/payments/upload`) for `BOSS` + `BUHGALTER` payout → receives materials (`/procurement/receiving`) and hands over to `SKLADCY` (`/procurement/receiving/:actId/confirm-handover`) or files Discrepancy Act (`/procurement/receiving/:actId/discrepancy-act`).
5. **Boss RBAC Control → All Panels**:
   - `BOSS` toggles any role panel or employee in `/boss/management` → backend immediately enforces access control across all endpoints for that role/user.

---

## 7. Open Questions

1. **Director's right to return**: confirmed by the owner. The director may send an approved order back with a reason (Section 5.12).
2. **Amount limit**: the Boss approves every PO now. If small orders should skip the Boss, name the limit; `maxOrderLimitTmt` is there for it.
3. **Bonus rules**: answered. From sales, by the rule of the Boss (Section 5.14). Please confirm point 3 there: confirmed payments only, minus returns.
4. **WhatsApp provider**: automatic sending is decided (Section 5.13). Still needed: the provider, the sender number and the template texts.
5. **Role name**: answered. `Satyn Alma` is the panel `UPJUNCILIK`. It is missing in the backend `Panel` enum.
6. **Notifications**: the bell is empty, the three demo messages were removed. Proposal: `GET /notifications` and `POST /notifications/read-all` with `{ id, title, body, time, unread }`.
7. **Stored documents**: contracts, CVs, profile photos and official PDF files have no download endpoint. Their buttons say that the server side is not connected.
8. **Logo Tiger operator**: answered. No panel code of its own (`TIGER_OPERATOR` is not needed). The Boss composes the panel from `commercial.logo-tiger-operator`, sets `panelTitle` and the Commercial director as `managerId`.
