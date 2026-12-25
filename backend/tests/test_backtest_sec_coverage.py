import tempfile
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from app.backtest import report, universe
from app.research import eventstudy


def coverage(**overrides):
    return {
        "companies_in_size_range": 100, "issuer_submissions_available": 100,
        "issuer_submissions_unavailable": 0, "issuers_with_missing_pages": 0,
        "submission_pages_unavailable": 0, "offerings": 100, "offerings_without_ticker": 0,
        **overrides,
    }


def passing_report():
    period = {
        "metrics": {"sharpe": 0.8, "total_return": 0.05, "max_drawdown": 0.1,
                    "signals": 100, "trades": 70, "skipped": {}},
        "stress": [{"label": "Worst case", "sharpe": 0.1},
                   {"label": "Half of names", "total_return": 0.01}],
        "capacity": [{"capital": 100_000, "fill_rate": 0.7}],
        "monte_carlo": {"sharpe_p05": 0.3},
    }
    return {"periods": {"A": period, "B": period},
            "overfitting": {"dsr_A": 0.99, "trials": 14}, "borrow_check": {}}


class TestSecCoverage(unittest.TestCase):
    def test_unavailable_issuer_and_page_counted_without_losing_observed_event(self):
        recent = {"form": ["424B5"], "acceptanceDateTime": ["2023-06-01T16:00:00Z"],
                  "filingDate": ["2023-06-01"], "accessionNumber": ["observed"]}
        sub = {"entityType": "operating", "tickers": ["TINY"],
               "filings": {"recent": recent, "files": [
                   {"name": "missing.json", "filingTo": "2022-12-31"},
                   {"name": "outside-window.json", "filingTo": "2019-12-31"},
               ]}}
        excluded = {"entityType": "non-operating"}
        with (tempfile.TemporaryDirectory() as directory,
              patch.object(universe, "fetch_frame", return_value={
                  cik: SimpleNamespace(public_float=20_000_000) for cik in (1, 2, 3)
              }),
              patch.object(universe, "get_json", side_effect=[sub, None, excluded]),
              patch.object(eventstudy, "get_json", return_value=None) as page_fetch,
              patch.object(universe.time, "sleep")):
            events, cov = universe.build_universe(universe.PERIODS["A"], directory, "test-agent")
        self.assertEqual([e.accession for e in events], ["observed"])
        self.assertEqual(cov["issuer_submissions_available"], 2)
        self.assertEqual(cov["issuer_submissions_unavailable"], 1)
        self.assertEqual(cov["issuers_with_missing_pages"], 1)
        self.assertEqual(cov["submission_pages_unavailable"], 1)
        self.assertEqual(cov["not_operating"], 1)
        self.assertEqual(cov["offerings"], 1)
        self.assertEqual(cov["offerings_without_ticker"], 0)
        self.assertEqual(page_fetch.call_count, 1)
        self.assertTrue(page_fetch.call_args.args[0].endswith("/missing.json"))

    def test_complete_evidence_passes(self):
        gates = report.readiness(passing_report(), {"A": coverage(), "B": coverage()})
        self.assertEqual(next(g for g in gates if g["gate"] == "SEC submissions coverage")["status"], "pass")
        self.assertEqual(report.verdict(gates)["level"], "paper_next")

    def test_missing_issuer_blocks_otherwise_passing_readiness(self):
        self.assert_blocks(coverage(issuer_submissions_available=99, issuer_submissions_unavailable=1))

    def test_missing_page_blocks_otherwise_passing_readiness(self):
        self.assert_blocks(coverage(issuers_with_missing_pages=1, submission_pages_unavailable=2))

    def test_legacy_or_missing_evidence_cannot_pass(self):
        self.assert_blocks({"offerings": 100, "offerings_without_ticker": 0})
        self.assert_blocks(coverage(companies_in_size_range=0, issuer_submissions_available=0))
        self.assert_blocks(coverage(issuer_submissions_available=99))

    def assert_blocks(self, bad_coverage):
        gates = report.readiness(passing_report(), {"A": bad_coverage, "B": coverage()})
        failed = [g["gate"] for g in gates if g["status"] == "fail"]
        self.assertEqual(failed, ["SEC submissions coverage"])
        self.assertEqual(report.verdict(gates)["level"], "not_ready")


def entry_gate(fixture, periods):
    return next(g for g in report.readiness(fixture, periods)
                if g["gate"] == "Provisional entry-session coverage")


def test_oos_entry_coverage_cannot_be_rescued_by_discovery():
    fixture = passing_report()
    periods = {"A": coverage(offerings_without_ticker=30), "B": coverage()}
    gate = entry_gate(fixture, periods)
    assert gate["status"] == "fail"
    assert gate["value"] == "A: 100/130 (76.9%); B: 100/100 (100.0%)"
    assert report.verdict(report.readiness(fixture, periods))["level"] == "not_ready"


def test_all_entry_data_skips_count_but_economic_filters_do_not():
    fixture = passing_report()
    fixture["periods"]["A"] = {**fixture["periods"]["A"], "metrics": {**fixture["periods"]["A"]["metrics"]}}
    fixture["periods"]["A"]["metrics"]["skipped"] = {
        "no_price_data": 5, "no_trading_after_filing": 8,
        "missing_benchmark_session": 8, "no_borrow": 25, "illiquid": 15,
    }
    periods = {"A": coverage(), "B": coverage()}
    assert entry_gate(fixture, periods)["value"] == "A: 79/100 (79.0%); B: 100/100 (100.0%)"
    assert entry_gate(fixture, periods)["status"] == "fail"
    fixture["periods"]["A"]["metrics"]["skipped"]["missing_benchmark_session"] = 7
    assert entry_gate(fixture, periods)["status"] == "pass"


def test_malformed_unknown_and_inconsistent_counts_fail_closed():
    fixture = passing_report()
    for bad in (None, -1, True, "0", 0.0):
        assert report.entry_session_coverage(fixture["periods"]["A"]["metrics"],
                                             coverage(offerings_without_ticker=bad)) is None
    for bad_coverage in ({"offerings": 100}, coverage(offerings=99)):
        assert entry_gate(fixture, {"A": bad_coverage, "B": coverage()})["status"] == "fail"
    for bad_skips in (None, [], {"no_price_data": True}, {"no_price_data": -1},
                      {"no_price_data": 101}, {"illiquid": 99, "no_price_data": 2}):
        assert report.entry_session_coverage(
            {**fixture["periods"]["A"]["metrics"], "skipped": bad_skips}, coverage()) is None
    assert report.entry_session_coverage({"signals": 0, "skipped": {}}, coverage(offerings=0)) is None


def test_unrecorded_ticker_identity_not_implied_by_entry_coverage():
    gate = entry_gate(passing_report(), {"A": coverage(), "B": coverage()})
    assert gate["status"] == "pass"
    assert "does not verify historical security identity" in gate["why"]
