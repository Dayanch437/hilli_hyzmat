"""Reads the product list from an uploaded .xlsx or .csv file."""

import csv
import io
import re
import zipfile
from decimal import Decimal, InvalidOperation

from openpyxl import load_workbook

MAX_ROWS = 2000
MAX_COLUMNS = 40
MAX_UNPACKED = 100 * 1024 * 1024  # a small .xlsx can hide gigabytes

COLUMNS = {
    "sku": ("sku", "kod", "code", "itemcode", "artikul", "model"),
    "name": ("name", "ady", "haryt", "productname", "product", "description", "itemname"),
    "invoice_qty": ("invoiceqty", "invoicequantity", "invoicesany"),
    "actual_qty": ("packingqty", "packinglistqty", "actualqty", "loadedqty", "qty", "quantity",
                   "sany", "pcs"),
    "unit_price_usd": ("priceusd", "unitpriceusd", "unitprice", "price", "baha"),
    "weight_kg": ("weightkg", "weight", "agram"),
    "volume_m3": ("volumem3", "volume", "gowrum", "cbm"),
}
WHOLE = ("invoice_qty", "actual_qty")
LETTERS = str.maketrans("öüýçşžňä", "ouycszna")


class BadFile(ValueError):
    """The message is shown to the person who uploaded the file."""


def _column(title) -> str | None:
    plain = re.sub(r"[^a-z0-9]", "", str(title or "").strip().lower().translate(LETTERS))
    return next((field for field, names in COLUMNS.items() if plain in names), None)


def _number(value, field: str, row: int) -> Decimal | int:
    text = re.sub(r"[\s$]", "", str(value))
    if "," in text:
        # 1,250.50 -> 1250.50 but 12,5 -> 12.5
        text = text.replace(",", "") if "." in text else text.replace(",", ".")
    try:
        number = Decimal(text)
    except InvalidOperation:
        raise BadFile(f"{row}-nji setir: \"{str(value)[:30]}\" san däl.")
    if not number.is_finite() or number < 0 or number > 10**9:
        raise BadFile(f"{row}-nji setir: \"{str(value)[:30]}\" nädogry san.")
    if field in WHOLE:
        if number != int(number):
            raise BadFile(f"{row}-nji setir: sany bitin san bolmaly.")
        return int(number)
    return number


def _xlsx(data: bytes):
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            if sum(part.file_size for part in archive.infolist()) > MAX_UNPACKED:
                raise BadFile("Excel faýly gaty uly.")
        book = load_workbook(io.BytesIO(data), read_only=True, data_only=True)
        yield from book.worksheets[0].iter_rows(values_only=True, max_col=MAX_COLUMNS)
    except BadFile:
        raise
    except Exception as error:  # openpyxl raises many kinds of errors for broken files
        raise BadFile("Excel faýlyny okap bolmady.") from error


def _csv(data: bytes):
    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise BadFile("CSV faýly UTF-8 bolmaly.")
    first = text.split("\n", 1)[0]
    delimiter = max(",;\t", key=first.count)
    try:
        for row in csv.reader(io.StringIO(text), delimiter=delimiter):
            yield row[:MAX_COLUMNS]
    except csv.Error:
        raise BadFile("CSV faýlyny okap bolmady.")


def read_products(name: str, data: bytes) -> list[dict]:
    """
    One dict per product with only the columns the file has. The first row that names a
    product code is the header; rows without a code (totals, notes) are skipped.
    """
    if name.lower().endswith(".xlsx"):
        rows = _xlsx(data)
    elif name.lower().endswith(".csv"):
        rows = _csv(data)
    else:
        raise BadFile("Diňe .xlsx ýa-da .csv faýly.")
    header, products = None, {}
    for position, row in enumerate(rows, 1):
        if position > MAX_ROWS:
            raise BadFile(f"Faýlda {MAX_ROWS} setirden köp.")
        if header is None:
            fields = [_column(cell) for cell in row]
            if "sku" in fields:
                named = [f for f in fields if f]
                if len(named) != len(set(named)):
                    raise BadFile("Bir sütün iki gezek gelýär.")
                header = fields
            continue
        item = {}
        for field, cell in zip(header, row):
            if field and cell is not None and str(cell).strip():
                item[field] = (
                    str(cell).strip()[:255] if field in ("sku", "name")
                    else _number(cell, field, position)
                )
        if not (sku := item.get("sku", "")[:64]):
            continue
        if sku in products:
            raise BadFile(f"{sku} kody iki gezek gelýär.")
        products[sku] = {**item, "sku": sku}
    if header is None:
        raise BadFile("Faýlda \"sku\" sütüni tapylmady.")
    if not products:
        raise BadFile("Faýlda haryt ýok.")
    if "invoice_qty" not in header and "actual_qty" not in header:
        raise BadFile("Faýlda sany sütüni tapylmady.")
    return list(products.values())
