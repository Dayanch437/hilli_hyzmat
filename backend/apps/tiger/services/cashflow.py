from ..client import fetch_all, lg_table
from .common import default_date_range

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


def get_cashflow_dashboard(date_from: str | None = None, date_to: str | None = None) -> dict:
    start, end = default_date_range(date_from, date_to)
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
