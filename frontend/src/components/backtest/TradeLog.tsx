"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import type { BacktestPeriod, BacktestTrade } from "@/lib/api";
import { formatUsd, pct } from "@/lib/format";
import { selectTrades, type TradeSort } from "@/lib/trade-log";

import { EXIT_LABELS, label, Signed } from "./parts";

const PAGE = 50;

const CSV_COLUMNS: (keyof BacktestTrade)[] = [
  "ticker",
  "company",
  "form",
  "filed",
  "filing_url",
  "public_float",
  "entry_date",
  "exit_date",
  "days_held",
  "entry_price",
  "exit_move",
  "notional",
  "short_pnl",
  "hedge_pnl",
  "costs",
  "borrow",
  "net_pnl",
  "net_return",
  "exit_reason",
];

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function downloadCsv(trades: BacktestTrade[], name: string) {
  const rows = [CSV_COLUMNS.join(","), ...trades.map((t) => CSV_COLUMNS.map((c) => csvCell(t[c])).join(","))];
  const url = URL.createObjectURL(new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export default function TradeLog({ periods, className = "" }: { periods: Record<string, BacktestPeriod>; className?: string }) {
  const keys = Object.keys(periods).sort();
  const [selectedPeriod, setPkey] = useState(keys[0] ?? "A");
  const pkey = keys.includes(selectedPeriod) ? selectedPeriod : keys[0] ?? "A";
  const [query, setQuery] = useState("");
  const [reason, setReason] = useState("");
  const [sort, setSort] = useState<TradeSort>("date_desc");
  const [page, setPage] = useState(0);

  const all = useMemo(() => periods[pkey]?.trades ?? [], [periods, pkey]);
  const reasons = useMemo(() => [...new Set(all.map((t) => t.exit_reason))].sort(), [all]);
  const activeReason = reasons.includes(reason) ? reason : "";
  const rows = useMemo(() => selectTrades(all, query, activeReason, sort), [all, query, activeReason, sort]);
  const isFiltered = Boolean(query.trim() || activeReason);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const current = Math.min(page, pages - 1);
  const shown = rows.slice(current * PAGE, current * PAGE + PAGE);

  return (
    <section className={`panel ${className}`} id="trades" aria-labelledby="trade-log-heading">
      <div className="panel-head bt-wrap">
        <h2 id="trade-log-heading">Trade log</h2>
        <div className="bt-controls">
          <div className="seg" role="group" aria-label="Period">
            {keys.map((k) => (
              <button
                key={k}
                className={k === pkey ? "on" : ""}
                aria-pressed={k === pkey}
                onClick={() => {
                  setPkey(k);
                  setReason("");
                  setPage(0);
                }}
              >
                Period {k}
              </button>
            ))}
          </div>
          <input
            type="search"
            aria-label="Search trades by ticker, company or filing form"
            placeholder="Ticker, company or form"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
          <select
            aria-label="Exit reason"
            value={activeReason}
            onChange={(e) => {
              setReason(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All exits</option>
            {reasons.map((r) => (
              <option key={r} value={r}>
                {label(EXIT_LABELS, r)}
              </option>
            ))}
          </select>
          <select aria-label="Sort trades" value={sort} onChange={(e) => { setSort(e.target.value as TradeSort); setPage(0); }}>
            <option value="date_desc">Newest first</option>
            <option value="date_asc">Oldest first</option>
            <option value="pnl_desc">Biggest gain first</option>
            <option value="pnl_asc">Biggest loss first</option>
          </select>
          <button className="btn" disabled={!isFiltered} onClick={() => { setQuery(""); setReason(""); setPage(0); }}>
            Clear filters
          </button>
          <button className="btn" onClick={() => downloadCsv(rows, `backtest_trades_${pkey}${isFiltered ? "_filtered" : ""}.csv`)} disabled={!rows.length}>
            Download {rows.length.toLocaleString()} trades (CSV)
          </button>
        </div>
      </div>
      <p className="muted small">
        Every simulated short in period {pkey}. &quot;Move&quot; is the stock&apos;s change from entry to exit: down is good for a
        short. Net P&amp;L includes the IWM hedge, trading costs and borrow fees.
      </p>
      <p className="muted small" role="status">{rows.length.toLocaleString()} of {all.length.toLocaleString()} trades matched in period {pkey}. CSV includes all matching trades, not just this page.</p>
      <div className="table-scroll">
        <table className="data bt-trades">
          <thead>
            <tr>
              <th>Ticker</th>
              <th>Filed</th>
              <th>Entry</th>
              <th>Exit</th>
              <th>Days</th>
              <th>Entry price</th>
              <th>Move</th>
              <th>Net P&amp;L</th>
              <th>Net return</th>
              <th>Exit reason</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((t, i) => (
              <tr key={`${t.ticker}-${t.entry_date}-${i}`}>
                <td>
                  <Link href={`/ticker/${encodeURIComponent(t.ticker)}`} className="bt-link" title={t.company}>
                    {t.ticker}
                  </Link>
                </td>
                <td>
                  <a href={t.filing_url} target="_blank" rel="noreferrer" className="bt-link" title={`${t.form} on EDGAR`}>
                    {t.filed.slice(0, 10)} {t.form}
                  </a>
                </td>
                <td>{t.entry_date}</td>
                <td>{t.exit_date}</td>
                <td>{t.days_held}</td>
                <td>${t.entry_price < 1 ? t.entry_price.toFixed(3) : t.entry_price.toFixed(2)}</td>
                <td>{pct(t.exit_move)}</td>
                <td>
                  <Signed v={t.net_pnl} fmt={(v) => formatUsd(v, true)} />
                </td>
                <td>
                  <Signed v={t.net_return} fmt={(v) => pct(v)} />
                </td>
                <td>{label(EXIT_LABELS, t.exit_reason)}</td>
              </tr>
            ))}
            {!shown.length && (
              <tr>
                <td colSpan={10} className="muted">
                  {all.length ? "No matching trades. Try clearing the filters." : "No trades recorded for this period."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="bt-pager small muted">
        <span aria-live="polite">
          {rows.length ? `${current * PAGE + 1}–${Math.min(rows.length, (current + 1) * PAGE)} of ${rows.length}` : "0"} trades
        </span>
        <button className="btn" onClick={() => setPage(current - 1)} disabled={current === 0}>
          ← Prev
        </button>
        <span>
          Page {current + 1} / {pages}
        </span>
        <button className="btn" onClick={() => setPage(current + 1)} disabled={current >= pages - 1}>
          Next →
        </button>
      </div>
    </section>
  );
}
