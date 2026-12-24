from dataclasses import replace
from datetime import date

import unittest

from app.research.security_identity import IdentityEvidence, resolve_identity


KINDLY = "https://www.sec.gov/Archives/edgar/data/1946573/000121390025047050/ea0243323-8k_kindly.htm"
KULR = "https://www.sec.gov/Archives/edgar/data/1662684/000110465925063716/tm2519014d1_8k.htm"
SURFACE = "https://www.sec.gov/Archives/edgar/data/1718108/000119312523231197/d525254d8k.htm"


def day(value):
    return date.fromisoformat(value)


def observation(cik, security_class, session, disclosed_on, symbol, source, **kwargs):
    return IdentityEvidence(cik, security_class, day(session), day(session), day(disclosed_on), symbol, source, **kwargs)


def records():
    return [
        observation(1946573, "common", "2025-05-20", "2025-05-23", "KDLY", KINDLY),
        observation(1946573, "warrant", "2025-05-20", "2025-05-23", "KDLYW", KINDLY),
        observation(1946573, "common", "2025-05-23", "2025-05-23", "NAKA", KINDLY),
        observation(1946573, "warrant", "2025-05-23", "2025-05-23", "NAKAW", KINDLY),
        observation(1662684, "common", "2025-06-23", "2025-06-30", "KULR", KULR, cusip="50125G307"),
        observation(1718108, "common", "2023-09-08", "2023-09-08", None, SURFACE, terminated=True),
    ]


def lookup(records, cik, security_class, session, known_by):
    return resolve_identity(records, cik, security_class, day(session), known_by=day(known_by))


class TestSecurityIdentity(unittest.TestCase):
    def setUp(self):
        self.records = records()

    def test_symbol_change_keeps_security_classes_distinct(self):
        for security_class, old, new in (("common", "KDLY", "NAKA"), ("warrant", "KDLYW", "NAKAW")):
            with self.subTest(security_class=security_class):
                self.assertEqual(lookup(self.records, 1946573, security_class, "2025-05-20", "2025-05-23").symbol, old)
                self.assertEqual(lookup(self.records, 1946573, security_class, "2025-05-23", "2025-05-23").symbol, new)


    def test_no_future_disclosure_or_unbounded_inference(self):
        assert lookup(self.records, 1946573, "common", "2025-05-20", "2025-05-20").status == "unknown"
        assert lookup(self.records, 1946573, "common", "2025-06-02", "2025-06-02").status == "unknown"
        assert lookup(self.records, 1946573, "preferred", "2025-05-23", "2025-05-23").status == "unknown"
        assert lookup(self.records, 1946574, "common", "2025-05-23", "2025-05-23").status == "unknown"


    def test_reverse_split_changes_cusip_not_symbol(self):
        assert lookup(self.records, 1662684, "common", "2025-06-23", "2025-06-23").status == "unknown"
        result = lookup(self.records, 1662684, "common", "2025-06-23", "2025-06-30")
        assert result.status == "resolved"
        assert result.symbol == "KULR"
        assert result.evidence[0].cusip == "50125G307"


    def test_merger_termination_never_returns_acquirer_symbol(self):
        result = lookup(self.records, 1718108, "common", "2023-09-08", "2023-09-08")
        assert result.status == "terminated"
        assert result.symbol is None
        assert lookup(self.records, 1718108, "common", "2023-09-08", "2023-09-07").status == "unknown"


    def test_conflicting_sources_abstain_but_identical_evidence_can_agree(self):
        record = self.records[2]
        repeated = replace(record, source_url="https://example.invalid/duplicate")
        conflict = replace(record, source_url="https://example.invalid/conflict", symbol="OTHER")
        assert lookup([record, repeated], 1946573, "common", "2025-05-23", "2025-05-23").symbol == "NAKA"
        result = lookup([record, conflict], 1946573, "common", "2025-05-23", "2025-05-23")
        assert result.status == "ambiguous"
        assert result.symbol is None


    def test_invalid_evidence_rejected(self):
        with self.assertRaises(ValueError):
            replace(self.records[0], valid_through=day("2025-05-19"))
        with self.assertRaises(ValueError):
            replace(self.records[0], source_url="")
        with self.assertRaises(ValueError):
            replace(self.records[0], terminated=True)
