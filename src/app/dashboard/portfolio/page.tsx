"use client";

import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import {
  ChevronDown, ChevronRight, RefreshCw, Send, CheckSquare, Square,
  AlertTriangle, CheckCircle2, Search, Plus, X,
} from "lucide-react";
import { FundSelector } from "@/components/dashboard/FundSelector";
import { DataTable, fmtCurrency, fmtNumber, PnlCell } from "@/components/data-table/DataTable";
import { usePortfolio } from "@/hooks/usePortfolio";
import { useFundSummary } from "@/hooks/useFundSummary";
import { useFundStore } from "@/stores/fundStore";
import {
  COMPLIANCE_ENGINE_RULES,
  INVESTABLE_UNIVERSES,
  FUND_AUM,
  checkInvestableUniverse,
  evaluateOrderCompliance,
  getUniversesByFund,
} from "@/lib/oms-mock-data";
import { SECURITIES, ALL_HOLDINGS } from "@/lib/mock-data";
import type { ColumnDef } from "@tanstack/react-table";
import type { Holding, Security } from "@/lib/mock-data";

// ─── Trade row state ──────────────────────────────────────────────────────────

interface TradeRow {
  holding: Holding;
  tradeShares: number;   // positive = buy, negative = sell
  targetWeight: number;  // desired % of fund
  selected: boolean;
  isNew?: boolean;       // true for positions not currently held
}

// ─── Price / FX helpers ───────────────────────────────────────────────────────

const AUD_NZD = 1.0941;
const USD_NZD = 1.6260;

function fxRateForCurrency(currency: string): number {
  if (currency === "AUD") return AUD_NZD;
  if (currency === "USD") return USD_NZD;
  return 1.0;
}

function getSecurityRefPrice(secId: string): { price: number; close: number } {
  const h = ALL_HOLDINGS.find((x) => x.security_id === secId);
  if (h) return { price: h.last_price, close: h.last_close };
  // Fallback prices for securities with no holdings anywhere
  const fallbacks: Record<string, number> = {
    "s-bhp": 44.20, "s-msft": 421.50, "s-anzb": 100.50,
    "s-wcdb": 99.80, "s-nzdfwd": 0.048, "s-vixc": 4.80,
    "s-audcash": 1.0, "s-usdcash": 1.0, "s-fbu": 3.20, "s-pct": 1.18,
  };
  const p = fallbacks[secId] ?? 1.0;
  return { price: p, close: p };
}

function makeNewHolding(security: Security, fundId: string): Holding {
  const { price, close } = getSecurityRefPrice(security.id);
  const fx = fxRateForCurrency(security.currency);
  return {
    id: `new-${security.id}`,
    fund_id: fundId,
    security_id: security.id,
    security,
    quantity: 0,
    avg_cost_local: price,
    avg_cost_nzd: price * fx,
    last_price: price,
    last_close: close,
    prior_close: close,
    market_value_local: 0,
    market_value_nzd: 0,
    weight_pct: 0,
    fx_rate: fx,
    pnl_local: 0,
    pnl_pct: 0,
    daily_pnl_local: 0,
    daily_pnl_pct: 0,
    as_of_date: "2026-03-31",
  };
}

// ─── Holdings view columns (read-only) ───────────────────────────────────────

const holdingColumns: ColumnDef<Holding>[] = [
  {
    id: "name",
    header: "Security",
    accessorFn: (r) => r.security.name,
    cell: ({ row }) => (
      <div>
        <div className="font-medium" style={{ color: "var(--altura-text-primary)" }}>
          {row.original.security.name}
        </div>
        <div className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>
          {row.original.security.exchange}
        </div>
      </div>
    ),
  },
  {
    id: "ticker",
    header: "Ticker",
    accessorFn: (r) => r.security.ticker,
    cell: ({ row }) => (
      <span className="font-mono text-xs font-medium rounded px-1.5 py-0.5"
        style={{ backgroundColor: "rgba(197,165,114,0.1)", color: "var(--altura-gold)" }}>
        {row.original.security.ticker}
      </span>
    ),
  },
  {
    id: "currency",
    header: "CCY",
    accessorFn: (r) => r.security.currency,
    cell: ({ row }) => (
      <span className="text-xs" style={{ color: "var(--altura-text-muted)" }}>
        {row.original.security.currency}
      </span>
    ),
  },
  {
    id: "last_price",
    header: "Live Price",
    accessorFn: (r) => r.last_price,
    cell: ({ row }) => {
      const h = row.original;
      const intraday = h.last_close > 0
        ? ((h.last_price - h.last_close) / h.last_close) * 100
        : 0;
      return (
        <div>
          <span className="tabular-nums">
            {h.security.currency === "NZD" ? `$${fmtNumber(h.last_price)}` : `${h.security.currency} ${fmtNumber(h.last_price)}`}
          </span>
          <div className="text-xs tabular-nums mt-0.5"
            style={{ color: intraday >= 0 ? "var(--status-positive)" : "var(--status-negative)" }}>
            {intraday >= 0 ? "+" : ""}{intraday.toFixed(2)}% today
          </div>
        </div>
      );
    },
  },
  {
    id: "quantity",
    header: "Quantity",
    accessorFn: (r) => r.quantity,
    cell: ({ row }) => (
      <span className="tabular-nums">{row.original.quantity.toLocaleString("en-NZ")}</span>
    ),
  },
  {
    id: "weight",
    header: "% Fund",
    accessorFn: (r) => r.weight_pct,
    cell: ({ row }) => (
      <div className="flex items-center gap-2">
        <span className="tabular-nums text-xs w-12 text-right">{row.original.weight_pct.toFixed(2)}%</span>
        <div className="h-1.5 rounded-full overflow-hidden flex-1 max-w-[60px]"
          style={{ backgroundColor: "var(--altura-navy-elevated)" }}>
          <div className="h-full rounded-full"
            style={{ width: `${Math.min(row.original.weight_pct * 3, 100)}%`, backgroundColor: "var(--altura-gold)", opacity: 0.7 }} />
        </div>
      </div>
    ),
  },
  {
    id: "value_nzd",
    header: "Value (NZD)",
    accessorFn: (r) => r.market_value_nzd,
    cell: ({ row }) => (
      <span className="tabular-nums font-medium">{fmtCurrency(row.original.market_value_nzd)}</span>
    ),
  },
  {
    id: "daily_pnl",
    header: "Intraday P&L",
    accessorFn: (r) => r.daily_pnl_pct,
    cell: ({ row }) => (
      <div>
        <PnlCell value={row.original.daily_pnl_pct} />
        <div className="text-xs mt-0.5 tabular-nums" style={{ color: "var(--altura-text-muted)" }}>
          vs close:{" "}
          <span style={{ color: row.original.daily_pnl_pct >= 0 ? "var(--status-positive)" : "var(--status-negative)" }}>
            {row.original.daily_pnl_pct >= 0 ? "+" : ""}{row.original.daily_pnl_pct.toFixed(2)}%
          </span>
        </div>
      </div>
    ),
  },
  {
    id: "total_pnl",
    header: "Cost P&L",
    accessorFn: (r) => r.pnl_pct,
    cell: ({ row }) => <PnlCell value={row.original.pnl_pct} />,
  },
];

const assetTypeColors: Record<string, string> = {
  Stocks: "#C5A572",
  "Fixed Income": "#3B82F6",
  Hedges: "#8B5CF6",
  Cash: "#22C55E",
};

// ─── Editable number input ────────────────────────────────────────────────────

function EditableNumber({
  value,
  onChange,
  step = 1,
  decimals = 0,
  style,
}: {
  value: number;
  onChange: (v: number) => void;
  step?: number;
  decimals?: number;
  style?: React.CSSProperties;
}) {
  return (
    <input
      type="number"
      step={step}
      className="w-full rounded border px-2 py-1 text-xs tabular-nums text-right"
      style={{
        backgroundColor: "var(--altura-navy-surface)",
        borderColor: value !== 0 ? "var(--altura-gold-muted)" : "var(--altura-border)",
        color: value > 0 ? "var(--status-positive)" : value < 0 ? "var(--status-negative)" : "var(--altura-text-secondary)",
        ...style,
      }}
      value={decimals === 0 ? Math.round(value) : parseFloat(value.toFixed(decimals))}
      onChange={(e) => {
        const raw = parseFloat(e.target.value);
        onChange(isNaN(raw) ? 0 : decimals === 0 ? Math.round(raw) : raw);
      }}
    />
  );
}

// ─── New position search ──────────────────────────────────────────────────────

function NewPositionSearch({
  fundId,
  existingSecurityIds,
  onAdd,
}: {
  fundId: string;
  existingSecurityIds: Set<string>;
  onAdd: (security: Security) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Get approved universe for this fund
  const whitelistIds = useMemo(() => {
    const universes = getUniversesByFund(fundId);
    const whitelist = universes.find((u) => u.mode === "whitelist");
    return whitelist ? new Set(whitelist.security_ids) : null;
  }, [fundId]);

  // Filter: in universe, not already in portfolio/added
  const available = useMemo(() => {
    return SECURITIES.filter((s) => {
      if (existingSecurityIds.has(s.id)) return false;
      if (whitelistIds && !whitelistIds.has(s.id)) return false;
      return true;
    });
  }, [existingSecurityIds, whitelistIds]);

  const filtered = useMemo(() => {
    if (!query.trim()) return available;
    const q = query.toLowerCase();
    return available.filter(
      (s) => s.ticker.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)
    );
  }, [available, query]);

  return (
    <div ref={ref} className="relative">
      <div className="flex items-center gap-2 rounded-lg border px-3 py-2 transition-colors"
        style={{
          backgroundColor: "var(--altura-navy-surface)",
          borderColor: open ? "var(--altura-gold-muted)" : "var(--altura-border)",
        }}>
        <Search className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "var(--altura-text-muted)" }} />
        <input
          className="flex-1 bg-transparent text-xs outline-none"
          style={{ color: "var(--altura-text-primary)" }}
          placeholder={`Search ${available.length} approved securities to add…`}
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
        />
        {query && (
          <button onClick={() => { setQuery(""); setOpen(false); }}>
            <X className="h-3.5 w-3.5" style={{ color: "var(--altura-text-muted)" }} />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute left-0 top-full z-50 mt-1 w-full rounded-lg border shadow-xl overflow-hidden"
          style={{ backgroundColor: "var(--altura-navy-elevated)", borderColor: "var(--altura-border)" }}>
          {filtered.length === 0 ? (
            <div className="px-4 py-3 text-xs" style={{ color: "var(--altura-text-muted)" }}>
              {query ? "No matching securities in approved universe" : "All approved securities already in portfolio"}
            </div>
          ) : (
            <div className="max-h-56 overflow-y-auto divide-y" style={{ borderColor: "var(--altura-border)" }}>
              {filtered.slice(0, 12).map((s) => {
                const { price } = getSecurityRefPrice(s.id);
                const fx = fxRateForCurrency(s.currency);
                return (
                  <button key={s.id}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors text-xs"
                    style={{ color: "var(--altura-text-secondary)" }}
                    onMouseEnter={(e) => ((e.currentTarget as HTMLButtonElement).style.backgroundColor = "rgba(197,165,114,0.06)")}
                    onMouseLeave={(e) => ((e.currentTarget as HTMLButtonElement).style.backgroundColor = "transparent")}
                    onClick={() => {
                      onAdd(s);
                      setQuery("");
                      setOpen(false);
                    }}>
                    <span className="font-mono font-medium rounded px-1.5 py-0.5"
                      style={{ backgroundColor: "rgba(197,165,114,0.1)", color: "var(--altura-gold)" }}>
                      {s.ticker}
                    </span>
                    <span className="flex-1 truncate" style={{ color: "var(--altura-text-primary)" }}>{s.name}</span>
                    <span style={{ color: "var(--altura-text-muted)" }}>{s.exchange}</span>
                    <span className="tabular-nums ml-2" style={{ color: "var(--altura-text-secondary)" }}>
                      {s.currency !== "NZD" ? `${s.currency} ` : "$"}{fmtNumber(price)}
                    </span>
                    <div className="flex items-center gap-1 rounded px-2 py-0.5 ml-1"
                      style={{ backgroundColor: "rgba(34,197,94,0.08)", color: "var(--status-positive)" }}>
                      <Plus className="h-3 w-3" />
                      <span>Add</span>
                    </div>
                  </button>
                );
              })}
              {filtered.length > 12 && (
                <div className="px-4 py-2 text-xs text-center" style={{ color: "var(--altura-text-muted)" }}>
                  {filtered.length - 12} more — type to narrow
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Trade view ────────────────────────────────────────────────────────────────

function TradeView({
  rows,
  newRows,
  fundAum,
  fundId,
  onRowChange,
  onNewRowChange,
  onRemoveNew,
  onSelectAll,
  allSelected,
  onRebalance,
  onPushTrades,
  onAddNewPosition,
  existingSecurityIds,
}: {
  rows: TradeRow[];
  newRows: TradeRow[];
  fundAum: number;
  fundId: string;
  onRowChange: (secId: string, patch: Partial<Omit<TradeRow, "holding">>) => void;
  onNewRowChange: (secId: string, patch: Partial<Omit<TradeRow, "holding">>) => void;
  onRemoveNew: (secId: string) => void;
  onSelectAll: (v: boolean) => void;
  allSelected: boolean;
  onRebalance: () => void;
  onPushTrades: () => void;
  onAddNewPosition: (security: Security) => void;
  existingSecurityIds: Set<string>;
}) {
  const allRows = [...rows, ...newRows];
  const selected = allRows.filter((r) => r.selected && r.tradeShares !== 0);
  const buyVal = selected.filter((r) => r.tradeShares > 0).reduce((s, r) => s + Math.abs(r.tradeShares) * r.holding.last_price * r.holding.fx_rate, 0);
  const sellVal = selected.filter((r) => r.tradeShares < 0).reduce((s, r) => s + Math.abs(r.tradeShares) * r.holding.last_price * r.holding.fx_rate, 0);

  function renderRow(row: TradeRow, i: number, totalLen: number, isNew: boolean) {
    const h = row.holding;
    const tradeValueNZD = Math.abs(row.tradeShares) * h.last_price * h.fx_rate;
    const tradePctFUM = fundAum > 0 ? (tradeValueNZD / fundAum) * 100 * Math.sign(row.tradeShares) : 0;
    const targetDiff = row.targetWeight - h.weight_pct;
    const change = isNew ? onNewRowChange : onRowChange;

    return (
      <tr key={h.id}
        style={{
          borderBottom: i < totalLen - 1 ? `1px solid var(--altura-border)` : undefined,
          backgroundColor: isNew
            ? "rgba(34,197,94,0.03)"
            : row.selected ? "rgba(197,165,114,0.03)" : undefined,
        }}>
        <td className="px-3 py-2">
          <button onClick={() => change(h.security_id, { selected: !row.selected })}>
            {row.selected
              ? <CheckSquare className="h-3.5 w-3.5" style={{ color: "var(--altura-gold)" }} />
              : <Square className="h-3.5 w-3.5" style={{ color: "var(--altura-text-muted)" }} />}
          </button>
        </td>
        <td className="px-3 py-2">
          <div className="flex items-center gap-2">
            <div>
              <div className="text-xs font-medium" style={{ color: "var(--altura-text-primary)" }}>{h.security.name}</div>
              <div className="text-xs" style={{ color: "var(--altura-text-muted)" }}>{h.security.exchange}</div>
            </div>
            {isNew && (
              <span className="rounded-full px-1.5 py-0.5 text-xs font-medium"
                style={{ backgroundColor: "rgba(34,197,94,0.12)", color: "var(--status-positive)" }}>
                NEW
              </span>
            )}
          </div>
        </td>
        <td className="px-3 py-2">
          <span className="font-mono text-xs rounded px-1.5 py-0.5"
            style={{ backgroundColor: "rgba(197,165,114,0.1)", color: "var(--altura-gold)" }}>
            {h.security.ticker}
          </span>
        </td>
        <td className="px-3 py-2 text-xs tabular-nums" style={{ color: "var(--altura-text-secondary)" }}>
          {h.security.currency !== "NZD" ? `${h.security.currency} ` : "$"}{fmtNumber(h.last_price)}
        </td>
        <td className="px-3 py-2 text-xs tabular-nums" style={{ color: "var(--altura-text-muted)" }}>
          {isNew ? <span style={{ color: "var(--altura-text-muted)" }}>—</span> : h.quantity.toLocaleString()}
        </td>
        <td className="px-3 py-2 text-xs tabular-nums" style={{ color: "var(--altura-text-secondary)" }}>
          {isNew ? "0.00%" : `${h.weight_pct.toFixed(2)}%`}
        </td>
        <td className="px-3 py-2 w-28">
          {!isNew && (
            <EditableNumber
              value={row.targetWeight}
              onChange={(v) => {
                const suggested = Math.round(((v - h.weight_pct) / 100 * fundAum) / h.last_price / h.fx_rate);
                change(h.security_id, { targetWeight: v, tradeShares: suggested, selected: suggested !== 0 });
              }}
              step={0.1}
              decimals={2}
              style={{ color: targetDiff > 0.5 ? "var(--status-positive)" : targetDiff < -0.5 ? "var(--status-negative)" : undefined }}
            />
          )}
          {isNew && (
            <EditableNumber
              value={row.targetWeight}
              onChange={(v) => {
                const suggested = Math.round((v / 100 * fundAum) / h.last_price / h.fx_rate);
                change(h.security_id, { targetWeight: v, tradeShares: suggested, selected: suggested > 0 });
              }}
              step={0.1}
              decimals={2}
              style={{ color: row.targetWeight > 0 ? "var(--status-positive)" : undefined }}
            />
          )}
        </td>
        <td className="px-3 py-2 w-28">
          <EditableNumber
            value={row.tradeShares}
            onChange={(v) => {
              if (isNew) {
                change(h.security_id, { tradeShares: Math.max(0, v), selected: v > 0 });
              } else {
                change(h.security_id, { tradeShares: v, selected: v !== 0 });
              }
            }}
            step={1}
            decimals={0}
          />
        </td>
        <td className="px-3 py-2 w-24 text-xs tabular-nums text-right"
          style={{ color: tradePctFUM > 0 ? "var(--status-positive)" : tradePctFUM < 0 ? "var(--status-negative)" : "var(--altura-text-muted)" }}>
          {tradePctFUM !== 0 ? `${tradePctFUM > 0 ? "+" : ""}${tradePctFUM.toFixed(2)}%` : "—"}
        </td>
        <td className="px-3 py-2 text-xs tabular-nums font-medium text-right"
          style={{ color: row.tradeShares > 0 ? "var(--status-positive)" : row.tradeShares < 0 ? "var(--status-negative)" : "var(--altura-text-muted)" }}>
          {row.tradeShares !== 0
            ? `${row.tradeShares > 0 ? "+" : "-"}${fmtCurrency(tradeValueNZD, true)}`
            : "—"}
        </td>
        {isNew && (
          <td className="px-2 py-2">
            <button onClick={() => onRemoveNew(h.security_id)}
              className="rounded p-1 transition-colors"
              style={{ color: "var(--altura-text-muted)" }}
              onMouseEnter={(e) => ((e.currentTarget as HTMLButtonElement).style.color = "var(--status-negative)")}
              onMouseLeave={(e) => ((e.currentTarget as HTMLButtonElement).style.color = "var(--altura-text-muted)")}
              title="Remove">
              <X className="h-3.5 w-3.5" />
            </button>
          </td>
        )}
        {!isNew && <td className="px-2 py-2 w-8" />}
      </tr>
    );
  }

  return (
    <div className="space-y-3">
      {/* Trade toolbar */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3 text-xs" style={{ color: "var(--altura-text-muted)" }}>
          {selected.length > 0 && (
            <>
              <span style={{ color: "var(--status-positive)" }}>Buys: {fmtCurrency(buyVal, true)}</span>
              <span style={{ color: "var(--status-negative)" }}>Sells: {fmtCurrency(sellVal, true)}</span>
              <span style={{ color: "var(--altura-text-secondary)" }}>Net: {fmtCurrency(buyVal - sellVal, true)}</span>
              <span>{selected.length} line{selected.length !== 1 ? "s" : ""} selected</span>
            </>
          )}
          {selected.length === 0 && <span>Set trade quantities, use Rebalance, or add a new position below</span>}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={onRebalance}
            className="flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium border"
            style={{ borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)", backgroundColor: "rgba(255,255,255,0.03)" }}>
            <RefreshCw className="h-3.5 w-3.5" />
            Rebalance
          </button>
          <button onClick={onPushTrades}
            disabled={selected.length === 0}
            className="flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors"
            style={{
              backgroundColor: selected.length > 0 ? "rgba(197,165,114,0.15)" : "rgba(255,255,255,0.03)",
              color: selected.length > 0 ? "var(--altura-gold)" : "var(--altura-text-muted)",
              border: `1px solid ${selected.length > 0 ? "var(--altura-gold-muted)" : "transparent"}`,
            }}>
            <Send className="h-3.5 w-3.5" />
            Push Trades ({selected.length})
          </button>
        </div>
      </div>

      {/* Trade table */}
      <div className="altura-card overflow-hidden">
        <div className="overflow-x-auto overflow-y-auto" style={{ maxHeight: "55vh" }}>
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: `1px solid var(--altura-border)` }}>
                <th className="px-3 py-3 w-8">
                  <button onClick={() => onSelectAll(!allSelected)}>
                    {allSelected
                      ? <CheckSquare className="h-4 w-4" style={{ color: "var(--altura-gold)" }} />
                      : <Square className="h-4 w-4" style={{ color: "var(--altura-text-muted)" }} />}
                  </button>
                </th>
                {["Security", "Ticker", "Last Price", "Quantity", "Cur. Weight %", "Target Weight %", "Trade Shares", "Trade % FUM", "Trade Value (NZD)", ""].map((h, i) => (
                  <th key={i} className="px-3 py-3 text-left text-xs font-medium uppercase tracking-wider"
                    style={{ color: "var(--altura-text-muted)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {/* Existing holdings */}
              {rows.map((row, i) => renderRow(row, i, rows.length, false))}

              {/* New positions section */}
              {newRows.length > 0 && (
                <>
                  <tr>
                    <td colSpan={11} className="px-3 py-2 text-xs font-medium uppercase tracking-wider"
                      style={{ backgroundColor: "rgba(34,197,94,0.04)", color: "var(--status-positive)", borderTop: `1px solid rgba(34,197,94,0.2)`, borderBottom: `1px solid rgba(34,197,94,0.2)` }}>
                      New Positions
                    </td>
                  </tr>
                  {newRows.map((row, i) => renderRow(row, i, newRows.length, true))}
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add new position search */}
      <div className="rounded-lg border p-4 space-y-2"
        style={{ borderColor: "var(--altura-gold-muted)", backgroundColor: "rgba(197,165,114,0.04)" }}>
        <div className="flex items-center gap-2">
          <Plus className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "var(--altura-gold)" }} />
          <p className="text-xs font-semibold" style={{ color: "var(--altura-gold)" }}>
            Add New Position — search approved universe
          </p>
        </div>
        <NewPositionSearch
          fundId={fundId}
          existingSecurityIds={existingSecurityIds}
          onAdd={onAddNewPosition}
        />
      </div>
    </div>
  );
}

// ─── Push Trades popup ────────────────────────────────────────────────────────

interface PushTradeItem {
  ticker: string;
  name: string;
  side: "buy" | "sell";
  shares: number;
  price: number;
  currency: string;
  valueNZD: number;
  securityId: string;
  fundId: string;
  complianceStatus: "clear" | "review" | "blocked";
  complianceRules: string[];
}

function PushTradesModal({
  items,
  fundAum,
  onClose,
  onConfirm,
}: {
  items: PushTradeItem[];
  fundAum: number;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const buys = items.filter((i) => i.side === "buy");
  const sells = items.filter((i) => i.side === "sell");
  const totalBuy = buys.reduce((s, i) => s + i.valueNZD, 0);
  const totalSell = sells.reduce((s, i) => s + i.valueNZD, 0);
  const hasBlocked = items.some((i) => i.complianceStatus === "blocked");
  const hasReview = items.some((i) => i.complianceStatus === "review");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ backgroundColor: "rgba(0,0,0,0.6)" }}
      onClick={onClose}>
      <div className="rounded-xl border w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden"
        style={{ backgroundColor: "var(--altura-navy-elevated)", borderColor: "var(--altura-border)" }}
        onClick={(e) => e.stopPropagation()}>

        {/* Header */}
        <div className="px-6 py-4 border-b flex items-center justify-between"
          style={{ borderColor: "var(--altura-border)" }}>
          <div>
            <h2 className="font-semibold" style={{ color: "var(--altura-text-primary)" }}>Confirm Order Submission</h2>
            <p className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>
              Orders will be submitted to the OMS compliance queue
            </p>
          </div>
          <button onClick={onClose} className="text-xl" style={{ color: "var(--altura-text-muted)" }}>×</button>
        </div>

        {/* Summary */}
        <div className="px-6 py-4 grid grid-cols-3 gap-4 border-b" style={{ borderColor: "var(--altura-border)" }}>
          <div className="altura-card p-3">
            <div className="text-xs" style={{ color: "var(--altura-text-muted)" }}>Total Buys</div>
            <div className="text-lg font-semibold tabular-nums mt-1" style={{ color: "var(--status-positive)" }}>
              +{fmtCurrency(totalBuy, true)}
            </div>
            <div className="text-xs" style={{ color: "var(--altura-text-muted)" }}>{buys.length} order{buys.length !== 1 ? "s" : ""}</div>
          </div>
          <div className="altura-card p-3">
            <div className="text-xs" style={{ color: "var(--altura-text-muted)" }}>Total Sells</div>
            <div className="text-lg font-semibold tabular-nums mt-1" style={{ color: "var(--status-negative)" }}>
              -{fmtCurrency(totalSell, true)}
            </div>
            <div className="text-xs" style={{ color: "var(--altura-text-muted)" }}>{sells.length} order{sells.length !== 1 ? "s" : ""}</div>
          </div>
          <div className="altura-card p-3">
            <div className="text-xs" style={{ color: "var(--altura-text-muted)" }}>Net</div>
            <div className="text-lg font-semibold tabular-nums mt-1"
              style={{ color: totalBuy - totalSell >= 0 ? "var(--status-positive)" : "var(--status-negative)" }}>
              {totalBuy - totalSell >= 0 ? "+" : ""}{fmtCurrency(totalBuy - totalSell, true)}
            </div>
            <div className="flex items-center gap-1 text-xs mt-0.5">
              {hasBlocked
                ? <><AlertTriangle className="h-3 w-3" style={{ color: "var(--status-negative)" }} /><span style={{ color: "var(--status-negative)" }}>Blocked</span></>
                : hasReview
                ? <><AlertTriangle className="h-3 w-3" style={{ color: "var(--status-warning)" }} /><span style={{ color: "var(--status-warning)" }}>Review required</span></>
                : <><CheckCircle2 className="h-3 w-3" style={{ color: "var(--status-positive)" }} /><span style={{ color: "var(--status-positive)" }}>Cleared</span></>
              }
            </div>
          </div>
        </div>

        {/* Order list */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-2">
          {items.map((item) => (
            <div key={item.ticker} className="flex items-start justify-between gap-4 rounded-lg px-4 py-3 border"
              style={{
                borderColor: item.complianceStatus === "blocked" ? "rgba(239,68,68,0.3)"
                  : item.complianceStatus === "review" ? "rgba(245,158,11,0.2)"
                  : "var(--altura-border)",
                backgroundColor: item.complianceStatus === "blocked" ? "rgba(239,68,68,0.04)"
                  : item.complianceStatus === "review" ? "rgba(245,158,11,0.03)"
                  : "rgba(255,255,255,0.02)",
              }}>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="rounded-full px-2 py-0.5 text-xs font-semibold uppercase"
                    style={{
                      backgroundColor: item.side === "buy" ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)",
                      color: item.side === "buy" ? "var(--status-positive)" : "var(--status-negative)",
                    }}>
                    {item.side}
                  </span>
                  <span className="font-mono text-xs font-medium" style={{ color: "var(--altura-gold)" }}>{item.ticker}</span>
                  <span className="text-xs truncate" style={{ color: "var(--altura-text-muted)" }}>{item.name}</span>
                </div>
                <div className="text-xs mt-1" style={{ color: "var(--altura-text-secondary)" }}>
                  {Math.abs(item.shares).toLocaleString()} shares @ {item.currency !== "NZD" ? `${item.currency} ` : "$"}{item.price.toFixed(2)}
                </div>
                {item.complianceRules.length > 0 && (
                  <div className="mt-1 space-y-0.5">
                    {item.complianceRules.map((r, i) => (
                      <div key={i} className="text-xs" style={{ color: item.complianceStatus === "blocked" ? "var(--status-negative)" : "var(--status-warning)" }}>
                        · {r}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="text-right flex-shrink-0">
                <div className="text-sm font-semibold tabular-nums"
                  style={{ color: item.side === "buy" ? "var(--status-positive)" : "var(--status-negative)" }}>
                  {item.side === "buy" ? "+" : "-"}{fmtCurrency(item.valueNZD, true)}
                </div>
                <div className="text-xs mt-0.5"
                  style={{ color: item.complianceStatus === "blocked" ? "var(--status-negative)" : item.complianceStatus === "review" ? "var(--status-warning)" : "var(--status-positive)" }}>
                  {item.complianceStatus === "blocked" ? "Blocked" : item.complianceStatus === "review" ? "Needs review" : "Auto-approved"}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t flex items-center justify-between gap-4"
          style={{ borderColor: "var(--altura-border)" }}>
          <button onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm border"
            style={{ borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)" }}>
            Cancel
          </button>
          <button onClick={onConfirm}
            disabled={hasBlocked}
            className="rounded-lg px-6 py-2 text-sm font-medium"
            style={{
              backgroundColor: hasBlocked ? "rgba(239,68,68,0.1)" : "rgba(197,165,114,0.15)",
              color: hasBlocked ? "var(--status-negative)" : "var(--altura-gold)",
              border: `1px solid ${hasBlocked ? "rgba(239,68,68,0.3)" : "var(--altura-gold-muted)"}`,
            }}>
            {hasBlocked ? "Cannot Submit — Blocked Orders" : hasReview ? "Submit to Compliance Queue" : "Submit Orders"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function PortfolioPage() {
  const { selectedFundId } = useFundStore();
  const effectiveFundId = selectedFundId ?? "f-nzg";

  const { data: groups = [], isLoading } = usePortfolio(effectiveFundId);
  const { data: summary } = useFundSummary(effectiveFundId);

  const [mode, setMode] = useState<"holdings" | "trade">("holdings");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [showPushModal, setShowPushModal] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const fundAum = FUND_AUM[effectiveFundId] ?? summary?.total_aum_nzd ?? 100_000_000;

  // Flatten all holdings from groups
  const allHoldings = useMemo(() => groups.flatMap((g) => g.holdings), [groups]);

  // Trade rows state for existing holdings
  const [tradeRows, setTradeRows] = useState<Record<string, TradeRow>>({});

  // New position security IDs added by PM
  const [newPositionSecIds, setNewPositionSecIds] = useState<string[]>([]);

  // Trade rows for new positions
  const [newTradeRows, setNewTradeRows] = useState<Record<string, TradeRow>>({});

  const rows: TradeRow[] = useMemo(() =>
    allHoldings.map((h) => tradeRows[h.security_id] ?? {
      holding: h,
      tradeShares: 0,
      targetWeight: parseFloat(h.weight_pct.toFixed(2)),
      selected: false,
    }),
  [allHoldings, tradeRows]);

  const newRows: TradeRow[] = useMemo(() =>
    newPositionSecIds.map((secId) => {
      const sec = SECURITIES.find((s) => s.id === secId)!;
      const holding = makeNewHolding(sec, effectiveFundId);
      return newTradeRows[secId] ?? {
        holding,
        tradeShares: 0,
        targetWeight: 0,
        selected: false,
        isNew: true,
      };
    }),
  [newPositionSecIds, newTradeRows, effectiveFundId]);

  // Set of all security IDs already in table (existing + new) to prevent duplicates in search
  const occupiedSecurityIds = useMemo(() => {
    const ids = new Set(allHoldings.map((h) => h.security_id));
    newPositionSecIds.forEach((id) => ids.add(id));
    return ids;
  }, [allHoldings, newPositionSecIds]);

  const allSelected = useMemo(() => {
    const all = [...rows, ...newRows];
    return all.length > 0 && all.every((r) => r.selected);
  }, [rows, newRows]);

  const handleRowChange = useCallback((secId: string, patch: Partial<Omit<TradeRow, "holding">>) => {
    setTradeRows((prev) => {
      const holding = allHoldings.find((h) => h.security_id === secId);
      if (!holding) return prev;
      const current = prev[secId] ?? {
        holding, tradeShares: 0,
        targetWeight: parseFloat(holding.weight_pct.toFixed(2)), selected: false,
      };
      return { ...prev, [secId]: { ...current, ...patch } };
    });
  }, [allHoldings]);

  const handleNewRowChange = useCallback((secId: string, patch: Partial<Omit<TradeRow, "holding">>) => {
    setNewTradeRows((prev) => {
      const sec = SECURITIES.find((s) => s.id === secId);
      if (!sec) return prev;
      const holding = makeNewHolding(sec, effectiveFundId);
      const current = prev[secId] ?? { holding, tradeShares: 0, targetWeight: 0, selected: false, isNew: true };
      return { ...prev, [secId]: { ...current, ...patch } };
    });
  }, [effectiveFundId]);

  const handleRemoveNew = useCallback((secId: string) => {
    setNewPositionSecIds((prev) => prev.filter((id) => id !== secId));
    setNewTradeRows((prev) => {
      const next = { ...prev };
      delete next[secId];
      return next;
    });
  }, []);

  const handleAddNewPosition = useCallback((security: Security) => {
    setNewPositionSecIds((prev) => {
      if (prev.includes(security.id)) return prev;
      return [...prev, security.id];
    });
  }, []);

  const handleSelectAll = useCallback((v: boolean) => {
    setTradeRows((prev) => {
      const next = { ...prev };
      allHoldings.forEach((h) => {
        const current = next[h.security_id] ?? {
          holding: h, tradeShares: 0,
          targetWeight: parseFloat(h.weight_pct.toFixed(2)), selected: false,
        };
        next[h.security_id] = { ...current, selected: v };
      });
      return next;
    });
    setNewTradeRows((prev) => {
      const next = { ...prev };
      newPositionSecIds.forEach((secId) => {
        const sec = SECURITIES.find((s) => s.id === secId);
        if (!sec) return;
        const holding = makeNewHolding(sec, effectiveFundId);
        const current = next[secId] ?? { holding, tradeShares: 0, targetWeight: 0, selected: false, isNew: true };
        next[secId] = { ...current, selected: v };
      });
      return next;
    });
  }, [allHoldings, newPositionSecIds, effectiveFundId]);

  const handleRebalance = useCallback(() => {
    setTradeRows((prev) => {
      const next = { ...prev };
      allHoldings.forEach((h) => {
        const current = next[h.security_id] ?? {
          holding: h, tradeShares: 0,
          targetWeight: parseFloat(h.weight_pct.toFixed(2)), selected: false,
        };
        const targetW = current.targetWeight;
        const diff = targetW - h.weight_pct;
        if (Math.abs(diff) < 0.1) {
          next[h.security_id] = { ...current, tradeShares: 0, selected: false };
          return;
        }
        const tradeValueNZD = (diff / 100) * fundAum;
        const shares = Math.round(tradeValueNZD / h.last_price / h.fx_rate);
        next[h.security_id] = { ...current, tradeShares: shares, selected: shares !== 0 };
      });
      return next;
    });
  }, [allHoldings, fundAum]);

  // Build push trade items with compliance checks for both existing and new positions
  const pushItems: PushTradeItem[] = useMemo(() => {
    const allRows = [
      ...rows.map((r) => ({ ...r, isNew: false })),
      ...newRows.map((r) => ({ ...r, isNew: true })),
    ];
    return allRows
      .filter((r) => r.selected && r.tradeShares !== 0)
      .map((r) => {
        const h = r.holding;
        const side: "buy" | "sell" = r.tradeShares > 0 ? "buy" : "sell";
        const valueNZD = Math.abs(r.tradeShares) * h.last_price * h.fx_rate;

        const uResult = checkInvestableUniverse(
          { security_id: h.security_id, fund_id: effectiveFundId },
          INVESTABLE_UNIVERSES
        );

        if (!uResult.passed) {
          return {
            ticker: h.security.ticker, name: h.security.name, side, shares: r.tradeShares,
            price: h.last_price, currency: h.security.currency, valueNZD,
            securityId: h.security_id, fundId: effectiveFundId,
            complianceStatus: "blocked" as const,
            complianceRules: [uResult.reason],
          };
        }

        const postTradeWeight = r.isNew
          ? (valueNZD / fundAum) * 100
          : h.weight_pct + (r.tradeShares > 0 ? (valueNZD / fundAum) * 100 : -(valueNZD / fundAum) * 100);

        const cr = evaluateOrderCompliance(
          h.id,
          {
            order_value_nzd: valueNZD,
            fund_aum_nzd: fundAum,
            position_weight_post_trade: postTradeWeight,
            asset_class: "equity",
            order_side: side,
            security_currency: h.security.currency,
            security_exchange: h.security.exchange,
            broker: "Forsyth Barr",
            order_source: "rebalancing",
          },
          COMPLIANCE_ENGINE_RULES
        );

        return {
          ticker: h.security.ticker, name: h.security.name, side, shares: r.tradeShares,
          price: h.last_price, currency: h.security.currency, valueNZD,
          securityId: h.security_id, fundId: effectiveFundId,
          complianceStatus: cr.decision === "rejected" ? "blocked"
            : cr.decision === "pending_review" ? "review" : "clear",
          complianceRules: cr.rules_triggered.map((t) => `${t.rule_name}`),
        };
      });
  }, [rows, newRows, effectiveFundId, fundAum]);

  const handleConfirmTrades = () => {
    setShowPushModal(false);
    setSubmitted(true);
    setTimeout(() => {
      setTradeRows({});
      setNewTradeRows({});
      setNewPositionSecIds([]);
      setSubmitted(false);
    }, 3000);
  };

  const dailyPnlNZD = useMemo(
    () => groups.reduce((sum, g) => sum + g.holdings.reduce((s, h) => s + h.daily_pnl_local * h.fx_rate, 0), 0),
    [groups],
  );

  function toggleGroup(id: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const totalValue = groups.reduce((s, g) => s + g.total_value_nzd, 0);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight" style={{ color: "var(--altura-text-primary)" }}>
            Portfolio
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--altura-text-secondary)" }}>
            Holdings breakdown by asset type — as of 31 March 2026
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* Mode toggle */}
          <div className="flex rounded-lg border overflow-hidden text-xs"
            style={{ borderColor: "var(--altura-border)" }}>
            {(["holdings", "trade"] as const).map((m) => (
              <button key={m} onClick={() => setMode(m)}
                className="px-3 py-1.5 font-medium capitalize transition-colors"
                style={{
                  backgroundColor: mode === m ? "rgba(197,165,114,0.12)" : "transparent",
                  color: mode === m ? "var(--altura-gold)" : "var(--altura-text-muted)",
                }}>
                {m === "holdings" ? "Holdings" : "Trade"}
              </button>
            ))}
          </div>
          <FundSelector />
        </div>
      </div>

      {/* Submit success banner */}
      {submitted && (
        <div className="rounded-lg border px-4 py-3 flex items-center gap-2"
          style={{ borderColor: "rgba(34,197,94,0.3)", backgroundColor: "rgba(34,197,94,0.06)", color: "var(--status-positive)" }}>
          <CheckCircle2 className="h-4 w-4" />
          <span className="text-sm font-medium">Orders submitted to compliance queue successfully</span>
        </div>
      )}

      {/* Summary bar */}
      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Fund AUM", value: fmtCurrency(summary.total_aum_nzd, true) },
            { label: "Holdings", value: String(summary.num_holdings) },
            {
              label: "Intraday P&L",
              value: fmtCurrency(dailyPnlNZD, true),
              color: dailyPnlNZD >= 0 ? "var(--status-positive)" : "var(--status-negative)",
            },
            {
              label: "MTD Return",
              value: `${summary.mtd_return >= 0 ? "+" : ""}${summary.mtd_return.toFixed(2)}%`,
              color: summary.mtd_return >= 0 ? "var(--status-positive)" : "var(--status-negative)",
            },
          ].map((item) => (
            <div key={item.label} className="altura-card px-4 py-3">
              <p className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--altura-text-muted)" }}>
                {item.label}
              </p>
              <p className="mt-1 text-lg font-semibold tabular-nums"
                style={{ color: (item as { color?: string }).color ?? "var(--altura-text-primary)" }}>
                {item.value}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Asset allocation bar */}
      {!isLoading && groups.length > 0 && (
        <div className="altura-card px-5 py-4">
          <p className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: "var(--altura-text-muted)" }}>
            Asset Allocation
          </p>
          <div className="flex h-3 w-full rounded-full overflow-hidden gap-0.5">
            {groups.map((g) => (
              <div key={g.asset_type.id}
                style={{ width: `${g.weight_pct}%`, backgroundColor: assetTypeColors[g.asset_type.name] ?? "#64748B", opacity: 0.85 }}
                title={`${g.asset_type.name}: ${g.weight_pct.toFixed(1)}%`} />
            ))}
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1.5 mt-3">
            {groups.map((g) => (
              <div key={g.asset_type.id} className="flex items-center gap-1.5 text-xs">
                <div className="h-2.5 w-2.5 rounded-full flex-shrink-0"
                  style={{ backgroundColor: assetTypeColors[g.asset_type.name] ?? "#64748B" }} />
                <span style={{ color: "var(--altura-text-secondary)" }}>{g.asset_type.name}</span>
                <span className="tabular-nums font-medium" style={{ color: "var(--altura-text-primary)" }}>
                  {g.weight_pct.toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Content area — mode-switched */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="altura-card p-5">
              <div className="h-4 w-32 rounded animate-pulse mb-4" style={{ backgroundColor: "var(--altura-navy-elevated)" }} />
              <div className="space-y-2">
                {[1, 2, 3].map((j) => (
                  <div key={j} className="h-3 rounded animate-pulse" style={{ backgroundColor: "var(--altura-navy-elevated)", width: `${50 + j * 15}%` }} />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : mode === "holdings" ? (
        <div className="space-y-3">
          {groups.map((group) => {
            const isCollapsed = collapsed.has(group.asset_type.id);
            const accentColor = assetTypeColors[group.asset_type.name] ?? "#64748B";
            return (
              <div key={group.asset_type.id} className="overflow-hidden rounded-lg border"
                style={{ borderColor: "var(--altura-border)" }}>
                <button onClick={() => toggleGroup(group.asset_type.id)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left transition-colors"
                  style={{ backgroundColor: "var(--altura-navy-elevated)" }}
                  onMouseEnter={(e) => ((e.currentTarget as HTMLButtonElement).style.backgroundColor = "rgba(197,165,114,0.04)")}
                  onMouseLeave={(e) => ((e.currentTarget as HTMLButtonElement).style.backgroundColor = "var(--altura-navy-elevated)")}>
                  <div className="h-3 w-3 rounded-full flex-shrink-0" style={{ backgroundColor: accentColor }} />
                  <span className="font-semibold text-sm" style={{ color: "var(--altura-text-primary)" }}>{group.asset_type.name}</span>
                  <span className="text-xs rounded-full px-1.5 py-0.5"
                    style={{ backgroundColor: `${accentColor}1A`, color: accentColor }}>
                    {group.count} holding{group.count !== 1 ? "s" : ""}
                  </span>
                  <div className="flex-1" />
                  <span className="tabular-nums text-sm font-medium" style={{ color: "var(--altura-text-primary)" }}>
                    {fmtCurrency(group.total_value_nzd, true)}
                  </span>
                  <span className="tabular-nums text-xs ml-2" style={{ color: "var(--altura-text-muted)" }}>
                    {group.weight_pct.toFixed(1)}%
                  </span>
                  {isCollapsed
                    ? <ChevronRight className="h-4 w-4 ml-2 flex-shrink-0" style={{ color: "var(--altura-text-muted)" }} />
                    : <ChevronDown className="h-4 w-4 ml-2 flex-shrink-0" style={{ color: "var(--altura-text-muted)" }} />}
                </button>
                {!isCollapsed && <DataTable columns={holdingColumns} data={group.holdings} compact />}
              </div>
            );
          })}
        </div>
      ) : (
        <TradeView
          rows={rows}
          newRows={newRows}
          fundAum={fundAum}
          fundId={effectiveFundId}
          onRowChange={handleRowChange}
          onNewRowChange={handleNewRowChange}
          onRemoveNew={handleRemoveNew}
          onSelectAll={handleSelectAll}
          allSelected={allSelected}
          onRebalance={handleRebalance}
          onPushTrades={() => setShowPushModal(true)}
          onAddNewPosition={handleAddNewPosition}
          existingSecurityIds={occupiedSecurityIds}
        />
      )}

      {mode === 'trade' && (
        <div className="mt-6 p-4 border border-zinc-700 rounded-lg bg-zinc-800/50">
          <h3 className="text-sm font-semibold text-zinc-300 mb-3">Add New Position</h3>
          <input type="text" placeholder="Search investable universe..." className="w-full px-3 py-2 bg-zinc-900 border border-zinc-600 rounded text-sm text-zinc-200" />
        </div>
      )}

      {/* Summary totals */}
      {!isLoading && groups.length > 0 && (
        <div className="flex items-center justify-between px-5 py-3 rounded-lg border"
          style={{ backgroundColor: "var(--altura-navy-elevated)", borderColor: "var(--altura-border)" }}>
          <span className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>
            Total Portfolio Value
          </span>
          <span className="text-lg font-semibold tabular-nums" style={{ color: "var(--altura-gold)" }}>
            {fmtCurrency(totalValue)}
          </span>
        </div>
      )}

      {/* Push trades modal */}
      {showPushModal && (
        <PushTradesModal
          items={pushItems}
          fundAum={fundAum}
          onClose={() => setShowPushModal(false)}
          onConfirm={handleConfirmTrades}
        />
      )}
    </div>
  );
}
