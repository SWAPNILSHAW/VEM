from __future__ import annotations

import re
from collections.abc import Iterable

from app.models.schemas import BrandProfile


class BrandCatalog:
    def __init__(self, brands: Iterable[BrandProfile]) -> None:
        self._brands = {brand.id: brand for brand in brands}
        self._alias_map: dict[str, str] = {}
        for brand in self._brands.values():
            aliases = {brand.name, *brand.aliases, *brand.products}
            for alias in aliases:
                self._alias_map[alias.lower()] = brand.id

    def list_brands(self) -> list[BrandProfile]:
        return list(self._brands.values())

    def get(self, brand_id: str) -> BrandProfile | None:
        return self._brands.get(brand_id)

    def with_brands(self, brands: Iterable[BrandProfile]) -> BrandCatalog:
        merged = dict(self._brands)
        for brand in brands:
            merged[brand.id] = brand
        return BrandCatalog(merged.values())

    def resolve(self, surface_form: str) -> BrandProfile | None:
        brand_id = self._alias_map.get(surface_form.lower())
        return self._brands.get(brand_id) if brand_id else None

    def exact_matches(self, text: str) -> list[tuple[BrandProfile, re.Match[str], str]]:
        matches: list[tuple[BrandProfile, re.Match[str], str]] = []
        for alias, brand_id in self._alias_map.items():
            pattern = re.compile(rf"\b{re.escape(alias)}\b", re.IGNORECASE)
            brand = self._brands[brand_id]
            for match in pattern.finditer(text):
                matches.append((brand, match, match.group(0)))
        matches.sort(key=lambda item: item[1].start())
        return matches
