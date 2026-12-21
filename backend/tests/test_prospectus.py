from datetime import datetime, timezone

import httpx
import pytest

from app.db import Base, SessionLocal, engine
from app.journal.service import record_new
from app.models import Article, Company, JournalEntry
from app.pipeline import ingest
from app.pipeline.prospectus import ATM_PROGRAM, FIXED_PRICE, UNCLASSIFIED, classify_prospectus
from app.pipeline.signals import ALL_SIGNALS, LIVE_PROSPECTUS_SIGNALS, live_signals_for_filing, signal_def, signals_for_filing
from app.pipeline.tickers import Company as TickerCompany, TickerUniverse
from app.sources import edgar

# Minimal synthetic cover-page fixtures based on two different 60 Degrees Pharmaceuticals prospectuses:
# SEC accession 0001213900-24-064753 (variable program size increase)
# SEC accession 0001213900-25-010772 (fixed-price offering, before later split adjustment).
ATM = (
    "Prospectus Supplement No. 4. We entered into an At the Market Issuance Sales Agreement. "
    "Under the agreement we may offer and sell shares of our common stock, par value $0.0001 per share, "
    "from time to time through our agent. This supplement increases the maximum aggregate sales amount. "
    "The last reported sale price was $0.1375 per share."
)
FIXED = (
    "Prospectus Supplement. We are offering 1,503,500 shares of our common stock directly to investors. "
    "The offering price is $0.715 per share. The registered direct offering is priced at-the-market under Nasdaq rules. "
    "The warrants have an exercise price of $0.59 per share."
)


@pytest.mark.parametrize(("body", "expected"), [
    (None, UNCLASSIFIED),
    ("", UNCLASSIFIED),
    (ATM, ATM_PROGRAM),
    (FIXED, FIXED_PRICE),
    (ATM + " " + FIXED, UNCLASSIFIED),
    ("We may offer shares at-the-market. Last reported sale price was $2 per share.", UNCLASSIFIED),
    ("The selling stockholders may offer 900 shares for resale. Offering price is $4 per share.", UNCLASSIFIED),
    ("The warrants have an exercise price of $4 per share.", UNCLASSIFIED),
    ("Table of contents " + FIXED, UNCLASSIFIED),
    ("424B5 prospectus.htm Table of Contents \u200bFiled Pursuant to Rule 424(b)(5) " + ATM, ATM_PROGRAM),
    ("Table of Contents Filed Pursuant to Rule 424(b)(4) " + FIXED, FIXED_PRICE),
    ("Table of Contents Filed Pursuant to Rule 424(b)(5) Prospectus Supplement. "
     "We amended the Equity Distribution Agreement to increase the maximum amount of "
     "shares of our common stock that may be offered and sold from time to time through agents. "
     "Sales may be at the market under Rule 415.", ATM_PROGRAM),
    ("Shares of our common stock that may be offered and sold from time to time. "
     "No distribution agreement is specified.", UNCLASSIFIED),
    ("Table of Contents Filed Pursuant to Rule 424(b)(5) Prospectus Supplement Table of Contents " + FIXED, UNCLASSIFIED),
    ("Previously we entered into a fixed-price deal. The offering price is $3 per share.", UNCLASSIFIED),
])
def test_conservative_classification(body, expected):
    result = classify_prospectus(body)
    assert result.code == expected
    assert bool(result.evidence) == (expected != UNCLASSIFIED)
    if result.evidence:
        assert result.evidence.split(" / ")[0] in body


def test_legacy_study_unchanged_and_live_no_direction():
    for form in ("424B4", "424B5"):
        assert [s.code for s in signals_for_filing(form, [])] == ["offering_priced"]
        assert live_signals_for_filing(form, [])[0].code == UNCLASSIFIED
        assert live_signals_for_filing(form, [], ATM)[0].code == ATM_PROGRAM
    assert ALL_SIGNALS["offering_priced"].label == "Offering priced (424B)"
    assert ALL_SIGNALS["offering_priced"].direction == "-"
    assert set(LIVE_PROSPECTUS_SIGNALS).isdisjoint(ALL_SIGNALS)
    assert all(s.direction == "?" and s.severity == 1 for s in LIVE_PROSPECTUS_SIGNALS.values())
    assert "legacy" in signal_def("offering_priced").label


def test_primary_document_only(monkeypatch):
    html = """<table>
    <tr><td>2</td><td>Press release</td><td><a href="ex99.htm">ex99.htm</a></td><td>EX-99.1</td></tr>
    <tr><td>1</td><td>Prospectus supplement</td><td><a href="/Archives/edgar/data/13/abc/primary.htm">primary.htm</a></td><td>424B5</td></tr>
    </table>"""
    index_url = "https://www.sec.gov/Archives/edgar/data/13/abc/abc-index.htm"
    urls = []

    def get(url, headers, timeout):
        urls.append(url)
        content = html if url == index_url else FIXED
        return httpx.Response(200, text=content, request=httpx.Request("GET", url))

    monkeypatch.setattr(edgar.httpx, "get", get)
    assert edgar.fetch_filing_text(index_url, "test", form="424B5") == FIXED
    assert urls == [index_url, "https://www.sec.gov/Archives/edgar/data/13/abc/primary.htm"]
    assert edgar.pick_primary_prospectus(html, "424B4") is None
    assert edgar.pick_primary_prospectus(html.replace("primary.htm", "abc-index.htm"), "424B5") is None


def test_ingest_updates_and_evidence_without_journal_or_study_alias(tmp_path, monkeypatch):
    from app import main

    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    universe = TickerUniverse([TickerCompany("TINY", 13, "Tiny Co")])
    entry = {"title": "424B5 - Tiny Co (0000000013) (Filer)",
             "link": "https://www.sec.gov/Archives/edgar/data/13/abc/abc-index.htm",
             "summary": "Prospectus supplement"}
    calls = []

    def fetch(url, user_agent, *, form):
        calls.append(form)
        if url.endswith("failed-index.htm"):
            raise RuntimeError("document unavailable")
        return FIXED

    monkeypatch.setattr(ingest, "fetch_filing_text", fetch)
    monkeypatch.setattr(ingest.time, "sleep", lambda _: None)
    with SessionLocal() as session:
        session.add(Company(symbol="TINY", cik=13, name="Tiny Co", size_bucket="nano", public_float=12_000_000))
        raw = edgar.parse_entry(entry, universe)
        assert raw.signals == [UNCLASSIFIED]
        article = ingest.store(session, raw, universe)
        assert article.signals == [UNCLASSIFIED] and article.severity == 1
        assert ingest.store(session, raw, universe) is None
        other = edgar.parse_entry({**entry, "link": entry["link"].replace("abc-index.htm", "failed-index.htm")}, universe)
        pending = ingest.store(session, other, universe)
        assert pending is not None
        session.commit()
        assert ingest.fetch_bodies(session, "test", 10) == 1
        assert calls == ["424B5", "424B5"]
        assert article.signals == [FIXED_PRICE] and article.severity == 1
        assert pending.signals == [UNCLASSIFIED] and pending.body == ""
        assert "0.715" in main.to_out(article).signals[0].why
        assert main.to_out(article).evidence == []
        assert record_new(session, str(tmp_path)) == 0
        assert session.query(JournalEntry).count() == 0
        assert session.query(Article).count() == 2
