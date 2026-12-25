import type { BacktestTrade } from "./api";

export type TradeSort = "date_desc" | "date_asc" | "pnl_desc" | "pnl_asc";

export function selectTrades(trades: BacktestTrade[], query: string, reason: string, sort: TradeSort) {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const rows = trades.filter((trade) => {
    if (reason && trade.exit_reason !== reason) return false;
    const text = [trade.ticker, trade.company, trade.form].join(" ").toLowerCase();
    return tokens.every((token) => text.includes(token));
  });
  const compare: Record<TradeSort, (a: BacktestTrade, b: BacktestTrade) => number> = {
    date_desc: (a, b) => b.entry_date.localeCompare(a.entry_date),
    date_asc: (a, b) => a.entry_date.localeCompare(b.entry_date),
    pnl_desc: (a, b) => b.net_pnl - a.net_pnl,
    pnl_asc: (a, b) => a.net_pnl - b.net_pnl,
  };
  return rows.sort(compare[sort]);
}
