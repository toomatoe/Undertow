from datetime import datetime, timedelta, timezone
import csv
import io

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.research.signal_studio import COLUMNS, StudioError, evaluate

START = datetime(2025, 1, 1, tzinfo=timezone.utc)
CUTOFF = (START + timedelta(days=50)).isoformat()


def fixture(*, reverse_holdout=False, future=False, duplicate=False):
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(COLUMNS)
    for i in range(80):
        decision = START + timedelta(days=i)
        feature = i % 8
        outcome = .02 if feature >= 4 else -.01
        if reverse_holdout and i >= 50:
            outcome = -outcome
        security = "stable" + str(i % 5)
        ticker = ("OLD" if i < 30 else "NEW") + str(i % 5)
        row = [security, ticker, decision.isoformat(),
               (decision + timedelta(days=1 if future and i == 0 else -1)).isoformat(),
               (decision + timedelta(days=2)).isoformat(), feature, outcome, .001]
        writer.writerow(row)
        if duplicate and i == 0:
            writer.writerow(row)
    return output.getvalue()


def test_temporal_holdout_is_not_used_for_fit():
    a = evaluate(fixture(), CUTOFF, 100)
    b = evaluate(fixture(reverse_holdout=True), CUTOFF, 100)
    assert a["rule"] == b["rule"]
    assert a["training_selected"] == b["training_selected"]
    assert a["holdout_selected"]["mean_net_excess_return"] != b["holdout_selected"]["mean_net_excess_return"]
    assert a["train_rows"] == 48 and a["purged_rows"] == 2 and a["holdout_rows"] == 30
    assert a["renamed_identities"] == 5
    assert a["validated"] is False


def test_costs_are_applied():
    free = evaluate(fixture(), CUTOFF, 0)
    paid = evaluate(fixture(), CUTOFF, 100)
    assert paid["holdout_selected"]["mean_net_excess_return"] == pytest.approx(
        free["holdout_selected"]["mean_net_excess_return"] - .01
    )


@pytest.mark.parametrize("kwargs,pattern", [({"future": True}, "look-ahead"), ({"duplicate": True}, "Duplicate")])
def test_invalid_input_fails_closed(kwargs, pattern):
    with pytest.raises(StudioError, match=pattern):
        evaluate(fixture(**kwargs), CUTOFF, 100)


def test_bad_timestamp_and_small_sample():
    with pytest.raises(StudioError, match="UTC offset"):
        evaluate(fixture(), "2025-02-20", 100)
    with pytest.raises(StudioError, match="Need at least"):
        evaluate(fixture(), "2025-01-02T00:00:00Z", 100)


def test_endpoint():
    client = TestClient(app)
    payload = {"csv": fixture(), "holdout_start": CUTOFF, "cost_bps": 100}
    result = client.post("/api/research/signal-studio", json=payload)
    assert result.status_code == 200
    assert result.json()["holdout_selected"]["events"] > 0
    payload["csv"] = fixture(future=True)
    assert client.post("/api/research/signal-studio", json=payload).status_code == 422
