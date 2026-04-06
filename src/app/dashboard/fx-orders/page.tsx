"use client";

import { useState, useMemo } from "react";
import {
  ArrowLeftRight, TrendingUp, TrendingDown, Clock, CheckCircle2,
  XCircle, Send, AlertTriangle, ChevronDown, ChevronRight, RefreshCw,
  DollarSign, Calendar, Shield, Filter,
} from "lucide-react";
import { Tabs } from "@/components/ui/Tabs";
import type { FxOrder, OmsOrderStatus, FxOrderType } from "@/types/orders";
import {
  FX_ORDERS, FX_EXPOSURES, FX_PNL, FX_FUND_SHORT, FX_FUND_NAMES,
  FX_BROKERS, FX_CURRENCY_PAIRS,
  type FxExposure, type FxPnL,
} from "@/lib/fx-mock-data";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmt(n: number, dp = 2) {
  return n.toLocaleString("en-NZ", { minimumFractionDigits: dp, maximumFractionDigits: dp });
}

function fmtNZD(n: number) {
  if (Math.abs(n) >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (Math.abs(n) >= 1_000) return `$${(n / 1_000).toFixed(0)}k`;
  return `$${n.toFixed(0)}`;
}

function fmtCcy(n: number, ccy: string) {
  if (Math.abs(n) >= 1_000_000) return `${ccy} ${(n / 1_000_000).toFixed(2)}M`;
  if (Math.abs(n) >= 1_000) return `${ccy} ${(n / 1_000).toFixed(0)}k`;
  return `${ccy} ${n.toFixed(0)}`;
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-NZ", { day: "2-digit", month: "short", year: "numeric" });
}

function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-NZ", {
    day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
  });
}

// ─── Status styles ────────────────────────────────────────────────────────────

const STATUS_STYLES: Record<OmsOrderStatus, { bg: string; color: string; label: string }> = {
  draft:              { bg: "rgba(148,163,184,0.1)",  color: "var(--altura-text-muted)",   label: "Draft" },
  pending_compliance: { bg: "rgba(245,158,11,0.12)",  color: "var(--status-warning)",       label: "Pending Review" },
  approved:           { bg: "rgba(59,130,246,0.1)",   color: "var(--status-info)",          label: "Approved" },
  rejected:           { bg: "rgba(239,68,68,0.15)",   color: "var(--status-negative)",      label: "Rejected" },
  sent_to_broker:     { bg: "rgba(59,130,246,0.15)",  color: "#60A5FA",                     label: "Sent" },
  partially_filled:   { bg: "rgba(245,158,11,0.15)",  color: "#FBBF24",                     label: "Partial Fill" },
  filled:             { bg: "rgba(34,197,94,0.1)",    color: "var(--status-positive)",      label: "Filled" },
  settled:            { bg: "rgba(34,197,94,0.08)",   color: "var(--altura-text-muted)",    label: "Settled" },
  cancelled:          { bg: "rgba(239,68,68,0.08)",   color: "var(--altura-text-muted)",    label: "Cancelled" },
};

function StatusBadge({ status }: { status: OmsOrderStatus }) {
  const s = STATUS_STYLES[status];
  return (
    <span className="rounded-full px-2 py-0.5 text-xs font-medium"
      style={{ backgroundColor: s.bg, color: s.color }}>{s.label}
    </span>
  );
}

function TypeBadge({ type }: { type: FxOrderType }) {
  return (
    <span
      className="rounded px-2 py-0.5 text-xs font-semibold uppercase tracking-wide"
      style={{
        backgroundColor: type === "spot" ? "rgba(59,130,246,0.1)" : "rgba(197,165,114,0.12)",
        color: type === "spot" ? "#60A5FA" : "var(--altura-gold)",
      }}
    >
      {type}
    </span>
  );
}

// ─── Metric card ──────────────────────────────────────────────────────────────

function MetricCard({ label, value, sub, color = "var(--altura-text-primary)", highlight = false }: {
  label: string; value: string; sub?: string; color?: string; highlight?: boolean;
}) {
  return (
    <div
      className="rounded-lg p-4 flex flex-col gap-1"
      style={{
        backgroundColor: highlight ? "rgba(197,165,114,0.06)" : "var(--altura-navy-surface)",
        border: `1px solid ${highlight ? "rgba(197,165,114,0.2)" : "var(--altura-border)"}`,
      }}
    >
      <div className="text-xs uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>{label}</div>
      <div className="text-xl font-bold tabular-nums" style={{ color }}>{value}</div>
      {sub && <div className="text-xs" style={{ color: "var(--altura-text-muted)" }}>{sub}</div>}
    </div>
  );
}

// ─── FX Orders Tab ────────────────────────────────────────────────────────────

type OrderFilter = "all" | "spot" | "forward" | "pending" | "live" | "settled";

function FxOrdersTab() {
  const [filter, setFilter] = useState<OrderFilter>("all");
  const [fundFilter, setFundFilter] = useState<string>("all");
  const [expanded, setExpanded] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return FX_ORDERS.filter((o) => {
      if (fundFilter !== "all" && o.fund_id !== fundFilter) return false;
      if (filter === "spot") return o.fx_order_type === "spot";
      if (filter === "forward") return o.fx_order_type === "forward";
      if (filter === "pending") return ["draft", "pending_compliance", "approved"].includes(o.status);
      if (filter === "live") return ["sent_to_broker", "partially_filled"].includes(o.status);
      if (filter === "settled") return ["filled", "settled"].includes(o.status);
      return true;
    });
  }, [filter, fundFilter]);

  const counts = useMemo(() => ({
    all: FX_ORDERS.length,
    spot: FX_ORDERS.filter((o) => o.fx_order_type === "spot").length,
    forward: FX_ORDERS.filter((o) => o.fx_order_type === "forward").length,
    pending: FX_ORDERS.filter((o) => ["draft", "pending_compliance", "approved"].includes(o.status)).length,
    live: FX_ORDERS.filter((o) => ["sent_to_broker", "partially_filled"].includes(o.status)).length,
    settled: FX_ORDERS.filter((o) => ["filled", "settled"].includes(o.status)).length,
  }), []);

  const pnlMap = useMemo(() => {
    const m: Record<string, FxPnL> = {};
    FX_PNL.forEach((p) => { m[p.order_id] = p; });
    return m;
  }, []);

  return (
    <div className="flex flex-col gap-4">
      {/* Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="flex gap-1">
          {(["all", "spot", "forward", "pending", "live", "settled"] as OrderFilter[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className="rounded-full px-3 py-1 text-xs font-medium transition-colors"
              style={{
                backgroundColor: filter === f ? "rgba(197,165,114,0.15)" : "rgba(255,255,255,0.04)",
                color: filter === f ? "var(--altura-gold)" : "var(--altura-text-secondary)",
                border: `1px solid ${filter === f ? "rgba(197,165,114,0.3)" : "var(--altura-border)"}`,
              }}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
              <span className="ml-1.5 opacity-60">{counts[f]}</span>
            </button>
          ))}
        </div>
        <select
          value={fundFilter}
          onChange={(e) => setFundFilter(e.target.value)}
          className="ml-auto rounded px-3 py-1.5 text-xs"
          style={{
            backgroundColor: "var(--altura-navy-surface)",
            color: "var(--altura-text-secondary)",
            border: "1px solid var(--altura-border)",
          }}
        >
          <option value="all">All Funds</option>
          {Object.entries(FX_FUND_NAMES).map(([id, name]) => (
            <option key={id} value={id}>{name}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="rounded-lg overflow-hidden" style={{ border: "1px solid var(--altura-border)" }}>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr style={{ backgroundColor: "rgba(255,255,255,0.02)", borderBottom: "1px solid var(--altura-border)" }}>
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest w-6" style={{ color: "var(--altura-text-muted)" }} />
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>ID / Fund</th>
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Type</th>
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Pair</th>
              <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Buy</th>
              <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Sell</th>
              <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Rate</th>
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Broker</th>
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Status</th>
              <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>P&amp;L</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-4 py-12 text-center text-sm" style={{ color: "var(--altura-text-muted)" }}>
                  No FX orders match the current filter.
                </td>
              </tr>
            ) : (
              filtered.map((order) => {
                const isExpanded = expanded === order.id;
                const pnl = pnlMap[order.id];
                const pnlVal = pnl?.unrealized_pnl_nzd ?? pnl?.realized_pnl_nzd;

                return (
                  <>
                    <tr
                      key={order.id}
                      onClick={() => setExpanded(isExpanded ? null : order.id)}
                      className="cursor-pointer transition-colors"
                      style={{
                        borderBottom: "1px solid var(--altura-border)",
                        backgroundColor: isExpanded ? "rgba(197,165,114,0.04)" : undefined,
                      }}
                      onMouseEnter={(e) => { if (!isExpanded) e.currentTarget.style.backgroundColor = "rgba(255,255,255,0.02)"; }}
                      onMouseLeave={(e) => { if (!isExpanded) e.currentTarget.style.backgroundColor = ""; }}
                    >
                      <td className="px-3 py-3 text-center">
                        {isExpanded
                          ? <ChevronDown className="w-3.5 h-3.5" style={{ color: "var(--altura-text-muted)" }} />
                          : <ChevronRight className="w-3.5 h-3.5" style={{ color: "var(--altura-text-muted)" }} />}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs" style={{ color: "var(--altura-text-muted)" }}>{order.id}</div>
                        <div className="text-xs mt-0.5 font-medium" style={{ color: "var(--altura-text-secondary)" }}>
                          {FX_FUND_SHORT[order.fund_id] ?? order.fund_id}
                        </div>
                      </td>
                      <td className="px-4 py-3"><TypeBadge type={order.fx_order_type} /></td>
                      <td className="px-4 py-3">
                        <span className="font-mono font-semibold" style={{ color: "var(--altura-text-primary)" }}>
                          {order.currency_pair}
                        </span>
                        {order.tenor && (
                          <span className="ml-2 text-xs" style={{ color: "var(--altura-text-muted)" }}>{order.tenor}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-sm font-medium" style={{ color: "var(--status-positive)" }}>
                        {fmtCcy(order.buy_amount, order.base_currency)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-sm" style={{ color: "var(--altura-text-secondary)" }}>
                        {fmtCcy(order.sell_amount, order.quote_currency)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-mono text-xs" style={{ color: "var(--altura-text-secondary)" }}>
                        {fmt(order.rate, 4)}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs font-semibold" style={{ color: "var(--altura-text-secondary)" }}>{order.broker}</span>
                      </td>
                      <td className="px-4 py-3"><StatusBadge status={order.status} /></td>
                      <td className="px-4 py-3 text-right tabular-nums text-xs font-semibold">
                        {pnlVal != null ? (
                          <span style={{ color: pnlVal >= 0 ? "var(--status-positive)" : "var(--status-negative)" }}>
                            {pnlVal >= 0 ? "+" : ""}{fmtNZD(pnlVal)}
                          </span>
                        ) : (
                          <span style={{ color: "var(--altura-text-muted)" }}>—</span>
                        )}
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr key={`${order.id}-detail`} style={{ backgroundColor: "rgba(197,165,114,0.03)", borderBottom: "1px solid var(--altura-border)" }}>
                        <td colSpan={10} className="px-6 py-4">
                          <OrderDetail order={order} pnl={pnl} />
                        </td>
                      </tr>
                    )}
                  </>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Order detail panel ───────────────────────────────────────────────────────

function OrderDetail({ order, pnl }: { order: FxOrder; pnl?: FxPnL }) {
  return (
    <div className="grid grid-cols-3 gap-6 text-xs">
      {/* Deal info */}
      <div className="flex flex-col gap-3">
        <div className="text-xs font-semibold uppercase tracking-widest mb-1" style={{ color: "var(--altura-text-muted)" }}>Deal Details</div>
        <DetailRow label="Order ID" value={order.id} mono />
        <DetailRow label="Fund" value={FX_FUND_NAMES[order.fund_id] ?? order.fund_id} />
        <DetailRow label="Type" value={order.fx_order_type === "spot" ? "Spot FX" : "Forward / Hedge"} />
        <DetailRow label="Currency Pair" value={order.currency_pair} mono />
        <DetailRow label="Rate" value={fmt(order.rate, 4)} mono />
        <DetailRow label="Buy" value={fmtCcy(order.buy_amount, order.base_currency)} />
        <DetailRow label="Sell" value={fmtCcy(order.sell_amount, order.quote_currency)} />
        {order.notional_nzd && <DetailRow label="Notional (NZD)" value={fmtNZD(order.notional_nzd)} />}
        <DetailRow label="Broker" value={order.broker} />
        {order.broker_deal_id && <DetailRow label="Deal Ref" value={order.broker_deal_id} mono />}
      </div>

      {/* Dates & hedge */}
      <div className="flex flex-col gap-3">
        <div className="text-xs font-semibold uppercase tracking-widest mb-1" style={{ color: "var(--altura-text-muted)" }}>Dates & Hedge</div>
        <DetailRow label="Created" value={fmtDateTime(order.created_at)} />
        {order.value_date && <DetailRow label="Value Date" value={fmtDate(order.value_date)} />}
        {order.tenor && <DetailRow label="Tenor" value={order.tenor} />}
        {order.maturity_date && <DetailRow label="Maturity" value={fmtDate(order.maturity_date)} />}
        {order.settled_at && <DetailRow label="Settled" value={fmtDate(order.settled_at)} />}
        {order.hedge_ratio != null && (
          <div className="flex flex-col gap-1">
            <span style={{ color: "var(--altura-text-muted)" }}>Hedge Ratio</span>
            <div className="flex items-center gap-2">
              <div className="flex-1 rounded-full h-1.5" style={{ backgroundColor: "rgba(255,255,255,0.08)" }}>
                <div
                  className="rounded-full h-1.5"
                  style={{ width: `${order.hedge_ratio}%`, backgroundColor: "var(--altura-gold)" }}
                />
              </div>
              <span className="font-semibold tabular-nums" style={{ color: "var(--altura-text-primary)" }}>{order.hedge_ratio}%</span>
            </div>
          </div>
        )}
        {order.underlying_exposure_id && (
          <DetailRow label="Exposure Ref" value={order.underlying_exposure_id} mono />
        )}
        {order.linked_equity_order_id && (
          <DetailRow label="Linked Order" value={order.linked_equity_order_id} mono />
        )}
        {order.created_by && <DetailRow label="Created By" value={order.created_by} />}
        {order.notes && (
          <div className="flex flex-col gap-1">
            <span style={{ color: "var(--altura-text-muted)" }}>Notes</span>
            <span style={{ color: "var(--altura-text-secondary)" }}>{order.notes}</span>
          </div>
        )}
      </div>

      {/* Compliance & P&L */}
      <div className="flex flex-col gap-3">
        <div className="text-xs font-semibold uppercase tracking-widest mb-1" style={{ color: "var(--altura-text-muted)" }}>Compliance & P&amp;L</div>
        {order.compliance_result ? (
          <>
            <DetailRow
              label="Decision"
              value={order.compliance_result.decision.replace(/_/g, " ")}
              color={
                order.compliance_result.decision === "auto_approved" ? "var(--status-positive)"
                  : order.compliance_result.decision === "rejected" ? "var(--status-negative)"
                  : "var(--status-warning)"
              }
            />
            {order.compliance_result.reviewer_name && (
              <DetailRow label="Reviewer" value={order.compliance_result.reviewer_name} />
            )}
            {order.compliance_result.reviewer_decision && (
              <DetailRow
                label="Review Decision"
                value={order.compliance_result.reviewer_decision}
                color={order.compliance_result.reviewer_decision === "approved" ? "var(--status-positive)" : "var(--status-negative)"}
              />
            )}
            {order.compliance_result.reviewer_notes && (
              <div className="flex flex-col gap-1">
                <span style={{ color: "var(--altura-text-muted)" }}>Review Notes</span>
                <span style={{ color: "var(--altura-text-secondary)" }}>{order.compliance_result.reviewer_notes}</span>
              </div>
            )}
          </>
        ) : (
          <span style={{ color: "var(--altura-text-muted)" }}>Not yet evaluated</span>
        )}

        {pnl && (
          <div className="mt-2 rounded-lg p-3 flex flex-col gap-2" style={{ backgroundColor: "rgba(255,255,255,0.03)", border: "1px solid var(--altura-border)" }}>
            <div className="text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>P&amp;L</div>
            {pnl.unrealized_pnl_nzd != null && (
              <div className="flex justify-between">
                <span style={{ color: "var(--altura-text-muted)" }}>Unrealised (NZD)</span>
                <span className="font-semibold tabular-nums" style={{ color: pnl.unrealized_pnl_nzd >= 0 ? "var(--status-positive)" : "var(--status-negative)" }}>
                  {pnl.unrealized_pnl_nzd >= 0 ? "+" : ""}{fmtNZD(pnl.unrealized_pnl_nzd)}
                </span>
              </div>
            )}
            {pnl.realized_pnl_nzd != null && (
              <div className="flex justify-between">
                <span style={{ color: "var(--altura-text-muted)" }}>Realised (NZD)</span>
                <span className="font-semibold tabular-nums" style={{ color: pnl.realized_pnl_nzd >= 0 ? "var(--status-positive)" : "var(--status-negative)" }}>
                  {pnl.realized_pnl_nzd >= 0 ? "+" : ""}{fmtNZD(pnl.realized_pnl_nzd)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-xs pt-1" style={{ borderTop: "1px solid var(--altura-border)" }}>
              <span style={{ color: "var(--altura-text-muted)" }}>Entry Rate</span>
              <span className="font-mono" style={{ color: "var(--altura-text-secondary)" }}>{fmt(pnl.entry_rate, 4)}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span style={{ color: "var(--altura-text-muted)" }}>Current Rate</span>
              <span className="font-mono" style={{ color: "var(--altura-text-secondary)" }}>{fmt(pnl.current_rate, 4)}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function DetailRow({ label, value, mono = false, color }: {
  label: string; value: string; mono?: boolean; color?: string;
}) {
  return (
    <div className="flex justify-between gap-2">
      <span style={{ color: "var(--altura-text-muted)" }}>{label}</span>
      <span
        className={mono ? "font-mono" : "font-medium"}
        style={{ color: color ?? "var(--altura-text-secondary)" }}
      >
        {value}
      </span>
    </div>
  );
}

// ─── Hedge Tracking Tab ───────────────────────────────────────────────────────

function HedgeTrackingTab() {
  const [fundFilter, setFundFilter] = useState<string>("all");

  const exposures = useMemo(() =>
    FX_EXPOSURES.filter((e) => fundFilter === "all" || e.fund_id === fundFilter),
    [fundFilter]
  );

  const totals = useMemo(() => ({
    total_nzd: exposures.reduce((s, e) => s + e.exposure_nzd, 0),
    hedged_nzd: exposures.reduce((s, e) => s + e.hedged_amount_nzd, 0),
    unhedged_nzd: exposures.reduce((s, e) => s + e.unhedged_amount_nzd, 0),
  }), [exposures]);

  const avgHedge = totals.total_nzd > 0
    ? Math.round((totals.hedged_nzd / totals.total_nzd) * 100)
    : 0;

  return (
    <div className="flex flex-col gap-6">
      {/* Summary metrics */}
      <div className="grid grid-cols-4 gap-4">
        <MetricCard label="Total FX Exposure" value={fmtNZD(totals.total_nzd)} sub="NZD equivalent" />
        <MetricCard label="Hedged" value={fmtNZD(totals.hedged_nzd)} sub={`${avgHedge}% of total`} color="var(--status-positive)" />
        <MetricCard label="Unhedged" value={fmtNZD(totals.unhedged_nzd)} sub="Open currency risk" color={totals.unhedged_nzd > 5_000_000 ? "var(--status-warning)" : "var(--altura-text-primary)"} />
        <MetricCard label="Active Hedges" value={String(FX_ORDERS.filter((o) => o.fx_order_type === "forward" && ["filled", "sent_to_broker", "approved"].includes(o.status)).length)} sub="Forward contracts" highlight />
      </div>

      {/* Fund filter */}
      <div className="flex items-center gap-3">
        <Filter className="w-3.5 h-3.5" style={{ color: "var(--altura-text-muted)" }} />
        <select
          value={fundFilter}
          onChange={(e) => setFundFilter(e.target.value)}
          className="rounded px-3 py-1.5 text-xs"
          style={{
            backgroundColor: "var(--altura-navy-surface)",
            color: "var(--altura-text-secondary)",
            border: "1px solid var(--altura-border)",
          }}
        >
          <option value="all">All Funds</option>
          {Object.entries(FX_FUND_NAMES).map(([id, name]) => (
            <option key={id} value={id}>{name}</option>
          ))}
        </select>
      </div>

      {/* Exposure table */}
      <div className="rounded-lg overflow-hidden" style={{ border: "1px solid var(--altura-border)" }}>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr style={{ backgroundColor: "rgba(255,255,255,0.02)", borderBottom: "1px solid var(--altura-border)" }}>
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Exposure</th>
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Fund</th>
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>CCY</th>
              <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Exposure (NZD)</th>
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Hedge %</th>
              <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Hedged (NZD)</th>
              <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Unhedged (NZD)</th>
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Hedges</th>
            </tr>
          </thead>
          <tbody>
            {exposures.map((exp) => (
              <tr
                key={exp.id}
                style={{ borderBottom: "1px solid var(--altura-border)" }}
              >
                <td className="px-4 py-3">
                  <div className="font-medium text-sm" style={{ color: "var(--altura-text-primary)" }}>
                    {exp.security_name ?? exp.id}
                  </div>
                  <div className="text-xs mt-0.5 capitalize" style={{ color: "var(--altura-text-muted)" }}>
                    {exp.exposure_type.replace(/_/g, " ")}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span className="text-xs font-semibold" style={{ color: "var(--altura-text-secondary)" }}>
                    {FX_FUND_SHORT[exp.fund_id] ?? exp.fund_id}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className="rounded px-2 py-0.5 text-xs font-semibold font-mono"
                    style={{ backgroundColor: "rgba(255,255,255,0.06)", color: "var(--altura-text-primary)" }}>
                    {exp.currency}
                  </span>
                </td>
                <td className="px-4 py-3 text-right tabular-nums font-semibold" style={{ color: "var(--altura-text-primary)" }}>
                  {fmtNZD(exp.exposure_nzd)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="w-20 rounded-full h-1.5" style={{ backgroundColor: "rgba(255,255,255,0.08)" }}>
                      <div
                        className="rounded-full h-1.5 transition-all"
                        style={{
                          width: `${exp.hedge_ratio}%`,
                          backgroundColor: exp.hedge_ratio >= 75 ? "var(--status-positive)"
                            : exp.hedge_ratio >= 40 ? "var(--status-warning)"
                            : "var(--status-negative)",
                        }}
                      />
                    </div>
                    <span className="text-xs font-semibold tabular-nums" style={{ color: "var(--altura-text-secondary)" }}>
                      {exp.hedge_ratio}%
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-sm" style={{ color: "var(--status-positive)" }}>
                  {exp.hedged_amount_nzd > 0 ? fmtNZD(exp.hedged_amount_nzd) : "—"}
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-sm" style={{ color: exp.unhedged_amount_nzd > 0 ? "var(--status-warning)" : "var(--altura-text-muted)" }}>
                  {exp.unhedged_amount_nzd > 0 ? fmtNZD(exp.unhedged_amount_nzd) : "—"}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {exp.linked_hedge_ids.length === 0 ? (
                      <span className="text-xs" style={{ color: "var(--altura-text-muted)" }}>None</span>
                    ) : (
                      exp.linked_hedge_ids.map((hid) => (
                        <span key={hid} className="rounded px-1.5 py-0.5 text-xs font-mono"
                          style={{ backgroundColor: "rgba(197,165,114,0.1)", color: "var(--altura-gold)" }}>
                          {hid}
                        </span>
                      ))
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── P&L Tab ──────────────────────────────────────────────────────────────────

function FxPnLTab() {
  const ordersWithPnl = useMemo(() => {
    const pnlMap: Record<string, FxPnL> = {};
    FX_PNL.forEach((p) => { pnlMap[p.order_id] = p; });
    return FX_ORDERS
      .filter((o) => pnlMap[o.id])
      .map((o) => ({ order: o, pnl: pnlMap[o.id] }));
  }, []);

  const totalUnrealised = FX_PNL.reduce((s, p) => s + (p.unrealized_pnl_nzd ?? 0), 0);
  const totalRealised = FX_PNL.reduce((s, p) => s + (p.realized_pnl_nzd ?? 0), 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-3 gap-4">
        <MetricCard
          label="Total Unrealised P&L"
          value={`${totalUnrealised >= 0 ? "+" : ""}${fmtNZD(totalUnrealised)}`}
          sub="Active forwards"
          color={totalUnrealised >= 0 ? "var(--status-positive)" : "var(--status-negative)"}
        />
        <MetricCard
          label="Total Realised P&L"
          value={totalRealised !== 0 ? `${totalRealised >= 0 ? "+" : ""}${fmtNZD(totalRealised)}` : "—"}
          sub="Settled positions"
          color={totalRealised >= 0 ? "var(--status-positive)" : "var(--status-negative)"}
        />
        <MetricCard
          label="Open Positions"
          value={String(ordersWithPnl.length)}
          sub="With P&L data"
          highlight
        />
      </div>

      <div className="rounded-lg overflow-hidden" style={{ border: "1px solid var(--altura-border)" }}>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr style={{ backgroundColor: "rgba(255,255,255,0.02)", borderBottom: "1px solid var(--altura-border)" }}>
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Order</th>
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Fund</th>
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Pair</th>
              <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Notional (NZD)</th>
              <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Entry Rate</th>
              <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Current Rate</th>
              <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Rate Move</th>
              <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Unrealised</th>
            </tr>
          </thead>
          <tbody>
            {ordersWithPnl.map(({ order, pnl }) => {
              const rateMove = pnl.current_rate - pnl.entry_rate;
              const ratePct = (rateMove / pnl.entry_rate) * 100;
              return (
                <tr key={order.id} style={{ borderBottom: "1px solid var(--altura-border)" }}>
                  <td className="px-4 py-3">
                    <div className="font-mono text-xs" style={{ color: "var(--altura-text-muted)" }}>{order.id}</div>
                    <div className="mt-0.5"><TypeBadge type={order.fx_order_type} /></div>
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold" style={{ color: "var(--altura-text-secondary)" }}>
                    {FX_FUND_SHORT[order.fund_id]}
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold text-sm" style={{ color: "var(--altura-text-primary)" }}>
                    {order.currency_pair}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums" style={{ color: "var(--altura-text-secondary)" }}>
                    {fmtNZD(pnl.notional_nzd)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums font-mono text-xs" style={{ color: "var(--altura-text-muted)" }}>
                    {fmt(pnl.entry_rate, 4)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums font-mono text-xs" style={{ color: "var(--altura-text-secondary)" }}>
                    {fmt(pnl.current_rate, 4)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-xs">
                    <span style={{ color: rateMove >= 0 ? "var(--status-positive)" : "var(--status-negative)" }}>
                      {rateMove >= 0 ? "+" : ""}{fmt(rateMove, 4)} ({ratePct >= 0 ? "+" : ""}{ratePct.toFixed(2)}%)
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums font-semibold">
                    {pnl.unrealized_pnl_nzd != null ? (
                      <span style={{ color: pnl.unrealized_pnl_nzd >= 0 ? "var(--status-positive)" : "var(--status-negative)" }}>
                        {pnl.unrealized_pnl_nzd >= 0 ? "+" : ""}{fmtNZD(pnl.unrealized_pnl_nzd)}
                      </span>
                    ) : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr style={{ borderTop: "2px solid var(--altura-border)", backgroundColor: "rgba(255,255,255,0.02)" }}>
              <td colSpan={7} className="px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>
                Total
              </td>
              <td className="px-4 py-3 text-right tabular-nums font-bold">
                <span style={{ color: totalUnrealised >= 0 ? "var(--status-positive)" : "var(--status-negative)" }}>
                  {totalUnrealised >= 0 ? "+" : ""}{fmtNZD(totalUnrealised)}
                </span>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

// ─── Rates Tab ────────────────────────────────────────────────────────────────

function RatesTab() {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-6">
        {/* Spot rates */}
        <div className="rounded-lg overflow-hidden" style={{ border: "1px solid var(--altura-border)" }}>
          <div className="px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ backgroundColor: "rgba(255,255,255,0.02)", borderBottom: "1px solid var(--altura-border)", color: "var(--altura-text-muted)" }}>
            Spot Rates (indicative)
          </div>
          <table className="w-full text-sm border-collapse">
            <tbody>
              {FX_CURRENCY_PAIRS.map((cp) => (
                <tr key={cp.pair} style={{ borderBottom: "1px solid var(--altura-border)" }}>
                  <td className="px-4 py-3 font-mono font-semibold" style={{ color: "var(--altura-text-primary)" }}>
                    {cp.pair}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums font-semibold" style={{ color: "var(--altura-gold)" }}>
                    {fmt(cp.spot_rate, 4)}
                  </td>
                  <td className="px-4 py-3 text-right text-xs tabular-nums" style={{ color: "var(--altura-text-muted)" }}>
                    ±{cp.typical_spread_pips} pips
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* FX Brokers */}
        <div className="rounded-lg overflow-hidden" style={{ border: "1px solid var(--altura-border)" }}>
          <div className="px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ backgroundColor: "rgba(255,255,255,0.02)", borderBottom: "1px solid var(--altura-border)", color: "var(--altura-text-muted)" }}>
            FX Counterparties
          </div>
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--altura-border)" }}>
                <th className="text-left px-4 py-2 text-xs" style={{ color: "var(--altura-text-muted)" }}>Bank</th>
                <th className="text-left px-4 py-2 text-xs" style={{ color: "var(--altura-text-muted)" }}>Contact</th>
                <th className="text-right px-4 py-2 text-xs" style={{ color: "var(--altura-text-muted)" }}>Min Deal</th>
                <th className="text-left px-4 py-2 text-xs" style={{ color: "var(--altura-text-muted)" }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {FX_BROKERS.map((b) => (
                <tr key={b.id} style={{ borderBottom: "1px solid var(--altura-border)" }}>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-sm" style={{ color: "var(--altura-text-primary)" }}>{b.name}</div>
                    <div className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>{b.connectivity}</div>
                  </td>
                  <td className="px-4 py-3 text-xs" style={{ color: "var(--altura-text-secondary)" }}>
                    {b.contact_name}
                  </td>
                  <td className="px-4 py-3 text-right text-xs tabular-nums" style={{ color: "var(--altura-text-muted)" }}>
                    {fmtNZD(b.min_deal_size_nzd)}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full px-2 py-0.5 text-xs font-medium"
                      style={{
                        backgroundColor: b.status === "active" ? "rgba(34,197,94,0.1)" : "rgba(245,158,11,0.1)",
                        color: b.status === "active" ? "var(--status-positive)" : "var(--status-warning)",
                      }}>
                      {b.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

const TABS = [
  { id: "orders",  label: "FX Orders" },
  { id: "hedges",  label: "Hedge Tracking" },
  { id: "pnl",     label: "P&L" },
  { id: "rates",   label: "Rates & Brokers" },
];

export default function FxOrdersPage() {
  const [activeTab, setActiveTab] = useState("orders");

  // Summary metrics
  const totalNotional = FX_ORDERS
    .filter((o) => o.notional_nzd && ["filled", "sent_to_broker", "approved"].includes(o.status))
    .reduce((s, o) => s + (o.notional_nzd ?? 0), 0);

  const pendingCount = FX_ORDERS.filter((o) => ["draft", "pending_compliance"].includes(o.status)).length;
  const liveCount = FX_ORDERS.filter((o) => ["sent_to_broker", "approved"].includes(o.status)).length;
  const totalPnL = FX_PNL.reduce((s, p) => s + (p.unrealized_pnl_nzd ?? p.realized_pnl_nzd ?? 0), 0);

  return (
    <div className="flex flex-col gap-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: "var(--altura-text-primary)" }}>
            FX Orders
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--altura-text-muted)" }}>
            Spot execution, forward hedges, and FX exposure management — NZD base
          </p>
        </div>
        <button
          className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors"
          style={{
            backgroundColor: "rgba(197,165,114,0.12)",
            color: "var(--altura-gold)",
            border: "1px solid rgba(197,165,114,0.25)",
          }}
        >
          <ArrowLeftRight className="w-4 h-4" />
          New FX Order
        </button>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-4 gap-4">
        <MetricCard
          label="Active Hedge Notional"
          value={fmtNZD(totalNotional)}
          sub="NZD equivalent"
          highlight
        />
        <MetricCard
          label="Pending Approval"
          value={String(pendingCount)}
          sub="Awaiting compliance / draft"
          color={pendingCount > 0 ? "var(--status-warning)" : "var(--altura-text-primary)"}
        />
        <MetricCard
          label="Live Orders"
          value={String(liveCount)}
          sub="At broker / approved"
          color="var(--status-info)"
        />
        <MetricCard
          label="Unrealised P&L"
          value={`${totalPnL >= 0 ? "+" : ""}${fmtNZD(totalPnL)}`}
          sub="All open forwards"
          color={totalPnL >= 0 ? "var(--status-positive)" : "var(--status-negative)"}
        />
      </div>

      {/* Tabs */}
      <Tabs
        tabs={TABS}
        activeTab={activeTab}
        onChange={setActiveTab}
      />

      {/* Tab content */}
      {activeTab === "orders"  && <FxOrdersTab />}
      {activeTab === "hedges"  && <HedgeTrackingTab />}
      {activeTab === "pnl"     && <FxPnLTab />}
      {activeTab === "rates"   && <RatesTab />}
    </div>
  );
}
