"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, AlertTriangle, CheckCircle2, XCircle, Clock } from "lucide-react";
import { MOCK_FUNDS, formatNZD, formatDate } from "@/lib/mock-data";
import { OMS_ORDERS } from "@/lib/oms-mock-data";
import type { OmsOrder, OmsOrderStatus } from "@/types/orders";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STATUS_STYLES: Record<OmsOrderStatus, { bg: string; color: string; label: string }> = {
  draft:              { bg: "rgba(148,163,184,0.1)",  color: "var(--altura-text-muted)",   label: "Draft" },
  pending_compliance: { bg: "rgba(245,158,11,0.12)",  color: "var(--status-warning)",       label: "Pending Review" },
  approved:           { bg: "rgba(59,130,246,0.1)",   color: "var(--status-info)",          label: "Approved" },
  rejected:           { bg: "rgba(239,68,68,0.15)",   color: "var(--status-negative)",      label: "Rejected" },
  sent_to_broker:     { bg: "rgba(59,130,246,0.15)",  color: "#60A5FA",                     label: "Sent" },
  partially_filled:   { bg: "rgba(245,158,11,0.15)",  color: "#FBBF24",                     label: "Partial" },
  filled:             { bg: "rgba(34,197,94,0.1)",    color: "var(--status-positive)",      label: "Filled" },
  settled:            { bg: "rgba(34,197,94,0.08)",   color: "var(--altura-text-muted)",    label: "Settled" },
  cancelled:          { bg: "rgba(239,68,68,0.08)",   color: "var(--altura-text-muted)",    label: "Cancelled" },
};

const DECISION_ICON = {
  auto_approved: CheckCircle2,
  pending_review: Clock,
  rejected: XCircle,
} as const;

const DECISION_COLOR = {
  auto_approved: "var(--status-positive)",
  pending_review: "var(--status-warning)",
  rejected: "var(--status-negative)",
} as const;

const FUND_LABEL: Record<string, string> = {
  "f-nzg": "NZG",
  "f-pif": "PIF",
  "f-ghf": "GHF",
};

// ─── Blotter summary metrics ───────────────────────────────────────────────────

function BlotterMetrics({ orders }: { orders: OmsOrder[] }) {
  const totalValue = orders.reduce((s, o) => s + o.estimated_value_nzd, 0);
  const pending = orders.filter((o) => o.status === "pending_compliance").length;
  const active = orders.filter((o) => ["approved", "sent_to_broker", "partially_filled"].includes(o.status)).length;
  const filled = orders.filter((o) => ["filled", "settled"].includes(o.status)).length;
  const rejected = orders.filter((o) => o.status === "rejected").length;

  return (
    <div className="grid grid-cols-5 gap-3">
      {[
        { label: "Total Orders", value: orders.length.toString(), color: "var(--altura-text-primary)" },
        { label: "Pending Review", value: pending.toString(), color: pending > 0 ? "var(--status-warning)" : "var(--altura-text-muted)", alert: pending > 0 },
        { label: "Active", value: active.toString(), color: active > 0 ? "var(--status-info)" : "var(--altura-text-muted)" },
        { label: "Filled / Settled", value: filled.toString(), color: "var(--status-positive)" },
        { label: "Total Value", value: formatNZD(totalValue, true), color: "var(--altura-gold)" },
      ].map((m) => (
        <div key={m.label} className="altura-card p-3"
          style={{ borderColor: m.alert ? "rgba(245,158,11,0.25)" : undefined }}>
          <div className="text-xs" style={{ color: "var(--altura-text-muted)" }}>{m.label}</div>
          <div className="text-xl font-semibold mt-1" style={{ color: m.color }}>{m.value}</div>
        </div>
      ))}
    </div>
  );
}

// ─── Filters bar ──────────────────────────────────────────────────────────────

interface Filters {
  fund: string;
  status: string;
  side: string;
}

function FiltersBar({ filters, onChange, allOrders }: {
  filters: Filters;
  onChange: (f: Filters) => void;
  allOrders: OmsOrder[];
}) {
  const set = (k: keyof Filters, v: string) => onChange({ ...filters, [k]: v });

  const statusGroups = [
    { key: "all",               label: "All" },
    { key: "pending_compliance",label: "Pending Review" },
    { key: "active",            label: "Active" },
    { key: "filled_settled",    label: "Filled / Settled" },
    { key: "rejected_cancelled",label: "Closed" },
  ];

  const countForGroup = (key: string) => {
    if (key === "all") return allOrders.length;
    if (key === "active") return allOrders.filter((o) => ["approved","sent_to_broker","partially_filled"].includes(o.status)).length;
    if (key === "filled_settled") return allOrders.filter((o) => ["filled","settled"].includes(o.status)).length;
    if (key === "rejected_cancelled") return allOrders.filter((o) => ["rejected","cancelled"].includes(o.status)).length;
    return allOrders.filter((o) => o.status === key).length;
  };

  return (
    <div className="flex items-center gap-4 flex-wrap">
      {/* Fund filter */}
      <div className="flex items-center gap-2">
        <label className="text-xs" style={{ color: "var(--altura-text-muted)" }}>Fund:</label>
        <select className="rounded border px-2 py-1 text-xs"
          style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)" }}
          value={filters.fund} onChange={(e) => set("fund", e.target.value)}>
          <option value="all">All Funds</option>
          {MOCK_FUNDS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
      </div>

      {/* Side filter */}
      <div className="flex items-center gap-2">
        <label className="text-xs" style={{ color: "var(--altura-text-muted)" }}>Side:</label>
        <select className="rounded border px-2 py-1 text-xs"
          style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)" }}
          value={filters.side} onChange={(e) => set("side", e.target.value)}>
          <option value="all">Buy &amp; Sell</option>
          <option value="buy">Buy only</option>
          <option value="sell">Sell only</option>
        </select>
      </div>

      {/* Status tabs */}
      <div className="flex gap-1 ml-auto">
        {statusGroups.map((g) => {
          const cnt = countForGroup(g.key);
          return (
            <button key={g.key} onClick={() => set("status", g.key)}
              className="rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors"
              style={{
                backgroundColor: filters.status === g.key ? "rgba(197,165,114,0.15)" : "rgba(255,255,255,0.04)",
                color: filters.status === g.key ? "var(--altura-gold)" : "var(--altura-text-muted)",
                border: `1px solid ${filters.status === g.key ? "var(--altura-gold-muted)" : "transparent"}`,
              }}>
              {g.label} {cnt > 0 && <span>({cnt})</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─── Order table ──────────────────────────────────────────────────────────────

function OrderTable({ orders }: { orders: OmsOrder[] }) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (orders.length === 0) {
    return (
      <div className="altura-card px-5 py-12 text-center text-sm" style={{ color: "var(--altura-text-muted)" }}>
        No orders match the selected filters
      </div>
    );
  }

  return (
    <div className="altura-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: `1px solid var(--altura-border)` }}>
              {["", "ID", "Fund", "Date", "Security", "Side", "Qty / Filled", "Value (NZD)", "Limit", "Broker", "Compliance", "Status"].map((h) => (
                <th key={h} className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider"
                  style={{ color: "var(--altura-text-muted)" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {orders.map((o, i) => {
              const isExpanded = expandedId === o.id;
              const s = STATUS_STYLES[o.status];
              const cr = o.compliance_result;
              const DecIcon = cr ? DECISION_ICON[cr.decision] : null;
              const fillPct = o.filled_quantity > 0 ? Math.round((o.filled_quantity / o.quantity) * 100) : 0;

              return (
                <>
                  <tr key={o.id}
                    className="cursor-pointer hover:bg-white/[0.02] transition-colors"
                    style={{
                      borderBottom: (!isExpanded && i < orders.length - 1) ? `1px solid var(--altura-border)` : undefined,
                      backgroundColor: o.status === "rejected" ? "rgba(239,68,68,0.025)"
                        : o.status === "pending_compliance" ? "rgba(245,158,11,0.015)" : undefined,
                    }}
                    onClick={() => setExpandedId(isExpanded ? null : o.id)}>
                    <td className="px-4 py-3 w-8">
                      {isExpanded
                        ? <ChevronDown className="h-3.5 w-3.5" style={{ color: "var(--altura-text-muted)" }} />
                        : <ChevronRight className="h-3.5 w-3.5" style={{ color: "var(--altura-text-muted)" }} />}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-medium" style={{ color: "var(--altura-gold)" }}>{o.id}</td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs font-bold" style={{ color: "var(--altura-text-secondary)" }}>
                        {FUND_LABEL[o.fund_id]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs" style={{ color: "var(--altura-text-muted)" }}>
                      {formatDate(o.created_at.slice(0, 10))}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-mono font-medium text-xs" style={{ color: "var(--altura-text-primary)" }}>{o.security_ticker}</div>
                      <div className="text-xs truncate max-w-[120px]" style={{ color: "var(--altura-text-muted)" }}>{o.security_name}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full px-2 py-0.5 text-xs font-semibold uppercase"
                        style={{
                          backgroundColor: o.side === "buy" ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)",
                          color: o.side === "buy" ? "var(--status-positive)" : "var(--status-negative)",
                        }}>
                        {o.side}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs" style={{ color: "var(--altura-text-secondary)" }}>
                      {o.quantity.toLocaleString()}
                      {o.filled_quantity > 0 && (
                        <>
                          <span style={{ color: "var(--altura-text-muted)" }}> / </span>
                          <span style={{ color: fillPct === 100 ? "var(--status-positive)" : "var(--status-warning)" }}>
                            {o.filled_quantity.toLocaleString()} ({fillPct}%)
                          </span>
                        </>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium" style={{ color: "var(--altura-gold)" }}>
                      {formatNZD(o.estimated_value_nzd, true)}
                    </td>
                    <td className="px-4 py-3 text-xs" style={{ color: "var(--altura-text-secondary)" }}>
                      {o.limit_price
                        ? `${o.currency !== "NZD" ? o.currency + " " : "$"}${o.limit_price.toFixed(2)}`
                        : <span style={{ color: "var(--altura-text-muted)" }}>MKT</span>}
                    </td>
                    <td className="px-4 py-3 text-xs" style={{ color: "var(--altura-text-secondary)" }}>{o.broker}</td>
                    <td className="px-4 py-3">
                      {cr && DecIcon && (
                        <span className="flex items-center gap-1 text-xs"
                          style={{ color: DECISION_COLOR[cr.decision] }}>
                          <DecIcon className="h-3.5 w-3.5" />
                          {cr.decision.replace(/_/g, " ")}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full px-2 py-0.5 text-xs font-medium"
                        style={{ backgroundColor: s.bg, color: s.color }}>
                        {s.label}
                      </span>
                    </td>
                  </tr>

                  {isExpanded && (
                    <tr key={`${o.id}-detail`}
                      style={{ borderBottom: i < orders.length - 1 ? `1px solid var(--altura-border)` : undefined }}>
                      <td colSpan={12} className="px-4 py-4"
                        style={{ backgroundColor: "var(--altura-navy-elevated)" }}>
                        <div className="grid grid-cols-3 gap-6 text-xs">
                          <div>
                            <div className="font-medium mb-2" style={{ color: "var(--altura-text-secondary)" }}>Order Details</div>
                            <div className="space-y-1">
                              {[
                                ["Type", o.order_type],
                                ["Price type", o.price_type],
                                ["Currency", o.currency],
                                ["FX rate", o.fx_rate_to_nzd.toFixed(4)],
                                ["Source", o.source],
                                ["Created by", o.created_by],
                              ].map(([k, v]) => (
                                <div key={k} className="flex justify-between gap-4">
                                  <span style={{ color: "var(--altura-text-muted)" }}>{k}</span>
                                  <span className="capitalize" style={{ color: "var(--altura-text-secondary)" }}>{v}</span>
                                </div>
                              ))}
                              {o.settlement_date && (
                                <div className="flex justify-between gap-4">
                                  <span style={{ color: "var(--altura-text-muted)" }}>Settlement</span>
                                  <span style={{ color: "var(--altura-text-secondary)" }}>{formatDate(o.settlement_date)}</span>
                                </div>
                              )}
                            </div>
                          </div>

                          <div>
                            <div className="font-medium mb-2" style={{ color: "var(--altura-text-secondary)" }}>
                              Compliance ({cr?.decision.replace(/_/g, " ") ?? "not evaluated"})
                            </div>
                            <div className="space-y-1.5">
                              {(cr?.rules_triggered.length ?? 0) === 0 ? (
                                <div className="flex items-center gap-1.5" style={{ color: "var(--status-positive)" }}>
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  No rules triggered
                                </div>
                              ) : (
                                cr?.rules_triggered.map((t) => (
                                  <div key={t.rule_id} className="flex items-start gap-1.5">
                                    {t.action === "reject"
                                      ? <XCircle className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" style={{ color: "var(--status-negative)" }} />
                                      : <AlertTriangle className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" style={{ color: "var(--status-warning)" }} />}
                                    <span style={{ color: "var(--altura-text-muted)" }}>{t.rule_name}</span>
                                  </div>
                                ))
                              )}
                              {cr?.reviewer_name && (
                                <div className="mt-2 pt-2 border-t" style={{ borderColor: "var(--altura-border)" }}>
                                  <span style={{ color: "var(--altura-text-secondary)" }}>
                                    {cr.reviewer_decision === "approved" ? "✓" : "✗"} {cr.reviewer_name}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>

                          <div>
                            <div className="font-medium mb-2" style={{ color: "var(--altura-text-secondary)" }}>
                              Fills ({o.fills.length})
                            </div>
                            {o.fills.length === 0 ? (
                              <span style={{ color: "var(--altura-text-muted)" }}>No fills yet</span>
                            ) : (
                              <div className="space-y-1.5">
                                {o.fills.map((fill) => (
                                  <div key={fill.id} className="flex items-center justify-between gap-4">
                                    <span style={{ color: "var(--altura-text-muted)" }}>
                                      {new Date(fill.fill_time).toLocaleTimeString("en-NZ", { hour: "2-digit", minute: "2-digit" })}
                                    </span>
                                    <span style={{ color: "var(--altura-text-primary)" }}>
                                      {fill.fill_quantity.toLocaleString()} × {fill.fill_price.toFixed(2)}
                                    </span>
                                    <span style={{ color: "var(--altura-text-muted)" }}>
                                      ${fill.commission}
                                    </span>
                                  </div>
                                ))}
                                {o.avg_fill_price && (
                                  <div className="pt-1 border-t flex justify-between" style={{ borderColor: "var(--altura-border)" }}>
                                    <span className="font-medium" style={{ color: "var(--altura-text-secondary)" }}>Avg fill</span>
                                    <span className="font-medium" style={{ color: "var(--altura-gold)" }}>
                                      {o.currency !== "NZD" ? `${o.currency} ` : "$"}{o.avg_fill_price.toFixed(2)}
                                    </span>
                                  </div>
                                )}
                              </div>
                            )}
                            {o.notes && (
                              <div className="mt-3 italic" style={{ color: "var(--altura-text-muted)" }}>"{o.notes}"</div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="px-5 py-3 border-t text-xs" style={{ borderColor: "var(--altura-border)", color: "var(--altura-text-muted)" }}>
        Showing {orders.length} order{orders.length !== 1 ? "s" : ""}
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function OrdersPage() {
  const [filters, setFilters] = useState<Filters>({ fund: "all", status: "all", side: "all" });

  const filteredOrders = OMS_ORDERS.filter((o) => {
    if (filters.fund !== "all" && o.fund_id !== filters.fund) return false;
    if (filters.side !== "all" && o.side !== filters.side) return false;
    switch (filters.status) {
      case "pending_compliance": return o.status === "pending_compliance";
      case "active": return ["approved", "sent_to_broker", "partially_filled"].includes(o.status);
      case "filled_settled": return ["filled", "settled"].includes(o.status);
      case "rejected_cancelled": return ["rejected", "cancelled"].includes(o.status);
      default: return true;
    }
  }).sort((a, b) => b.created_at.localeCompare(a.created_at));

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight" style={{ color: "var(--altura-text-primary)" }}>
            Orders
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--altura-text-secondary)" }}>
            Cross-fund order blotter — full lifecycle view
          </p>
        </div>
      </div>

      <BlotterMetrics orders={OMS_ORDERS} />
      <FiltersBar filters={filters} onChange={setFilters} allOrders={OMS_ORDERS} />
      <OrderTable orders={filteredOrders} />
    </div>
  );
}
