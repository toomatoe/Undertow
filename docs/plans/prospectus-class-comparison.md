# Prospectus class comparison: proposed next study

Status: feasibility protocol, 2026-12-21. Not yet preregistered or executed. Research only; no trades, return forecasts, or claims of profitability.

## Why not rerun the old strategy?

The archived report [backtest_2026-10-16.json](../results/backtest_2026-10-16.json), not the recent local sandbox run, is the provenance for this coverage calculation. Its hypothetical form-based strategy lost 33.36% in Period A and 11.45% in Period B (`periods.<period>.metrics.total_return`). The source code [universe.py](../../backend/app/backtest/universe.py) enumerates 424B4/424B5 filings and uses the issuer's current submissions ticker, not a verified security identity at filing time.

| Archived period | Eligible form events | Without ticker | No price data (mapped events) | Apparent price coverage |
| --- | ---: | ---: | ---: | ---: |
| A (Oct 2020–Aug 2023; historical holdout) | 812 + 345 = 1,157 | 345 | 4 | (812 - 4) / 1,157 = 69.84% |
| B (Oct 2023–Aug 2026; discovery) | 1,699 + 125 = 1,824 | 125 | 9 | (1,699 - 9) / 1,824 = 92.65% |

Reproduction from the checked-in JSON:

- Eligible denominator = `coverage.<period>.offerings + coverage.<period>.offerings_without_ticker`.
- Mapped events with no prices = `periods.<period>.metrics.skipped.no_price_data`.
- Apparent coverage = (`coverage.<period>.offerings` minus mapped events with no prices) / eligible denominator.

These counts are not verified point-in-time price coverage. They do not subtract trading halts, post-filing no-trade observations, delisting and corporate-action errors, or historical symbol mismatches. A's no-ticker share alone is 345/1,157 = 29.82%; B's is 125/1,824 = 6.85%. Other missing submissions could make the effective denominator larger. A fails the existing 80% price-coverage gate even before these additional identity checks. The sandbox's recent report is separate and not used in these calculations. Do not overwrite archives or reuse either historical period as a fresh confirmatory test.

## Classification feasibility (before examining outcomes)

424B4/5 forms include economically different transactions; do not infer pricing, direction, or actual issuance from the form. Primary cover examples reviewed as **development fixtures**, not a representative validation sample:

- 60 Degrees Pharmaceuticals, [Aug 2, 2024 prospectus supplement](https://www.sec.gov/Archives/edgar/data/1946563/000121390024064753/ea0210525-424b5_60degrees.htm): variable-price sales program maximum increased.
- Same issuer, [Feb 5, 2025 supplement filed Feb 6](https://www.sec.gov/Archives/edgar/data/1946563/000121390025010772/ea0230153-424b5_60degrees.htm): 1,503,500 shares at $0.715 before subsequent split adjustment; the [later 10-Q](https://www.sec.gov/Archives/edgar/data/1946563/000121390025043779/ea0241202-10q_60degrees.htm) reports adjusted terms. The later report must not be used as an earlier decision-time feature.
- Guardant Health, [Aug 23, 2024 424B5](https://www.sec.gov/Archives/edgar/data/1576280/000119312524206172/d120859d424b5.htm), and Oklo, [Sep 3, 2025 424B5](https://www.sec.gov/Archives/edgar/data/1849056/000110465925087018/tm2524776-1_424b5.htm): leading Table of Contents navigation precedes the cover; Oklo is a sales program amendment described with variable-price agency terms.
- KULR, [Jun 9, 2025 424B5](https://www.sec.gov/Archives/edgar/data/1662684/000110465925057584/tm2516103d4_424b5.htm), and Surrozen, [Aug 29, 2025 424B5](https://www.sec.gov/Archives/edgar/data/1824893/000095017025112251/srzn_424b5_20250829.htm): ordinary variable-price agency program covers.

Build a deterministic accession sampling frame from eligible issuers and original non-amended forms. Preserve submissions missingness rather than drawing replacements silently. Randomly select 100–200 records (stratify by form, issuer size and calendar quarter; document seed, counts and inclusion weights). Avoid the examples above and their issuers. Two reviews, blind to parser predictions and all price outcomes, label the primary document as fixed-price issuer shares, variable-price/ATM program, other or uncertain; adjudicate disagreements without revealing price outcomes. Record accession, issuer CIK, source URL, exact cover evidence, acceptance timestamp, document hash and adjudication. The parser must abstain if ambiguous and never treat a missing body as an identified event.

Freeze parser version before comparing with these labels. Require observed precision of at least 95% for **each** recognized class with class counts and binomial confidence intervals disclosed; require at least 30 independently labeled positives per class or report insufficient validation. Report recall, abstentions, failures, disagreements and coverage overall and by class; a selective sample does not estimate prevalence. If thresholds fail, repair on a development set and evaluate a separate newly frozen blind sample.

## Preregistered next hypothesis and data gates

Primary proposed hypothesis: fixed-price issuer share offerings have a lower **20-trading-day benchmark-adjusted close-to-close return** than variable-price ATM program filings in eligible smaller issuers. This is a descriptive comparison, not a recommendation or causal estimate. Null: no negative difference. Freeze this direction, horizon and comparison before accessing returns; no tuning against A or B. Register the final plan, code hash, classification version, data sources, universe, matching rules, costs and fixed prospective observation dates before collection (proposed January–December 2027 only if frozen before January 1; otherwise choose a new future window). Wait until the last 20-day outcome is observable. Do not extend the window after seeing outcomes.

Use nano and micro operating issuers with floored, explicitly time-stamped public float known before acceptance. Define eligibility and matching in advance using size bucket, trading liquidity known before the filing, and nearby calendar time; document a single benchmark (IWM). Keep one event per issuer and nonoverlapping 20-day window with an earliest-acceptance tie rule. Measure from a close strictly after information is available, including the existing 15:30 ET cutoff, so after-hours filings cannot use the prior close. For a prospective run log observed classification-complete time; if later than acceptance, entry is delayed to an eligible close after that availability time. Do not use later XBRL amendments, current index members or later ticker aliases as historical features.

Maintain point-in-time CIK **and security/share-class** identity using contemporaneous cover symbol and exchange, historical ticker validity interval and source. Verify corporate actions, splits, ticker changes, delistings and price adjustments; CIK alone does not identify a single traded security. Preserve original accession links and hash input data. Count unresolved CIK, symbol, price, split, halted/no-trade, time and document failures in the full eligible denominator, rather than silently discarding them. Distinguish verified eligibility from unresolved records. Keep all missingness reasons and compare coverage by class, period and issuer size.

Minimum gates before examining comparative outcomes:

1. Blind classification validation passes as above; independently sample unknown cases and disclose abstention/recall.
2. At least 80% of all enumerated eligible events have verified identity, classification and sufficient outcome prices, both overall and per class where a class denominator can be verified. Disclose the unresolved class denominator and class-dependent loss; if missingness prevents trustworthy comparison, stop.
3. At least 30 distinct issuers per recognized class after exclusions. Determine the needed sample size using a pre-specified power calculation before accessing outcomes; this floor is not proof of adequate power.
4. Freeze the analysis and publish a manifest. Compare the pre-specified class means with uncertainty clustered by stable issuer CIK (including paired matching, if used), and report effect size, sample counts, missing-data sensitivity, confidence interval and the directional test. No exploratory variants in the confirmatory result.

Go only to further research if the upper one-sided 95% confidence bound for the fixed-minus-ATM difference is below zero and the sign survives the pre-specified missingness/identity sensitivity analysis. Otherwise record not supported or inconclusive (not enough data/coverage); do not retune the same sample.

## Economic limits

A difference between classes is not an achievable trading return. A future hypothetical strategy would need separate prospective testing with at least the previous 3% round-trip nano-cap costs, measured borrow availability and fees at decision time, liquidity and price floors, recalls, squeeze and delay stress, size limits, and corporate-action/delisting treatment. The old strategy used a 75% annual borrow assumption, not actual historical borrow observations. Use sensitivity analyses and realistic timestamped borrow; no assuming zero-cost shorting. No real order placement or automated execution. If data remain insufficient or after-cost risk-adjusted performance fails, abandon the trading claim and retain the useful filing classification workflow. Yahoo historical prices are local research only; public deployment requires licensed data.
