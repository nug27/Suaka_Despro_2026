"""Pure parser for the SUAKA serial monitor protocol.

The parser deliberately keeps values as strings.  This preserves the exact
wire representation for logging while the small conversion helpers let the
UI interpret ``na`` and ``nan`` consistently.
"""

from __future__ import annotations

from dataclasses import dataclass
import math
import re
from typing import Mapping


_TAG_RE = re.compile(r"^@(?P<tag>[A-Za-z][A-Za-z0-9_]*)$")
_KEY_RE = re.compile(r"^[A-Za-z][A-Za-z0-9_]*$")


@dataclass(frozen=True)
class Record:
    """One valid ``@TAG key=value`` line."""

    tag: str
    fields: Mapping[str, str]
    raw: str

    def get(self, key: str, default: str | None = None) -> str | None:
        return self.fields.get(key, default)


def parse_line(line: str) -> Record | None:
    """Parse one line, returning ``None`` for comments, text, or corruption.

    No I/O is performed and no exception is raised for malformed input.  A
    trailing newline is ignored; all other value characters are preserved.
    """

    if not isinstance(line, str):
        return None
    raw = line.rstrip("\r\n")
    if not raw.startswith("@"):
        return None
    parts = raw.split()
    if not parts:
        return None
    tag_match = _TAG_RE.fullmatch(parts[0])
    if tag_match is None:
        return None

    fields: dict[str, str] = {}
    for token in parts[1:]:
        if token.count("=") != 1:
            return None
        key, value = token.split("=", 1)
        if _KEY_RE.fullmatch(key) is None or value == "" or key in fields:
            return None
        fields[key] = value
    if not fields or "t" not in fields:
        return None
    return Record(tag_match.group("tag"), fields, raw)


def value_as_float(value: str | None) -> float | None:
    """Convert a protocol value; ``na`` becomes ``None`` and ``nan`` NaN."""

    if value is None or value.lower() == "na":
        return None
    if value.lower() == "nan":
        return math.nan
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def value_as_int(value: str | None) -> int | None:
    if value is None or value.lower() in {"na", "nan"}:
        return None
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def is_finite(value: str | None) -> bool:
    number = value_as_float(value)
    return number is not None and math.isfinite(number)
