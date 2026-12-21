import ReadingPage from "@/components/reading/ReadingPage";
import Link from "next/link";

export const metadata = { title: "Methodology · Undertow" };

export default function MethodologyPage() {
  return (
    <ReadingPage
      title="Methodology"
      category="Research reference"
      intro={
        <>
          <p>
            How every number on Undertow is produced, what it assumes, and where it can be wrong. If you can&apos;t see how a number was
            made, don&apos;t trust it, including ours.
          </p>
        </>
      }
      sections={[
        {
          id: "data-sources",
          title: "Data sources",
          content: (
            <>
              <ul>
                <li>
                  <strong>SEC EDGAR</strong>: the live filing feeds (8-K, 424B4/5, S-1, S-3, Schedule 13D), company filing histories, and XBRL
                  financial data. Public domain.
                </li>
                <li>
                  <strong>SEC public float</strong> (10-K cover page): used to size companies. It is the market value of shares held by outsiders,
                  measured at the end of Q2, which is a conservative proxy for market cap.
                </li>
                <li><strong>FINRA</strong>: short interest, published twice a month.</li>
                <li><strong>Nasdaq Trader</strong>: trading halts and resumptions, checked every 30 seconds.</li>
                <li><strong>IBKR shortable-stocks file</strong>: borrow fee and availability, archived daily since October 16, 2026.</li>
                <li>
                  <strong>Prices for research</strong>: Yahoo Finance daily closes, adjusted for splits. This is a personal-use research source; a
                  licensed feed is required before prices are shown publicly.
                </li>
                <li><strong>News</strong>: public RSS feeds. Headlines link to the publisher; full articles are never republished.</li>
              </ul>
              <p>
                <strong>Research prices and their limits.</strong> The prices behind the Edge Lab, the backtest and the working paper come from
                Yahoo Finance and are used for personal, local research only. They are cached on the machine that runs the studies and are never
                redistributed or served by the API; only aggregate statistics (averages, t-statistics, counts) are shown. Because of this, the app is
                not to be deployed publicly with Yahoo prices: a public deployment needs a licensed price feed first.
              </p>
              <p>
                Every design choice, result table and limitation of the studies is written up in one document:{" "}
                <Link href="/research/paper">Read the working paper</Link>.
              </p>
            </>
          ),
        },
        {
          id: "signals",
          title: "Signals",
          content: (
            <>
              <p>
                A signal identifies a filing event, such as an auditor change (8-K item 4.01), delisting notice (3.01), or unregistered share sale (3.02). Severity and direction describe the filing category, not a prediction. The full list is in the signal filter on the <Link href="/signals">Signals</Link> page.
              </p>

              <p>
                <strong>Prospectus supplements (424B4/5).</strong> The form alone cannot establish that a new offering was priced. Live classifications distinguish explicit fixed-price offerings, variable-price sales programs and unclassified supplements. They are informational, with no directional prior or inherited historical evidence. Read the original filing to confirm the terms.
              </p>
              <p>The past event study and backtest used the form as a proxy for priced offerings. Those published results are unchanged; the impact of finer classification has not been measured.</p>
            </>
          ),
        },
        {
          id: "company-size",
          title: "Company size",
          content: (
            <>
              <p>Companies are grouped by public float, the reported market value of shares held outside the issuer.</p>

              <ul>
                <li><strong>Nano:</strong> under $50M</li>
                <li><strong>Micro:</strong> $50M to $300M</li>
                <li><strong>Small:</strong> $300M to $2B</li>
                <li><strong>Mid:</strong> $2B to $10B</li>
                <li><strong>Large:</strong> over $10B</li>
              </ul>
            </>
          ),
        },
        {
          id: "edge-lab-event-study",
          title: "Edge Lab (event study)",
          content: (
            <>
              <ul>
                <li>A random sample of 750 operating companies (no SPACs or funds), sized at the start of the study window.</li>
                <li>
                  Day 0 is the first close after EDGAR&apos;s acceptance timestamp (the next day if accepted after 3:30 pm ET). Drift is measured
                  from the day-0 close.
                </li>
                <li>
                  Returns are measured against IWM (SPY for large caps) and compared with the same stocks on ordinary days, so a signal must beat
                  small caps&apos; general drift.
                </li>
                <li>Outliers are winsorized at the 1st and 99th percentiles.</li>
                <li>
                  A result counts only if it survives a Bonferroni correction across every signal × size × horizon tested, points the expected way,
                  and clears estimated costs.
                </li>
                <li>The design was fixed before results were seen. Changing it afterwards would be data snooping.</li>
              </ul>
            </>
          ),
        },
        {
          id: "backtest",
          title: "Backtest",
          content: (
            <>
              <ul>
                <li>Uses 424B4/5 filings as a historical offering proxy for companies with under $50M public float in two periods: 2020–23 (out-of-sample) and 2023–26 (discovery).</li>
                <li>
                  Simulated day by day:
                  <ul>
                    <li>Entry one close after day 0 (Rule 201 often blocks shorting into the first drop).</li>
                    <li>A $1 floor on the price that actually traded, and a liquidity floor; position size is capped by volume.</li>
                    <li>3% round-trip costs and 75%/yr borrow; 30% of names randomly unborrowable; 2%/day recalls.</li>
                    <li>A squeeze stop with slippage, no credit for delistings, and an IWM hedge.</li>
                  </ul>
                </li>
                <li>
                  Every simulation is logged. The Deflated Sharpe Ratio accounts for how many strategy variants were tried. 13 readiness gates
                  decide the verdict, and nothing can say &quot;ready for real money&quot; while operational gates (borrow data, paper trading, risk
                  controls) are open.
                </li>
                <li>
                  Result: <Link href="/backtest">not tradable as specified</Link>. The original form-based study observed drift, but costs, borrow and squeezes consumed it in the simulation.
                </li>
              </ul>
            </>
          ),
        },
        {
          id: "track-record",
          title: "Track record",
          content: (
            <>
              <p>
                Eligible research signals are recorded when first seen, with a timestamp, and are never edited. The informational prospectus categories are excluded from the journal and hypothetical portfolio. It is priced at the same close the backtest
                would trade and compared with IWM after 1, 5 and 20 trading days. Results appear next to what the Edge Lab expected, so you can see
                whether historical patterns keep working. Entries whose stock stops trading are marked, not deleted.
              </p>
            </>
          ),
        },
        {
          id: "event-graph",
          title: "Event graph",
          content: (
            <>
              <p>
                The <Link href="/graph">Event graph</Link> draws recent filings and news (up to 30 days) as a network. Each item&apos;s headline and
                summary become a TF-IDF vector (single words and two-word phrases, with SEC boilerplate removed). </p>
              <p>Each vector is then blended with
                those of its most similar neighbours for up to two hops. This is GNN-style neighbourhood smoothing with fixed rules, not a trained
                neural network. Items are linked in three ways: similar wording (contextual), the same company or size bucket (spatial), and close
                publication times (temporal). </p>
              <p>A deterministic community-detection step (Louvain) groups tightly linked items into clusters, so the
                same data always gives the same graph. Clusters are named from their most distinctive terms, signal type and tickers; when a Claude
                API key is configured, Claude may suggest a short neutral name instead, with the term-based name as the fallback.
              </p>
              <p>
                The approach is adapted from research at the University of Louisville (Long Nguyen&apos;s group, J.B. Speed School of Engineering)
                on social-media posts during natural disasters: Hoang, Nguyen &amp; Nguyen on Hurricane Harvey posts, emotional health and life
                incidents (<a href="https://arxiv.org/abs/2408.11133" rel="noopener noreferrer">arXiv 2408.11133</a>), and Duong, Nguyen, Levin
                &amp; Gary on CaST, contextual, spatial and temporal links (<a href="https://arxiv.org/abs/2602.02601" rel="noopener noreferrer">arXiv
                2602.02601</a>). Here &quot;spatial&quot; means the same company or size bucket, not geography.
              </p>
              <p>
                <strong>Links show association, not cause.</strong> A link means two items are worded alike, share a company, or appeared close
                together in time. It never means one item caused another. Evidence lines on clusters are historical event-study results
                (hypothetical, before real-world frictions), not forecasts.
              </p>
            </>
          ),
        },
        {
          id: "cash-runway-and-dilution",
          title: "Cash runway and dilution",
          content: (
            <>
              <p>
                Runway is cash plus short-term investments, divided by trailing-12-month operating cash burn, both from XBRL as reported, as of the
                balance-sheet date. A raise after that date may extend it. Share-count change compares cover-page share counts about a year apart.
                It is arithmetic on reported numbers, not a forecast.
              </p>
            </>
          ),
        },
        {
          id: "alerts",
          title: "Alerts",
          content: (
            <>
              <p>
                Alerts go out for severity 2+ signals on companies under $2B float or on your watchlist, plus news and regulatory halts. Each alert
                shows its detection latency: the time from SEC acceptance to our detection. Alerts state facts and historical statistics; they never
                say buy or sell.
              </p>
            </>
          ),
        },
        {
          id: "known-limitations",
          title: "Known limitations",
          content: (
            <>
              <ul>
                <li>Survivorship: delisted companies are often missing price history, so historical results lean optimistic.</li>
                <li>Borrow costs at the moment of an offering are unknown historically; we archive real data going forward.</li>
                <li>XBRL tagging varies by company; when data is missing we show it as missing instead of guessing.</li>
                <li>Historical 424B4/5 selection may combine different offering mechanisms; their separate results have not been validated.</li>
                <li>AI summaries, where enabled, can misread filings. The original filing is always linked.</li>
              </ul>
              <p>
                See the <Link href="/legal/disclaimer">Disclaimer</Link>. The full code and research notes are in the project repository.
              </p>
            </>
          ),
        },
      ]}
    />
  );
}
