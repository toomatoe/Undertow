"""Precision-first cover-page classification of live 424B prospectuses."""

import re
from dataclasses import dataclass

PROSPECTUS_FORMS = frozenset(("424B4", "424B5"))
UNCLASSIFIED = "prospectus_unclassified"
FIXED_PRICE = "offering_fixed_price"
ATM_PROGRAM = "offering_atm_program"

_COVER_END = re.compile(r"(?i)\b(?:table of contents|about this prospectus supplement|risk factors)\b")
_LEADING_CONTENTS_LINK = re.compile(
    r"(?i)^.{0,160}?\btable of contents\s+(?=filed pursuant to rule\s+424\s*\(b\)\s*\([45]\))"
)
_ISSUER_OFFER = re.compile(
    r"(?i)\bwe (?:are offering|hereby offer|are selling)\s+[\d,]+\s+shares of (?:our )?common stock\b"
)
_OFFER_PRICE = re.compile(
    r"(?i)\b(?:the |public )?offering price (?:is|of)\s+\$\s*\d+(?:,\d{3})*(?:\.\d+)?\s+per share\b"
)
_ATM_AGREEMENT = re.compile(
    r"(?i)\b(?:at[- ]the[- ]market(?: issuance)? (?:equity distribution|sales|distribution) agreement|"
    r"equity distribution agreement|sales agreement)\b"
)
_VARIABLE_SALES = re.compile(
    r"(?i)\b(?:we (?:may|can) offer and sell (?:shares of )?(?:our )?common stock"
    r"(?:(?![.!?]\s).){0,250}?\bfrom time to time|"
    r"shares of our common stock that may be offered and sold from time to time)\b"
)
_ATM_CONTEXT = re.compile(r"(?i)\b(?:at[- ]the[- ]market|ATM offering)\b")
_RESALE = re.compile(r"(?i)\b(?:selling stockholders?|selling shareholders?|selling securityholders?|for resale)\b")


@dataclass(frozen=True)
class ProspectusClassification:
    code: str
    evidence: str | None = None


def classify_prospectus(body: str | None) -> ProspectusClassification:
    if not body:
        return ProspectusClassification(UNCLASSIFIED)
    text = " ".join(body.replace("\u200b", "").replace("\ufeff", "").split())[:6000]
    text = _LEADING_CONTENTS_LINK.sub("", text, count=1)
    cover = _COVER_END.split(text, maxsplit=1)[0]
    issuer = _ISSUER_OFFER.search(cover)
    price = _OFFER_PRICE.search(cover)
    variable = _VARIABLE_SALES.search(cover)
    agreement = _ATM_AGREEMENT.search(cover)
    is_atm = bool(agreement and variable and _ATM_CONTEXT.search(cover))
    is_fixed = bool(issuer and price and not _RESALE.search(cover))
    if is_atm and not is_fixed:
        return ProspectusClassification(ATM_PROGRAM, f"{agreement.group()} / {variable.group()}")
    if is_fixed and not is_atm:
        return ProspectusClassification(FIXED_PRICE, f"{issuer.group()} / {price.group()}")
    return ProspectusClassification(UNCLASSIFIED)
