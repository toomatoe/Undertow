"""Standalone, fail-closed research lookup for manually verified identity evidence."""

from dataclasses import dataclass
from datetime import date
from typing import Iterable, Literal


@dataclass(frozen=True)
class IdentityEvidence:
    cik: int
    security_class: str
    valid_from: date
    valid_through: date
    disclosed_on: date
    symbol: str | None
    source_url: str
    cusip: str | None = None
    terminated: bool = False

    def __post_init__(self) -> None:
        if self.cik <= 0 or not self.security_class.strip():
            raise ValueError("CIK and explicit security class are required")
        if self.valid_from > self.valid_through:
            raise ValueError("Evidence interval must not be reversed")
        if not self.source_url.strip():
            raise ValueError("Dated evidence must cite a source")
        if self.terminated:
            if self.symbol is not None or self.cusip is not None:
                raise ValueError("A terminated security is not an active price symbol")
        elif not self.symbol or not self.symbol.strip():
            raise ValueError("Non-terminal evidence requires a symbol")


@dataclass(frozen=True)
class Resolution:
    status: Literal["resolved", "terminated", "unknown", "ambiguous"]
    evidence: tuple[IdentityEvidence, ...] = ()

    @property
    def symbol(self) -> str | None:
        return self.evidence[0].symbol if self.status == "resolved" else None


def resolve_identity(
    records: Iterable[IdentityEvidence],
    cik: int,
    security_class: str,
    session: date,
    *,
    known_by: date,
) -> Resolution:
    """Resolve only source-backed intervals disclosed by the explicit cutoff.

    `known_by` is an inclusive end-of-day date, not an intraday availability guarantee.
    The caller must select a precise security class rather than guess from an issuer.
    """
    matches = tuple(
        row
        for row in records
        if row.cik == cik
        and row.security_class == security_class
        and row.valid_from <= session <= row.valid_through
        and row.disclosed_on <= known_by
    )
    if not matches:
        return Resolution("unknown")
    identities = {(row.symbol, row.cusip, row.terminated) for row in matches}
    if len(identities) != 1:
        return Resolution("ambiguous", matches)
    return Resolution("terminated" if matches[0].terminated else "resolved", matches)
