"""Local, bounded, exploratory signal evaluation. No network, LLM, broker or orders.

Input is an explicitly curated observation table, not a current constituent list.
Train outcomes must be known before the declared holdout begins. The holdout
is never used to select the feature, threshold or direction.
"""
import csv
import hashlib
import io
import math
import statistics
from dataclasses import dataclass
from datetime import datetime, timezone

MAX_BYTES = 1_000_000
MAX_ROWS = 10_000
MIN_TRAIN = 30
MIN_TEST = 20
MIN_SELECTED = 10
COLUMNS = (
    "security_id", "ticker", "decision_at", "available_at", "outcome_at",
    "feature", "asset_return", "benchmark_return",
)


class StudioError(ValueError):
    pass


@dataclass(frozen=True)
class Observation:
    security_id: str
    ticker: str
    decision: datetime
    available: datetime
    outcome: datetime
    feature: float
    asset: float
    benchmark: float

    @property
    def excess(self):
        return self.asset - self.benchmark


def timestamp(value: str) -> datetime:
    try:
        result = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if result.tzinfo is None:
            raise ValueError
        return result.astimezone(timezone.utc)
    except (ValueError, AttributeError, OverflowError) as exc:
        raise StudioError("Use ISO-8601 timestamps with an explicit UTC offset.") from exc


def number(value: str) -> float:
    try:
        result = float(value)
    except (ValueError, TypeError) as exc:
        raise StudioError("Numeric columns must contain finite decimal values.") from exc
    if not math.isfinite(result) or abs(result) > 1_000_000:
        raise StudioError("Numeric values must be finite and within the supported range.")
    return result


def parse_observations(content: str) -> list[Observation]:
    if len(content.encode("utf-8")) > MAX_BYTES:
        raise StudioError("CSV must be at most 1 MB.")
    try:
        reader = csv.DictReader(io.StringIO(content.lstrip("\ufeff"), newline=""), strict=True)
        if reader.fieldnames is None or len(reader.fieldnames) != len(COLUMNS) or set(reader.fieldnames) != set(COLUMNS):
            raise StudioError("CSV must have exactly these columns: " + ", ".join(COLUMNS))
        observations = []
        keys = set()
        for line, fields in enumerate(reader, 2):
            if len(observations) >= MAX_ROWS:
                raise StudioError("CSV must have at most 10,000 observations.")
            try:
                if None in fields or any(v is None or not v.strip() for v in fields.values()):
                    raise StudioError("Missing or extra fields.")
                sid, ticker = fields["security_id"].strip(), fields["ticker"].strip().upper()
                if len(sid) > 100 or len(ticker) > 20:
                    raise StudioError("Security ID or ticker is too long.")
                decision = timestamp(fields["decision_at"])
                available = timestamp(fields["available_at"])
                outcome = timestamp(fields["outcome_at"])
                if available > decision:
                    raise StudioError("Feature was not available at the decision time (look-ahead).")
                if outcome <= decision:
                    raise StudioError("Outcome must become known after the decision.")
                key = (sid, decision)
                if key in keys:
                    raise StudioError("Duplicate security ID and decision timestamp.")
                keys.add(key)
                feature, asset, benchmark = (number(fields[k]) for k in ("feature", "asset_return", "benchmark_return"))
                if min(asset, benchmark) < -1:
                    raise StudioError("Simple returns cannot be below -100%; use decimal returns.")
                observations.append(Observation(sid, ticker, decision, available, outcome, feature, asset, benchmark))
            except StudioError as exc:
                raise StudioError(f"CSV row {line}: {exc}") from exc
    except csv.Error as exc:
        raise StudioError("Invalid CSV format.") from exc
    if not observations:
        raise StudioError("CSV has no observations.")
    return sorted(observations, key=lambda r: (r.decision, r.security_id))


def _summary(rows: list[Observation], cost: float) -> dict:
    if not rows:
        return {"events": 0, "securities": 0, "mean_asset_return": None,
                "mean_excess_return": None, "mean_net_excess_return": None, "positive_net_fraction": None}
    values = [r.excess - cost for r in rows]
    return {
        "events": len(rows), "securities": len({r.security_id for r in rows}),
        "mean_asset_return": statistics.fmean(r.asset for r in rows),
        "mean_excess_return": statistics.fmean(r.excess for r in rows),
        "mean_net_excess_return": statistics.fmean(values),
        "positive_net_fraction": statistics.fmean(v > 0 for v in values),
    }


def _overlap_count(rows: list[Observation]) -> int:
    last_outcome = {}
    count = 0
    for row in rows:
        previous = last_outcome.get(row.security_id)
        if previous is not None and row.decision < previous:
            count += 1
        last_outcome[row.security_id] = max(row.outcome, previous or row.outcome)
    return count


def evaluate(content: str, holdout_start: str, cost_bps: float) -> dict:
    """Fit a median-split decision stump on known training outcomes only."""
    if not math.isfinite(cost_bps) or not 0 <= cost_bps <= 1000:
        raise StudioError("Round-trip costs must be between 0 and 1,000 basis points.")
    cutoff = timestamp(holdout_start)
    rows = parse_observations(content)
    train = [r for r in rows if r.decision < cutoff and r.outcome < cutoff]
    test = [r for r in rows if r.decision >= cutoff]
    purged = len(rows) - len(train) - len(test)
    if len(train) < MIN_TRAIN or len(test) < MIN_TEST:
        raise StudioError(f"Need at least {MIN_TRAIN} resolved training observations and {MIN_TEST} holdout observations after purging.")
    threshold = statistics.median(r.feature for r in train)
    cost = cost_bps / 10_000
    candidates = [
        ("at_or_above", [r for r in train if r.feature >= threshold]),
        ("below", [r for r in train if r.feature < threshold]),
    ]
    candidates = [(name, selected) for name, selected in candidates if len(selected) >= MIN_SELECTED]
    if not candidates or len({r.feature for r in train}) < 2:
        raise StudioError("Training feature has insufficient variation or too few observations in each group.")
    direction, selected_train = max(candidates, key=lambda c: statistics.fmean(r.excess - cost for r in c[1]))
    selected_test = [r for r in test if (r.feature >= threshold) == (direction == "at_or_above")]
    selected = _summary(selected_test, cost)
    baseline = _summary(test, cost)
    overlap = _overlap_count(test)
    ticker_history = {}
    for r in rows:
        ticker_history.setdefault(r.security_id, set()).add(r.ticker)
    tickers_to_ids = {}
    for r in rows:
        tickers_to_ids.setdefault(r.ticker, set()).add(r.security_id)
    warnings = [
        "Exploratory evaluation, not a validated strategy or portfolio backtest. Past results do not predict future returns.",
        "Timestamps, security identities, universe membership, corporate actions and returns are supplied by the dataset; Undertow cannot independently verify their completeness.",
        "No statistical significance is claimed. Correlated observations and repeated experiments can exaggerate apparent performance.",
        "Average event returns do not account for capital allocation, liquidity, overlapping positions or actual execution.",
    ]
    if overlap:
        warnings.append(f"{overlap} holdout observations overlap unresolved outcomes for the same security.")
    if len(selected_test) < MIN_SELECTED:
        warnings.append("Holdout has fewer than 10 qualifying events; too little evidence to interpret.")
    if selected["mean_net_excess_return"] is not None and selected["mean_net_excess_return"] <= 0:
        warnings.append("Selected holdout events did not beat the benchmark after assumed costs on average.")
    if selected["mean_net_excess_return"] is not None and selected["mean_net_excess_return"] <= baseline["mean_net_excess_return"]:
        warnings.append("Selected events did not improve on the unfiltered holdout baseline.")
    return {
        "version": "median-stump-v1", "data_sha256": hashlib.sha256(content.encode("utf-8")).hexdigest(),
        "holdout_start": cutoff.isoformat(), "cost_bps": cost_bps, "rows": len(rows),
        "train_rows": len(train), "holdout_rows": len(test), "purged_rows": purged,
        "identities": len(ticker_history),
        "renamed_identities": sum(len(tickers) > 1 for tickers in ticker_history.values()),
        "reused_tickers": sum(len(ids) > 1 for ids in tickers_to_ids.values()),
        "overlapping_holdout_rows": overlap,
        "rule": {"direction": direction, "threshold": threshold},
        "training_selected": _summary(selected_train, cost),
        "holdout_selected": selected, "holdout_baseline": baseline,
        "warnings": warnings, "validated": False,
    }
