"use client";

import { useState, useMemo } from "react";
import {
  ChevronDown,
  Plus,
  X,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  CheckCircle2,
  Circle,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import { Tabs } from "@/components/ui/Tabs";
import {
  MOCK_FUNDS,
  MOCK_CASH_PROJECTIONS,
  MOCK_ORDERS,
  MOCK_SETTLEMENTS,
  getCashFlowsByFund,
  getHoldingsByFund,
  formatNZD,
  formatDate,
  type Order,
  type CashFlowForecast,
} from "@/lib/mock-data";
import {
  ORDER_SIDE,
  ORDER_STATUS,
  CASH_FLOW_TYPES,
  CASH_FLOW_LABELS,
  ASSET_TYPE_CONFIG,
  ASSET_TYPE_IDS,
  type OrderSide,
  type OrderStatus,
  type CashFlowType,
} from "@/types/finance";

// =============================================================================
// Shared helpers
// =============================================================================

function fmtPct(v: number, dp = 2) {
  return `${v >= 0 ? "+" : ""}${v.toFixed(dp)}%`;
}

function clx(...classes: (string | undefined | false | null)[]) {
  return classes.filter(Boolean).join(" ");
}

const ORDER_STATUS_STYLES: Record<OrderStatus, { bg: string; color: string }> = {
  [ORDER_STATUS.DRAFT]:     { bg: "rgba(148,163,184,0.1)", color: "var(--altura-text-muted)" },
  [ORDER_STATUS.PENDING]:   { bg: "rgba(59,130,246,0.1)",  color: "var(--status-info)" },
  [ORDER_STATUS.SENT]:      { bg: "rgba(245,158,11,0.1)",  color: "var(--status-warning)" },
  [ORDER_STATUS.PARTIAL]:   { bg: "rgba(245,158,11,0.15)", color: "#FBBF24" },
  [ORDER_STATUS.FILLED]:    { bg: "rgba(34,197,94,0.1)",   color: "var(--status-positive)" },
  [ORDER_STATUS.CANCELLED]: { bg: "rgba(239,68,68,0.1)",   color: "var(--status-negative)" },
};

function StatusBadge({ status }: { status: string }) {
  const s = ORDER_STATUS_STYLES[status as OrderStatus] ?? ORDER_STATUS_STYLES[ORDER_STATUS.DRAFT];
  return (
    <span
      className="rounded-full px-2 py-0.5 text-xs font-medium capitalize"
      style={{ backgroundColor: s.bg, color: s.color }}
    >
      {status}
    </span>
  );
}

// Asset type colour for badges — single source from ASSET_TYPE_CONFIG
function assetTypeColor(assetTypeName: string): string {
  const cfg = Object.values(ASSET_TYPE_CONFIG).find((c) => c.name === assetTypeName);
  return cfg?.color ?? "#64748B";
}

// =============================================================================
// Tab: PM Holdings & Trading
// =============================================================================

interface TradeEntry {
  shares: number;   // signed: positive = buy, negative = sell; 0 = no trade
  pctFUM: number;   // absolute % of FUM (unsigned); 0 = no trade
}

interface RebalanceSuggestion {
  holdingId: string;
  ticker: string;
  name: string;
  currentPct: number;
  targetPct: number;
  side: "buy" | "sell";
  shares: number;      // positive = buy, negative = sell
  valueNZD: number;    // signed: positive = buy, negative = sell
}

const CASH_FLOW_TYPE_COLOR: Partial<Record<CashFlowType, string>> = {
  [CASH_FLOW_TYPES.ORDER_BUY]:       "var(--status-negative)",
  [CASH_FLOW_TYPES.ORDER_SELL]:      "var(--status-positive)",
  [CASH_FLOW_TYPES.DIVIDEND]:        "var(--status-positive)",
  [CASH_FLOW_TYPES.COUPON]:          "var(--status-positive)",
  [CASH_FLOW_TYPES.FI_MATURITY]:     "var(--status-positive)",
  [CASH_FLOW_TYPES.FX_HEDGE_SETTLE]: "var(--altura-gold)",
  [CASH_FLOW_TYPES.CAPITAL_CALL]:    "var(--status-negative)",
  [CASH_FLOW_TYPES.REDEMPTION]:      "var(--status-negative)",
  [CASH_FLOW_TYPES.SUBSCRIPTION]:    "var(--status-positive)",
  [CASH_FLOW_TYPES.MANAGEMENT_FEE]:  "var(--status-negative)",
  [CASH_FLOW_TYPES.EXPENSE]:         "var(--status-negative)",
};

function PMViewTab({ fundId }: { fundId: string }) {
  const holdings = useMemo(() => getHoldingsByFund(fundId), [fundId]);
  const fund = MOCK_FUNDS.find((f) => f.id === fundId)!;
  const totalAUM = fund.aum;

  const cashFlows = useMemo(() => getCashFlowsByFund(fundId), [fundId]);

  // ── Trade entry state ─────────────────────────────────────────────────────
  const [trades, setTrades] = useState<Record<string, TradeEntry>>({});

  // ── Target weight state — initialised from current weights ────────────────
  const [targetWeights, setTargetWeights] = useState<Record<string, string>>(
    () => Object.fromEntries(holdings.map((h) => [h.id, h.weight_pct.toFixed(2)])),
  );

  // ── Rebalance state ───────────────────────────────────────────────────────
  const [suggestions, setSuggestions] = useState<RebalanceSuggestion[] | null>(null);
  const [accepted, setAccepted] = useState<Set<string>>(new Set());
  const [confirmedMsg, setConfirmedMsg] = useState(false);

  // ── Helpers ───────────────────────────────────────────────────────────────
  const getEntry = (id: string): TradeEntry => trades[id] ?? { shares: 0, pctFUM: 0 };

  const onSharesChange = (holdingId: string, raw: string) => {
    const h = holdings.find((x) => x.id === holdingId)!;
    const shares = raw === "" || raw === "-" ? 0 : Math.round(Number(raw) || 0);
    const tradeValueNZD = Math.abs(shares) * h.last_price * h.fx_rate;
    const pctFUM = totalAUM > 0 ? (tradeValueNZD / totalAUM) * 100 : 0;
    setTrades((prev) => ({ ...prev, [holdingId]: { shares, pctFUM } }));
  };

  const onPctChange = (holdingId: string, raw: string) => {
    const h = holdings.find((x) => x.id === holdingId)!;
    const pctFUM = parseFloat(raw) || 0;
    const tradeValueNZD = (Math.abs(pctFUM) / 100) * totalAUM;
    const priceNZD = h.last_price * h.fx_rate;
    const absShares = priceNZD > 0 ? Math.round(tradeValueNZD / priceNZD) : 0;
    // preserve sign from existing entry or treat positive input as buy
    const prev = getEntry(holdingId);
    const sign = prev.shares < 0 ? -1 : 1;
    setTrades((prev2) => ({ ...prev2, [holdingId]: { shares: sign * absShares, pctFUM: Math.abs(pctFUM) } }));
  };

  // ── Rebalance logic ───────────────────────────────────────────────────────
  const handleRebalance = () => {
    const suggs: RebalanceSuggestion[] = [];
    for (const h of holdings) {
      if (h.security.asset_type.name === "Cash") continue;
      const targetPct = parseFloat(targetWeights[h.id] ?? "0") || 0;
      const currentPct = h.weight_pct;
      if (Math.abs(targetPct - currentPct) < 0.05) continue;
      const valueNZD = ((targetPct - currentPct) / 100) * totalAUM;
      const priceNZD = h.last_price * h.fx_rate;
      const shares = priceNZD > 0 ? Math.round(valueNZD / priceNZD) : 0;
      if (Math.abs(shares) < 1) continue;
      suggs.push({
        holdingId: h.id,
        ticker: h.security.ticker,
        name: h.security.name,
        currentPct,
        targetPct,
        side: shares > 0 ? "buy" : "sell",
        shares,
        valueNZD,
      });
    }
    setSuggestions(suggs);
    setAccepted(new Set());
    setConfirmedMsg(false);
  };

  const toggleAccepted = (holdingId: string) => {
    setAccepted((prev) => {
      const next = new Set(prev);
      if (next.has(holdingId)) next.delete(holdingId);
      else next.add(holdingId);
      return next;
    });
  };

  const handleConfirmRebalance = () => {
    // Populate trade entries with accepted suggestions
    const newTrades = { ...trades };
    for (const sugg of suggestions ?? []) {
      if (!accepted.has(sugg.holdingId)) continue;
      const pctFUM = (Math.abs(sugg.valueNZD) / totalAUM) * 100;
      newTrades[sugg.holdingId] = { shares: sugg.shares, pctFUM };
    }
    setTrades(newTrades);
    setSuggestions(null);
    setAccepted(new Set());
    setConfirmedMsg(true);
    setTimeout(() => setConfirmedMsg(false), 3000);
  };

  // ── New orders aggregate ──────────────────────────────────────────────────
  const { newOrdersNZD, newOrdersPct } = useMemo(() => {
    let total = 0;
    for (const [id, entry] of Object.entries(trades)) {
      if (entry.shares === 0) continue;
      const h = holdings.find((x) => x.id === id);
      if (!h) continue;
      total += Math.abs(entry.shares) * h.last_price * h.fx_rate;
    }
    return { newOrdersNZD: total, newOrdersPct: totalAUM > 0 ? (total / totalAUM) * 100 : 0 };
  }, [trades, holdings, totalAUM]);

  // ── Cash position ─────────────────────────────────────────────────────────
  const { cashNZD, cashPct } = useMemo(() => {
    const cashConfig = ASSET_TYPE_CONFIG[ASSET_TYPE_IDS.CASH];
    const cashVal = holdings
      .filter((h) => h.security.asset_type.name === cashConfig.name)
      .reduce((s, h) => s + h.market_value_nzd, 0);
    return { cashNZD: cashVal, cashPct: totalAUM > 0 ? (cashVal / totalAUM) * 100 : 0 };
  }, [holdings, totalAUM]);

  // ── Forecast net cash ─────────────────────────────────────────────────────
  const forecastNetNZD = useMemo(
    () =>
      cashFlows
        .filter((cf) => cf.status === "forecast" || cf.status === "confirmed")
        .reduce((s, cf) => s + cf.amount_nzd, 0),
    [cashFlows],
  );

  // Group cash flows by settlement date for display
  const cashFlowsByDate = useMemo(() => {
    const map = new Map<string, CashFlowForecast[]>();
    for (const cf of cashFlows.filter((c) => c.status !== "settled" && c.status !== "cancelled")) {
      const key = cf.settlement_date;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(cf);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [cashFlows]);

  const nonCashHoldings = holdings.filter((h) => h.security.asset_type.name !== "Cash");

  return (
    <div className="space-y-5">
      {confirmedMsg && (
        <div
          className="flex items-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium"
          style={{ backgroundColor: "rgba(34,197,94,0.08)", borderColor: "rgba(34,197,94,0.2)", color: "var(--status-positive)" }}
        >
          <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
          Accepted trades added to order queue.
        </div>
      )}

      {/* ── Holdings Table ─────────────────────────────────────────────────── */}
      <div className="altura-card overflow-hidden">
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-4"
          style={{ borderColor: "var(--altura-border)" }}
        >
          <div>
            <h3 className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>
              Holdings & Trading
            </h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>
              Set target weights and enter trades. Shares ↔ % of FUM update in real time.
            </p>
          </div>
          <button
            onClick={handleRebalance}
            className="flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors"
            style={{ backgroundColor: "var(--altura-gold)", color: "var(--altura-navy)" }}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Rebalance
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm" style={{ minWidth: 1060 }}>
            <thead>
              <tr style={{ borderBottom: `1px solid var(--altura-border)` }}>
                {[
                  "Security",
                  "Last / Prior",
                  "Daily P&L",
                  "Cost P&L",
                  "Curr %",
                  "Target %",
                  "Mkt Value",
                  "Shares to Trade",
                  "% of FUM",
                ].map((h) => (
                  <th
                    key={h}
                    className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider"
                    style={{ color: "var(--altura-text-muted)", backgroundColor: "var(--altura-navy-elevated)" }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {nonCashHoldings.map((h, i) => {
                const entry = getEntry(h.id);
                const hasTrade = entry.shares !== 0;
                const isBuy = entry.shares > 0;
                const accentColor = assetTypeColor(h.security.asset_type.name);

                return (
                  <tr
                    key={h.id}
                    style={{
                      borderBottom: i < nonCashHoldings.length - 1 ? `1px solid var(--altura-border)` : undefined,
                      backgroundColor: hasTrade ? "rgba(197,165,114,0.04)" : undefined,
                    }}
                  >
                    {/* Security */}
                    <td className="px-4 py-2.5" style={{ minWidth: 180 }}>
                      <div className="font-medium truncate" style={{ color: "var(--altura-text-primary)", maxWidth: 180 }}>
                        {h.security.name}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span
                          className="font-mono text-xs rounded px-1 py-0.5"
                          style={{ backgroundColor: `${accentColor}1A`, color: accentColor }}
                        >
                          {h.security.ticker}
                        </span>
                        <span className="text-xs" style={{ color: "var(--altura-text-muted)" }}>
                          {h.security.exchange} · {h.security.currency}
                        </span>
                      </div>
                    </td>

                    {/* Last / Prior */}
                    <td className="px-4 py-2.5 tabular-nums" style={{ minWidth: 110 }}>
                      <div className="font-medium" style={{ color: "var(--altura-text-primary)" }}>
                        {h.security.currency !== "NZD" ? `${h.security.currency} ` : "$"}
                        {h.last_price.toFixed(2)}
                      </div>
                      <div className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>
                        prev {h.security.currency !== "NZD" ? `${h.security.currency} ` : "$"}
                        {h.prior_close.toFixed(2)}
                      </div>
                    </td>

                    {/* Daily P&L */}
                    <td className="px-4 py-2.5 tabular-nums" style={{ minWidth: 80 }}>
                      <div
                        className="flex items-center gap-1 text-xs font-medium"
                        style={{ color: h.daily_pnl_pct >= 0 ? "var(--status-positive)" : "var(--status-negative)" }}
                      >
                        {h.daily_pnl_pct >= 0 ? (
                          <ArrowUpRight className="h-3 w-3 flex-shrink-0" />
                        ) : (
                          <ArrowDownRight className="h-3 w-3 flex-shrink-0" />
                        )}
                        {fmtPct(h.daily_pnl_pct)}
                      </div>
                      <div className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>
                        {formatNZD(h.daily_pnl_local * h.fx_rate)}
                      </div>
                    </td>

                    {/* Cost P&L */}
                    <td className="px-4 py-2.5 tabular-nums text-xs" style={{ minWidth: 70 }}>
                      <span
                        style={{ color: h.pnl_pct >= 0 ? "var(--status-positive)" : "var(--status-negative)" }}
                      >
                        {fmtPct(h.pnl_pct)}
                      </span>
                    </td>

                    {/* Current weight */}
                    <td className="px-4 py-2.5 tabular-nums text-xs font-medium" style={{ minWidth: 65, color: "var(--altura-text-primary)" }}>
                      {h.weight_pct.toFixed(2)}%
                    </td>

                    {/* Target weight */}
                    <td className="px-4 py-2.5" style={{ minWidth: 90 }}>
                      <div className="relative">
                        <input
                          type="number"
                          step="0.1"
                          value={targetWeights[h.id] ?? h.weight_pct.toFixed(2)}
                          onChange={(e) =>
                            setTargetWeights((prev) => ({ ...prev, [h.id]: e.target.value }))
                          }
                          className="w-full rounded border px-2 py-1 text-xs text-right tabular-nums"
                          style={{
                            backgroundColor: "var(--altura-navy-surface)",
                            borderColor: "var(--altura-border)",
                            color: "var(--altura-text-primary)",
                          }}
                        />
                        <span
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-xs pointer-events-none"
                          style={{ color: "var(--altura-text-muted)" }}
                        >
                          %
                        </span>
                      </div>
                    </td>

                    {/* Market value */}
                    <td className="px-4 py-2.5 tabular-nums text-xs" style={{ minWidth: 105, color: "var(--altura-text-secondary)" }}>
                      {formatNZD(h.market_value_nzd)}
                    </td>

                    {/* Shares to trade */}
                    <td className="px-4 py-2.5" style={{ minWidth: 115 }}>
                      <div className="flex items-center gap-1">
                        {hasTrade && (
                          <span
                            className="text-xs font-bold"
                            style={{ color: isBuy ? "var(--status-positive)" : "var(--status-negative)" }}
                          >
                            {isBuy ? "B" : "S"}
                          </span>
                        )}
                        <input
                          type="number"
                          step="1"
                          placeholder="0"
                          value={entry.shares !== 0 ? entry.shares : ""}
                          onChange={(e) => onSharesChange(h.id, e.target.value)}
                          className="w-full rounded border px-2 py-1 text-xs text-right tabular-nums"
                          style={{
                            backgroundColor: hasTrade
                              ? isBuy
                                ? "rgba(34,197,94,0.07)"
                                : "rgba(239,68,68,0.07)"
                              : "var(--altura-navy-surface)",
                            borderColor: hasTrade
                              ? isBuy
                                ? "rgba(34,197,94,0.3)"
                                : "rgba(239,68,68,0.3)"
                              : "var(--altura-border)",
                            color: hasTrade
                              ? isBuy
                                ? "var(--status-positive)"
                                : "var(--status-negative)"
                              : "var(--altura-text-primary)",
                          }}
                        />
                      </div>
                    </td>

                    {/* % of FUM */}
                    <td className="px-4 py-2.5" style={{ minWidth: 95 }}>
                      <div className="relative">
                        <input
                          type="number"
                          step="0.01"
                          placeholder="0.00"
                          value={entry.pctFUM !== 0 ? entry.pctFUM.toFixed(2) : ""}
                          onChange={(e) => onPctChange(h.id, e.target.value)}
                          className="w-full rounded border px-2 py-1 text-xs text-right tabular-nums pr-5"
                          style={{
                            backgroundColor: entry.pctFUM !== 0
                              ? isBuy
                                ? "rgba(34,197,94,0.07)"
                                : "rgba(239,68,68,0.07)"
                              : "var(--altura-navy-surface)",
                            borderColor: entry.pctFUM !== 0
                              ? isBuy
                                ? "rgba(34,197,94,0.3)"
                                : "rgba(239,68,68,0.3)"
                              : "var(--altura-border)",
                            color: entry.pctFUM !== 0
                              ? isBuy
                                ? "var(--status-positive)"
                                : "var(--status-negative)"
                              : "var(--altura-text-primary)",
                          }}
                        />
                        <span
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-xs pointer-events-none"
                          style={{ color: "var(--altura-text-muted)" }}
                        >
                          %
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Rebalance Suggestions Panel ────────────────────────────────────── */}
      {suggestions !== null && (
        <div
          className="altura-card overflow-hidden"
          style={{ borderColor: "rgba(197,165,114,0.3)" }}
        >
          <div
            className="px-5 py-4 border-b flex items-center justify-between gap-4"
            style={{
              borderColor: "rgba(197,165,114,0.2)",
              backgroundColor: "rgba(197,165,114,0.05)",
            }}
          >
            <div>
              <h3 className="text-sm font-semibold" style={{ color: "var(--altura-gold)" }}>
                Rebalance Suggestions
              </h3>
              <p className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>
                {suggestions.length === 0
                  ? "Portfolio is already at target weights — no trades required."
                  : `${suggestions.length} suggested trade${suggestions.length !== 1 ? "s" : ""}. Check to accept, then Confirm.`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => { setSuggestions(null); setAccepted(new Set()); }}
                className="rounded-md border px-3 py-1.5 text-sm"
                style={{ borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)", backgroundColor: "transparent" }}
              >
                Cancel
              </button>
              {suggestions.length > 0 && (
                <button
                  onClick={handleConfirmRebalance}
                  disabled={accepted.size === 0}
                  className="rounded-md px-3 py-1.5 text-sm font-medium transition-opacity"
                  style={{
                    backgroundColor: accepted.size > 0 ? "var(--altura-gold)" : "var(--altura-border)",
                    color: accepted.size > 0 ? "var(--altura-navy)" : "var(--altura-text-muted)",
                    cursor: accepted.size > 0 ? "pointer" : "not-allowed",
                  }}
                >
                  Confirm {accepted.size > 0 ? `(${accepted.size})` : ""}
                </button>
              )}
            </div>
          </div>

          {suggestions.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ borderBottom: `1px solid var(--altura-border)` }}>
                    {["Accept", "Security", "Side", "Current %", "Target %", "Δ Weight", "Suggested Shares", "Est. Value"].map((h) => (
                      <th
                        key={h}
                        className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider"
                        style={{ color: "var(--altura-text-muted)", backgroundColor: "var(--altura-navy-elevated)" }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {suggestions.map((s, i) => {
                    const isAccepted = accepted.has(s.holdingId);
                    return (
                      <tr
                        key={s.holdingId}
                        onClick={() => toggleAccepted(s.holdingId)}
                        style={{
                          borderBottom: i < suggestions.length - 1 ? `1px solid var(--altura-border)` : undefined,
                          backgroundColor: isAccepted ? "rgba(197,165,114,0.06)" : undefined,
                          cursor: "pointer",
                        }}
                      >
                        <td className="px-4 py-3 w-10">
                          {isAccepted ? (
                            <CheckCircle2 className="h-4 w-4" style={{ color: "var(--altura-gold)" }} />
                          ) : (
                            <Circle className="h-4 w-4" style={{ color: "var(--altura-text-muted)" }} />
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-xs" style={{ color: "var(--altura-text-primary)" }}>
                            {s.name}
                          </div>
                          <div className="text-xs mt-0.5 font-mono" style={{ color: "var(--altura-text-muted)" }}>
                            {s.ticker}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className="rounded-full px-2 py-0.5 text-xs font-semibold uppercase"
                            style={{
                              backgroundColor: s.side === "buy" ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)",
                              color: s.side === "buy" ? "var(--status-positive)" : "var(--status-negative)",
                            }}
                          >
                            {s.side}
                          </span>
                        </td>
                        <td className="px-4 py-3 tabular-nums text-xs" style={{ color: "var(--altura-text-secondary)" }}>
                          {s.currentPct.toFixed(2)}%
                        </td>
                        <td className="px-4 py-3 tabular-nums text-xs font-medium" style={{ color: "var(--altura-gold)" }}>
                          {s.targetPct.toFixed(2)}%
                        </td>
                        <td
                          className="px-4 py-3 tabular-nums text-xs font-medium"
                          style={{ color: s.targetPct > s.currentPct ? "var(--status-positive)" : "var(--status-negative)" }}
                        >
                          {fmtPct(s.targetPct - s.currentPct)}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-xs font-medium" style={{ color: "var(--altura-text-primary)" }}>
                          {s.shares > 0 ? "+" : ""}
                          {s.shares.toLocaleString()}
                        </td>
                        <td
                          className="px-4 py-3 tabular-nums text-xs"
                          style={{ color: s.valueNZD >= 0 ? "var(--status-positive)" : "var(--status-negative)" }}
                        >
                          {s.valueNZD >= 0 ? "+" : ""}
                          {formatNZD(s.valueNZD)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Cash & Orders Section ──────────────────────────────────────────── */}
      <div className="altura-card overflow-hidden">
        <div className="px-5 py-4 border-b" style={{ borderColor: "var(--altura-border)" }}>
          <h3 className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>
            Cash & Order Flow
          </h3>
          <p className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>
            Current cash position, pending new orders, and forward cash flow forecast.
          </p>
        </div>

        {/* Summary row */}
        <div className="grid grid-cols-3 divide-x divide-[var(--altura-border)]" style={{ borderBottom: `1px solid var(--altura-border)` }}>
          {[
            {
              label: "Cash on Hand",
              value: formatNZD(cashNZD, true),
              sub: `${cashPct.toFixed(2)}% of FUM`,
              color: "var(--altura-text-primary)",
            },
            {
              label: "New Orders (pending)",
              value: newOrdersNZD > 0 ? formatNZD(newOrdersNZD, true) : "—",
              sub: newOrdersNZD > 0 ? `${newOrdersPct.toFixed(2)}% of FUM` : "No orders entered",
              color: newOrdersNZD > 0 ? "var(--altura-gold)" : "var(--altura-text-muted)",
            },
            {
              label: "Forecast Net Cash",
              value: formatNZD(cashNZD + forecastNetNZD, true),
              sub: `${((cashNZD + forecastNetNZD) / totalAUM * 100).toFixed(2)}% of FUM after all flows`,
              color: (cashNZD + forecastNetNZD) >= cashNZD ? "var(--status-positive)" : "var(--status-negative)",
            },
          ].map((m) => (
            <div key={m.label} className="px-5 py-4">
              <div className="text-xs font-medium uppercase tracking-wider mb-1.5" style={{ color: "var(--altura-text-muted)" }}>
                {m.label}
              </div>
              <div className="text-base font-semibold tabular-nums" style={{ color: m.color }}>
                {m.value}
              </div>
              <div className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>
                {m.sub}
              </div>
            </div>
          ))}
        </div>

        {/* Cash flow forecast by settlement date */}
        {cashFlowsByDate.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: `1px solid var(--altura-border)` }}>
                  {["Settlement Date", "Type", "Description", "Ccy", "Amount", "NZD Amount", "Status"].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-2.5 text-left text-xs font-medium uppercase tracking-wider"
                      style={{ color: "var(--altura-text-muted)", backgroundColor: "var(--altura-navy-elevated)" }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {cashFlowsByDate.map(([date, flows]: [string, CashFlowForecast[]]) =>
                  flows.map((cf: CashFlowForecast, i: number) => {
                    const isInflow = cf.amount_nzd >= 0;
                    const amtColor = CASH_FLOW_TYPE_COLOR[cf.type as CashFlowType] ??
                      (isInflow ? "var(--status-positive)" : "var(--status-negative)");
                    const isDateFirst = i === 0;
                    return (
                      <tr
                        key={cf.id}
                        style={{
                          borderBottom: `1px solid var(--altura-border)`,
                          backgroundColor: isDateFirst && i === 0 ? undefined : undefined,
                        }}
                      >
                        <td className="px-4 py-2.5 text-xs tabular-nums" style={{ color: isDateFirst ? "var(--altura-text-primary)" : "transparent" }}>
                          {isDateFirst ? formatDate(date) : ""}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className="rounded-full px-2 py-0.5 text-xs font-medium"
                            style={{
                              backgroundColor: `${amtColor}18`,
                              color: amtColor,
                            }}
                          >
                            {CASH_FLOW_LABELS[cf.type as CashFlowType] ?? cf.type}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-xs" style={{ color: "var(--altura-text-secondary)", maxWidth: 220 }}>
                          <span className="truncate block">{cf.security_name ?? cf.notes ?? "—"}</span>
                          {cf.maturity_date && (
                            <span className="text-xs mt-0.5 block" style={{ color: "var(--altura-text-muted)" }}>
                              Matures {formatDate(cf.maturity_date)}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-xs font-mono" style={{ color: "var(--altura-text-muted)" }}>
                          {cf.currency}
                        </td>
                        <td className="px-4 py-2.5 tabular-nums text-xs" style={{ color: amtColor }}>
                          {cf.amount_local >= 0 ? "+" : ""}
                          {Math.abs(cf.amount_local).toLocaleString("en-NZ", { maximumFractionDigits: 0 })}
                        </td>
                        <td className="px-4 py-2.5 tabular-nums text-xs font-medium" style={{ color: amtColor }}>
                          {cf.amount_nzd >= 0 ? "+" : ""}
                          {formatNZD(cf.amount_nzd)}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className="rounded-full px-2 py-0.5 text-xs font-medium capitalize"
                            style={{
                              backgroundColor: cf.status === "confirmed"
                                ? "rgba(34,197,94,0.1)"
                                : "rgba(148,163,184,0.1)",
                              color: cf.status === "confirmed"
                                ? "var(--status-positive)"
                                : "var(--altura-text-muted)",
                            }}
                          >
                            {cf.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// =============================================================================
// Tab: Funds Summary (unchanged)
// =============================================================================

function FundsSummaryTab({ fundId }: { fundId: string }) {
  const fund = MOCK_FUNDS.find((f) => f.id === fundId)!;
  const projections = MOCK_CASH_PROJECTIONS[fundId] ?? [];
  const pendingSettlements = MOCK_SETTLEMENTS.filter(
    (s) => s.fundId === fundId && (s.status === "pending" || s.status === "overdue"),
  );

  return (
    <div className="space-y-6">
      {/* Key Metrics */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "AUM", value: formatNZD(fund.aum, true), sub: "Assets Under Management" },
          { label: "NAV per Unit", value: `$${fund.nav.toFixed(4)}`, sub: `As at ${formatDate(fund.navDate)}` },
          { label: "Cash Balance", value: formatNZD(fund.cashBalance, true), sub: `${((fund.cashBalance / fund.aum) * 100).toFixed(1)}% of AUM` },
        ].map((m) => (
          <div key={m.label} className="altura-card p-4">
            <div className="text-xs font-medium uppercase tracking-wider mb-2" style={{ color: "var(--altura-text-muted)" }}>
              {m.label}
            </div>
            <div className="text-xl font-semibold" style={{ color: "var(--altura-text-primary)" }}>
              {m.value}
            </div>
            <div className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>
              {m.sub}
            </div>
            <div className="gold-accent-line mt-3" />
          </div>
        ))}
      </div>

      {/* 5-Day Cash Projection */}
      <div className="altura-card">
        <div className="px-5 py-4 border-b" style={{ borderColor: "var(--altura-border)" }}>
          <h3 className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>
            5-Day Cash Projection
          </h3>
          <p className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>
            Forward cash flow forecast including T+2 settlements
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: `1px solid var(--altura-border)` }}>
                {["Date", "Opening Cash", "Inflows", "Outflows", "Settlements", "Projected Balance"].map((h) => (
                  <th key={h} className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider" style={{ color: "var(--altura-text-muted)" }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {projections.map((row, i) => (
                <tr key={row.date} style={{ borderBottom: i < projections.length - 1 ? `1px solid var(--altura-border)` : undefined }}>
                  <td className="px-5 py-3" style={{ color: "var(--altura-text-primary)" }}>{formatDate(row.date)}</td>
                  <td className="px-5 py-3" style={{ color: "var(--altura-text-secondary)" }}>{formatNZD(row.openingCash)}</td>
                  <td className="px-5 py-3" style={{ color: "var(--status-positive)" }}>+{formatNZD(row.inflows)}</td>
                  <td className="px-5 py-3" style={{ color: "var(--status-negative)" }}>-{formatNZD(Math.abs(row.outflows))}</td>
                  <td className="px-5 py-3" style={{ color: row.settlements < 0 ? "var(--status-negative)" : "var(--status-positive)" }}>
                    {row.settlements < 0 ? "-" : "+"}{formatNZD(Math.abs(row.settlements))}
                  </td>
                  <td className="px-5 py-3 font-medium" style={{ color: "var(--altura-gold)" }}>{formatNZD(row.projectedBalance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pending Settlements */}
      <div className="altura-card">
        <div className="px-5 py-4 border-b" style={{ borderColor: "var(--altura-border)" }}>
          <h3 className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>
            Pending Settlements
            {pendingSettlements.length > 0 && (
              <span className="ml-2 rounded-full px-2 py-0.5 text-xs" style={{ backgroundColor: "rgba(245,158,11,0.15)", color: "var(--status-warning)" }}>
                {pendingSettlements.length}
              </span>
            )}
          </h3>
        </div>
        {pendingSettlements.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm" style={{ color: "var(--altura-text-muted)" }}>
            No pending settlements
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: `1px solid var(--altura-border)` }}>
                  {["Trade ID", "Security", "Settlement Date", "Amount", "Counterparty", "Status"].map((h) => (
                    <th key={h} className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider" style={{ color: "var(--altura-text-muted)" }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pendingSettlements.map((s, i) => (
                  <tr
                    key={s.id}
                    style={{
                      borderBottom: i < pendingSettlements.length - 1 ? `1px solid var(--altura-border)` : undefined,
                      backgroundColor: s.status === "overdue" ? "rgba(239,68,68,0.04)" : undefined,
                    }}
                  >
                    <td className="px-5 py-3 font-mono text-xs" style={{ color: "var(--altura-text-muted)" }}>{s.tradeId}</td>
                    <td className="px-5 py-3 font-medium" style={{ color: "var(--altura-text-primary)" }}>{s.security}</td>
                    <td className="px-5 py-3" style={{ color: s.status === "overdue" ? "var(--status-negative)" : "var(--altura-text-secondary)" }}>
                      {formatDate(s.settlementDate)}
                    </td>
                    <td className="px-5 py-3" style={{ color: "var(--altura-text-secondary)" }}>{formatNZD(s.amount)}</td>
                    <td className="px-5 py-3" style={{ color: "var(--altura-text-secondary)" }}>{s.counterparty}</td>
                    <td className="px-5 py-3">
                      <span
                        className="rounded-full px-2 py-0.5 text-xs font-medium capitalize"
                        style={{
                          backgroundColor: s.status === "overdue" ? "rgba(239,68,68,0.15)" : "rgba(245,158,11,0.1)",
                          color: s.status === "overdue" ? "var(--status-negative)" : "var(--status-warning)",
                        }}
                      >
                        {s.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// =============================================================================
// Tab: Orders (unchanged structure, type-safe)
// =============================================================================

interface OrderFormState {
  fundId: string;
  security: string;
  side: OrderSide;
  quantity: string;
  limitPrice: string;
  broker: string;
  notes: string;
}

const BLANK_FORM = (fundId: string): OrderFormState => ({
  fundId,
  security: "",
  side: ORDER_SIDE.BUY,
  quantity: "",
  limitPrice: "",
  broker: "",
  notes: "",
});

const NZX_SECURITIES = [
  "FPH.NZ", "ANZ.NZ", "MEL.NZ", "AIA.NZ", "SPK.NZ",
  "MFT.NZ", "MCY.NZ", "IFT.NZ", "WBC.NZ", "CEN.NZ",
];

const BROKERS = ["Forsyth Barr", "Craigs Investment Partners", "Jarden", "Macquarie NZ"];

function OrderModal({
  fundId,
  onClose,
  onSubmit,
}: {
  fundId: string;
  onClose: () => void;
  onSubmit: (f: OrderFormState) => void;
}) {
  const [form, setForm] = useState<OrderFormState>(BLANK_FORM(fundId));
  const set = (k: keyof OrderFormState, v: string) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(10,22,40,0.85)" }}
    >
      <div
        className="w-full max-w-lg rounded-xl border p-6"
        style={{ backgroundColor: "var(--altura-navy-elevated)", borderColor: "var(--altura-border)" }}
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold" style={{ color: "var(--altura-text-primary)" }}>
            New Order
          </h2>
          <button onClick={onClose} style={{ color: "var(--altura-text-muted)" }}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: "var(--altura-text-secondary)" }}>Fund</label>
            <select
              className="w-full rounded-md border px-3 py-2 text-sm"
              style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }}
              value={form.fundId}
              onChange={(e) => set("fundId", e.target.value)}
            >
              {MOCK_FUNDS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: "var(--altura-text-secondary)" }}>Security</label>
            <select
              className="w-full rounded-md border px-3 py-2 text-sm"
              style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }}
              value={form.security}
              onChange={(e) => set("security", e.target.value)}
            >
              <option value="">Select security…</option>
              {NZX_SECURITIES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: "var(--altura-text-secondary)" }}>Side</label>
              <div className="flex rounded-md overflow-hidden border" style={{ borderColor: "var(--altura-border)" }}>
                {([ORDER_SIDE.BUY, ORDER_SIDE.SELL] as OrderSide[]).map((side) => (
                  <button
                    key={side}
                    onClick={() => set("side", side)}
                    className="flex-1 py-2 text-sm font-medium capitalize transition-colors"
                    style={{
                      backgroundColor: form.side === side
                        ? side === ORDER_SIDE.BUY ? "rgba(34,197,94,0.2)" : "rgba(239,68,68,0.2)"
                        : "var(--altura-navy-surface)",
                      color: form.side === side
                        ? side === ORDER_SIDE.BUY ? "var(--status-positive)" : "var(--status-negative)"
                        : "var(--altura-text-muted)",
                    }}
                  >
                    {side}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: "var(--altura-text-secondary)" }}>Quantity</label>
              <input
                type="number"
                placeholder="0"
                className="w-full rounded-md border px-3 py-2 text-sm"
                style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }}
                value={form.quantity}
                onChange={(e) => set("quantity", e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: "var(--altura-text-secondary)" }}>Limit Price (optional)</label>
              <input
                type="number"
                placeholder="Market"
                className="w-full rounded-md border px-3 py-2 text-sm"
                style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }}
                value={form.limitPrice}
                onChange={(e) => set("limitPrice", e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: "var(--altura-text-secondary)" }}>Broker</label>
              <select
                className="w-full rounded-md border px-3 py-2 text-sm"
                style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }}
                value={form.broker}
                onChange={(e) => set("broker", e.target.value)}
              >
                <option value="">Select broker…</option>
                {BROKERS.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: "var(--altura-text-secondary)" }}>Notes</label>
            <textarea
              rows={2}
              className="w-full rounded-md border px-3 py-2 text-sm resize-none"
              style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }}
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
            />
          </div>
        </div>

        <div className="flex gap-3 mt-6">
          <button
            onClick={onClose}
            className="flex-1 rounded-md border py-2 text-sm"
            style={{ borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)", backgroundColor: "transparent" }}
          >
            Cancel
          </button>
          <button
            onClick={() => { onSubmit(form); onClose(); }}
            className="flex-1 rounded-md py-2 text-sm font-medium"
            style={{ backgroundColor: "var(--altura-gold)", color: "var(--altura-navy)" }}
          >
            Submit Order
          </button>
        </div>
      </div>
    </div>
  );
}

function OrdersTab({ fundId }: { fundId: string }) {
  const [showModal, setShowModal] = useState(false);
  const [orders, setOrders] = useState<Order[]>(MOCK_ORDERS.filter((o) => o.fundId === fundId));

  const handleSubmit = (form: OrderFormState) => {
    const newOrder: Order = {
      id: `ORD-${String(Date.now()).slice(-4)}`,
      date: new Date().toISOString().slice(0, 10),
      fundId: form.fundId,
      security: form.security,
      side: form.side,
      quantity: parseInt(form.quantity) || 0,
      limitPrice: form.limitPrice ? parseFloat(form.limitPrice) : null,
      status: ORDER_STATUS.DRAFT,
      broker: form.broker,
      filledQty: 0,
      notes: form.notes || undefined,
    };
    setOrders((prev) => [newOrder, ...prev]);
  };

  return (
    <>
      {showModal && (
        <OrderModal fundId={fundId} onClose={() => setShowModal(false)} onSubmit={handleSubmit} />
      )}
      <div className="altura-card">
        <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: "var(--altura-border)" }}>
          <div>
            <h3 className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>Order Blotter</h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>{orders.length} orders</p>
          </div>
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium"
            style={{ backgroundColor: "var(--altura-gold)", color: "var(--altura-navy)" }}
          >
            <Plus className="h-4 w-4" />
            New Order
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: `1px solid var(--altura-border)` }}>
                {["Date", "Security", "Side", "Quantity", "Limit Price", "Filled", "Broker", "Status"].map((h) => (
                  <th key={h} className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider" style={{ color: "var(--altura-text-muted)" }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-sm" style={{ color: "var(--altura-text-muted)" }}>
                    No orders for this fund
                  </td>
                </tr>
              ) : (
                orders.map((o, i) => (
                  <tr key={o.id} style={{ borderBottom: i < orders.length - 1 ? `1px solid var(--altura-border)` : undefined }}>
                    <td className="px-5 py-3 text-xs" style={{ color: "var(--altura-text-muted)" }}>{formatDate(o.date)}</td>
                    <td className="px-5 py-3 font-mono font-medium" style={{ color: "var(--altura-text-primary)" }}>{o.security}</td>
                    <td className="px-5 py-3">
                      <span
                        className="rounded-full px-2 py-0.5 text-xs font-semibold uppercase"
                        style={{
                          backgroundColor: o.side === ORDER_SIDE.BUY ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)",
                          color: o.side === ORDER_SIDE.BUY ? "var(--status-positive)" : "var(--status-negative)",
                        }}
                      >
                        {o.side}
                      </span>
                    </td>
                    <td className="px-5 py-3" style={{ color: "var(--altura-text-secondary)" }}>{o.quantity.toLocaleString()}</td>
                    <td className="px-5 py-3" style={{ color: "var(--altura-text-secondary)" }}>
                      {o.limitPrice ? `$${o.limitPrice.toFixed(2)}` : <span style={{ color: "var(--altura-text-muted)" }}>Market</span>}
                    </td>
                    <td className="px-5 py-3" style={{ color: "var(--altura-text-secondary)" }}>
                      {o.filledQty > 0 ? (
                        <span>
                          {o.filledQty.toLocaleString()}
                          <span className="ml-1 text-xs" style={{ color: "var(--altura-text-muted)" }}>
                            ({Math.round((o.filledQty / o.quantity) * 100)}%)
                          </span>
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-5 py-3 text-xs" style={{ color: "var(--altura-text-secondary)" }}>{o.broker || "—"}</td>
                    <td className="px-5 py-3"><StatusBadge status={o.status} /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

// =============================================================================
// Page
// =============================================================================

const TABS = [
  { id: "trading",  label: "Holdings & Trading" },
  { id: "summary",  label: "Fund Summary" },
  { id: "orders",   label: "Orders" },
];

export default function BuysidePage() {
  const [selectedFundId, setSelectedFundId] = useState(MOCK_FUNDS[0].id);
  const [activeTab, setActiveTab] = useState("trading");
  const [showFundDropdown, setShowFundDropdown] = useState(false);

  const selectedFund = MOCK_FUNDS.find((f) => f.id === selectedFundId)!;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight" style={{ color: "var(--altura-text-primary)" }}>
            Buyside
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--altura-text-secondary)" }}>
            Portfolio management and order execution
          </p>
        </div>

        {/* Fund selector */}
        <div className="relative">
          <button
            onClick={() => setShowFundDropdown((v) => !v)}
            className="flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium"
            style={{
              backgroundColor: "var(--altura-navy-surface)",
              borderColor: "var(--altura-border)",
              color: "var(--altura-text-primary)",
            }}
          >
            <span className="text-xs font-mono" style={{ color: "var(--altura-gold)" }}>
              {selectedFund.ticker}
            </span>
            {selectedFund.name}
            <ChevronDown className="h-4 w-4 ml-1" style={{ color: "var(--altura-text-muted)" }} />
          </button>

          {showFundDropdown && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setShowFundDropdown(false)} />
              <div
                className="absolute right-0 top-full mt-1 z-20 rounded-lg border py-1 min-w-[220px]"
                style={{ backgroundColor: "var(--altura-navy-elevated)", borderColor: "var(--altura-border)" }}
              >
                {MOCK_FUNDS.map((f) => (
                  <button
                    key={f.id}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left hover:bg-white/5 transition-colors"
                    style={{ color: f.id === selectedFundId ? "var(--altura-gold)" : "var(--altura-text-secondary)" }}
                    onClick={() => { setSelectedFundId(f.id); setShowFundDropdown(false); }}
                  >
                    <span className="font-mono text-xs w-8">{f.ticker}</span>
                    <span>{f.name}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Tabs */}
      <Tabs tabs={TABS} activeTab={activeTab} onChange={setActiveTab} />

      {/* Tab content */}
      <div>
        {activeTab === "trading"  && <PMViewTab      key={selectedFundId} fundId={selectedFundId} />}
        {activeTab === "summary"  && <FundsSummaryTab key={selectedFundId} fundId={selectedFundId} />}
        {activeTab === "orders"   && <OrdersTab       key={selectedFundId} fundId={selectedFundId} />}
      </div>
    </div>
  );
}
