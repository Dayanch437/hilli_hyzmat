from ..client import fetch_all, get_firm_nr, lg_table
from .common import default_date_range


def get_daily_sales(date_from: str, date_to: str) -> list[dict]:
    """
    Net sales (returns subtracted), cost and sales invoices per day. Days without sales are absent.
    Tiger fills costs in later; `costed_revenue` is the part of the sales that has one.
    """
    stline = lg_table("STLINE", period=True)
    invoice = lg_table("INVOICE", period=True)
    return fetch_all(
        f"""
        SELECT
            CONVERT(varchar(10), STL.DATE_, 120) AS date,
            ISNULL(SUM(CASE WHEN STL.TRCODE IN (2, 3) THEN -STL.LINENET ELSE STL.LINENET END), 0) AS net_revenue,
            ISNULL(SUM(CASE WHEN STL.TRCODE IN (2, 3) THEN -(STL.AMOUNT * STL.OUTCOST) ELSE (STL.AMOUNT * STL.OUTCOST) END), 0) AS total_cost,
            ISNULL(SUM(CASE WHEN STL.OUTCOST > 0 THEN CASE WHEN STL.TRCODE IN (2, 3) THEN -STL.LINENET ELSE STL.LINENET END END), 0) AS costed_revenue,
            COUNT(DISTINCT CASE WHEN STL.TRCODE IN (7, 8, 9) THEN STL.INVOICEREF END) AS invoice_count
        FROM {stline} STL WITH (NOLOCK)
        INNER JOIN {invoice} INV WITH (NOLOCK) ON INV.LOGICALREF = STL.INVOICEREF
        WHERE STL.TRCODE IN (2, 3, 7, 8, 9)
          AND STL.LINETYPE IN (0, 4)
          AND STL.BILLED = 1
          AND STL.CANCELLED = 0
          AND INV.CANCELLED = 0
          AND STL.DATE_ >= %s AND STL.DATE_ <= %s
        GROUP BY CONVERT(varchar(10), STL.DATE_, 120)
        ORDER BY date
        """,
        (date_from, date_to),
        cache_prefix="daily_sales",
    )


def get_sales_dashboard(
    date_from: str | None = None,
    date_to: str | None = None,
    branch: int | None = None,
) -> dict:
    start, end = default_date_range(date_from, date_to)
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
            ISNULL(SUM(CASE WHEN STL.OUTCOST > 0 THEN CASE WHEN STL.TRCODE IN (2, 3) THEN -STL.LINENET ELSE STL.LINENET END END), 0) AS costed_revenue,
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
        "net_revenue": 0, "total_cost": 0, "costed_revenue": 0, "return_amount": 0, "invoice_count": 0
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
