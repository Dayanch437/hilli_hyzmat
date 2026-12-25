"""Accounting figures read from Logo Tiger: money accounts, money movements, expenses, payroll."""

from ..client import fetch_all, get_firm_nr, lg_table

# Moves between the company's own accounts; counting them would double the totals
CASH_TRANSFERS = "(73, 74)"
BANK_TRANSFER = 2
STAFF_ACCOUNTS = "335"


def get_money_accounts() -> list[dict]:
    """
    Active cashboxes and bank accounts. Read `balance_usd` for USD accounts: their TMT figure
    only adds up past exchange rates.
    """
    cash = fetch_all(
        f"""
        SELECT
            'cash' AS kind, K.CODE AS code, K.NAME AS name, '' AS bank,
            CASE WHEN K.CCURRENCY = 1 THEN 'USD' ELSE 'TMT' END AS currency,
            ISNULL(SUM(CASE WHEN G.TOTTYPE = 1 THEN G.DEBIT - G.CREDIT END), 0) AS balance_tmt,
            ISNULL(SUM(CASE WHEN G.TOTTYPE = 2 THEN G.DEBIT - G.CREDIT END), 0) AS balance_usd,
            (
                SELECT CONVERT(varchar(10), MAX(L.DATE_), 120)
                FROM {lg_table("KSLINES", period=True)} L WITH (NOLOCK)
                WHERE L.CARDREF = K.LOGICALREF AND L.CANCELLED = 0
            ) AS last_date
        FROM {lg_table("KSCARD")} K WITH (NOLOCK)
        LEFT JOIN {lg_table("GNTOTCSH", period=True)} G WITH (NOLOCK) ON G.CARDREF = K.LOGICALREF
        WHERE K.ACTIVE = 0
        GROUP BY K.LOGICALREF, K.CODE, K.NAME, K.CCURRENCY
        ORDER BY K.CODE
        """,
        cache_prefix="finance_cash_accounts",
    )
    bank = fetch_all(
        f"""
        SELECT
            'bank' AS kind, A.CODE AS code, A.DEFINITION_ AS name, B.DEFINITION_ AS bank,
            CASE WHEN A.CURRENCY = 1 THEN 'USD' ELSE 'TMT' END AS currency,
            ISNULL(SUM(CASE WHEN L.SIGN = 0 THEN L.AMOUNT ELSE -L.AMOUNT END), 0) AS balance_tmt,
            CASE WHEN A.CURRENCY = 1 THEN
                ISNULL(SUM(CASE WHEN L.SIGN = 0 THEN L.TRNET ELSE -L.TRNET END), 0)
            ELSE 0 END AS balance_usd,
            CONVERT(varchar(10), MAX(L.DATE_), 120) AS last_date
        FROM {lg_table("BANKACC")} A WITH (NOLOCK)
        LEFT JOIN {lg_table("BNCARD")} B WITH (NOLOCK) ON B.LOGICALREF = A.BANKREF
        LEFT JOIN {lg_table("BNFLINE", period=True)} L WITH (NOLOCK)
            ON L.BNACCREF = A.LOGICALREF AND L.CANCELLED = 0
        WHERE A.ACTIVE = 0
        GROUP BY A.LOGICALREF, A.CODE, A.DEFINITION_, B.DEFINITION_, A.CURRENCY
        ORDER BY A.CODE
        """,
        cache_prefix="finance_bank_accounts",
    )
    return cash + bank


def get_money_movements(date_from: str, date_to: str, limit: int = 300) -> list[dict]:
    """Cash and bank lines, newest first, without internal transfers. `is_staff` marks payroll."""
    return fetch_all(
        f"""
        SELECT TOP (%s) * FROM (
            SELECT
                'cash' AS kind, L.LOGICALREF AS ref, L.FICHENO AS code,
                CONVERT(varchar(10), L.DATE_, 120) AS date, L.SIGN AS sign, L.AMOUNT AS amount,
                ISNULL(L.LINEEXP, '') AS description, ISNULL(L.CUSTTITLE, '') AS counterparty,
                K.CODE AS account_code, K.NAME AS account_name, '' AS bank,
                CASE WHEN EXISTS (
                    SELECT 1 FROM {lg_table("CLFLINE", period=True)} F WITH (NOLOCK)
                    INNER JOIN {lg_table("CLCARD")} C WITH (NOLOCK) ON C.LOGICALREF = F.CLIENTREF
                    WHERE F.MODULENR = 10 AND F.SOURCEFREF = L.LOGICALREF
                      AND LEFT(C.CODE, 3) = '{STAFF_ACCOUNTS}'
                ) THEN 1 ELSE 0 END AS is_staff
            FROM {lg_table("KSLINES", period=True)} L WITH (NOLOCK)
            INNER JOIN {lg_table("KSCARD")} K WITH (NOLOCK) ON K.LOGICALREF = L.CARDREF
            WHERE L.CANCELLED = 0 AND L.TRCODE NOT IN {CASH_TRANSFERS}
              AND L.DATE_ >= %s AND L.DATE_ <= %s
            UNION ALL
            SELECT
                'bank', L.LOGICALREF, '', CONVERT(varchar(10), L.DATE_, 120), L.SIGN, L.AMOUNT,
                ISNULL(L.LINEEXP, ''), ISNULL(C.DEFINITION_, ''), A.CODE, A.DEFINITION_,
                ISNULL(B.DEFINITION_, ''),
                CASE WHEN LEFT(C.CODE, 3) = '{STAFF_ACCOUNTS}' THEN 1 ELSE 0 END
            FROM {lg_table("BNFLINE", period=True)} L WITH (NOLOCK)
            INNER JOIN {lg_table("BANKACC")} A WITH (NOLOCK) ON A.LOGICALREF = L.BNACCREF
            LEFT JOIN {lg_table("BNCARD")} B WITH (NOLOCK) ON B.LOGICALREF = A.BANKREF
            LEFT JOIN {lg_table("CLCARD")} C WITH (NOLOCK) ON C.LOGICALREF = L.CLIENTREF
            WHERE L.CANCELLED = 0 AND L.TRCODE <> {BANK_TRANSFER}
              AND L.DATE_ >= %s AND L.DATE_ <= %s
        ) X
        ORDER BY date DESC, ref DESC
        """,
        (limit, date_from, date_to, date_from, date_to),
        cache_prefix="finance_movements",
    )


def get_collections(date_from: str, date_to: str) -> dict:
    """Money received from customers, by cash and through the bank."""
    rows = fetch_all(
        f"""
        SELECT
            (SELECT ISNULL(SUM(AMOUNT), 0) FROM {lg_table("KSLINES", period=True)} WITH (NOLOCK)
             WHERE CANCELLED = 0 AND TRCODE IN (11, 38) AND DATE_ >= %s AND DATE_ <= %s) AS cash,
            (SELECT ISNULL(SUM(AMOUNT), 0) FROM {lg_table("BNFLINE", period=True)} WITH (NOLOCK)
             WHERE CANCELLED = 0 AND TRCODE = 3 AND SIGN = 0
               AND DATE_ >= %s AND DATE_ <= %s) AS bank
        """,
        (date_from, date_to, date_from, date_to),
        cache_prefix="finance_collections",
    )
    return rows[0]


def get_expenses(date_from: str, date_to: str, limit: int = 1000) -> list[dict]:
    """Lines of purchased services: every running cost with its Tiger category."""
    return fetch_all(
        f"""
        SELECT TOP (%s)
            T.LOGICALREF AS ref, INV.FICHENO AS code, CONVERT(varchar(10), T.DATE_, 120) AS date,
            S.CODE AS category_code, S.DEFINITION_ AS category,
            ISNULL(T.LINEEXP, '') AS description, ISNULL(INV.GENEXP1, '') AS note,
            ISNULL(C.DEFINITION_, '') AS supplier, T.LINENET AS amount,
            (
                SELECT TOP 1 K.NAME FROM {lg_table("KSLINES", period=True)} L WITH (NOLOCK)
                INNER JOIN {lg_table("KSCARD")} K WITH (NOLOCK) ON K.LOGICALREF = L.CARDREF
                WHERE L.TRCODE = 34 AND L.CANCELLED = 0 AND L.TRANSREF = INV.LOGICALREF
            ) AS cashbox
        FROM {lg_table("STLINE", period=True)} T WITH (NOLOCK)
        INNER JOIN {lg_table("INVOICE", period=True)} INV WITH (NOLOCK) ON INV.LOGICALREF = T.INVOICEREF
        INNER JOIN {lg_table("SRVCARD")} S WITH (NOLOCK) ON S.LOGICALREF = T.STOCKREF
        LEFT JOIN {lg_table("CLCARD")} C WITH (NOLOCK) ON C.LOGICALREF = INV.CLIENTREF
        WHERE T.TRCODE = 4 AND T.LINETYPE = 4 AND T.CANCELLED = 0 AND INV.CANCELLED = 0
          AND T.DATE_ >= %s AND T.DATE_ <= %s
        ORDER BY T.DATE_ DESC, T.LOGICALREF DESC
        """,
        (limit, date_from, date_to),
        cache_prefix="finance_expenses",
    )


def get_sales_documents(date_from: str, date_to: str, limit: int = 300) -> list[dict]:
    """Sales invoices with the seller and the first product on them."""
    lines = f"""
        FROM {lg_table("STLINE", period=True)} T WITH (NOLOCK)
        WHERE T.INVOICEREF = INV.LOGICALREF AND T.CANCELLED = 0 AND T.LINETYPE IN (0, 4)
    """
    return fetch_all(
        f"""
        SELECT TOP (%s)
            INV.LOGICALREF AS ref, INV.FICHENO AS code, CONVERT(varchar(10), INV.DATE_, 120) AS date,
            INV.NETTOTAL AS amount, ISNULL(C.DEFINITION_, '') AS customer,
            ISNULL(C.TELNRS1, '') AS phone, ISNULL(M.DEFINITION_, '') AS seller,
            (SELECT COUNT(*) {lines}) AS line_count,
            ISNULL((
                SELECT TOP 1 I.NAME FROM {lg_table("ITEMS")} I WITH (NOLOCK)
                WHERE I.LOGICALREF = (SELECT TOP 1 T.STOCKREF {lines} AND T.LINETYPE = 0
                                      ORDER BY T.INVOICELNNO)
            ), '') AS product
        FROM {lg_table("INVOICE", period=True)} INV WITH (NOLOCK)
        LEFT JOIN {lg_table("CLCARD")} C WITH (NOLOCK) ON C.LOGICALREF = INV.CLIENTREF
        LEFT JOIN dbo.LG_SLSMAN M WITH (NOLOCK) ON M.LOGICALREF = INV.SALESMANREF AND M.FIRMNR = %s
        WHERE INV.CANCELLED = 0 AND INV.TRCODE IN (7, 8, 9)
          AND INV.DATE_ >= %s AND INV.DATE_ <= %s
        ORDER BY INV.DATE_ DESC, INV.LOGICALREF DESC
        """,
        (limit, int(get_firm_nr()), date_from, date_to),
        cache_prefix="finance_sales_documents",
    )


def get_invoice_totals(fiche_numbers: list[str]) -> dict[str, float]:
    """Net totals of sales invoices by number, for checking what the operator typed in."""
    numbers = sorted({n for n in fiche_numbers if n})[:1000]
    if not numbers:
        return {}
    marks = ", ".join(["%s"] * len(numbers))
    rows = fetch_all(
        f"""
        SELECT FICHENO AS code, SUM(NETTOTAL) AS total
        FROM {lg_table("INVOICE", period=True)} WITH (NOLOCK)
        WHERE CANCELLED = 0 AND TRCODE IN (7, 8, 9) AND FICHENO IN ({marks})
        GROUP BY FICHENO
        """,
        numbers,
        cache_prefix="finance_invoice_totals",
    )
    return {row["code"]: row["total"] for row in rows}


def get_payroll(date_from: str, date_to: str) -> list[dict]:
    """Salary added and paid out per staff account (335.*) that moved in the period."""
    return fetch_all(
        f"""
        SELECT
            C.CODE AS account_code, C.DEFINITION_ AS name,
            SUM(CASE WHEN L.SIGN = 1 THEN L.AMOUNT ELSE 0 END) AS accrued,
            SUM(CASE WHEN L.SIGN = 0 THEN L.AMOUNT ELSE 0 END) AS paid
        FROM {lg_table("CLFLINE", period=True)} L WITH (NOLOCK)
        INNER JOIN {lg_table("CLCARD")} C WITH (NOLOCK) ON C.LOGICALREF = L.CLIENTREF
        WHERE L.CANCELLED = 0 AND LEFT(C.CODE, 3) = '{STAFF_ACCOUNTS}'
          AND L.DATE_ >= %s AND L.DATE_ <= %s
        GROUP BY C.CODE, C.DEFINITION_
        ORDER BY C.DEFINITION_
        """,
        (date_from, date_to),
        cache_prefix="finance_payroll",
    )
