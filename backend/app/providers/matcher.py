"""Text normalization and strict pack-size parsing for cross-platform product matching."""

import re
from dataclasses import dataclass
from typing import Optional

_UNIT_CONVERSIONS: dict[str, tuple[str, float]] = {
    "ml": ("ml", 1.0),
    "milliliter": ("ml", 1.0),
    "millilitre": ("ml", 1.0),
    "l": ("ml", 1000.0),
    "ltr": ("ml", 1000.0),
    "liter": ("ml", 1000.0),
    "litre": ("ml", 1000.0),
    "g": ("g", 1.0),
    "gm": ("g", 1.0),
    "gms": ("g", 1.0),
    "gram": ("g", 1.0),
    "grams": ("g", 1.0),
    "kg": ("g", 1000.0),
    "kilogram": ("g", 1000.0),
    "pc": ("pcs", 1.0),
    "pcs": ("pcs", 1.0),
    "pack": ("pcs", 1.0),
}

_PACK_PATTERN = re.compile(
    r"(?P<qty>\d+(?:\.\d+)?)\s*(?P<unit>ml|milliliter|millilitre|ltr|liter|litre|l|gms|gm|grams|gram|kg|kilogram|g|pcs|pc|pack)\b",
    re.IGNORECASE,
)


@dataclass(frozen=True)
class ParsedPackSize:
    raw: str
    quantity_value: Optional[float]
    base_unit: Optional[str]


def normalize_text(value: str) -> str:
    """Normalize product names and search queries for consistent matching."""
    cleaned = re.sub(r"[^a-z0-9\s]+", " ", value.lower())
    return re.sub(r"\s+", " ", cleaned).strip()


def strip_pack_from_name(name: str, pack_size: str) -> str:
    """Create a canonical normalized base name independent of formatting quirks."""
    normalized_name = normalize_text(name)
    normalized_pack = normalize_text(pack_size)
    if normalized_pack and normalized_name.endswith(normalized_pack):
        trimmed = normalized_name[: -len(normalized_pack)].strip()
        if trimmed:
            return trimmed
    return normalized_name


def parse_pack_size(pack_size: str) -> ParsedPackSize:
    """Parse pack size into canonical base unit so 500ml never matches 1L."""
    raw_clean = pack_size.strip()
    match = _PACK_PATTERN.search(raw_clean)
    if not match:
        return ParsedPackSize(raw=raw_clean, quantity_value=None, base_unit=None)

    qty = float(match.group("qty"))
    raw_unit = match.group("unit").lower()
    base_unit, multiplier = _UNIT_CONVERSIONS[raw_unit]
    return ParsedPackSize(
        raw=raw_clean,
        quantity_value=round(qty * multiplier, 4),
        base_unit=base_unit,
    )
