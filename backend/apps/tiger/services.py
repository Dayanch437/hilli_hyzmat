from datetime import date, timedelta

from .client import fetch_all, get_firm_nr, lg_table

CASHBOX_TRCODE_LABELS = {
    11: "Customer Collection",
    12: "Supplier Payment",
    21: "Bank Deposit",
    22: "Bank Withdrawal",
    34: "Expense / Service Payment",
    38: "Sales Invoice Cash",
    72: "Currency Exchange",
    73: "Cashbox Transfer In",
    74: "Cashbox Transfer Out",
    79: "Opening / Adjustment In",
    80: "Opening / Adjustment Out",
}


def _default_date_range(date_from: str | None, date_to: str | None) -> tuple[str, str]:
    today = date.today()
    start = date_from or (today - timedelta(days=30)).isoformat()
    end = date_to or today.isoformat()
    return start, end


def get_cashflow_dashboard(date_from: str | None = None, date_to: str | None = None) -> dict:
    start, end = _default_date_range(date_from, date_to)
    kscard = lg_table("KSCARD")
    gntotcsh = lg_table("GNTOTCSH", period=True)
    kslines = lg_table("KSLINES", period=True)

    cashboxes = fetch_all(
        f"""
        SELECT
            K.LOGICALREF AS id,
            K.CODE AS code,
            K.NAME AS name,
            CASE WHEN K.CCURRENCY = 1 THEN 'USD' ELSE 'TMT' END AS currency,
            ISNULL(SUM(CASE WHEN G.TOTTYPE = 1 THEN G.DEBIT - G.CREDIT END), 0) AS balance_tmt,
            ISNULL(SUM(CASE WHEN G.TOTTYPE = 2 THEN G.DEBIT - G.CREDIT END), 0) AS balance_usd
        FROM {kscard} K WITH (NOLOCK)
        LEFT JOIN {gntotcsh} G WITH (NOLOCK) ON G.CARDREF = K.LOGICALREF
        WHERE K.ACTIVE = 0
        GROUP BY K.LOGICALREF, K.CODE, K.NAME, K.CCURRENCY
        ORDER BY K.CODE
        """,
        cache_prefix="cashboxes",
    )

    summary_rows = fetch_all(
        f"""
        SELECT
            ISNULL(SUM(CASE WHEN SIGN = 0 THEN AMOUNT ELSE 0 END), 0) AS income_tmt,
            ISNULL(SUM(CASE WHEN SIGN = 1 THEN AMOUNT ELSE 0 END), 0) AS outcome_tmt,
            ISNULL(SUM(CASE WHEN SIGN = 0 THEN REPORTNET ELSE 0 END), 0) AS income_usd,
            ISNULL(SUM(CASE WHEN SIGN = 1 THEN REPORTNET ELSE 0 END), 0) AS outcome_usd,
            COUNT(*) AS transaction_count
        FROM {kslines} WITH (NOLOCK)
        WHERE CANCELLED = 0
          AND TRCODE NOT IN (73, 74)
          AND DATE_ >= %s AND DATE_ <= %s
        """,
        (start, end),
        cache_prefix="cashflow_summary",
    )
    summary = summary_rows[0] if summary_rows else {
        "income_tmt": 0, "outcome_tmt": 0, "income_usd": 0, "outcome_usd": 0, "transaction_count": 0
    }
    summary["net_tmt"] = round(summary["income_tmt"] - summary["outcome_tmt"], 2)
    summary["net_usd"] = round(summary["income_usd"] - summary["outcome_usd"], 2)

    by_category = fetch_all(
        f"""
        SELECT
            TRCODE AS trcode,
            CASE WHEN SIGN = 0 THEN 'income' ELSE 'outcome' END AS direction,
            COUNT(*) AS count,
            ISNULL(SUM(AMOUNT), 0) AS total_tmt,
            ISNULL(SUM(REPORTNET), 0) AS total_usd
        FROM {kslines} WITH (NOLOCK)
        WHERE CANCELLED = 0
          AND TRCODE NOT IN (73, 74)
          AND DATE_ >= %s AND DATE_ <= %s
        GROUP BY TRCODE, SIGN
        ORDER BY total_tmt DESC
        """,
        (start, end),
        cache_prefix="cashflow_category",
    )
    for row in by_category:
        row["label"] = CASHBOX_TRCODE_LABELS.get(row["trcode"], f"TRCODE {row['trcode']}")

    daily = fetch_all(
        f"""
        SELECT
            CONVERT(varchar(10), DATE_, 120) AS date,
            ISNULL(SUM(CASE WHEN SIGN = 0 THEN AMOUNT ELSE 0 END), 0) AS income_tmt,
            ISNULL(SUM(CASE WHEN SIGN = 1 THEN AMOUNT ELSE 0 END), 0) AS outcome_tmt,
            ISNULL(SUM(CASE WHEN SIGN = 0 THEN REPORTNET ELSE 0 END), 0) AS income_usd,
            ISNULL(SUM(CASE WHEN SIGN = 1 THEN REPORTNET ELSE 0 END), 0) AS outcome_usd
        FROM {kslines} WITH (NOLOCK)
        WHERE CANCELLED = 0
          AND TRCODE NOT IN (73, 74)
          AND DATE_ >= %s AND DATE_ <= %s
        GROUP BY CONVERT(varchar(10), DATE_, 120)
        ORDER BY date
        """,
        (start, end),
        cache_prefix="cashflow_daily",
    )

    return {
        "date_from": start,
        "date_to": end,
        "cashboxes": cashboxes,
        "summary": summary,
        "by_category": by_category,
        "daily": daily,
    }


def get_sales_dashboard(
    date_from: str | None = None,
    date_to: str | None = None,
    branch: int | None = None,
) -> dict:
    start, end = _default_date_range(date_from, date_to)
    firm_int = int(get_firm_nr())
    stline = lg_table("STLINE", period=True)
    invoice = lg_table("INVOICE", period=True)

    branch_clause = ""
    params: list = [start, end]
    if branch is not None:
        branch_clause = " AND INV.BRANCH = %s"
        params.append(branch)

    summary_rows = fetch_all(
        f"""
        SELECT
            ISNULL(SUM(CASE WHEN STL.TRCODE IN (2, 3) THEN -STL.LINENET ELSE STL.LINENET END), 0) AS net_revenue,
            ISNULL(SUM(CASE WHEN STL.TRCODE IN (2, 3) THEN -(STL.AMOUNT * STL.OUTCOST) ELSE (STL.AMOUNT * STL.OUTCOST) END), 0) AS total_cost,
            ISNULL(SUM(CASE WHEN STL.TRCODE IN (2, 3) THEN STL.LINENET ELSE 0 END), 0) AS return_amount,
            COUNT(DISTINCT STL.INVOICEREF) AS invoice_count
        FROM {stline} STL WITH (NOLOCK)
        INNER JOIN {invoice} INV WITH (NOLOCK) ON INV.LOGICALREF = STL.INVOICEREF
        WHERE STL.TRCODE IN (2, 3, 7, 8, 9)
          AND STL.LINETYPE IN (0, 4)
          AND STL.BILLED = 1
          AND STL.CANCELLED = 0
          AND INV.CANCELLED = 0
          AND STL.DATE_ >= %s AND STL.DATE_ <= %s
          {branch_clause}
        """,
        params,
        cache_prefix="sales_summary",
    )
    summary = summary_rows[0] if summary_rows else {
        "net_revenue": 0, "total_cost": 0, "return_amount": 0, "invoice_count": 0
    }
    gross_profit = round(summary["net_revenue"] - summary["total_cost"], 2)
    summary["gross_profit"] = gross_profit
    summary["margin_pct"] = (
        round((gross_profit / summary["net_revenue"]) * 100, 2)
        if summary["net_revenue"]
        else 0.0
    )

    by_branch = fetch_all(
        f"""
        SELECT
            INV.BRANCH AS branch_nr,
            ISNULL(D.NAME, CONCAT('Branch ', INV.BRANCH)) AS branch_name,
            ISNULL(SUM(CASE WHEN STL.TRCODE IN (2, 3) THEN -STL.LINENET ELSE STL.LINENET END), 0) AS net_revenue,
            ISNULL(SUM(CASE WHEN STL.TRCODE IN (2, 3) THEN -(STL.AMOUNT * STL.OUTCOST) ELSE (STL.AMOUNT * STL.OUTCOST) END), 0) AS total_cost,
            COUNT(DISTINCT STL.INVOICEREF) AS invoice_count
        FROM {stline} STL WITH (NOLOCK)
        INNER JOIN {invoice} INV WITH (NOLOCK) ON INV.LOGICALREF = STL.INVOICEREF
        LEFT JOIN dbo.L_CAPIDIV D WITH (NOLOCK) ON D.FIRMNR = %s AND D.NR = INV.BRANCH
        WHERE STL.TRCODE IN (2, 3, 7, 8, 9)
          AND STL.LINETYPE IN (0, 4)
          AND STL.BILLED = 1
          AND STL.CANCELLED = 0
          AND INV.CANCELLED = 0
          AND STL.DATE_ >= %s AND STL.DATE_ <= %s
          {branch_clause}
        GROUP BY INV.BRANCH, D.NAME
        ORDER BY net_revenue DESC
        """,
        [firm_int, *params],
        cache_prefix="sales_branch",
    )
    for row in by_branch:
        row["gross_profit"] = round(row["net_revenue"] - row["total_cost"], 2)

    by_salesperson = fetch_all(
        f"""
        SELECT TOP 25
            ISNULL(SLS.CODE, 'UNASSIGNED') AS code,
            ISNULL(SLS.DEFINITION_, 'Unassigned') AS name,
            ISNULL(SUM(CASE WHEN STL.TRCODE IN (2, 3) THEN -STL.LINENET ELSE STL.LINENET END), 0) AS net_revenue,
            ISNULL(SUM(CASE WHEN STL.TRCODE IN (2, 3) THEN -(STL.AMOUNT * STL.OUTCOST) ELSE (STL.AMOUNT * STL.OUTCOST) END), 0) AS total_cost,
            COUNT(DISTINCT STL.INVOICEREF) AS invoice_count
        FROM {stline} STL WITH (NOLOCK)
        INNER JOIN {invoice} INV WITH (NOLOCK) ON INV.LOGICALREF = STL.INVOICEREF
        LEFT JOIN dbo.LG_SLSMAN SLS WITH (NOLOCK) ON SLS.LOGICALREF = STL.SALESMANREF AND SLS.FIRMNR = %s
        WHERE STL.TRCODE IN (2, 3, 7, 8, 9)
          AND STL.LINETYPE IN (0, 4)
          AND STL.BILLED = 1
          AND STL.CANCELLED = 0
          AND INV.CANCELLED = 0
          AND STL.DATE_ >= %s AND STL.DATE_ <= %s
          {branch_clause}
        GROUP BY SLS.CODE, SLS.DEFINITION_
        ORDER BY net_revenue DESC
        """,
        [firm_int, *params],
        cache_prefix="sales_salesperson",
    )
    for row in by_salesperson:
        row["gross_profit"] = round(row["net_revenue"] - row["total_cost"], 2)

    daily = fetch_all(
        f"""
        SELECT
            CONVERT(varchar(10), STL.DATE_, 120) AS date,
            ISNULL(SUM(CASE WHEN STL.TRCODE IN (2, 3) THEN -STL.LINENET ELSE STL.LINENET END), 0) AS net_revenue,
            ISNULL(SUM(CASE WHEN STL.TRCODE IN (2, 3) THEN -(STL.AMOUNT * STL.OUTCOST) ELSE (STL.AMOUNT * STL.OUTCOST) END), 0) AS total_cost
        FROM {stline} STL WITH (NOLOCK)
        INNER JOIN {invoice} INV WITH (NOLOCK) ON INV.LOGICALREF = STL.INVOICEREF
        WHERE STL.TRCODE IN (2, 3, 7, 8, 9)
          AND STL.LINETYPE IN (0, 4)
          AND STL.BILLED = 1
          AND STL.CANCELLED = 0
          AND INV.CANCELLED = 0
          AND STL.DATE_ >= %s AND STL.DATE_ <= %s
          {branch_clause}
        GROUP BY CONVERT(varchar(10), STL.DATE_, 120)
        ORDER BY date
        """,
        params,
        cache_prefix="sales_daily",
    )

    return {
        "date_from": start,
        "date_to": end,
        "branch": branch,
        "summary": summary,
        "by_branch": by_branch,
        "by_salesperson": by_salesperson,
        "daily": daily,
    }


def get_stock_list(
    search: str | None = None,
    warehouse: int | None = None,
    in_stock_only: bool = False,
    limit: int = 50,
    offset: int = 0,
) -> dict:
    firm_int = int(get_firm_nr())
    items = lg_table("ITEMS")
    barcode = lg_table("UNITBARCODE")
    unitsetl = lg_table("UNITSETL")
    prclist = lg_table("PRCLIST")
    gntotst = lg_table("GNTOTST", period=True)

    warehouses = fetch_all(
        """
        SELECT NR AS nr, NAME AS name
        FROM dbo.L_CAPIWHOUSE WITH (NOLOCK)
        WHERE FIRMNR = %s
        ORDER BY NR
        """,
        (firm_int,),
        cache_prefix="warehouses",
        cache_ttl=300,
    )

    where_parts = ["I.ACTIVE = 0"]
    params: list = [firm_int]

    if warehouse is not None:
        where_parts.append("G.INVENNO = %s")
        params.append(warehouse)
    else:
        where_parts.append("G.INVENNO >= 0")

    if in_stock_only:
        where_parts.append("G.ONHAND > 0")

    if search:
        like = f"%{search}%"
        where_parts.append("(I.CODE LIKE %s OR I.NAME LIKE %s OR UB.BARCODE LIKE %s)")
        params.extend([like, like, like])

    where_sql = " AND ".join(where_parts)

    results = fetch_all(
        f"""
        SELECT
            I.LOGICALREF AS item_ref,
            I.CODE AS item_code,
            I.NAME AS item_name,
            ISNULL(UB.BARCODE, '') AS barcode,
            ISNULL(U.CODE, '') AS unit,
            (
                SELECT TOP 1 P.PRICE
                FROM {prclist} P WITH (NOLOCK)
                WHERE P.CARDREF = I.LOGICALREF
                  AND P.PTYPE = 2
                  AND P.ACTIVE = 0
                ORDER BY P.LOGICALREF DESC
            ) AS price,
            G.INVENNO AS warehouse_nr,
            ISNULL(W.NAME, CONCAT('WH ', G.INVENNO)) AS warehouse_name,
            ISNULL(G.ONHAND, 0) AS onhand
        FROM {items} I WITH (NOLOCK)
        INNER JOIN {gntotst} G WITH (NOLOCK) ON G.STOCKREF = I.LOGICALREF
        LEFT JOIN dbo.L_CAPIWHOUSE W WITH (NOLOCK) ON W.FIRMNR = %s AND W.NR = G.INVENNO
        LEFT JOIN {barcode} UB WITH (NOLOCK) ON UB.ITEMREF = I.LOGICALREF AND UB.LINENR = 1
        LEFT JOIN {unitsetl} U WITH (NOLOCK) ON U.UNITSETREF = I.UNITSETREF AND U.MAINUNIT = 1
        WHERE {where_sql}
        ORDER BY I.CODE, G.INVENNO
        OFFSET %s ROWS FETCH NEXT %s ROWS ONLY
        """,
        [*params, offset, limit],
        cache_prefix="stock_list",
    )

    return {
        "warehouses": warehouses,
        "limit": limit,
        "offset": offset,
        "count": len(results),
        "results": results,
    }


def get_client_balances(
    search: str | None = None,
    client_type: str = "all",
    non_zero_only: bool = True,
    limit: int = 50,
    offset: int = 0,
) -> dict:
    clcard = lg_table("CLCARD")
    gntotcl = lg_table("GNTOTCL", period=True)

    where_parts = ["C.ACTIVE = 0", "CHARINDEX('GRUP', ISNULL(C.SPECODE, '')) = 0"]
    params: list = []

    if client_type == "customer":
        where_parts.append("LEFT(C.CODE, 3) = '120'")
    elif client_type == "supplier":
        where_parts.append("LEFT(C.CODE, 3) = '320'")

    if search:
        like = f"%{search}%"
        where_parts.append("(C.CODE LIKE %s OR C.DEFINITION_ LIKE %s OR C.TELNRS1 LIKE %s)")
        params.extend([like, like, like])

    where_sql = " AND ".join(where_parts)
    having_sql = (
        "HAVING ISNULL(SUM(CASE WHEN G.TOTTYP = 1 THEN G.DEBIT - G.CREDIT END), 0) <> 0 "
        "OR ISNULL(SUM(CASE WHEN G.TOTTYP = 2 THEN G.DEBIT - G.CREDIT END), 0) <> 0"
        if non_zero_only
        else ""
    )

    summary_rows = fetch_all(
        f"""
        SELECT
            ISNULL(SUM(CASE WHEN LEFT(C.CODE, 3) = '120' AND G.TOTTYP = 1 THEN G.DEBIT - G.CREDIT END), 0) AS receivables_tmt,
            ISNULL(SUM(CASE WHEN LEFT(C.CODE, 3) = '120' AND G.TOTTYP = 2 THEN G.DEBIT - G.CREDIT END), 0) AS receivables_usd,
            ISNULL(SUM(CASE WHEN LEFT(C.CODE, 3) = '320' AND G.TOTTYP = 1 THEN G.CREDIT - G.DEBIT END), 0) AS payables_tmt,
            ISNULL(SUM(CASE WHEN LEFT(C.CODE, 3) = '320' AND G.TOTTYP = 2 THEN G.CREDIT - G.DEBIT END), 0) AS payables_usd
        FROM {clcard} C WITH (NOLOCK)
        LEFT JOIN {gntotcl} G WITH (NOLOCK) ON G.CARDREF = C.LOGICALREF
        WHERE C.ACTIVE = 0
        """,
        cache_prefix="clients_summary",
    )

    results = fetch_all(
        f"""
        SELECT
            C.LOGICALREF AS client_ref,
            C.CODE AS code,
            C.DEFINITION_ AS name,
            LEFT(C.CODE, 3) AS group_code,
            LTRIM(RTRIM(CONCAT(ISNULL(C.TELNRS1, ''), ' ', ISNULL(C.TELNRS2, '')))) AS phone,
            ISNULL(SUM(CASE WHEN G.TOTTYP = 1 THEN G.DEBIT - G.CREDIT END), 0) AS balance_tmt,
            ISNULL(SUM(CASE WHEN G.TOTTYP = 2 THEN G.DEBIT - G.CREDIT END), 0) AS balance_usd
        FROM {clcard} C WITH (NOLOCK)
        LEFT JOIN {gntotcl} G WITH (NOLOCK) ON G.CARDREF = C.LOGICALREF
        WHERE {where_sql}
        GROUP BY C.LOGICALREF, C.CODE, C.DEFINITION_, C.TELNRS1, C.TELNRS2
        {having_sql}
        ORDER BY ABS(ISNULL(SUM(CASE WHEN G.TOTTYP = 1 THEN G.DEBIT - G.CREDIT END), 0)) DESC
        OFFSET %s ROWS FETCH NEXT %s ROWS ONLY
        """,
        [*params, offset, limit],
        cache_prefix="clients_list",
    )

    return {
        "summary": summary_rows[0] if summary_rows else {},
        "client_type": client_type,
        "limit": limit,
        "offset": offset,
        "count": len(results),
        "results": results,
    }


def get_alerts(limit: int = 50) -> dict:
    firm_int = int(get_firm_nr())
    items = lg_table("ITEMS")
    gntotst = lg_table("GNTOTST", period=True)

    neg_count_rows = fetch_all(
        f"""
        SELECT COUNT(*) AS cnt
        FROM {gntotst} G WITH (NOLOCK)
        INNER JOIN {items} I WITH (NOLOCK) ON I.LOGICALREF = G.STOCKREF
        WHERE G.INVENNO >= 0 AND G.ONHAND < 0 AND I.ACTIVE = 0
        """,
        cache_prefix="alerts_negative_stock_count",
    )
    negative_stock = fetch_all(
        f"""
        SELECT TOP (%s)
            I.LOGICALREF AS item_ref,
            I.CODE AS item_code,
            I.NAME AS item_name,
            G.INVENNO AS warehouse_nr,
            ISNULL(W.NAME, CONCAT('WH ', G.INVENNO)) AS warehouse_name,
            G.ONHAND AS onhand
        FROM {gntotst} G WITH (NOLOCK)
        INNER JOIN {items} I WITH (NOLOCK) ON I.LOGICALREF = G.STOCKREF
        LEFT JOIN dbo.L_CAPIWHOUSE W WITH (NOLOCK) ON W.FIRMNR = %s AND W.NR = G.INVENNO
        WHERE G.INVENNO >= 0 AND G.ONHAND < 0 AND I.ACTIVE = 0
        ORDER BY G.ONHAND ASC
        """,
        (limit, firm_int),
        cache_prefix="alerts_negative_stock",
    )

    kasa_count_rows = fetch_all(
        "SELECT COUNT(*) AS cnt FROM dbo.KASA_ISLEM_KONTROL WITH (NOLOCK)",
        cache_prefix="alerts_kasa_count",
    )
    cashbox_errors = fetch_all(
        """
        SELECT TOP (%s)
            TARIH AS date,
            KASA_ADI AS cashbox,
            FIS_NO AS fiche_no,
            SATIR_ACIKLAMA AS description,
            ISLEM_DOVIZ AS currency_check,
            MUHASEBELESEN AS accounted,
            ISYERI AS branch
        FROM dbo.KASA_ISLEM_KONTROL WITH (NOLOCK)
        ORDER BY TARIH DESC, FIS_NO DESC
        """,
        (limit,),
        cache_prefix="alerts_kasa_rows",
    )

    return {
        "negative_stock_count": neg_count_rows[0]["cnt"] if neg_count_rows else 0,
        "negative_stock": negative_stock,
        "cashbox_errors_count": kasa_count_rows[0]["cnt"] if kasa_count_rows else 0,
        "cashbox_errors": cashbox_errors,
    }


def get_tiger_staff(
    search: str | None = None,
    active_days: int | None = None,
    non_zero_only: bool = False,
    limit: int = 100,
    offset: int = 0,
) -> dict:
    firm_int = int(get_firm_nr())
    clcard = lg_table("CLCARD")
    gntotcl = lg_table("GNTOTCL", period=True)
    clfline = lg_table("CLFLINE", period=True)

    where_parts = [
        "C.ACTIVE = 0",
        "LEFT(C.CODE, 3) = '335'",
        "C.CODE NOT IN ('335', '335.TMT.0019')",
        "CHARINDEX('GRUP', ISNULL(C.SPECODE, '')) = 0",
    ]
    params: list = []

    if active_days is not None:
        where_parts.append(
            f"""EXISTS (
                SELECT 1
                FROM {clfline} L WITH (NOLOCK)
                WHERE L.CLIENTREF = C.LOGICALREF
                  AND L.CANCELLED = 0
                  AND L.DATE_ >= DATEADD(day, -%s, GETDATE())
            )"""
        )
        params.append(active_days)

    if search:
        like = f"%{search}%"
        where_parts.append("(C.CODE LIKE %s OR C.DEFINITION_ LIKE %s OR C.TELNRS1 LIKE %s)")
        params.extend([like, like, like])

    where_sql = " AND ".join(where_parts)
    having_sql = (
        "HAVING ISNULL(SUM(CASE WHEN G.TOTTYP = 1 THEN G.DEBIT - G.CREDIT END), 0) <> 0 "
        "OR ISNULL(SUM(CASE WHEN G.TOTTYP = 2 THEN G.DEBIT - G.CREDIT END), 0) <> 0"
        if non_zero_only
        else ""
    )

    results = fetch_all(
        f"""
        SELECT
            C.LOGICALREF AS tiger_ref,
            C.CODE AS account_code,
            C.DEFINITION_ AS full_name,
            LTRIM(RTRIM(ISNULL(C.TELNRS1, ''))) AS phone,
            ISNULL(SUM(CASE WHEN G.TOTTYP = 1 THEN G.DEBIT - G.CREDIT END), 0) AS balance_tmt,
            ISNULL(SUM(CASE WHEN G.TOTTYP = 2 THEN G.DEBIT - G.CREDIT END), 0) AS balance_usd,
            (
                SELECT CONVERT(varchar(10), MAX(L.DATE_), 120)
                FROM {clfline} L WITH (NOLOCK)
                WHERE L.CLIENTREF = C.LOGICALREF AND L.CANCELLED = 0
            ) AS last_payroll_date
        FROM {clcard} C WITH (NOLOCK)
        LEFT JOIN {gntotcl} G WITH (NOLOCK) ON G.CARDREF = C.LOGICALREF
        WHERE {where_sql}
        GROUP BY C.LOGICALREF, C.CODE, C.DEFINITION_, C.TELNRS1
        {having_sql}
        ORDER BY last_payroll_date DESC, C.CODE
        OFFSET %s ROWS FETCH NEXT %s ROWS ONLY
        """,
        [*params, offset, limit],
        cache_prefix="tiger_staff_list",
    )

    salespeople = fetch_all(
        """
        SELECT
            LOGICALREF AS salesman_ref,
            CODE AS code,
            DEFINITION_ AS name
        FROM dbo.LG_SLSMAN WITH (NOLOCK)
        WHERE FIRMNR = %s AND ACTIVE = 0
        ORDER BY CODE
        """,
        (firm_int,),
        cache_prefix="tiger_salespeople",
        cache_ttl=300,
    )

    return {
        "active_days": active_days,
        "limit": limit,
        "offset": offset,
        "count": len(results),
        "results": results,
        "salespeople": salespeople,
    }


def get_tiger_staff_ledger(
    account_code: str,
    date_from: str | None = None,
    date_to: str | None = None,
    limit: int | None = None,
) -> dict | None:
    clcard = lg_table("CLCARD")
    gntotcl = lg_table("GNTOTCL", period=True)
    clfline = lg_table("CLFLINE", period=True)

    card_rows = fetch_all(
        f"""
        SELECT
            C.LOGICALREF AS tiger_ref,
            C.CODE AS account_code,
            C.DEFINITION_ AS full_name,
            LTRIM(RTRIM(ISNULL(C.TELNRS1, ''))) AS phone,
            ISNULL(SUM(CASE WHEN G.TOTTYP = 1 THEN G.DEBIT - G.CREDIT END), 0) AS balance_tmt,
            ISNULL(SUM(CASE WHEN G.TOTTYP = 2 THEN G.DEBIT - G.CREDIT END), 0) AS balance_usd
        FROM {clcard} C WITH (NOLOCK)
        LEFT JOIN {gntotcl} G WITH (NOLOCK) ON G.CARDREF = C.LOGICALREF
        WHERE C.ACTIVE = 0
          AND LEFT(C.CODE, 3) = '335'
          AND C.CODE = %s
        GROUP BY C.LOGICALREF, C.CODE, C.DEFINITION_, C.TELNRS1
        """,
        (account_code,),
        cache_prefix="tiger_staff_card",
    )
    if not card_rows:
        return None

    date_filters = []
    filter_params: list = [account_code]
    if date_from:
        date_filters.append("AND L.DATE_ >= %s")
        filter_params.append(date_from)
    if date_to:
        date_filters.append("AND L.DATE_ <= %s")
        filter_params.append(date_to)
    date_sql = " ".join(date_filters)

    top_sql = "TOP (%s)" if limit is not None else ""
    entry_params = [limit, *filter_params] if limit is not None else filter_params

    entries = fetch_all(
        f"""
        SELECT {top_sql}
            CONVERT(varchar(10), L.DATE_, 120) AS date,
            L.TRCODE AS trcode,
            CASE WHEN L.SIGN = 1 THEN 'salary_accrued' ELSE 'paid_or_advance' END AS entry_type,
            L.AMOUNT AS amount_tmt,
            L.REPORTNET AS amount_usd,
            L.LINEEXP AS description
        FROM {clfline} L WITH (NOLOCK)
        INNER JOIN {clcard} C WITH (NOLOCK) ON C.LOGICALREF = L.CLIENTREF
        WHERE C.CODE = %s
          AND L.CANCELLED = 0
          {date_sql}
        ORDER BY L.DATE_ DESC, L.LOGICALREF DESC
        """,
        entry_params,
        cache_prefix="tiger_staff_ledger",
    )

    by_month = fetch_all(
        f"""
        SELECT
            LEFT(CONVERT(varchar(10), L.DATE_, 120), 7) AS month,
            ISNULL(SUM(CASE WHEN L.SIGN = 1 THEN L.AMOUNT ELSE 0 END), 0) AS salary_accrued_tmt,
            ISNULL(SUM(CASE WHEN L.SIGN = 0 THEN L.AMOUNT ELSE 0 END), 0) AS paid_or_advance_tmt,
            ISNULL(SUM(CASE WHEN L.SIGN = 1 THEN L.REPORTNET ELSE 0 END), 0) AS salary_accrued_usd,
            ISNULL(SUM(CASE WHEN L.SIGN = 0 THEN L.REPORTNET ELSE 0 END), 0) AS paid_or_advance_usd,
            COUNT(*) AS entry_count
        FROM {clfline} L WITH (NOLOCK)
        INNER JOIN {clcard} C WITH (NOLOCK) ON C.LOGICALREF = L.CLIENTREF
        WHERE C.CODE = %s
          AND L.CANCELLED = 0
          {date_sql}
        GROUP BY LEFT(CONVERT(varchar(10), L.DATE_, 120), 7)
        ORDER BY month DESC
        """,
        filter_params,
        cache_prefix="tiger_staff_ledger_monthly",
    )

    summary = {
        "total_salary_accrued_tmt": round(sum(m["salary_accrued_tmt"] for m in by_month), 2),
        "total_paid_or_advance_tmt": round(sum(m["paid_or_advance_tmt"] for m in by_month), 2),
        "total_salary_accrued_usd": round(sum(m["salary_accrued_usd"] for m in by_month), 2),
        "total_paid_or_advance_usd": round(sum(m["paid_or_advance_usd"] for m in by_month), 2),
        "total_entries": sum(m["entry_count"] for m in by_month),
    }

    return {
        "staff": card_rows[0],
        "summary": summary,
        "by_month": by_month,
        "count": len(entries),
        "entries": entries,
    }
