-- =============================================================================
-- Hilli Hyzmat (SAYLAN) — Logo Tiger Ready SQL Queries (Firm 002, Period 01)
-- Safe read-only queries verified against your local LOGO SQL Server database.
-- Open this file directly in DBeaver (connection: LOGO) and run any query.
-- =============================================================================


-- =============================================================================
-- 1. CARI HESAP SORGULARI (Customers, Suppliers & Employees)
-- =============================================================================

-- 1.1 All Active Client / Supplier Cards
SELECT CODE, DEFINITION_, ADDR1, CITY, TELNRS1
FROM dbo.LG_002_CLCARD WITH (NOLOCK)
WHERE ACTIVE = 0
ORDER BY CODE;

-- 1.2 Client & Supplier Balances (TMT & USD via GNTOTCL — accurate)
SELECT
    c.CODE,
    c.DEFINITION_,
    LTRIM(RTRIM(ISNULL(c.TELNRS1, ''))) AS PHONE,
    ROUND(ISNULL(SUM(CASE WHEN g.TOTTYP = 1 THEN g.DEBIT - g.CREDIT END), 0), 2) AS BALANCE_TMT,
    ROUND(ISNULL(SUM(CASE WHEN g.TOTTYP = 2 THEN g.DEBIT - g.CREDIT END), 0), 2) AS BALANCE_USD
FROM dbo.LG_002_CLCARD c WITH (NOLOCK)
LEFT JOIN dbo.LG_002_01_GNTOTCL g WITH (NOLOCK) ON c.LOGICALREF = g.CARDREF
WHERE c.ACTIVE = 0
GROUP BY c.CODE, c.DEFINITION_, c.TELNRS1
HAVING ISNULL(SUM(CASE WHEN g.TOTTYP = 1 THEN g.DEBIT - g.CREDIT END), 0) <> 0
    OR ISNULL(SUM(CASE WHEN g.TOTTYP = 2 THEN g.DEBIT - g.CREDIT END), 0) <> 0
ORDER BY BALANCE_TMT DESC;

-- 1.3 Client Statement / Ledger (Cari Ekstre) — replace code as needed
SELECT
    CONVERT(varchar(10), f.DATE_, 120) AS DATE_,
    f.TRCODE,
    CASE WHEN f.SIGN = 0 THEN 'DEBIT (+)' ELSE 'CREDIT (-)' END AS DIRECTION,
    f.AMOUNT AS AMOUNT_TMT,
    f.REPORTNET AS AMOUNT_USD,
    f.LINEEXP
FROM dbo.LG_002_01_CLFLINE f WITH (NOLOCK)
INNER JOIN dbo.LG_002_CLCARD c WITH (NOLOCK) ON c.LOGICALREF = f.CLIENTREF
WHERE c.CODE = '120.02.TMT.1308'
  AND f.CANCELLED = 0
ORDER BY f.DATE_ DESC, f.LOGICALREF DESC;


-- =============================================================================
-- 2. STOK SORGULARI (Inventory & Warehouses)
-- =============================================================================

-- 2.1 All Active Product Cards
SELECT CODE, NAME, STGRPCODE, UNITSETREF
FROM dbo.LG_002_ITEMS WITH (NOLOCK)
WHERE ACTIVE = 0
ORDER BY CODE;

-- 2.2 Current Stock Balances per Product & Warehouse (fast via GNTOTST)
SELECT
    i.CODE,
    i.NAME,
    g.INVENNO AS WAREHOUSE_NR,
    w.NAME AS WAREHOUSE_NAME,
    g.ONHAND AS BAKIYE
FROM dbo.LG_002_ITEMS i WITH (NOLOCK)
INNER JOIN dbo.LG_002_01_GNTOTST g WITH (NOLOCK) ON g.STOCKREF = i.LOGICALREF
LEFT JOIN dbo.L_CAPIWHOUSE w WITH (NOLOCK) ON w.FIRMNR = 2 AND w.NR = g.INVENNO
WHERE i.ACTIVE = 0
  AND g.INVENNO >= 0
  AND g.ONHAND <> 0
ORDER BY i.CODE, g.INVENNO;

-- 2.3 Product Movement History (Stok Hareketleri) — replace item code as needed
SELECT
    CONVERT(varchar(10), s.DATE_, 120) AS DATE_,
    s.IOCODE,
    s.TRCODE,
    s.SOURCEINDEX AS WAREHOUSE_NR,
    s.AMOUNT,
    s.PRICE,
    s.LINENET
FROM dbo.LG_002_01_STLINE s WITH (NOLOCK)
INNER JOIN dbo.LG_002_ITEMS i WITH (NOLOCK) ON i.LOGICALREF = s.STOCKREF
WHERE i.CODE = '153.A01.000001'
  AND s.CANCELLED = 0
ORDER BY s.DATE_ DESC, s.LOGICALREF DESC;


-- =============================================================================
-- 3. FATURA SORGULARI (Invoices)
-- =============================================================================

-- 3.1 All Invoices (Latest 100)
SELECT TOP 100
    i.FICHENO,
    CONVERT(varchar(10), i.DATE_, 120) AS DATE_,
    i.TRCODE,
    i.BRANCH,
    c.CODE AS CARI_KOD,
    c.DEFINITION_ AS CARI_ADI,
    i.NETTOTAL
FROM dbo.LG_002_01_INVOICE i WITH (NOLOCK)
LEFT JOIN dbo.LG_002_CLCARD c WITH (NOLOCK) ON c.LOGICALREF = i.CLIENTREF
WHERE i.CANCELLED = 0
ORDER BY i.DATE_ DESC, i.LOGICALREF DESC;

-- 3.2 Sales Invoices Only (7=Retail, 8=Wholesale, 9=Service)
SELECT TOP 100
    i.FICHENO,
    CONVERT(varchar(10), i.DATE_, 120) AS DATE_,
    i.TRCODE,
    c.CODE AS CARI_KOD,
    c.DEFINITION_ AS CARI_ADI,
    i.NETTOTAL
FROM dbo.LG_002_01_INVOICE i WITH (NOLOCK)
LEFT JOIN dbo.LG_002_CLCARD c WITH (NOLOCK) ON c.LOGICALREF = i.CLIENTREF
WHERE i.TRCODE IN (7, 8, 9)
  AND i.CANCELLED = 0
ORDER BY i.DATE_ DESC, i.LOGICALREF DESC;

-- 3.3 Purchase & Received Service Invoices Only (1=Purchase, 4=Received Service)
SELECT TOP 100
    i.FICHENO,
    CONVERT(varchar(10), i.DATE_, 120) AS DATE_,
    i.TRCODE,
    c.CODE AS CARI_KOD,
    c.DEFINITION_ AS CARI_ADI,
    i.NETTOTAL
FROM dbo.LG_002_01_INVOICE i WITH (NOLOCK)
LEFT JOIN dbo.LG_002_CLCARD c WITH (NOLOCK) ON c.LOGICALREF = i.CLIENTREF
WHERE i.TRCODE IN (1, 4)
  AND i.CANCELLED = 0
ORDER BY i.DATE_ DESC, i.LOGICALREF DESC;

-- 3.4 Invoice Line Items (Fatura Detayi) — replace FICHENO as needed
SELECT
    s.INVOICELNNO AS LINENO_,
    i.CODE AS STOK_KOD,
    i.NAME AS STOK_ADI,
    s.AMOUNT,
    s.PRICE,
    s.LINENET
FROM dbo.LG_002_01_STLINE s WITH (NOLOCK)
INNER JOIN dbo.LG_002_01_INVOICE inv WITH (NOLOCK) ON inv.LOGICALREF = s.INVOICEREF
LEFT JOIN dbo.LG_002_ITEMS i WITH (NOLOCK) ON i.LOGICALREF = s.STOCKREF
WHERE inv.FICHENO = (SELECT TOP 1 FICHENO FROM dbo.LG_002_01_INVOICE WITH (NOLOCK) WHERE CANCELLED = 0 ORDER BY DATE_ DESC)
  AND s.CANCELLED = 0
ORDER BY s.INVOICELNNO;


-- =============================================================================
-- 4. BANKA SORGULARI (Banks & Accounts)
-- =============================================================================

-- 4.1 Active Banks
SELECT CODE, DEFINITION_, BRANCH, BRANCHNO
FROM dbo.LG_002_BNCARD WITH (NOLOCK)
WHERE ACTIVE = 0
ORDER BY CODE;

-- 4.2 Active Bank Accounts
SELECT
    ba.CODE,
    ba.DEFINITION_,
    ba.ACCOUNTNO,
    b.DEFINITION_ AS BANKA
FROM dbo.LG_002_BANKACC ba WITH (NOLOCK)
INNER JOIN dbo.LG_002_BNCARD b WITH (NOLOCK) ON b.LOGICALREF = ba.BANKREF
WHERE ba.ACTIVE = 0
ORDER BY ba.CODE;


-- =============================================================================
-- 5. KASA SORGULARI (Cashboxes)
-- =============================================================================

-- 5.1 Active Cashboxes & Live Balances (fixed: NAME & CCURRENCY)
SELECT
    k.CODE,
    k.NAME,
    CASE WHEN k.CCURRENCY = 1 THEN 'USD' ELSE 'TMT' END AS CURRENCY,
    ROUND(ISNULL(SUM(CASE WHEN g.TOTTYPE = 1 THEN g.DEBIT - g.CREDIT END), 0), 2) AS BALANCE_TMT,
    ROUND(ISNULL(SUM(CASE WHEN g.TOTTYPE = 2 THEN g.DEBIT - g.CREDIT END), 0), 2) AS BALANCE_USD
FROM dbo.LG_002_KSCARD k WITH (NOLOCK)
LEFT JOIN dbo.LG_002_01_GNTOTCSH g WITH (NOLOCK) ON g.CARDREF = k.LOGICALREF
WHERE k.ACTIVE = 0
GROUP BY k.CODE, k.NAME, k.CCURRENCY
ORDER BY k.CODE;

-- 5.2 Cashbox Transactions — replace cashbox CODE as needed
SELECT TOP 100
    CONVERT(varchar(10), l.DATE_, 120) AS DATE_,
    l.FICHENO,
    l.TRCODE,
    CASE WHEN l.SIGN = 0 THEN 'IN' ELSE 'OUT' END AS DIRECTION,
    l.AMOUNT AS AMOUNT_TMT,
    l.REPORTNET AS AMOUNT_USD,
    l.LINEEXP
FROM dbo.LG_002_01_KSLINES l WITH (NOLOCK)
INNER JOIN dbo.LG_002_KSCARD k WITH (NOLOCK) ON k.LOGICALREF = l.CARDREF
WHERE k.CODE = '100.TMT.002'
  AND l.CANCELLED = 0
ORDER BY l.DATE_ DESC, l.LOGICALREF DESC;


-- =============================================================================
-- 6. MUHASEBE SORGULARI (General Ledger & Trial Balance)
-- =============================================================================

-- 6.1 Chart of Accounts (Hesap Plani)
SELECT CODE, DEFINITION_, ACCTYPE
FROM dbo.LG_002_EMUHACC WITH (NOLOCK)
WHERE ACTIVE = 0
ORDER BY CODE;

-- 6.2 Trial Balance (Mizan — fixed: EMFLINE uses DEBIT & CREDIT, not AMOUNT)
SELECT
    h.CODE,
    h.DEFINITION_,
    ROUND(ISNULL(SUM(l.DEBIT), 0), 2) AS BORC,
    ROUND(ISNULL(SUM(l.CREDIT), 0), 2) AS ALACAK,
    ROUND(ISNULL(SUM(l.DEBIT - l.CREDIT), 0), 2) AS BAKIYE
FROM dbo.LG_002_EMUHACC h WITH (NOLOCK)
LEFT JOIN dbo.LG_002_01_EMFLINE l WITH (NOLOCK) ON h.LOGICALREF = l.ACCOUNTREF AND l.CANCELLED = 0
WHERE h.ACTIVE = 0
GROUP BY h.CODE, h.DEFINITION_
HAVING ISNULL(SUM(l.DEBIT), 0) <> 0 OR ISNULL(SUM(l.CREDIT), 0) <> 0
ORDER BY h.CODE;


-- =============================================================================
-- 7. PERSONEL / ISGARLER SORGULARI (Staff Payroll 335.* & Salespeople)
-- =============================================================================

-- 7.1 All Staff Payroll Accounts (335.*) with Live Balances & Last Payroll Date
SELECT
    c.LOGICALREF AS TIGER_REF,
    c.CODE AS ACCOUNT_CODE,
    c.DEFINITION_ AS FULL_NAME,
    LTRIM(RTRIM(ISNULL(c.TELNRS1, ''))) AS PHONE,
    ROUND(ISNULL(SUM(CASE WHEN g.TOTTYP = 1 THEN g.DEBIT - g.CREDIT END), 0), 2) AS BALANCE_TMT,
    ROUND(ISNULL(SUM(CASE WHEN g.TOTTYP = 2 THEN g.DEBIT - g.CREDIT END), 0), 2) AS BALANCE_USD,
    (
        SELECT CONVERT(varchar(10), MAX(l.DATE_), 120)
        FROM dbo.LG_002_01_CLFLINE l WITH (NOLOCK)
        WHERE l.CLIENTREF = c.LOGICALREF AND l.CANCELLED = 0
    ) AS LAST_PAYROLL_DATE
FROM dbo.LG_002_CLCARD c WITH (NOLOCK)
LEFT JOIN dbo.LG_002_01_GNTOTCL g WITH (NOLOCK) ON g.CARDREF = c.LOGICALREF
WHERE c.ACTIVE = 0
  AND LEFT(c.CODE, 3) = '335'
  AND c.CODE NOT IN ('335', '335.TMT.0019')
  AND CHARINDEX('GRUP', ISNULL(c.SPECODE, '')) = 0
GROUP BY c.LOGICALREF, c.CODE, c.DEFINITION_, c.TELNRS1
ORDER BY LAST_PAYROLL_DATE DESC, c.CODE;

-- 7.2 Currently Active Payroll Staff (Paid / Activity in Last 60 Days)
SELECT
    c.LOGICALREF AS TIGER_REF,
    c.CODE AS ACCOUNT_CODE,
    c.DEFINITION_ AS FULL_NAME,
    LTRIM(RTRIM(ISNULL(c.TELNRS1, ''))) AS PHONE,
    ROUND(ISNULL(SUM(CASE WHEN g.TOTTYP = 1 THEN g.DEBIT - g.CREDIT END), 0), 2) AS BALANCE_TMT,
    (
        SELECT CONVERT(varchar(10), MAX(l.DATE_), 120)
        FROM dbo.LG_002_01_CLFLINE l WITH (NOLOCK)
        WHERE l.CLIENTREF = c.LOGICALREF AND l.CANCELLED = 0
    ) AS LAST_PAYROLL_DATE
FROM dbo.LG_002_CLCARD c WITH (NOLOCK)
LEFT JOIN dbo.LG_002_01_GNTOTCL g WITH (NOLOCK) ON g.CARDREF = c.LOGICALREF
WHERE c.ACTIVE = 0
  AND LEFT(c.CODE, 3) = '335'
  AND c.CODE NOT IN ('335', '335.TMT.0019')
  AND EXISTS (
      SELECT 1
      FROM dbo.LG_002_01_CLFLINE l WITH (NOLOCK)
      WHERE l.CLIENTREF = c.LOGICALREF
        AND l.CANCELLED = 0
        AND l.DATE_ >= DATEADD(day, -60, GETDATE())
  )
GROUP BY c.LOGICALREF, c.CODE, c.DEFINITION_, c.TELNRS1
ORDER BY LAST_PAYROLL_DATE DESC, c.CODE;

-- 7.3 Single Employee Salary & Advance (AWANS) History — replace code as needed
SELECT
    CONVERT(varchar(10), l.DATE_, 120) AS DATE_,
    l.TRCODE,
    CASE WHEN l.SIGN = 1 THEN 'SALARY ACCRUED' ELSE 'PAID / AWANS' END AS ENTRY_TYPE,
    l.AMOUNT AS AMOUNT_TMT,
    l.LINEEXP
FROM dbo.LG_002_01_CLFLINE l WITH (NOLOCK)
INNER JOIN dbo.LG_002_CLCARD c WITH (NOLOCK) ON c.LOGICALREF = l.CLIENTREF
WHERE c.CODE = '335.TMT.0087'
  AND l.CANCELLED = 0
ORDER BY l.DATE_ DESC, l.LOGICALREF DESC;

-- 7.4 Active Salespeople (LG_SLSMAN — linked to sales invoices)
SELECT LOGICALREF, CODE, DEFINITION_
FROM dbo.LG_SLSMAN WITH (NOLOCK)
WHERE FIRMNR = 2
  AND ACTIVE = 0
ORDER BY CODE;
