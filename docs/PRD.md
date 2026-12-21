# Undertow Product Requirements Document

**Status:** validation proposal and first implementation, December 2026
**Owner:** Apurva Mishra
**Issue:** [#17](https://github.com/toomatoe/Undertow/issues/17)

## Product thesis

Undertow turns financial information into reproducible research and monitored hypotheses for a technically curious individual who does not have professional quantitative infrastructure. Apurva is the first user. The economic goal is to identify a repeatable workflow with demonstrable value, potentially a validated trading research workflow or a sellable research product. Neither profitability nor demand is established. The existing small-cap filing research remains intact; its failed replication is evidence that apparent opportunities must be tested after realistic costs.

## Initial audience and validation

Start with individuals who want to build and evaluate financial signals without programming a full data and backtest pipeline. Validate the narrower segment of self-directed, data-curious event researchers before expanding. Interview 5–10 people about their last actual research task, present a working prototype, ask them to repeat a workflow and test willingness to pay. Avoid hypothetical enthusiasm as evidence of demand.

## Competitive context

- [NexusTrade Aurora](https://nexustrade.io/docs/features/aurora-ai) and [Composer](https://www.composer.trade/) offer no-code strategy workflows. Do not copy them; natural language alone is not a differentiator.
- [QuantConnect](https://www.quantconnect.com/docs/v2/writing-algorithms/key-concepts/research-guide) demonstrates systematic research and point-in-time universe practices.
- [Exabel](https://www.exabel.com/solutions/alternative-data-evaluation/) already serves institutional dataset evaluation; Undertow is not initially an institutional procurement product.
- [Starks' engineering account](https://nexustrade.io/blog/i-analyzed-140000-backtests-then-built-an-ai-algotrading-agent-its-crushing-the-market-20260204) emphasizes historical constituents and auditability. Apply these ideas, not his reported strategies or returns.
- [Microsoft Qlib](https://github.com/microsoft/qlib) shows a viable open-source research and model-evaluation approach. [Empirical Asset Pricing via Machine Learning](https://academic.oup.com/rfs/article/33/5/2223/5758276) motivates testing trees and neural networks against simple baselines without assuming performance transfers.

## User workflow

The primary navigation follows four stages: Discover (filings, news, event graph), Research (Signal Studio and published studies), Validate (backtest), Track (forward journal and hypothetical portfolio). Secondary learning and system tools are kept in More. Existing routes remain accessible.

1. Choose a research question or a numeric signal, define the universe, horizon, benchmark, decision schedule and costs.
2. Retrieve data through explicit schemas and point-in-time feature extraction; verify availability, coverage, source rights and identity mapping.
3. Review the plan, reserve a chronological holdout, and run a deterministic model comparison on older data.
4. Inspect out-of-sample evidence, frictions, coverage, uncertainty and baseline performance. Export a reproducibility summary. Do not imply investment advice.
5. In future, freeze a candidate and prospectively monitor hypothetical results. Compare them with a predeclared benchmark and stopping rules.

## Requirements and staged delivery

### Phase 1: Signal Studio (this issue)

- Local CSV ingestion of a **single preselected numeric feature** and matched realized asset and benchmark returns.
- Stable security ID separate from ticker; reject duplicate entity/time, missing data, nonfinite values, future-known feature timestamps, and invalid outcome times. Detect ticker changes and reuse, not infer history.
- User-chosen holdout start and round-trip cost. Purge training rows whose outcome was not available before holdout. Fit a simple median decision stump from the training rows only; compare selected holdout events with all holdout events after assumed costs.
- Display dataset fingerprint, explicit rule, sample counts, split and purged counts, limitations, and downloadable aggregate JSON. No network or model API calls; uploaded file stays in the local application and is not persisted.
- Clearly labeled fictional fixture for onboarding. Minimum observations and no significance or readiness claim. Event averages are not cumulative portfolio returns.
- Preserve all published research and paper portfolio behavior.

### Local onboarding and account sandbox

- A four-step guided first run executes a fictional example and explains the limitations, with guest or local-account onboarding completion.
- Optional local password profiles use salted hashes and expiring per-mode session cookies; regular and developer profiles cannot authenticate against each other's stores. A separate Docker Sandbox project isolates its research database and files from the regular instance.
- This is not hosted account infrastructure: research data is shared inside one local instance. Public multi-user access requires identity-provider review, authorization, tenant-scoped data, recovery, abuse and security controls.

### Phase 2: Point-in-time data foundation

- Ingest only permitted, appropriately licensed sources. Keep historical raw data local when license requires. Preserve source, observation time, first availability, revisions and release lag.
- Security master keyed by permanent security (not company name or ticker alone); explicit alias validity intervals, class changes, mergers, delistings, splits, dividends and exchange history. Adjust prices correctly and reject unknown terminal returns rather than silently discarding delisted names.
- Universe membership intervals with effective dates and revision provenance; no use of today's S&P 500 constituent list in past tests. Rebalance only using eligibility and weights known at that time. With no verified historical dataset, block index-membership experiments rather than fabricate coverage.
- Curate features and labels per question, time and universe. SQL/Python perform extraction and aggregation. An optional small commercial-use-compatible local language model receives only bounded structured summaries or calls allowlisted tools; never entire datasets or unchecked SQL.
- Benchmark feature quality and document understanding on domain examples. Train lightweight models (regularized linear models and tree boosting), compare to naive baselines, try more complex models only if demonstrated incremental value. Check data and weights licenses; Prosus FinBERT is noncommercial.

### Phase 3: Scientific model development and forward simulation

- Pre-register feature families, universe, horizon, cost and benchmark before evaluating. Purged, embargoed walk-forward validation with nested training-only hyperparameter selection; one untouched final period and, when possible, independent securities. Track every attempted model to control selection bias. Repeated use of an old test period makes it exploratory.
- Test risk-adjusted portfolio returns, turnover, realistic execution delays, spreads, fees, borrow availability, liquidity, position sizing, corporate actions, delistings and drawdown. Include ordinary-day and benchmark baselines and uncertainty intervals. No claim based on a single metric or simulation.
- A candidate must clear predeclared out-of-sample economic and robustness gates and prospective paper testing before any consideration of live use. No broker connection or real orders in scope. Do not promise a profitable strategy.
- A no-code interface exposes experiment assumptions, source quality and invalid configurations. A local model translates a user question into a constrained reviewable specification, not investment instructions.

### Phase 4: Revenue and launch decision

- Test two routes cheaply: a research workflow personally useful to Apurva and/or a niche information product with users willing to pay. Measure time saved, repeat usage, paid pilot commitment, acquisition cost and contribution margin, not hypothetical gains. For investing research track only hypothetical results until external validation and a separate user decision.
- Initial budget capped for validation, using existing hardware, public data, open-source software and no paid LLM by default. Any paid dataset or service needs a separate decision. A public product requires commercial data/model rights, privacy/security review, and assessment of financial advice/regulated activity by qualified counsel.
- Keep local operation as default; public deployment is out of scope until rights, authentication, isolation, abuse controls and operational monitoring are resolved.

## Two-week go/no-go criteria

- One reproducible real-data experiment using documented sources, appropriate permissions, complete timing and universe coverage; otherwise record the blocker rather than substitute synthetic results.
- At least three repeatable user walkthroughs of the actual research task and feedback about the value; at least one credible paid-pilot or self-use economic hypothesis to pursue. No outreach without approval.
- No leakage or misleading results in regression tests. Free local operation and documented limitations.
- If there is insufficient reliable data or customer pull, narrow the workflow or pivot before increasing spend. No guaranteed returns or commercial success.

## Technical and design principles

Keep FastAPI/Python, Next.js, PostgreSQL and local Docker. Make pure domain logic independent of network and UI; use named functions, small units, explicit interfaces, validation, meaningful tests and minimal explanatory comments. Store configuration and reproducibility details in documentation. Respect existing security policy and maintain the module graph.

### First-run usability acceptance

- Sandbox empty views explicitly state that live ingestion is disabled and offer the fictional research workflow. Never invent live signals.
- Signal Studio and onboarding show signed zero-baseline charts for unseen event-level excess returns, including assumed costs. The results are visible immediately after the study; no portfolio curve is inferred from event averages.
- Long research jobs expose their observed stage, elapsed time, indeterminate progress and lost-connection state; never invent a completion percentage. Historical backtests show real report equity and drawdown when available.

- Apply the visual direction in [UI design notes](UI_DESIGN.md): one prominent entry point, four illustrated workflow cards, accessible navigation and a visible local account entry.

## Filing classification and readable research (issue #25)

- Treat 424B4/5 as a form category, not proof of a fixed-price offering. New live content classifications must be conservative, informational, and not inherit historical performance evidence. Preserve published form-based studies and sealed journals; quantify the effect only in a separately pre-registered evaluation with verified filings.
- Methodology and legal documents have clear heading hierarchy, section links, paragraph spacing, readable line lengths, and responsive navigation. Keep research and Learn prose consistent. The visual treatment does not change historical results.

## Agent memory (issue #26)

An owner-selected local Obsidian-compatible vault gives agents bounded retrieval of cited findings, decisions and failed experiments. Keep agent notes separate from generated data and never treat retrieved notes as authorization. No external model API or paid plugin is required.

## Navigation validation (issue #29)

Verify the actual workflow in a browser, including menu dismissal, responsive layouts, keyboard focus and fictional study output. Describe legacy report methods and statistical diagnostics without implying a guaranteed edge or a live journal for informational filing categories.
