"use client";

import { useState } from "react";
import {
  ChevronDown, ChevronRight, AlertTriangle, CheckCircle2, XCircle, Clock,
  Plus, Building2, ArrowRight, Landmark, Briefcase,
} from "lucide-react";
import { MOCK_FUNDS, formatNZD, formatDate } from "@/lib/mock-data";
import {
  OMS_ORDERS,
  COMPLIANCE_ENGINE_RULES,
  INVESTABLE_UNIVERSES,
  FUND_AUM,
  getHoldingType,
  evaluateOrderCompliance,
  checkInvestableUniverse,
  routeOrder,
} from "@/lib/oms-mock-data";
import type {
  OmsOrder,
  OmsOrderStatus,
  HoldingType,
  OrderDestination,
  OrderRoutingResult,
} from "@/types/orders";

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

// Destination styling and icons
const DESTINATION_CONFIG: Record<OrderDestination, {
  label: string; bg: string; color: string; Icon: React.ElementType;
}> = {
  broker:      { label: "→ Broker",     bg: "rgba(59,130,246,0.1)",  color: "#60A5FA",                  Icon: Briefcase },
  operations:  { label: "→ Operations", bg: "rgba(197,165,114,0.1)", color: "var(--altura-gold)",        Icon: Building2 },
  back_office: { label: "→ Back Office",bg: "rgba(139,92,246,0.1)",  color: "#A78BFA",                  Icon: Landmark },
};

const HOLDING_TYPE_LABEL: Record<HoldingType, string> = {
  DIRECT_ASSET:  "Direct Asset",
  INTERNAL_FUND: "Internal Fund",
  EXTERNAL_FUND: "External Fund",
};

function getOrderDestination(order: OmsOrder): OrderDestination | null {
  const routedStatuses: OmsOrderStatus[] = ["approved", "sent_to_broker", "partially_filled", "filled", "settled"];
  if (!routedStatuses.includes(order.status)) return null;
  if (order.routing) return order.routing.destination;
  const ht = order.holding_type ?? getHoldingType(order.security_id);
  if (ht === "DIRECT_ASSET") return "broker";
  if (ht === "INTERNAL_FUND") return "operations";
  return "back_office";
}

// ─── Blotter summary metrics ───────────────────────────────────────────────────

function BlotterMetrics({ orders }: { orders: OmsOrder[] }) {
  const totalValue = orders.reduce((s, o) => s + o.estimated_value_nzd, 0);
  const pending = orders.filter((o) => o.status === "pending_compliance").length;
  const active = orders.filter((o) => ["approved", "sent_to_broker", "partially_filled"].includes(o.status)).length;
  const filled = orders.filter((o) => ["filled", "settled"].includes(o.status)).length;
  const fofCount = orders.filter((o) => o.holding_type && o.holding_type !== "DIRECT_ASSET").length;

  return (
    <div className="grid grid-cols-5 gap-3">
      {[
        { label: "Total Orders",    value: orders.length.toString(),      color: "var(--altura-text-primary)" },
        { label: "Pending Review",  value: pending.toString(),             color: pending > 0 ? "var(--status-warning)" : "var(--altura-text-muted)", alert: pending > 0 },
        { label: "Active",          value: active.toString(),              color: active > 0 ? "var(--status-info)" : "var(--altura-text-muted)" },
        { label: "Filled / Settled",value: filled.toString(),             color: "var(--status-positive)" },
        { label: "Fund of Funds",   value: fofCount.toString(),            color: "var(--altura-gold)" },
      ].map((m) => (
        <div key={m.label} className="altura-card p-3"
          style={{ borderColor: (m as { alert?: boolean }).alert ? "rgba(245,158,11,0.25)" : undefined }}>
          <div className="text-xs" style={{ color: "var(--altura-text-muted)" }}>{m.label}</div>
          <div className="text-xl font-semibold mt-1" style={{ color: m.color }}>{m.value}</div>
        </div>
      ))}
    </div>
  );
}

// ─── Filters bar ──────────────────────────────────────────────────────────────

interface Filters { fund: string; status: string; side: string; }

function FiltersBar({ filters, onChange, allOrders }: {
  filters: Filters; onChange: (f: Filters) => void; allOrders: OmsOrder[];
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
      <div className="flex items-center gap-2">
        <label className="text-xs" style={{ color: "var(--altura-text-muted)" }}>Fund:</label>
        <select className="rounded border px-2 py-1 text-xs"
          style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)" }}
          value={filters.fund} onChange={(e) => set("fund", e.target.value)}>
          <option value="all">All Funds</option>
          {MOCK_FUNDS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
      </div>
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

// ─── Order detail panel (expanded row) ───────────────────────────────────────

function OrderDetailPanel({ order }: { order: OmsOrder }) {
  const cr = order.compliance_result;
  const holdingType = order.holding_type ?? getHoldingType(order.security_id);
  const dest = getOrderDestination(order);
  const destConfig = dest ? DESTINATION_CONFIG[dest] : null;

  return (
    <div className="grid grid-cols-4 gap-6 text-xs">
      {/* Order details */}
      <div>
        <div className="font-medium mb-2" style={{ color: "var(--altura-text-secondary)" }}>Order Details</div>
        <div className="space-y-1">
          {[
            ["Type", order.order_type],
            ["Price type", order.price_type],
            ["Currency", order.currency],
            ["FX rate", order.fx_rate_to_nzd.toFixed(4)],
            ["Holding type", HOLDING_TYPE_LABEL[holdingType]],
            ["Source", order.source],
            ["Created by", order.created_by],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4">
              <span style={{ color: "var(--altura-text-muted)" }}>{k}</span>
              <span className="capitalize" style={{ color: "var(--altura-text-secondary)" }}>{v}</span>
            </div>
          ))}
          {order.settlement_date && (
            <div className="flex justify-between gap-4">
              <span style={{ color: "var(--altura-text-muted)" }}>Settlement</span>
              <span style={{ color: "var(--altura-text-secondary)" }}>{formatDate(order.settlement_date)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Compliance */}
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
              {cr.reviewer_notes && (
                <div className="mt-1 italic" style={{ color: "var(--altura-text-muted)" }}>"{cr.reviewer_notes}"</div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Routing */}
      <div>
        <div className="font-medium mb-2" style={{ color: "var(--altura-text-secondary)" }}>Order Routing</div>
        {destConfig ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2 rounded-md px-3 py-2"
              style={{ backgroundColor: destConfig.bg, border: `1px solid ${destConfig.color}40` }}>
              <destConfig.Icon className="h-4 w-4 flex-shrink-0" style={{ color: destConfig.color }} />
              <span className="font-medium" style={{ color: destConfig.color }}>{destConfig.label}</span>
            </div>
            <div style={{ color: "var(--altura-text-muted)" }}>
              {order.routing?.reason ?? `${HOLDING_TYPE_LABEL[holdingType]} — routed to ${dest}`}
            </div>
            {order.routing?.target_fund_id && (
              <div>
                <span style={{ color: "var(--altura-text-muted)" }}>Target fund: </span>
                <span className="font-mono" style={{ color: "var(--altura-gold)" }}>
                  {FUND_LABEL[order.routing.target_fund_id] ?? order.routing.target_fund_id}
                </span>
              </div>
            )}
            {order.routing?.external_manager && (
              <div>
                <span style={{ color: "var(--altura-text-muted)" }}>Administrator: </span>
                <span style={{ color: "var(--altura-text-secondary)" }}>{order.routing.external_manager}</span>
              </div>
            )}
          </div>
        ) : (
          <div style={{ color: "var(--altura-text-muted)" }}>
            {["pending_compliance", "draft"].includes(order.status)
              ? "Routing determined after compliance approval"
              : order.status === "rejected" || order.status === "cancelled"
              ? "Order not routed"
              : "—"}
          </div>
        )}
      </div>

      {/* Fills */}
      <div>
        <div className="font-medium mb-2" style={{ color: "var(--altura-text-secondary)" }}>
          Fills ({order.fills.length})
        </div>
        {order.fills.length === 0 ? (
          <span style={{ color: "var(--altura-text-muted)" }}>No fills yet</span>
        ) : (
          <div className="space-y-1.5">
            {order.fills.map((fill) => (
              <div key={fill.id} className="flex items-center justify-between gap-4">
                <span style={{ color: "var(--altura-text-muted)" }}>
                  {new Date(fill.fill_time).toLocaleTimeString("en-NZ", { hour: "2-digit", minute: "2-digit" })}
                </span>
                <span style={{ color: "var(--altura-text-primary)" }}>
                  {fill.fill_quantity.toLocaleString()} × {fill.fill_price.toFixed(2)}
                </span>
                <span style={{ color: "var(--altura-text-muted)" }}>${fill.commission}</span>
              </div>
            ))}
            {order.avg_fill_price && (
              <div className="pt-1 border-t flex justify-between" style={{ borderColor: "var(--altura-border)" }}>
                <span className="font-medium" style={{ color: "var(--altura-text-secondary)" }}>Avg fill</span>
                <span className="font-medium" style={{ color: "var(--altura-gold)" }}>
                  {order.currency !== "NZD" ? `${order.currency} ` : "$"}{order.avg_fill_price.toFixed(2)}
                </span>
              </div>
            )}
          </div>
        )}
        {order.notes && (
          <div className="mt-3 italic" style={{ color: "var(--altura-text-muted)" }}>"{order.notes}"</div>
        )}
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
              {["", "ID", "Fund", "Date", "Security", "Side", "Qty / Filled", "Value (NZD)", "Limit", "Compliance", "Route", "Status"].map((h) => (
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
              const dest = getOrderDestination(o);
              const destCfg = dest ? DESTINATION_CONFIG[dest] : null;
              const holdingType = o.holding_type ?? getHoldingType(o.security_id);

              return (
                <>
                  <tr key={o.id}
                    className="cursor-pointer hover:bg-white/[0.02] transition-colors"
                    style={{
                      borderBottom: (!isExpanded && i < orders.length - 1) ? `1px solid var(--altura-border)` : undefined,
                      backgroundColor: o.status === "rejected" ? "rgba(239,68,68,0.025)"
                        : o.status === "pending_compliance" ? "rgba(245,158,11,0.015)"
                        : holdingType !== "DIRECT_ASSET" ? "rgba(197,165,114,0.02)"
                        : undefined,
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
                      <div className="text-xs truncate max-w-[100px]" style={{ color: "var(--altura-text-muted)" }}>{o.security_name}</div>
                      {holdingType !== "DIRECT_ASSET" && (
                        <div className="text-xs mt-0.5 font-medium"
                          style={{ color: holdingType === "INTERNAL_FUND" ? "var(--altura-gold)" : "#A78BFA" }}>
                          {holdingType === "INTERNAL_FUND" ? "Internal" : "External"}
                        </div>
                      )}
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
                      {destCfg ? (
                        <span className="flex items-center gap-1 text-xs font-medium rounded-full px-2 py-0.5 w-fit"
                          style={{ backgroundColor: destCfg.bg, color: destCfg.color }}>
                          <destCfg.Icon className="h-3 w-3" />
                          {destCfg.label.replace("→ ", "")}
                        </span>
                      ) : (
                        <span style={{ color: "var(--altura-text-muted)" }} className="text-xs">—</span>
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
                        <OrderDetailPanel order={o} />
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

// ─── New Order modal ──────────────────────────────────────────────────────────

interface NewOrderFormState {
  fund_id: string;
  security_id: string;
  security_ticker: string;
  security_name: string;
  side: "buy" | "sell";
  quantity: string;
  price_type: "market" | "limit";
  limit_price: string;
  currency: string;
  holding_type: HoldingType;
  broker: string;
  notes: string;
}

type PipelineStage = "idle" | "universe" | "compliance" | "routing" | "done";

interface PipelineResult {
  universe: { passed: boolean; reason: string; universe_name?: string };
  compliance: { decision: string; rules: string[] };
  routing: OrderRoutingResult | null;
}

const MOCK_SECURITIES = [
  { id: "s-fph",          ticker: "FPH.NZ",           name: "Fisher & Paykel Healthcare",   currency: "NZD", holding_type: "DIRECT_ASSET" as HoldingType },
  { id: "s-spk",          ticker: "SPK.NZ",            name: "Spark New Zealand",             currency: "NZD", holding_type: "DIRECT_ASSET" as HoldingType },
  { id: "s-aia",          ticker: "AIA.NZ",            name: "Auckland International Airport",currency: "NZD", holding_type: "DIRECT_ASSET" as HoldingType },
  { id: "s-msft",         ticker: "MSFT",              name: "Microsoft Corporation",          currency: "USD", holding_type: "DIRECT_ASSET" as HoldingType },
  { id: "s-nzgb28",       ticker: "NZGB28",            name: "NZ Govt Bond 4.50% 2028",        currency: "NZD", holding_type: "DIRECT_ASSET" as HoldingType },
  { id: "s-pif-internal", ticker: "PIF (Internal)",    name: "Pacific Income Fund — Internal", currency: "NZD", holding_type: "INTERNAL_FUND" as HoldingType },
  { id: "s-nzg-internal", ticker: "NZG (Internal)",    name: "NZ Growth Fund — Internal",      currency: "NZD", holding_type: "INTERNAL_FUND" as HoldingType },
  { id: "s-msci-world",   ticker: "MSCI WORLD ETF",    name: "iShares MSCI World ETF",         currency: "USD", holding_type: "EXTERNAL_FUND" as HoldingType },
];

function NewOrderModal({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState<NewOrderFormState>({
    fund_id: "f-nzg",
    security_id: "s-fph",
    security_ticker: "FPH.NZ",
    security_name: "Fisher & Paykel Healthcare",
    side: "buy",
    quantity: "10000",
    price_type: "limit",
    limit_price: "22.50",
    currency: "NZD",
    holding_type: "DIRECT_ASSET",
    broker: "Forsyth Barr",
    notes: "",
  });

  const [stage, setStage] = useState<PipelineStage>("idle");
  const [result, setResult] = useState<PipelineResult | null>(null);

  const setField = (k: keyof NewOrderFormState, v: string) => setForm((p) => ({ ...p, [k]: v }));

  const handleSecurityChange = (secId: string) => {
    const sec = MOCK_SECURITIES.find((s) => s.id === secId);
    if (!sec) return;
    setForm((p) => ({
      ...p,
      security_id: sec.id,
      security_ticker: sec.ticker,
      security_name: sec.name,
      currency: sec.currency,
      holding_type: sec.holding_type,
    }));
  };

  const runPipeline = () => {
    setStage("universe");
    const qty = parseFloat(form.quantity) || 0;
    const price = parseFloat(form.limit_price) || 22.50;
    const valueNZD = qty * price * (form.currency === "USD" ? 1.626 : 1);
    const fundAum = FUND_AUM[form.fund_id] ?? 100_000_000;

    // Stage 1: universe check
    setTimeout(() => {
      const uResult = checkInvestableUniverse(
        { security_id: form.security_id, fund_id: form.fund_id },
        INVESTABLE_UNIVERSES
      );

      if (!uResult.passed) {
        setResult({
          universe: { passed: false, reason: uResult.reason, universe_name: uResult.universe_name },
          compliance: { decision: "blocked", rules: ["Order blocked by universe check"] },
          routing: null,
        });
        setStage("done");
        return;
      }

      // Stage 2: compliance
      setStage("compliance");
      setTimeout(() => {
        const cr = evaluateOrderCompliance(
          "NEW-ORDER",
          {
            order_value_nzd: valueNZD,
            fund_aum_nzd: fundAum,
            position_weight_post_trade: 5.0,
            asset_class: form.holding_type === "DIRECT_ASSET" ? "equity" : "equity",
            order_side: form.side,
            security_currency: form.currency,
            security_exchange: form.currency === "NZD" ? "NZX" : "NASDAQ",
            broker: form.broker,
            order_source: "manual",
          },
          COMPLIANCE_ENGINE_RULES
        );

        // Stage 3: routing
        setStage("routing");
        setTimeout(() => {
          let routing: OrderRoutingResult | null = null;
          if (cr.decision !== "rejected") {
            routing = routeOrder(
              { id: "NEW-ORDER", security_id: form.security_id, status: "approved" },
              form.holding_type
            );
          }

          setResult({
            universe: { passed: true, reason: uResult.reason },
            compliance: {
              decision: cr.decision,
              rules: cr.rules_triggered.map((r) => `${r.rule_name} (${r.action.replace(/_/g, " ")})`),
            },
            routing,
          });
          setStage("done");
        }, 600);
      }, 700);
    }, 600);
  };

  const destCfg = result?.routing ? DESTINATION_CONFIG[result.routing.destination] : null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end"
      style={{ backgroundColor: "rgba(0,0,0,0.5)" }}>
      <div className="h-full w-full max-w-2xl overflow-y-auto"
        style={{ backgroundColor: "var(--altura-navy-elevated)", borderLeft: "1px solid var(--altura-border)" }}>
        <div className="px-6 py-5 border-b flex items-center justify-between"
          style={{ borderColor: "var(--altura-border)" }}>
          <div>
            <h2 className="text-base font-semibold" style={{ color: "var(--altura-text-primary)" }}>New Order</h2>
            <p className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>
              Universe check → Compliance gate → Route
            </p>
          </div>
          <button onClick={onClose} className="text-xl leading-none" style={{ color: "var(--altura-text-muted)" }}>×</button>
        </div>

        <div className="px-6 py-5 space-y-4">
          {/* Form */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs mb-1.5" style={{ color: "var(--altura-text-muted)" }}>Fund</label>
              <select className="w-full rounded border px-3 py-2 text-sm"
                style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)" }}
                value={form.fund_id} onChange={(e) => setField("fund_id", e.target.value)}>
                {MOCK_FUNDS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs mb-1.5" style={{ color: "var(--altura-text-muted)" }}>Security</label>
              <select className="w-full rounded border px-3 py-2 text-sm"
                style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)" }}
                value={form.security_id} onChange={(e) => handleSecurityChange(e.target.value)}>
                <optgroup label="Direct Assets">
                  {MOCK_SECURITIES.filter((s) => s.holding_type === "DIRECT_ASSET").map((s) => (
                    <option key={s.id} value={s.id}>{s.ticker} — {s.name}</option>
                  ))}
                </optgroup>
                <optgroup label="Internal Funds">
                  {MOCK_SECURITIES.filter((s) => s.holding_type === "INTERNAL_FUND").map((s) => (
                    <option key={s.id} value={s.id}>{s.ticker}</option>
                  ))}
                </optgroup>
                <optgroup label="External Funds">
                  {MOCK_SECURITIES.filter((s) => s.holding_type === "EXTERNAL_FUND").map((s) => (
                    <option key={s.id} value={s.id}>{s.ticker} — {s.name}</option>
                  ))}
                </optgroup>
              </select>
            </div>
          </div>

          {/* Holding type badge */}
          <div className="flex items-center gap-2">
            <span className="text-xs" style={{ color: "var(--altura-text-muted)" }}>Holding type:</span>
            <span className="rounded-full px-2.5 py-0.5 text-xs font-medium"
              style={{
                backgroundColor: form.holding_type === "DIRECT_ASSET" ? "rgba(59,130,246,0.1)"
                  : form.holding_type === "INTERNAL_FUND" ? "rgba(197,165,114,0.1)" : "rgba(139,92,246,0.1)",
                color: form.holding_type === "DIRECT_ASSET" ? "#60A5FA"
                  : form.holding_type === "INTERNAL_FUND" ? "var(--altura-gold)" : "#A78BFA",
              }}>
              {HOLDING_TYPE_LABEL[form.holding_type]}
            </span>
            {form.holding_type === "DIRECT_ASSET" && <span className="text-xs" style={{ color: "var(--altura-text-muted)" }}>→ Broker after approval</span>}
            {form.holding_type === "INTERNAL_FUND" && <span className="text-xs" style={{ color: "var(--altura-text-muted)" }}>→ Operations after approval</span>}
            {form.holding_type === "EXTERNAL_FUND" && <span className="text-xs" style={{ color: "var(--altura-text-muted)" }}>→ Back Office after approval</span>}
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-xs mb-1.5" style={{ color: "var(--altura-text-muted)" }}>Side</label>
              <select className="w-full rounded border px-3 py-2 text-sm"
                style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)" }}
                value={form.side} onChange={(e) => setField("side", e.target.value as "buy" | "sell")}>
                <option value="buy">Buy</option>
                <option value="sell">Sell</option>
              </select>
            </div>
            <div>
              <label className="block text-xs mb-1.5" style={{ color: "var(--altura-text-muted)" }}>Quantity</label>
              <input className="w-full rounded border px-3 py-2 text-sm"
                style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)" }}
                type="number" value={form.quantity} onChange={(e) => setField("quantity", e.target.value)} />
            </div>
            <div>
              <label className="block text-xs mb-1.5" style={{ color: "var(--altura-text-muted)" }}>Limit price ({form.currency})</label>
              <input className="w-full rounded border px-3 py-2 text-sm"
                style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)" }}
                type="number" step="0.01" value={form.limit_price}
                onChange={(e) => setField("limit_price", e.target.value)}
                disabled={form.price_type === "market"} />
            </div>
          </div>

          <div>
            <label className="block text-xs mb-1.5" style={{ color: "var(--altura-text-muted)" }}>Notes</label>
            <input className="w-full rounded border px-3 py-2 text-sm"
              style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)" }}
              placeholder="Optional order notes..."
              value={form.notes} onChange={(e) => setField("notes", e.target.value)} />
          </div>

          {/* Pipeline button */}
          <button
            disabled={stage !== "idle" && stage !== "done"}
            className="w-full rounded-lg px-4 py-2.5 text-sm font-medium transition-colors"
            style={{
              backgroundColor: stage === "idle" || stage === "done" ? "var(--altura-gold)" : "rgba(197,165,114,0.2)",
              color: stage === "idle" || stage === "done" ? "var(--altura-navy)" : "var(--altura-gold)",
            }}
            onClick={stage === "done" ? () => { setStage("idle"); setResult(null); } : runPipeline}>
            {stage === "idle" ? "Run Compliance Pipeline" : stage === "done" ? "Reset" : "Running..."}
          </button>

          {/* Pipeline visualization */}
          {stage !== "idle" && (
            <div className="space-y-3">
              <div className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--altura-text-muted)" }}>
                Order Pipeline
              </div>

              {/* Step 1: Universe check */}
              <PipelineStep
                label="1. Investable Universe Check"
                status={stage === "universe" ? "running" : result ? (result.universe.passed ? "pass" : "fail") : "pending"}
                detail={result ? result.universe.reason : undefined}
                subDetail={!result?.universe.passed && result?.universe.universe_name
                  ? `Universe: ${result.universe.universe_name}` : undefined}
              />

              <ArrowRight className="h-3 w-3 mx-auto" style={{ color: "var(--altura-text-muted)" }} />

              {/* Step 2: Compliance rules */}
              <PipelineStep
                label="2. Compliance Rules Engine"
                status={
                  stage === "universe" ? "pending"
                  : stage === "compliance" ? "running"
                  : result?.compliance.decision === "blocked" ? "blocked"
                  : result?.compliance.decision === "rejected" ? "fail"
                  : result?.compliance.decision === "auto_approved" ? "pass"
                  : result ? "warn"
                  : "pending"
                }
                detail={result?.compliance.decision
                  ? result.compliance.decision.replace(/_/g, " ")
                  : undefined}
                rules={result?.compliance.rules}
              />

              <ArrowRight className="h-3 w-3 mx-auto" style={{ color: "var(--altura-text-muted)" }} />

              {/* Step 3: Routing */}
              <PipelineStep
                label="3. Order Routing"
                status={
                  stage === "universe" || stage === "compliance" ? "pending"
                  : stage === "routing" ? "running"
                  : result?.routing ? "pass"
                  : result ? "blocked"
                  : "pending"
                }
                detail={result?.routing
                  ? `${DESTINATION_CONFIG[result.routing.destination].label} — ${HOLDING_TYPE_LABEL[result.routing.holding_type]}`
                  : result ? "Not routed — order rejected or blocked" : undefined}
                destCfg={destCfg ?? undefined}
              />
            </div>
          )}

          {/* Submit (only show when pipeline passed) */}
          {stage === "done" && result?.routing && (
            <div className="border-t pt-4 space-y-3" style={{ borderColor: "var(--altura-border)" }}>
              <div className="text-xs" style={{ color: "var(--altura-text-muted)" }}>
                {result.compliance.decision === "auto_approved"
                  ? "Order will be auto-approved and routed immediately."
                  : "Order will be submitted to compliance queue for manual review before routing."}
              </div>
              <button
                onClick={onClose}
                className="w-full rounded-lg px-4 py-2.5 text-sm font-medium border"
                style={{
                  backgroundColor: "rgba(34,197,94,0.1)",
                  borderColor: "rgba(34,197,94,0.3)",
                  color: "var(--status-positive)",
                }}>
                Submit Order
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Pipeline step component ──────────────────────────────────────────────────

function PipelineStep({ label, status, detail, subDetail, rules, destCfg }: {
  label: string;
  status: "pending" | "running" | "pass" | "fail" | "warn" | "blocked";
  detail?: string;
  subDetail?: string;
  rules?: string[];
  destCfg?: { label: string; bg: string; color: string; Icon: React.ElementType };
}) {
  const STATUS_CFG = {
    pending: { bg: "rgba(148,163,184,0.06)", border: "var(--altura-border)", dot: "var(--altura-text-muted)", label: "Waiting" },
    running: { bg: "rgba(59,130,246,0.06)",  border: "rgba(59,130,246,0.3)", dot: "#60A5FA", label: "Running..." },
    pass:    { bg: "rgba(34,197,94,0.06)",   border: "rgba(34,197,94,0.25)", dot: "var(--status-positive)", label: "Passed" },
    fail:    { bg: "rgba(239,68,68,0.06)",   border: "rgba(239,68,68,0.25)", dot: "var(--status-negative)", label: "Failed" },
    warn:    { bg: "rgba(245,158,11,0.06)",  border: "rgba(245,158,11,0.25)",dot: "var(--status-warning)", label: "Review Required" },
    blocked: { bg: "rgba(148,163,184,0.04)", border: "var(--altura-border)", dot: "var(--altura-text-muted)", label: "Blocked" },
  };
  const cfg = STATUS_CFG[status];
  return (
    <div className="rounded-lg border px-4 py-3"
      style={{ backgroundColor: cfg.bg, borderColor: cfg.border }}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium" style={{ color: "var(--altura-text-primary)" }}>{label}</span>
        <span className="text-xs font-medium rounded-full px-2 py-0.5"
          style={{ backgroundColor: cfg.bg, color: cfg.dot, border: `1px solid ${cfg.border}` }}>
          {cfg.label}
        </span>
      </div>
      {detail && (
        <div className="mt-1 text-xs capitalize" style={{ color: "var(--altura-text-secondary)" }}>{detail}</div>
      )}
      {subDetail && (
        <div className="mt-0.5 text-xs" style={{ color: "var(--altura-text-muted)" }}>{subDetail}</div>
      )}
      {rules && rules.length > 0 && (
        <div className="mt-1.5 space-y-0.5">
          {rules.map((r, i) => (
            <div key={i} className="text-xs" style={{ color: "var(--altura-text-muted)" }}>· {r}</div>
          ))}
        </div>
      )}
      {destCfg && (
        <div className="mt-2 flex items-center gap-2 text-xs font-medium"
          style={{ color: destCfg.color }}>
          <destCfg.Icon className="h-3.5 w-3.5" />
          {destCfg.label}
        </div>
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function OrdersPage() {
  const [filters, setFilters] = useState<Filters>({ fund: "all", status: "all", side: "all" });
  const [showNewOrder, setShowNewOrder] = useState(false);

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
        <button
          onClick={() => setShowNewOrder(true)}
          className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors"
          style={{ backgroundColor: "rgba(197,165,114,0.12)", color: "var(--altura-gold)", border: "1px solid var(--altura-gold-muted)" }}>
          <Plus className="h-4 w-4" />
          New Order
        </button>
      </div>

      <BlotterMetrics orders={OMS_ORDERS} />
      <FiltersBar filters={filters} onChange={setFilters} allOrders={OMS_ORDERS} />
      <OrderTable orders={filteredOrders} />

      {showNewOrder && <NewOrderModal onClose={() => setShowNewOrder(false)} />}
    </div>
  );
}
