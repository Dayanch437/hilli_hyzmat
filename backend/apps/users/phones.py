import re


def normalize_phone(value: str | None) -> str:
    """Return +993XXXXXXXX for Turkmen numbers; other input is only trimmed."""
    value = (value or "").strip()
    digits = re.sub(r"\D", "", value)
    if len(digits) == 12 and digits.startswith("9938"):  # the app adds +993 before 8 65...
        digits = digits[3:]
    if len(digits) == 9 and digits.startswith("8"):  # local dialling: 8 65 12 34 56
        digits = digits[1:]
    if len(digits) == 8:
        return f"+993{digits}"
    if len(digits) == 11 and digits.startswith("993"):
        return f"+{digits}"
    return value


def format_phone(value: str | None) -> str:
    """+99365123456 -> +993 65 12-34-56, the way the app shows it."""
    phone = normalize_phone(value)
    if re.fullmatch(r"\+993\d{8}", phone):
        return f"+993 {phone[4:6]} {phone[6:8]}-{phone[8:10]}-{phone[10:12]}"
    return phone
