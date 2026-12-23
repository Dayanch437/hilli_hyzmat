# Logo Tiger Database Reference (`LOGO` — Firm `002`, Period `01`)

This document explains every **Logo Tiger SQL Server table & view** currently queried (read-only) by [backend/apps/tiger/services/](apps/tiger/services/), what each table contains, how they join together, and **why** each one is used.

> **Important Logo Tiger Conventions**
> - **Firm & Period prefixes:** `LG_002_*` = Firm `002` (`SAYLAN`) master tables; `LG_002_01_*` = Firm `002`, Period `01` (`2025-01-01` → `2030-12-31`) transactional tables; `L_*` = system-wide tables. Table names are built dynamically from `TIGER_FIRM_NR` and `TIGER_PERIOD_NR` in `.env`.
> - **Primary & foreign keys:** Almost every table uses `LOGICALREF` as its primary key; foreign keys end in `REF` (`CARDREF`, `STOCKREF`, `INVOICEREF`, `SALESMANREF`, `UNITSETREF`, `ITEMREF`).
> - **`ACTIVE` flag is inverted:** `ACTIVE = 0` means **active**, `ACTIVE = 1` means **passive / group header**.
> - **`CANCELLED` flag:** `CANCELLED = 0` means valid; `CANCELLED = 1` means cancelled (always excluded).
> - **Read safety:** All queries use `WITH (NOLOCK)` so dashboard reads never block `Operator Tiger` or `Kassir`.

---

## 1. Cashflow — `GET /api/v1/tiger/dashboard/cashflow/`

| Table | Role | Key Columns Used | Why We Use It |
|---|---|---|---|
| **`LG_002_KSCARD`** | Cashbox master cards | `LOGICALREF`, `CODE`, `NAME`, `CCURRENCY` (`0`=TMT, `1`=USD), `ACTIVE` (`0`=active) | Lists the 7 active company cashboxes (4 TMT + 3 USD) and their names/currencies while excluding the 2 parent group headers (`ACTIVE = 1`). |
| **`LG_002_01_GNTOTCSH`** | Cumulative cashbox totals | `CARDREF` → `KSCARD.LOGICALREF`, `TOTTYPE` (`1`=TMT, `2`=USD), `DEBIT`, `CREDIT` | Gives instant current balance (`DEBIT - CREDIT`) per cashbox in both TMT and USD without summing all historical rows. |
| **`LG_002_01_KSLINES`** | Individual cash transactions | `CARDREF`, `DATE_`, `TRCODE`, `SIGN` (`0`=IN, `1`=OUT), `AMOUNT` (TMT), `REPORTNET` (USD), `CANCELLED` | Computes date-filtered **Income vs Outcome**, category breakdown (`11` Customer Collection, `12` Supplier Payment, `34` Expense Payment, `21`/`22` Bank), and daily chart. Excludes `TRCODE IN (73, 74)` (internal cashbox-to-cashbox transfers) so totals are not double-counted. |

---

## 2. Sales — `GET /api/v1/tiger/dashboard/sales/`

| Table | Role | Key Columns Used | Why We Use It |
|---|---|---|---|
| **`LG_002_01_STLINE`** | Invoice & stock movement lines | `INVOICEREF`, `SALESMANREF`, `DATE_`, `TRCODE` (`2,3`=returns, `7,8,9`=sales), `LINETYPE` (`0`=item, `4`=service), `BILLED` (`1`), `CANCELLED`, `LINENET`, `AMOUNT`, `OUTCOST` | Source of truth for line-level net sales revenue (`LINENET`), sales returns (negated for `TRCODE 2, 3`), cost (`AMOUNT * OUTCOST`), and daily sales trends. |
| **`LG_002_01_INVOICE`** | Invoice headers | `LOGICALREF` ← `STLINE.INVOICEREF`, `BRANCH` (`0`=Merkez, `1`=Coganly, `2`=Balkan), `CANCELLED` | Joins to `STLINE` to filter out cancelled invoices, count distinct invoices, and group sales by branch (`BRANCH`). |
| **`L_CAPIDIV`** | Branch / division directory | `FIRMNR` (`2`), `NR` ← `INVOICE.BRANCH`, `NAME` | Translates numeric branch codes (`0`, `1`, `2`) into readable branch names (`Merkez`, `COGANLY SEH`, `BALKAN`). |
| **`LG_SLSMAN`** | Salespeople (`Satyjy`) | `LOGICALREF` ← `STLINE.SALESMANREF`, `FIRMNR` (`2`), `CODE`, `DEFINITION_` | Translates `SALESMANREF` IDs into salesperson names for the Top Salespeople leaderboard. |

---

## 3. Live Stock & Prices — `GET /api/v1/tiger/stock/`

| Table | Role | Key Columns Used | Why We Use It |
|---|---|---|---|
| **`LG_002_ITEMS`** | Product / material master cards | `LOGICALREF`, `CODE`, `NAME`, `UNITSETREF`, `ACTIVE` (`0`=active) | Core catalog of all ~3,932 active products, searchable by item code or name. |
| **`LG_002_01_GNTOTST`** | Pre-calculated warehouse stock totals | `STOCKREF` → `ITEMS.LOGICALREF`, `INVENNO` (`>= 0` = specific warehouse; `-1` = all combined), `ONHAND` | Gives fast real-time stock quantity (`ONHAND`) per product and per warehouse without scanning 80k+ `STLINE` rows. |
| **`LG_002_PRCLIST`** | Product price lists | `CARDREF` → `ITEMS.LOGICALREF`, `PTYPE` (`2`=sales price), `ACTIVE` (`0`), `PRICE`, `LOGICALREF` | Fetches each product's latest active sales price (`ORDER BY LOGICALREF DESC`). |
| **`LG_002_UNITBARCODE`** | Product barcodes | `ITEMREF` → `ITEMS.LOGICALREF`, `LINENR` (`1`=primary barcode), `BARCODE` | Enables searching/scanning products by barcode (~3,081 barcodes) and displaying the primary barcode alongside stock. |
| **`LG_002_UNITSETL`** | Measurement units | `UNITSETREF` ← `ITEMS.UNITSETREF`, `MAINUNIT` (`1`), `CODE` | Provides the product's main unit label (e.g., `SANY`, `M`, `KG`). |
| **`L_CAPIWHOUSE`** | Warehouse / shop directory | `FIRMNR` (`2`), `NR` ← `GNTOTST.INVENNO`, `NAME` | Populates the 14-warehouse filter dropdown and maps `INVENNO` numbers (`0`, `1`, `2`, ..., `28`) to shop/warehouse names (`MERKEZ-COGANLY`, `MAG-HILLI HYZMAT`, `MAG-BALKAN`, etc.). |

---

## 4. Client & Supplier Balances — `GET /api/v1/tiger/clients/balances/`

| Table | Role | Key Columns Used | Why We Use It |
|---|---|---|---|
| **`LG_002_CLCARD`** | Customer, supplier & employee accounts | `LOGICALREF`, `CODE` (`120.*`=customers, `320.*`=suppliers, `335.*`=employees), `DEFINITION_`, `TELNRS1`, `TELNRS2`, `SPECODE`, `ACTIVE` (`0`) | Provides account codes, names, phone numbers, and lets us filter Customers (`LEFT(CODE, 3) = '120'`) vs Suppliers (`'320'`) while excluding group header cards (`SPECODE` containing `GRUP`). |
| **`LG_002_01_GNTOTCL`** | Cumulative client balances | `CARDREF` → `CLCARD.LOGICALREF`, `TOTTYP` (`1`=TMT, `2`=USD), `DEBIT`, `CREDIT` | Gives fast live balances in both **TMT** and **USD**: positive `DEBIT - CREDIT` on `120.*` = customer owes us; positive `CREDIT - DEBIT` on `320.*` = we owe supplier. |

---

## 5. Audit & Inventory Alerts — `GET /api/v1/tiger/alerts/`

| Table / View | Role | Key Columns Used | Why We Use It |
|---|---|---|---|
| **`LG_002_01_GNTOTST`** + **`LG_002_ITEMS`** + **`L_CAPIWHOUSE`** | Live stock check | `INVENNO >= 0`, `ONHAND < 0`, `ITEMS.ACTIVE = 0` | Immediately detects items whose warehouse stock dropped below zero (negative stock anomalies that need warehouse reconciliation). |
| **`dbo.KASA_ISLEM_KONTROL`** *(View)* | Pre-built cashbox audit view | `TARIH`, `KASA_ADI`, `FIS_NO`, `SATIR_ACIKLAMA`, `ISLEM_DOVIZ`, `MUHASEBELESEN`, `ISYERI` | Reuses your company's existing accounting audit view on `LG_002_01_KSLINES` to flag cashbox entries with mismatched currencies or `ACCOUNTED = 0` (not yet posted to general ledger). |

---

## 6. Staff Payroll & Salespeople — `GET /api/v1/tiger/staff/` & `/staff/{account_code}/ledger/`

| Table | Role | Key Columns Used | Why We Use It |
|---|---|---|---|
| **`LG_002_CLCARD`** | Employee payroll cards (`335.*`) | `LOGICALREF`, `CODE` (`LEFT(CODE, 3) = '335'`), `DEFINITION_`, `TELNRS1`, `ACTIVE` | Lists company staff payroll accounts (`PERSONEL HESAPLARI`) with full names and phone numbers while excluding parent group headers (`335`, `335.TMT.0019`). |
| **`LG_002_01_GNTOTCL`** | Staff advance / salary balances | `CARDREF`, `TOTTYP` (`1`=TMT, `2`=USD), `DEBIT`, `CREDIT` | Returns each employee's current TMT & USD salary/advance balance. |
| **`LG_002_01_CLFLINE`** | Payroll & `AWANS` ledger | `CLIENTREF`, `DATE_`, `TRCODE`, `SIGN` (`1`=salary accrued, `0`=paid/advance), `AMOUNT`, `REPORTNET`, `LINEEXP`, `CANCELLED` | Computes `last_payroll_date` (to filter currently active staff via `active_days=60`) and powers the per-employee salary/advance ledger endpoint. |
| **`LG_SLSMAN`** | Active salespeople | `LOGICALREF`, `FIRMNR` (`2`), `CODE`, `DEFINITION_`, `ACTIVE` | Returns the 20 active salespeople linked to sales invoices (`STLINE.SALESMANREF`). |

---

## 7. CRM Live Sales Invoices & Deliveries — `GET /api/v1/crm/tiger-invoices/` & `/crm/deliveries/`

Used by `backend/apps/tiger/services/invoices.py` so `Satyjy` / `Logist` / `Operator Tiger` can pick an existing Logo Tiger sales invoice and create a `Delivery` with **zero double data entry** (and never writing to Logo Tiger).

| Table | Role | Key Columns Used | Why We Use It |
|---|---|---|---|
| **`LG_002_01_INVOICE`** | Sales invoice headers | `LOGICALREF`, `FICHENO`, `DATE_`, `TRCODE` (`7,8,9`), `CLIENTREF`, `BRANCH`, `SOURCEINDEX`, `NETTOTAL`, `REPORTNET`, `GENEXP1`, `CANCELLED` (`0`) | Lists recent valid sales invoices and provides the header summary auto-filled onto `crm.Delivery`. |
| **`LG_002_01_STLINE`** | Invoice line items | `INVOICEREF`, `STOCKREF`, `LINETYPE` (`0`=product, `4`=service), `AMOUNT`, `PRICE`, `LINENET`, `UOMREF`, `SOURCEINDEX`, `INVOICELNNO`, `CANCELLED` (`0`) | Fetches the live items & quantities on an invoice (`GET /crm/tiger-invoices/{ref}/` and `GET /crm/deliveries/{id}/`) so drivers and warehouse staff see what to load without copying items into Django. |
| **`LG_002_ITEMS`** | Product cards | `LOGICALREF` ← `STLINE.STOCKREF`, `CODE`, `NAME` | Provides product code & name for product lines (`LINETYPE = 0`). |
| **`LG_002_SRVCARD`** | Service cards | `LOGICALREF` ← `STLINE.STOCKREF`, `CODE`, `DEFINITION_` | Provides service code & name for service lines (`LINETYPE = 4`, e.g., delivery or installation fees). |
| **`LG_002_UNITSETL`** | Line measurement units | `LOGICALREF` ← `STLINE.UOMREF`, `CODE` | Displays the unit on each invoice line (`SANY`, `M`, `KG`, etc.). |
| **`LG_002_CLCARD`** | Invoice customer card | `LOGICALREF` ← `INVOICE.CLIENTREF`, `CODE`, `DEFINITION_`, `TELNRS1`, `TELNRS2`, `ADDR1`, `ADDR2` | Auto-fills customer name, phone, and address onto the `Delivery` record. |
| **`L_CAPIDIV`** & **`L_CAPIWHOUSE`** | Branch & warehouse names | `FIRMNR` (`2`), `NR`, `NAME` | Displays human-readable branch (`INVOICE.BRANCH`) and pickup warehouse (`INVOICE.SOURCEINDEX`) names. |

---

## Relationship Summary

```text
L_CAPIDIV ───< LG_002_01_INVOICE ───< LG_002_01_STLINE >─── LG_SLSMAN
                                            │
                                            ▼
L_CAPIWHOUSE ─< LG_002_01_GNTOTST >── LG_002_ITEMS ──< LG_002_PRCLIST
                                        │      │
                                        │      └──< LG_002_UNITBARCODE
                                        └──> LG_002_UNITSETL

LG_002_KSCARD ──< LG_002_01_GNTOTCSH
              └──< LG_002_01_KSLINES  (also audited by view KASA_ISLEM_KONTROL)

LG_002_CLCARD ──< LG_002_01_GNTOTCL
```
