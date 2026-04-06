"use client";

import { useState, useMemo } from "react";
import {
  CheckCircle2, XCircle, Clock, AlertTriangle, ChevronDown, ChevronRight,
  Check, X, Send, BarChart3, ArrowDownToLine, Building2, Landmark, Briefcase,
  RotateCcw,
} from "lucide-react";
import { Tabs } from "@/components/ui/Tabs";
import { formatNZD, formatDate } from "@/lib/mock-data";
import {
  OMS_ORDERS,
  BROKERS,
  FUND_SHORT,
  type BrokerConfig,
} from "@/lib/oms-mock-data";
import type { OmsOrder, OmsOrderStatus } from "@/types/orders";

// ─── Shared helpers ────────────────────────────────────────────────────────────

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
      style={{ backgroundColor: s.bg, color: s.color }}>{s.label}</span>
  );
}

/** Infer exchange from order type + currency for broker capability check. */
function getOrderExchange(order: OmsOrder): string {
  if (order.order_type === "fixed_income") return "Fixed Income";
  if (order.order_type === "fx_spot" || order.order_type === "fx_forward") return "FX";
  if (order.order_type === "derivative") return order.currency === "NZD" ? "NZX" : "CBOE";
  if (order.currency === "AUD") return "ASX";
  if (order.currency === "USD") return "NYSE";
  return "NZX";
}

function canBrokerTrade(broker: BrokerConfig, order: OmsOrder): boolean {
  return broker.exchanges.includes(getOrderExchange(order));
}

/** Derive compliance decision display from existing order data. */
function complianceLabel(order: OmsOrder): { text: string; color: string; bg: string } {
  const cr = order.compliance_result;
  if (!cr) return { text: "Not evaluated", color: "var(--altura-text-muted)", bg: "rgba(255,255,255,0.04)" };
  if (cr.decision === "auto_approved") {
    const rule = cr.rules_triggered[0];
    const ruleShort = rule ? rule.rule_name.replace(/—.*/, "").trim() : "rules passed";
    return { text: `Auto (${ruleShort})`, color: "var(--status-positive)", bg: "rgba(34,197,94,0.1)" };
  }
  if (cr.decision === "rejected")
    return { text: "Rejected", color: "var(--status-negative)", bg: "rgba(239,68,68,0.15)" };
  // pending_review
  if (cr.reviewer_decision === "approved")
    return { text: cr.reviewer_name ?? "Approved", color: "var(--status-positive)", bg: "rgba(34,197,94,0.1)" };
  if (cr.reviewer_decision === "rejected")
    return { text: `Rejected by ${cr.reviewer_name ?? "reviewer"}`, color: "var(--status-negative)", bg: "rgba(239,68,68,0.15)" };
  return { text: "Needs Review", color: "var(--status-warning)", bg: "rgba(245,158,11,0.12)" };
}

const ACTIVE_BROKERS = BROKERS.filter((b) => b.status === "active");

// ─── Clickable summary card ────────────────────────────────────────────────────

function SummaryCard({
  label, value, color, active, onClick,
}: { label: string; value: number | string; color: string; active: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className="altura-card p-4 text-left w-full transition-all"
      style={{ borderColor: active ? color : undefined, outline: active ? `1px solid ${color}` : undefined }}>
      <div className="text-xs mb-1" style={{ color: "var(--altura-text-muted)" }}>{label}</div>
      <div className="text-2xl font-semibold" style={{ color }}>{value}</div>
    </button>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// TAB 1 — ORDER QUEUE
// ═══════════════════════════════════════════════════════════════════════════════

type QueueFilter = "all" | "pending_compliance" | "pending_routing" | "approved_ready" | "rejected";

function OrderQueueTab() {
  const [cardFilter, setCardFilter] = useState<QueueFilter>("all");
  const [fundFilter, setFundFilter] = useState("all");
  const [sideFilter, setSideFilter] = useState("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showBrokerPicker, setShowBrokerPicker] = useState(false);
  // Local state: orderId → broker name (routing assigned in UI)
  const [localRouting, setLocalRouting] = useState<Record<string, string>>({});
  // Local state: orderId → approved in UI
  const [localApproved, setLocalApproved] = useState<Set<string>>(new Set());
  const [routeError, setRouteError] = useState<{ broker: string; orders: string[] } | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const queueOrders = useMemo(() => OMS_ORDERS.filter((o) =>
    ["draft", "pending_compliance", "approved"].includes(o.status)
  ), []);

  function getEffectiveStatus(o: OmsOrder): OmsOrderStatus {
    if (localApproved.has(o.id) && o.status === "pending_compliance") return "approved";
    return o.status;
  }

  function hasRouting(o: OmsOrder): boolean {
    if (localRouting[o.id]) return true;
    if (o.broker && o.broker !== "" && !o.broker.startsWith("N/A")) return true;
    if (o.routing) return true;
    return false;
  }

  function getDisplayBroker(o: OmsOrder): string {
    if (localRouting[o.id]) return localRouting[o.id];
    if (o.routing) {
      if (o.routing.destination === "operations") return "→ Operations";
      if (o.routing.destination === "back_office") return "→ Back Office";
    }
    if (o.broker && o.broker !== "" && !o.broker.startsWith("N/A")) return o.broker;
    return "";
  }

  const filtered = useMemo(() => {
    let orders = queueOrders;

    // Card filter
    if (cardFilter === "pending_compliance") {
      orders = orders.filter((o) => getEffectiveStatus(o) === "pending_compliance");
    } else if (cardFilter === "pending_routing") {
      orders = orders.filter((o) => getEffectiveStatus(o) === "approved" && !hasRouting(o));
    } else if (cardFilter === "approved_ready") {
      orders = orders.filter((o) => getEffectiveStatus(o) === "approved" && hasRouting(o));
    } else if (cardFilter === "rejected") {
      orders = OMS_ORDERS.filter((o) => o.status === "rejected");
    }

    if (fundFilter !== "all") orders = orders.filter((o) => o.fund_id === fundFilter);
    if (sideFilter !== "all") orders = orders.filter((o) => o.side === sideFilter);
    return orders;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queueOrders, cardFilter, fundFilter, sideFilter, localApproved, localRouting]);

  // Counts for summary cards
  const pendingComplianceCount = queueOrders.filter((o) => getEffectiveStatus(o) === "pending_compliance").length;
  const pendingRoutingCount    = queueOrders.filter((o) => getEffectiveStatus(o) === "approved" && !hasRouting(o)).length;
  const approvedReadyCount     = queueOrders.filter((o) => getEffectiveStatus(o) === "approved" && hasRouting(o)).length;
  const rejectedCount          = OMS_ORDERS.filter((o) => o.status === "rejected").length;

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function selectAll() {
    const routeable = filtered.filter((o) => getEffectiveStatus(o) === "approved" && !hasRouting(o));
    setSelected(new Set(routeable.map((o) => o.id)));
  }

  function clearSelection() { setSelected(new Set()); }

  function assignBroker(brokerName: string) {
    const broker = ACTIVE_BROKERS.find((b) => b.name === brokerName)!;
    const selectedOrders = filtered.filter((o) => selected.has(o.id));
    const failed: string[] = [];
    const routed: string[] = [];

    for (const order of selectedOrders) {
      if (canBrokerTrade(broker, order)) {
        routed.push(order.id);
      } else {
        failed.push(`${order.id} (${order.security_ticker} — ${getOrderExchange(order)})`);
      }
    }

    if (routed.length > 0) {
      setLocalRouting((prev) => {
        const next = { ...prev };
        routed.forEach((id) => { next[id] = brokerName; });
        return next;
      });
    }

    if (failed.length > 0) {
      setRouteError({ broker: brokerName, orders: failed });
    } else {
      setRouteError(null);
    }

    setSelected(new Set());
    setShowBrokerPicker(false);
  }

  function approveOrder(id: string) {
    setLocalApproved((prev) => { const next = new Set(prev); next.add(id); return next; });
  }

  const selectableCount = filtered.filter(
    (o) => getEffectiveStatus(o) === "approved" && !hasRouting(o)
  ).length;

  return (
    <div className="space-y-4">
      {/* Summary cards */}
      <div className="grid grid-cols-5 gap-3">
        <SummaryCard label="Total in Queue" value={queueOrders.length}
          color="var(--altura-text-primary)" active={cardFilter === "all"}
          onClick={() => setCardFilter(cardFilter === "all" ? "all" : "all")} />
        <SummaryCard label="Pending Compliance" value={pendingComplianceCount}
          color={pendingComplianceCount > 0 ? "var(--status-warning)" : "var(--altura-text-muted)"}
          active={cardFilter === "pending_compliance"}
          onClick={() => setCardFilter(cardFilter === "pending_compliance" ? "all" : "pending_compliance")} />
        <SummaryCard label="Pending Routing" value={pendingRoutingCount}
          color={pendingRoutingCount > 0 ? "var(--status-info)" : "var(--altura-text-muted)"}
          active={cardFilter === "pending_routing"}
          onClick={() => setCardFilter(cardFilter === "pending_routing" ? "all" : "pending_routing")} />
        <SummaryCard label="Approved & Ready" value={approvedReadyCount}
          color="var(--status-positive)" active={cardFilter === "approved_ready"}
          onClick={() => setCardFilter(cardFilter === "approved_ready" ? "all" : "approved_ready")} />
        <SummaryCard label="Rejected" value={rejectedCount}
          color={rejectedCount > 0 ? "var(--status-negative)" : "var(--altura-text-muted)"}
          active={cardFilter === "rejected"}
          onClick={() => setCardFilter(cardFilter === "rejected" ? "all" : "rejected")} />
      </div>

      {/* Route error toast */}
      {routeError && (
        <div className="rounded-lg border px-4 py-3 text-sm flex items-start gap-3"
          style={{ borderColor: "rgba(239,68,68,0.35)", backgroundColor: "rgba(239,68,68,0.08)" }}>
          <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5" style={{ color: "var(--status-negative)" }} />
          <div className="flex-1">
            <div className="font-medium mb-1" style={{ color: "var(--status-negative)" }}>
              These orders failed to route to {routeError.broker} — it cannot trade these security types:
            </div>
            <ul className="text-xs space-y-0.5" style={{ color: "var(--altura-text-muted)" }}>
              {routeError.orders.map((o) => <li key={o}>• {o}</li>)}
            </ul>
            <div className="text-xs mt-1" style={{ color: "var(--altura-text-muted)" }}>
              These orders remain in the queue with Route = Pending.
            </div>
          </div>
          <button onClick={() => setRouteError(null)}>
            <X className="h-4 w-4" style={{ color: "var(--altura-text-muted)" }} />
          </button>
        </div>
      )}

      {/* Filters + batch action bar */}
      <div className="flex items-center gap-3 flex-wrap">
        <select value={fundFilter} onChange={(e) => setFundFilter(e.target.value)}
          className="rounded border px-2 py-1.5 text-xs"
          style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)" }}>
          <option value="all">All Funds</option>
          {Object.entries(FUND_SHORT).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <select value={sideFilter} onChange={(e) => setSideFilter(e.target.value)}
          className="rounded border px-2 py-1.5 text-xs"
          style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)" }}>
          <option value="all">Buy &amp; Sell</option>
          <option value="buy">Buy only</option>
          <option value="sell">Sell only</option>
        </select>

        <div className="ml-auto flex items-center gap-2">
          {selectableCount > 0 && selected.size === 0 && (
            <button onClick={selectAll}
              className="text-xs px-3 py-1.5 rounded border"
              style={{ borderColor: "var(--altura-border)", color: "var(--altura-text-muted)" }}>
              Select all pending routing ({selectableCount})
            </button>
          )}
          {selected.size > 0 && (
            <>
              <span className="text-xs" style={{ color: "var(--altura-text-muted)" }}>{selected.size} selected</span>
              <button onClick={clearSelection}
                className="text-xs px-2 py-1.5 rounded border"
                style={{ borderColor: "var(--altura-border)", color: "var(--altura-text-muted)" }}>
                Clear
              </button>
              <div className="relative">
                <button onClick={() => setShowBrokerPicker((v) => !v)}
                  className="flex items-center gap-2 text-xs px-3 py-1.5 rounded font-medium"
                  style={{ backgroundColor: "var(--altura-gold)", color: "var(--altura-navy)" }}>
                  <Send className="h-3.5 w-3.5" />
                  Route {selected.size} {selected.size === 1 ? "order" : "orders"}
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                {showBrokerPicker && (
                  <div className="absolute right-0 top-full mt-1 z-20 rounded-lg border shadow-xl overflow-hidden"
                    style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", minWidth: 200 }}>
                    <div className="px-3 py-2 text-xs font-medium border-b"
                      style={{ borderColor: "var(--altura-border)", color: "var(--altura-text-muted)" }}>
                      Select broker
                    </div>
                    {ACTIVE_BROKERS.map((b) => (
                      <button key={b.id} onClick={() => assignBroker(b.name)}
                        className="w-full text-left px-3 py-2.5 text-xs hover:bg-white/[0.04] transition-colors"
                        style={{ color: "var(--altura-text-secondary)" }}>
                        <div className="font-medium" style={{ color: "var(--altura-text-primary)" }}>{b.name}</div>
                        <div className="flex flex-wrap gap-1 mt-0.5">
                          {b.markets_served.map((m) => (
                            <span key={m} className="font-mono rounded px-1.5 py-px"
                              style={{ backgroundColor: "rgba(59,130,246,0.1)", color: "var(--status-info)" }}>{m}</span>
                          ))}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Queue table */}
      <div className="altura-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--altura-border)" }}>
                {["", "Order ID", "Fund", "Security", "Side", "Qty", "Value (NZD)", "Created By", "Compliance", "Route", "Actions"].map((h) => (
                  <th key={h} className="px-3 py-3 text-left text-xs font-medium uppercase tracking-wider"
                    style={{ color: "var(--altura-text-muted)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-5 py-10 text-center text-sm"
                    style={{ color: "var(--altura-text-muted)" }}>
                    No orders match the selected filter
                  </td>
                </tr>
              ) : filtered.map((o, i) => {
                const effStatus = getEffectiveStatus(o);
                const cl = complianceLabel(o);
                const broker = getDisplayBroker(o);
                const isSelected = selected.has(o.id);
                const isRouteable = effStatus === "approved" && !hasRouting(o);
                const isExpanded = expandedId === o.id;
                const isRejected = o.status === "rejected" || o.compliance_result?.decision === "rejected";

                return (
                  <>
                    <tr key={o.id}
                      className="transition-colors hover:bg-white/[0.02]"
                      style={{
                        borderBottom: (!isExpanded && i < filtered.length - 1) ? "1px solid var(--altura-border)" : undefined,
                        backgroundColor: isSelected ? "rgba(197,165,114,0.06)"
                          : isRejected ? "rgba(239,68,68,0.025)"
                          : effStatus === "pending_compliance" ? "rgba(245,158,11,0.015)"
                          : undefined,
                      }}>
                      {/* Checkbox */}
                      <td className="px-3 py-3 w-8">
                        {isRouteable ? (
                          <input type="checkbox" checked={isSelected} onChange={() => toggleSelect(o.id)}
                            className="rounded" />
                        ) : (
                          <button onClick={() => setExpandedId(isExpanded ? null : o.id)}>
                            {isExpanded
                              ? <ChevronDown className="h-3.5 w-3.5" style={{ color: "var(--altura-text-muted)" }} />
                              : <ChevronRight className="h-3.5 w-3.5" style={{ color: "var(--altura-text-muted)" }} />}
                          </button>
                        )}
                      </td>

                      {/* Order ID */}
                      <td className="px-3 py-3 cursor-pointer" onClick={() => setExpandedId(isExpanded ? null : o.id)}>
                        <span className="font-mono text-xs font-medium" style={{ color: "var(--altura-gold)" }}>{o.id}</span>
                      </td>

                      {/* Fund */}
                      <td className="px-3 py-3">
                        <span className="font-mono text-xs font-bold" style={{ color: "var(--altura-text-secondary)" }}>
                          {FUND_SHORT[o.fund_id] ?? o.fund_id}
                        </span>
                      </td>

                      {/* Security */}
                      <td className="px-3 py-3">
                        <div className="font-mono font-medium text-xs" style={{ color: "var(--altura-text-primary)" }}>{o.security_ticker}</div>
                        <div className="text-xs truncate max-w-[110px]" style={{ color: "var(--altura-text-muted)" }}>{o.security_name}</div>
                      </td>

                      {/* Side */}
                      <td className="px-3 py-3">
                        <span className="rounded-full px-2 py-0.5 text-xs font-semibold uppercase"
                          style={{
                            backgroundColor: o.side === "buy" ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)",
                            color: o.side === "buy" ? "var(--status-positive)" : "var(--status-negative)",
                          }}>
                          {o.side}
                        </span>
                      </td>

                      {/* Qty */}
                      <td className="px-3 py-3 text-xs tabular-nums" style={{ color: "var(--altura-text-secondary)" }}>
                        {o.quantity.toLocaleString()}
                      </td>

                      {/* Value */}
                      <td className="px-3 py-3 text-xs tabular-nums font-medium" style={{ color: "var(--altura-text-primary)" }}>
                        {formatNZD(o.estimated_value_nzd)}
                      </td>

                      {/* Created By */}
                      <td className="px-3 py-3">
                        <div className="text-xs" style={{ color: "var(--altura-text-secondary)" }}>{o.created_by}</div>
                        <div className="text-xs" style={{ color: "var(--altura-text-muted)" }}>
                          {formatDate(o.created_at.slice(0, 10))}
                        </div>
                      </td>

                      {/* Compliance */}
                      <td className="px-3 py-3">
                        <span className="rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap"
                          style={{ backgroundColor: cl.bg, color: cl.color }}>
                          {cl.text}
                        </span>
                      </td>

                      {/* Route */}
                      <td className="px-3 py-3">
                        {broker ? (
                          <span className="text-xs font-medium" style={{ color: "var(--altura-gold)" }}>{broker}</span>
                        ) : effStatus === "approved" ? (
                          <span className="rounded-full px-2 py-0.5 text-xs"
                            style={{ backgroundColor: "rgba(255,255,255,0.06)", color: "var(--altura-text-muted)" }}>
                            Pending
                          </span>
                        ) : (
                          <span className="text-xs" style={{ color: "var(--altura-text-muted)" }}>—</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-3 py-3">
                        {effStatus === "pending_compliance" && o.compliance_result?.decision === "pending_review" && (
                          <button onClick={() => approveOrder(o.id)}
                            className="flex items-center gap-1 rounded px-2 py-1 text-xs font-medium"
                            style={{ backgroundColor: "rgba(34,197,94,0.12)", color: "var(--status-positive)", border: "1px solid rgba(34,197,94,0.25)" }}>
                            <Check className="h-3 w-3" /> Approve
                          </button>
                        )}
                        {isRejected && (
                          <span className="text-xs flex items-center gap-1" style={{ color: "var(--status-negative)" }}>
                            <XCircle className="h-3.5 w-3.5" /> Rejected
                          </span>
                        )}
                        {effStatus === "draft" && (
                          <button onClick={() => approveOrder(o.id)}
                            className="flex items-center gap-1 rounded px-2 py-1 text-xs"
                            style={{ backgroundColor: "rgba(59,130,246,0.1)", color: "var(--status-info)", border: "1px solid rgba(59,130,246,0.2)" }}>
                            Submit
                          </button>
                        )}
                      </td>
                    </tr>

                    {/* Expanded detail row */}
                    {isExpanded && (
                      <tr key={`${o.id}-detail`} style={{ borderBottom: "1px solid var(--altura-border)" }}>
                        <td colSpan={11} className="px-4 pb-4 pt-2">
                          <QueueOrderDetail order={o} displayBroker={broker} />
                        </td>
                      </tr>
                    )}
                  </>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function QueueOrderDetail({ order, displayBroker }: { order: OmsOrder; displayBroker: string }) {
  const cr = order.compliance_result;

  return (
    <div className="grid grid-cols-4 gap-6 text-xs rounded-lg p-4"
      style={{ backgroundColor: "rgba(255,255,255,0.02)", border: "1px solid var(--altura-border)" }}>
      {/* Order details */}
      <div>
        <div className="font-semibold mb-2" style={{ color: "var(--altura-text-secondary)" }}>Order Details</div>
        <div className="space-y-1.5">
          {[
            ["Type",      order.order_type],
            ["Price",     order.price_type + (order.limit_price ? ` @ ${order.currency} ${order.limit_price}` : "")],
            ["Currency",  order.currency],
            ["FX rate",   order.fx_rate_to_nzd.toFixed(4)],
            ["Source",    order.source],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4">
              <span style={{ color: "var(--altura-text-muted)" }}>{k}</span>
              <span className="capitalize" style={{ color: "var(--altura-text-secondary)" }}>{v}</span>
            </div>
          ))}
          {order.notes && (
            <div className="mt-2 italic" style={{ color: "var(--altura-text-muted)" }}>"{order.notes}"</div>
          )}
        </div>
      </div>

      {/* Audit trail */}
      <div>
        <div className="font-semibold mb-2" style={{ color: "var(--altura-text-secondary)" }}>Audit Trail</div>
        <div className="space-y-1.5">
          {[
            ["Created by",    order.created_by],
            ["Created at",    order.created_at ? new Date(order.created_at).toLocaleString("en-NZ") : "—"],
            ["Compliance",    order.compliance_decision_by ?? (cr?.reviewer_name ?? "—")],
            ["Approved at",   order.approved_at ? new Date(order.approved_at).toLocaleString("en-NZ") : "—"],
            ["Routed by",     order.routed_by ?? "—"],
            ["Routed at",     order.routed_at ? new Date(order.routed_at).toLocaleString("en-NZ") : "—"],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4">
              <span style={{ color: "var(--altura-text-muted)" }}>{k}</span>
              <span style={{ color: "var(--altura-text-secondary)" }}>{v}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Compliance rules */}
      <div>
        <div className="font-semibold mb-2" style={{ color: "var(--altura-text-secondary)" }}>Compliance</div>
        {!cr ? (
          <span style={{ color: "var(--altura-text-muted)" }}>Not evaluated</span>
        ) : (cr.rules_triggered.length === 0) ? (
          <div className="flex items-center gap-1.5" style={{ color: "var(--status-positive)" }}>
            <CheckCircle2 className="h-3.5 w-3.5" /> No rules triggered
          </div>
        ) : (
          <div className="space-y-1.5">
            {cr.rules_triggered.map((t) => (
              <div key={t.rule_id} className="flex items-start gap-1.5">
                {t.action === "reject"
                  ? <XCircle className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" style={{ color: "var(--status-negative)" }} />
                  : <AlertTriangle className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" style={{ color: "var(--status-warning)" }} />}
                <span style={{ color: "var(--altura-text-muted)" }}>{t.rule_name}</span>
              </div>
            ))}
            {cr.reviewer_name && (
              <div className="mt-2 pt-2 border-t" style={{ borderColor: "var(--altura-border)" }}>
                <span style={{ color: cr.reviewer_decision === "approved" ? "var(--status-positive)" : "var(--status-negative)" }}>
                  {cr.reviewer_decision === "approved" ? "✓" : "✗"} {cr.reviewer_name}
                </span>
                {cr.reviewer_notes && (
                  <div className="mt-1 italic" style={{ color: "var(--altura-text-muted)" }}>"{cr.reviewer_notes}"</div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Routing */}
      <div>
        <div className="font-semibold mb-2" style={{ color: "var(--altura-text-secondary)" }}>Routing</div>
        {displayBroker ? (
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 rounded px-2.5 py-1.5"
              style={{ backgroundColor: "rgba(197,165,114,0.1)", border: "1px solid rgba(197,165,114,0.2)" }}>
              <Briefcase className="h-3.5 w-3.5" style={{ color: "var(--altura-gold)" }} />
              <span className="font-medium" style={{ color: "var(--altura-gold)" }}>{displayBroker}</span>
            </div>
            {order.routing?.reason && (
              <div style={{ color: "var(--altura-text-muted)" }}>{order.routing.reason}</div>
            )}
          </div>
        ) : (
          <div style={{ color: "var(--altura-text-muted)" }}>
            {order.status === "pending_compliance" || order.status === "draft"
              ? "Routing can be pre-assigned or set after compliance approval"
              : "Pending — select this order and click Route"}
          </div>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// TAB 2 — LIVE ORDERS
// ═══════════════════════════════════════════════════════════════════════════════

function LiveOrdersTab() {
  const [acceptedIds, setAcceptedIds] = useState<Set<string>>(new Set());
  const [processConfirm, setProcessConfirm] = useState(false);

  const liveOrders = useMemo(() =>
    OMS_ORDERS.filter((o) => ["sent_to_broker", "partially_filled"].includes(o.status)),
    []
  );

  const activeOrders = liveOrders.filter((o) => !acceptedIds.has(o.id));
  const fullyFilled = activeOrders.filter((o) => o.filled_quantity >= o.quantity);
  const partialFilled = activeOrders.filter((o) => o.filled_quantity > 0 && o.filled_quantity < o.quantity);
  const sentNotFilled = activeOrders.filter((o) => o.filled_quantity === 0);

  function acceptFills() {
    setAcceptedIds((prev) => {
      const next = new Set(prev);
      fullyFilled.forEach((o) => next.add(o.id));
      return next;
    });
    setProcessConfirm(false);
  }

  return (
    <div className="space-y-4">
      {/* Summary cards */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: "Live Orders",     value: activeOrders.length, color: "var(--altura-text-primary)" },
          { label: "Sent to Broker",  value: sentNotFilled.length, color: "#60A5FA" },
          { label: "Partial Fill",    value: partialFilled.length, color: "#FBBF24" },
          { label: "Fully Filled",    value: fullyFilled.length,  color: "var(--status-positive)" },
        ].map((m) => (
          <div key={m.label} className="altura-card p-4">
            <div className="text-xs mb-1" style={{ color: "var(--altura-text-muted)" }}>{m.label}</div>
            <div className="text-2xl font-semibold" style={{ color: m.color }}>{m.value}</div>
          </div>
        ))}
      </div>

      {/* Process fills button */}
      {fullyFilled.length > 0 && (
        <div className="flex items-center gap-3">
          {processConfirm ? (
            <>
              <span className="text-sm" style={{ color: "var(--altura-text-secondary)" }}>
                Accept {fullyFilled.length} fully-filled {fullyFilled.length === 1 ? "order" : "orders"} and send to Ops for settlement?
              </span>
              <button onClick={acceptFills}
                className="flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium"
                style={{ backgroundColor: "rgba(34,197,94,0.12)", color: "var(--status-positive)", border: "1px solid rgba(34,197,94,0.25)" }}>
                <Check className="h-3.5 w-3.5" /> Confirm
              </button>
              <button onClick={() => setProcessConfirm(false)}
                className="text-xs px-3 py-1.5 rounded border"
                style={{ borderColor: "var(--altura-border)", color: "var(--altura-text-muted)" }}>
                Cancel
              </button>
            </>
          ) : (
            <button onClick={() => setProcessConfirm(true)}
              className="flex items-center gap-2 rounded px-4 py-2 text-sm font-medium"
              style={{ backgroundColor: "var(--altura-gold)", color: "var(--altura-navy)" }}>
              <ArrowDownToLine className="h-4 w-4" />
              Accept Fills — Move {fullyFilled.length} to Ops / Settlement
            </button>
          )}
        </div>
      )}

      {/* Live orders table */}
      <div className="altura-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--altura-border)" }}>
                {["Order ID", "Fund", "Security", "Side", "Order Qty", "Filled", "% Filled", "Broker", "Status"].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider"
                    style={{ color: "var(--altura-text-muted)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {activeOrders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-10 text-center text-sm"
                    style={{ color: "var(--altura-text-muted)" }}>
                    No live orders
                  </td>
                </tr>
              ) : activeOrders.map((o, i) => {
                const fillPct = o.quantity > 0 ? (o.filled_quantity / o.quantity) * 100 : 0;
                const isFull = o.filled_quantity >= o.quantity;

                return (
                  <tr key={o.id}
                    style={{
                      borderBottom: i < activeOrders.length - 1 ? "1px solid var(--altura-border)" : undefined,
                      backgroundColor: isFull ? "rgba(34,197,94,0.03)" : undefined,
                    }}>
                    <td className="px-4 py-3 font-mono text-xs font-medium" style={{ color: "var(--altura-gold)" }}>{o.id}</td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs font-bold" style={{ color: "var(--altura-text-secondary)" }}>
                        {FUND_SHORT[o.fund_id] ?? o.fund_id}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-mono font-medium text-xs" style={{ color: "var(--altura-text-primary)" }}>{o.security_ticker}</div>
                      <div className="text-xs" style={{ color: "var(--altura-text-muted)" }}>{o.security_name}</div>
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
                    <td className="px-4 py-3 text-xs tabular-nums" style={{ color: "var(--altura-text-secondary)" }}>
                      {o.quantity.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums" style={{ color: "var(--altura-text-secondary)" }}>
                      {o.filled_quantity.toLocaleString()}
                      {o.avg_fill_price && (
                        <div style={{ color: "var(--altura-text-muted)" }}>avg {o.avg_fill_price.toFixed(2)}</div>
                      )}
                    </td>
                    <td className="px-4 py-3" style={{ minWidth: 120 }}>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 rounded-full overflow-hidden" style={{ height: 6, backgroundColor: "rgba(255,255,255,0.08)" }}>
                          <div className="h-full rounded-full transition-all"
                            style={{
                              width: `${fillPct}%`,
                              backgroundColor: isFull ? "var(--status-positive)" : fillPct > 50 ? "#FBBF24" : "#60A5FA",
                            }} />
                        </div>
                        <span className="text-xs tabular-nums font-medium" style={{ color: isFull ? "var(--status-positive)" : "var(--altura-text-secondary)", minWidth: 32 }}>
                          {fillPct.toFixed(0)}%
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs" style={{ color: "var(--altura-text-secondary)" }}>{o.broker}</td>
                    <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Accepted / moved to ops */}
      {acceptedIds.size > 0 && (
        <div className="rounded-lg border px-4 py-3 text-xs flex items-center gap-2"
          style={{ borderColor: "rgba(34,197,94,0.25)", backgroundColor: "rgba(34,197,94,0.05)", color: "var(--status-positive)" }}>
          <CheckCircle2 className="h-4 w-4" />
          {acceptedIds.size} {acceptedIds.size === 1 ? "order" : "orders"} accepted and sent to Ops / Back Office for settlement processing.
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// TAB 3 — FILLED / SETTLED
// ═══════════════════════════════════════════════════════════════════════════════

function HistoryTab() {
  const [fundFilter, setFundFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const historyOrders = useMemo(() =>
    OMS_ORDERS.filter((o) => ["filled", "settled", "cancelled", "rejected"].includes(o.status)),
    []
  );

  const filtered = useMemo(() => {
    let orders = historyOrders;
    if (fundFilter !== "all") orders = orders.filter((o) => o.fund_id === fundFilter);
    if (statusFilter !== "all") orders = orders.filter((o) => o.status === statusFilter);
    return orders;
  }, [historyOrders, fundFilter, statusFilter]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <select value={fundFilter} onChange={(e) => setFundFilter(e.target.value)}
          className="rounded border px-2 py-1.5 text-xs"
          style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)" }}>
          <option value="all">All Funds</option>
          {Object.entries(FUND_SHORT).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded border px-2 py-1.5 text-xs"
          style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)" }}>
          <option value="all">All Statuses</option>
          <option value="filled">Filled</option>
          <option value="settled">Settled</option>
          <option value="rejected">Rejected</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <span className="text-xs ml-auto" style={{ color: "var(--altura-text-muted)" }}>
          {filtered.length} orders
        </span>
      </div>

      <div className="altura-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--altura-border)" }}>
                {["Order ID", "Fund", "Security", "Side", "Qty", "Avg Fill", "Value (NZD)", "Broker", "Trade Date", "Status"].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider"
                    style={{ color: "var(--altura-text-muted)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-5 py-10 text-center text-sm"
                    style={{ color: "var(--altura-text-muted)" }}>
                    No history orders match the selected filter
                  </td>
                </tr>
              ) : filtered.map((o, i) => (
                <tr key={o.id}
                  style={{
                    borderBottom: i < filtered.length - 1 ? "1px solid var(--altura-border)" : undefined,
                    opacity: o.status === "cancelled" || o.status === "rejected" ? 0.65 : 1,
                  }}>
                  <td className="px-4 py-3 font-mono text-xs font-medium" style={{ color: "var(--altura-gold)" }}>{o.id}</td>
                  <td className="px-4 py-3">
                    <span className="font-mono text-xs font-bold" style={{ color: "var(--altura-text-secondary)" }}>
                      {FUND_SHORT[o.fund_id] ?? o.fund_id}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-mono font-medium text-xs" style={{ color: "var(--altura-text-primary)" }}>{o.security_ticker}</div>
                    <div className="text-xs" style={{ color: "var(--altura-text-muted)" }}>{o.security_name}</div>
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
                  <td className="px-4 py-3 text-xs tabular-nums" style={{ color: "var(--altura-text-secondary)" }}>
                    {o.quantity.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums" style={{ color: "var(--altura-text-secondary)" }}>
                    {o.avg_fill_price ? `${o.currency !== "NZD" ? o.currency + " " : "$"}${o.avg_fill_price.toFixed(2)}` : "—"}
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums font-medium" style={{ color: "var(--altura-text-primary)" }}>
                    {formatNZD(o.estimated_value_nzd)}
                  </td>
                  <td className="px-4 py-3 text-xs" style={{ color: "var(--altura-text-secondary)" }}>{o.broker || "—"}</td>
                  <td className="px-4 py-3 text-xs" style={{ color: "var(--altura-text-muted)" }}>
                    {o.trade_date ? formatDate(o.trade_date) : "—"}
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// PAGE
// ═══════════════════════════════════════════════════════════════════════════════

const PAGE_TABS = [
  { id: "queue",   label: "Order Queue" },
  { id: "live",    label: "Live Orders" },
  { id: "history", label: "Filled / Settled" },
];

export default function OrdersPage() {
  const [activeTab, setActiveTab] = useState("queue");

  const queueCount = OMS_ORDERS.filter((o) => ["draft", "pending_compliance", "approved"].includes(o.status)).length;
  const liveCount  = OMS_ORDERS.filter((o) => ["sent_to_broker", "partially_filled"].includes(o.status)).length;

  const tabs = PAGE_TABS.map((t) => ({
    ...t,
    badge: t.id === "queue" ? queueCount : t.id === "live" ? liveCount : undefined,
  }));

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight" style={{ color: "var(--altura-text-primary)" }}>
          Orders
        </h1>
        <p className="text-sm mt-1" style={{ color: "var(--altura-text-secondary)" }}>
          Order queue, live execution tracking, and trade history
        </p>
      </div>

      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      <div>
        {activeTab === "queue"   && <OrderQueueTab />}
        {activeTab === "live"    && <LiveOrdersTab />}
        {activeTab === "history" && <HistoryTab />}
      </div>
    </div>
  );
}
