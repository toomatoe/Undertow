from types import SimpleNamespace

from app.backtest import universe
from app.research import eventstudy


def test_historical_universe_loads_older_submission_pages_for_its_own_start(tmp_path, monkeypatch):
    def filings(*rows):
        dates, accessions = zip(*rows)
        return {
            "form": ["424B5"] * len(rows),
            "acceptanceDateTime": [f"{d}T16:00:00Z" for d in dates],
            "filingDate": list(dates),
            "accessionNumber": list(accessions),
        }

    recent = filings(("2023-06-01", "0000000001-23-000001"), ("2024-06-01", "0000000001-24-000001"))
    earlier = filings(("2021-04-20", "0000000001-21-000001"), ("2019-10-01", "0000000001-19-000001"))
    old_page = "CIK0000000001-submissions-001.json"
    sub = {
        "entityType": "operating",
        "tickers": ["TINY"],
        "filings": {
            "recent": recent,
            "files": [
                {"name": old_page, "filingTo": "2022-12-31"},
                {"name": "outside-window.json", "filingTo": "2019-12-31"},
            ],
        },
    }
    monkeypatch.setattr(universe, "fetch_frame", lambda *args, **kwargs: {1: SimpleNamespace(public_float=20_000_000)})
    monkeypatch.setattr(universe, "get_json", lambda *args: sub)
    calls = []

    def get_page(url, user_agent, cache_path, offline):
        calls.append((url, cache_path))
        assert user_agent == "test-agent" and not offline
        return earlier

    monkeypatch.setattr(eventstudy, "get_json", get_page)
    monkeypatch.setattr(universe.time, "sleep", lambda _: None)
    historical, coverage = universe.build_universe(universe.PERIODS["A"], str(tmp_path), "test-agent")
    assert [e.accession for e in historical] == ["0000000001-21-000001", "0000000001-23-000001"]
    assert coverage["offerings"] == 2
    assert calls == [(f"https://data.sec.gov/submissions/{old_page}", str(tmp_path / "submissions" / "pages" / old_page))]

    discovery, coverage = universe.build_universe(universe.PERIODS["B"], str(tmp_path), "test-agent")
    assert [e.accession for e in discovery] == ["0000000001-24-000001"]
    assert coverage["offerings"] == 1
    assert len(calls) == 1
