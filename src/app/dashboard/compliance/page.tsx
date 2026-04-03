"use client";

import { useState, useMemo } from "react";
import {
  Download, Play, ChevronDown, ChevronRight, Shield, AlertTriangle, XCircle,
  CheckCircle2, Clock, Plus, Trash2, ToggleLeft, ToggleRight,
  Send, Layers, GitBranch, Building2, Package,
} from "lucide-react";
import { Tabs } from "@/components/ui/Tabs";
import {
  MOCK_COMPLIANCE_RULES,
  MOCK_COMPLIANCE_CHECKS,
  MOCK_AUDIT_LOG,
  formatDate,
  formatNZD,
  type ComplianceRule,
  type ComplianceStatus,
  type AuditAction,
} from "@/lib/mock-data";
import {
  OMS_ORDERS,
  COMPLIANCE_ENGINE_RULES,
  INVESTABLE_UNIVERSES,
  getPendingComplianceOrders,
  getApprovedOrders,
  FUND_AUM,
  FUND_FULL,
  FUND_SHORT,
  BROKERS,
} from "@/lib/oms-mock-data";
import type { OmsOrder, ComplianceEngineRule, InvestableUniverse, OrderDestination } from "@/types/orders";

// ─── Shared helpers ────────────────────────────────────────────────────────────

const STATUS_STYLE: Record<ComplianceStatus, { bg: string; color: string; icon: React.ElementType }> = {
  pass:    { bg: "rgba(34,197,94,0.1)",  color: "var(--status-positive)", icon: Shield },
  warning: { bg: "rgba(245,158,11,0.1)", color: "var(--status-warning)",  icon: AlertTriangle },
  breach:  { bg: "rgba(239,68,68,0.15)", color: "var(--status-negative)", icon: XCircle },
};

const ACTION_STYLE: Record<AuditAction, { bg: string; color: string }> = {
  create:    { bg: "rgba(34,197,94,0.1)",   color: "var(--status-positive)" },
  update:    { bg: "rgba(59,130,246,0.1)",  color: "var(--status-info)" },
  delete:    { bg: "rgba(239,68,68,0.1)",   color: "var(--status-negative)" },
  approve:   { bg: "rgba(34,197,94,0.1)",   color: "var(--status-positive)" },
  reject:    { bg: "rgba(239,68,68,0.1)",   color: "var(--status-negative)" },
  login:     { bg: "rgba(148,163,184,0.1)", color: "var(--altura-text-muted)" },
  export:    { bg: "rgba(197,165,114,0.1)", color: "var(--altura-gold)" },
  run_check: { bg: "rgba(59,130,246,0.1)",  color: "var(--status-info)" },
};

function ComplianceStatusBadge({ status }: { status: ComplianceStatus }) {
  const s = STATUS_STYLE[status];
  const Icon = s.icon;
  return (
    <span className="flex items-center gap-1.5 w-fit rounded-full px-2 py-0.5 text-xs font-medium capitalize"
      style={{ backgroundColor: s.bg, color: s.color }}>
      <Icon className="h-3 w-3" />
      {status}
    </span>
  );
}

// ─── Tab 1: Dashboard ──────────────────────────────────────────────────────────

function ComplianceDashboardTab() {
  const breaches = MOCK_COMPLIANCE_RULES.filter((r) => r.status === "breach");
  const warnings = MOCK_COMPLIANCE_RULES.filter((r) => r.status === "warning");
  const passes = MOCK_COMPLIANCE_RULES.filter((r) => r.status === "pass");
  const score = Math.round((passes.length / MOCK_COMPLIANCE_RULES.length) * 100);
  const recentChecks = [...MOCK_COMPLIANCE_CHECKS].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const pendingOrders = getPendingComplianceOrders();

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-4">
        <div className="altura-card p-5">
          <div className="text-xs font-medium uppercase tracking-wider mb-2" style={{ color: "var(--altura-text-muted)" }}>Compliance Score</div>
          <div className="text-3xl font-bold"
            style={{ color: score >= 90 ? "var(--status-positive)" : score >= 75 ? "var(--status-warning)" : "var(--status-negative)" }}>
            {score}%
          </div>
          <div className="mt-3 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: "var(--altura-border)" }}>
            <div className="h-full rounded-full transition-all"
              style={{
                width: `${score}%`,
                backgroundColor: score >= 90 ? "var(--status-positive)" : score >= 75 ? "var(--status-warning)" : "var(--status-negative)",
              }} />
          </div>
          <div className="text-xs mt-2" style={{ color: "var(--altura-text-muted)" }}>{passes.length}/{MOCK_COMPLIANCE_RULES.length} rules passing</div>
        </div>

        <div className="altura-card p-5" style={{ borderColor: breaches.length > 0 ? "rgba(239,68,68,0.3)" : undefined }}>
          <div className="text-xs font-medium uppercase tracking-wider mb-2" style={{ color: "var(--altura-text-muted)" }}>Active Breaches</div>
          <div className="flex items-end gap-2">
            <span className="text-3xl font-bold" style={{ color: breaches.length > 0 ? "var(--status-negative)" : "var(--status-positive)" }}>
              {breaches.length}
            </span>
            {breaches.length > 0 && <XCircle className="h-5 w-5 mb-1" style={{ color: "var(--status-negative)" }} />}
          </div>
          <div className="text-xs mt-1 space-y-0.5">
            {breaches.map((b) => <div key={b.id} className="truncate" style={{ color: "var(--status-negative)" }}>{b.name}</div>)}
            {breaches.length === 0 && <div style={{ color: "var(--status-positive)" }}>No active breaches</div>}
          </div>
          <div className="gold-accent-line mt-3" />
        </div>

        <div className="altura-card p-5" style={{ borderColor: warnings.length > 0 ? "rgba(245,158,11,0.2)" : undefined }}>
          <div className="text-xs font-medium uppercase tracking-wider mb-2" style={{ color: "var(--altura-text-muted)" }}>Warnings</div>
          <div className="flex items-end gap-2">
            <span className="text-3xl font-bold" style={{ color: warnings.length > 0 ? "var(--status-warning)" : "var(--status-positive)" }}>
              {warnings.length}
            </span>
            {warnings.length > 0 && <AlertTriangle className="h-5 w-5 mb-1" style={{ color: "var(--status-warning)" }} />}
          </div>
          <div className="text-xs mt-1 space-y-0.5">
            {warnings.map((w) => <div key={w.id} className="truncate" style={{ color: "var(--status-warning)" }}>{w.name}</div>)}
          </div>
          <div className="gold-accent-line mt-3" />
        </div>

        <div className="altura-card p-5" style={{ borderColor: pendingOrders.length > 0 ? "rgba(245,158,11,0.25)" : undefined }}>
          <div className="text-xs font-medium uppercase tracking-wider mb-2" style={{ color: "var(--altura-text-muted)" }}>Orders Awaiting Review</div>
          <div className="flex items-end gap-2">
            <span className="text-3xl font-bold"
              style={{ color: pendingOrders.length > 0 ? "var(--status-warning)" : "var(--status-positive)" }}>
              {pendingOrders.length}
            </span>
            {pendingOrders.length > 0 && <Clock className="h-5 w-5 mb-1" style={{ color: "var(--status-warning)" }} />}
          </div>
          <div className="text-xs mt-1" style={{ color: "var(--altura-text-muted)" }}>
            {pendingOrders.length > 0 ? "Review in Order Queue tab" : "All orders cleared"}
          </div>
          <div className="gold-accent-line mt-3" />
        </div>
      </div>

      <div className="altura-card">
        <div className="px-5 py-4 border-b" style={{ borderColor: "var(--altura-border)" }}>
          <h3 className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>Recent Compliance Checks</h3>
        </div>
        <div className="px-5 py-4">
          <div className="relative">
            <div className="absolute left-3 top-0 bottom-0 w-px" style={{ backgroundColor: "var(--altura-border)" }} />
            <div className="space-y-4">
              {recentChecks.map((check) => {
                const rule = MOCK_COMPLIANCE_RULES.find((r) => r.id === check.ruleId);
                const s = STATUS_STYLE[check.status];
                const Icon = s.icon;
                return (
                  <div key={check.id} className="flex items-start gap-4 pl-8">
                    <div className="absolute left-0 flex h-6 w-6 items-center justify-center rounded-full border"
                      style={{ backgroundColor: s.bg, borderColor: s.color }}>
                      <Icon className="h-3 w-3" style={{ color: s.color }} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium" style={{ color: "var(--altura-text-primary)" }}>
                          {rule?.name ?? check.ruleId}
                        </span>
                        <ComplianceStatusBadge status={check.status} />
                      </div>
                      <div className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>
                        {check.date} · {check.triggeredBy}
                      </div>
                      {check.notes && (
                        <div className="text-xs mt-1" style={{ color: "var(--altura-text-secondary)" }}>{check.notes}</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Tab 2: Portfolio Rules & Checks ──────────────────────────────────────────

function RulesTab() {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [running, setRunning] = useState(false);

  const filtered = filterStatus === "all"
    ? MOCK_COMPLIANCE_RULES
    : MOCK_COMPLIANCE_RULES.filter((r) => r.status === filterStatus);

  const runChecks = () => { setRunning(true); setTimeout(() => setRunning(false), 2000); };

  const TYPE_LABELS: Record<string, string> = {
    concentration: "Concentration", asset_class: "Asset Class",
    liquidity: "Liquidity", custom: "Custom",
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          {["all", "breach", "warning", "pass"].map((s) => (
            <button key={s} onClick={() => setFilterStatus(s)}
              className="rounded-full px-3 py-1 text-xs font-medium capitalize transition-colors"
              style={{
                backgroundColor: filterStatus === s ? "rgba(197,165,114,0.15)" : "rgba(255,255,255,0.04)",
                color: filterStatus === s ? "var(--altura-gold)" : "var(--altura-text-muted)",
                border: `1px solid ${filterStatus === s ? "var(--altura-gold-muted)" : "transparent"}`,
              }}>
              {s === "all" ? `All (${MOCK_COMPLIANCE_RULES.length})` : `${s} (${MOCK_COMPLIANCE_RULES.filter((r) => r.status === s).length})`}
            </button>
          ))}
        </div>
        <button onClick={runChecks} disabled={running}
          className="flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-opacity"
          style={{ backgroundColor: "var(--altura-gold)", color: "var(--altura-navy)", opacity: running ? 0.7 : 1 }}>
          <Play className="h-3.5 w-3.5" />
          {running ? "Running…" : "Run All Checks"}
        </button>
      </div>

      <div className="altura-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: `1px solid var(--altura-border)` }}>
                {["Rule", "Type", "Fund", "Severity", "Threshold", "Current Value", "Last Checked", "Status"].map((h) => (
                  <th key={h} className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider"
                    style={{ color: "var(--altura-text-muted)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((rule: ComplianceRule, i: number) => {
                const isExpanded = expandedId === rule.id;
                const sevColor = rule.severity === "high" ? "var(--status-negative)" : rule.severity === "medium" ? "var(--status-warning)" : "var(--altura-text-muted)";
                return (
                  <>
                    <tr key={rule.id} className="cursor-pointer hover:bg-white/[0.02] transition-colors"
                      style={{
                        borderBottom: (!isExpanded && i < filtered.length - 1) ? `1px solid var(--altura-border)` : undefined,
                        backgroundColor: rule.status === "breach" ? "rgba(239,68,68,0.03)" : undefined,
                      }}
                      onClick={() => setExpandedId(isExpanded ? null : rule.id)}>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          {isExpanded ? <ChevronDown className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "var(--altura-text-muted)" }} />
                            : <ChevronRight className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "var(--altura-text-muted)" }} />}
                          <span className="font-medium" style={{ color: "var(--altura-text-primary)" }}>{rule.name}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <span className="rounded-full px-2 py-0.5 text-xs" style={{ backgroundColor: "rgba(59,130,246,0.1)", color: "var(--status-info)" }}>
                          {TYPE_LABELS[rule.type]}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <span className="font-mono text-xs" style={{ color: "var(--altura-gold)" }}>
                          {rule.fundId === "all" ? "All Funds" : rule.fundId.toUpperCase()}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <span className="capitalize text-xs font-medium" style={{ color: sevColor }}>{rule.severity}</span>
                      </td>
                      <td className="px-5 py-3 text-xs" style={{ color: "var(--altura-text-secondary)" }}>{rule.threshold}</td>
                      <td className="px-5 py-3 text-xs font-medium"
                        style={{ color: rule.status === "pass" ? "var(--altura-text-secondary)" : STATUS_STYLE[rule.status].color }}>
                        {rule.currentValue}
                      </td>
                      <td className="px-5 py-3 text-xs" style={{ color: "var(--altura-text-muted)" }}>{rule.lastChecked}</td>
                      <td className="px-5 py-3"><ComplianceStatusBadge status={rule.status} /></td>
                    </tr>
                    {isExpanded && (
                      <tr key={`${rule.id}-detail`} style={{ borderBottom: i < filtered.length - 1 ? `1px solid var(--altura-border)` : undefined }}>
                        <td colSpan={8} className="px-5 py-4" style={{ backgroundColor: "var(--altura-navy-elevated)" }}>
                          <div className="text-xs space-y-2">
                            <div>
                              <span className="font-medium" style={{ color: "var(--altura-text-secondary)" }}>Description: </span>
                              <span style={{ color: "var(--altura-text-muted)" }}>{rule.description}</span>
                            </div>
                            <div>
                              <span className="font-medium mb-1 block" style={{ color: "var(--altura-text-secondary)" }}>Recent Check History:</span>
                              <div className="space-y-1">
                                {MOCK_COMPLIANCE_CHECKS.filter((c) => c.ruleId === rule.id).map((c) => (
                                  <div key={c.id} className="flex items-center gap-3">
                                    <span style={{ color: "var(--altura-text-muted)" }}>{c.date}</span>
                                    <ComplianceStatusBadge status={c.status} />
                                    {c.notes && <span style={{ color: "var(--altura-text-muted)" }}>{c.notes}</span>}
                                  </div>
                                ))}
                                {MOCK_COMPLIANCE_CHECKS.filter((c) => c.ruleId === rule.id).length === 0 && (
                                  <span style={{ color: "var(--altura-text-muted)" }}>No check history available</span>
                                )}
                              </div>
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
      </div>
    </div>
  );
}

// ─── Tab 3: Order Queue ────────────────────────────────────────────────────────

// Helper: resolve the routing destination for an order
function getOrderDest(o: OmsOrder): OrderDestination {
  if (o.routing?.destination) return o.routing.destination;
  if (o.holding_type === "INTERNAL_FUND") return "operations";
  if (o.holding_type === "EXTERNAL_FUND") return "back_office";
  return "broker";
}

function DestBadge({ dest }: { dest: OrderDestination }) {
  if (dest === "broker")
    return <span className="flex items-center gap-1 text-xs" style={{ color: "var(--status-info)" }}><Send className="h-3 w-3" /> Broker</span>;
  if (dest === "operations")
    return <span className="flex items-center gap-1 text-xs" style={{ color: "var(--altura-gold)" }}><Building2 className="h-3 w-3" /> Operations</span>;
  return <span className="flex items-center gap-1 text-xs" style={{ color: "var(--altura-text-secondary)" }}><Package className="h-3 w-3" /> Back Office</span>;
}

const BROKER_NAMES = BROKERS.map((b) => b.name);

type ExecGroup = {
  key: string;
  type: "parent" | "single";
  ticker: string;
  name: string;
  orders: OmsOrder[];
  totalQty: number;
  totalValue: number;
  side: string;
  funds: string[];
  destination: OrderDestination;
};

function OrderQueueTab() {
  // ── State ──────────────────────────────────────────────────────────────────
  const [allOrders, setAllOrders] = useState<OmsOrder[]>(() => [
    ...getPendingComplianceOrders(),
    ...getApprovedOrders(),
  ]);
  const [aggregateEnabled, setAggregateEnabled] = useState(true);
  const [splitTickers, setSplitTickers] = useState<Set<string>>(new Set());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [brokerSel, setBrokerSel] = useState<Record<string, string>>({});
  const [bulkBroker, setBulkBroker] = useState("");
  const [expandedParents, setExpandedParents] = useState<Set<string>>(new Set());

  // Compliance review state
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [expandedReviewId, setExpandedReviewId] = useState<string | null>(null);

  // ── Computed ───────────────────────────────────────────────────────────────
  const pendingOrders = allOrders.filter((o) => o.status === "pending_compliance");
  const approvedOrders = allOrders.filter((o) => o.status === "approved");
  const reviewedOrders = allOrders.filter(
    (o) => o.status !== "pending_compliance" && o.status !== "approved"
      && o.compliance_result?.reviewer_decision !== undefined
  );

  const executionGroups = useMemo((): ExecGroup[] => {
    const grouped = new Map<string, OmsOrder[]>();
    for (const o of approvedOrders) {
      if (!grouped.has(o.security_ticker)) grouped.set(o.security_ticker, []);
      grouped.get(o.security_ticker)!.push(o);
    }
    const result: ExecGroup[] = [];
    Array.from(grouped.entries()).forEach(([ticker, orders]) => {
      const makeParent = aggregateEnabled && orders.length > 1 && !splitTickers.has(ticker);
      if (makeParent) {
        const sides = Array.from(new Set(orders.map((o: OmsOrder) => o.side)));
        const funds = Array.from(new Set(orders.map((o: OmsOrder) => o.fund_id)));
        const dest = getOrderDest(orders[0]);
        result.push({
          key: `parent-${ticker}`,
          type: "parent",
          ticker,
          name: orders[0].security_name,
          orders,
          totalQty: orders.reduce((s: number, o: OmsOrder) => s + o.quantity, 0),
          totalValue: orders.reduce((s: number, o: OmsOrder) => s + o.estimated_value_nzd, 0),
          side: sides.length === 1 ? sides[0] : "mixed",
          funds,
          destination: dest,
        });
      } else {
        orders.forEach((o: OmsOrder) => {
          result.push({
            key: o.id,
            type: "single",
            ticker,
            name: o.security_name,
            orders: [o],
            totalQty: o.quantity,
            totalValue: o.estimated_value_nzd,
            side: o.side,
            funds: [o.fund_id],
            destination: getOrderDest(o),
          });
        });
      }
    });
    return result;
  }, [approvedOrders, aggregateEnabled, splitTickers]);

  // ── Selection ──────────────────────────────────────────────────────────────
  const allApprovedIds = approvedOrders.map((o) => o.id);
  const allSelected = allApprovedIds.length > 0 && allApprovedIds.every((id) => selectedIds.has(id));
  const someSelected = selectedIds.size > 0;

  function toggleSelectAll() {
    setSelectedIds(allSelected ? new Set() : new Set(allApprovedIds));
  }
  function toggleGroup(g: ExecGroup) {
    const ids = g.orders.map((o) => o.id);
    const allIn = ids.every((id) => selectedIds.has(id));
    const next = new Set(selectedIds);
    if (allIn) ids.forEach((id) => next.delete(id));
    else ids.forEach((id) => next.add(id));
    setSelectedIds(next);
  }

  // ── Routing ────────────────────────────────────────────────────────────────
  function routeOrders(orderIds: string[], broker?: string) {
    const ts = new Date().toISOString();
    setAllOrders((prev) =>
      prev.map((o) => {
        if (!orderIds.includes(o.id)) return o;
        const dest = getOrderDest(o);
        return {
          ...o,
          status: "sent_to_broker" as const,
          broker: broker ?? (dest === "operations" ? "Operations Team" : dest === "back_office" ? "Back Office" : o.broker),
          sent_to_broker_at: ts,
        };
      })
    );
    const next = new Set(selectedIds);
    orderIds.forEach((id) => next.delete(id));
    setSelectedIds(next);
  }

  // ── Compliance review ──────────────────────────────────────────────────────
  function handleDecision(orderId: string, decision: "approved" | "rejected") {
    setAllOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        return {
          ...o,
          status: decision === "approved" ? ("approved" as const) : ("rejected" as const),
          compliance_result: o.compliance_result
            ? {
                ...o.compliance_result,
                reviewer_name: "Sarah Chen",
                reviewer_id: "user-sc-001",
                reviewed_at: new Date().toISOString(),
                reviewer_decision: decision,
                reviewer_notes: reviewNotes || undefined,
              }
            : o.compliance_result,
        };
      })
    );
    setReviewingId(null);
    setReviewNotes("");
  }

  // ── Helpers ────────────────────────────────────────────────────────────────
  function BrokerCell({ rowKey, dest, orderIds }: { rowKey: string; dest: OrderDestination; orderIds: string[] }) {
    if (dest === "operations") {
      return (
        <button onClick={() => routeOrders(orderIds)}
          className="flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium border whitespace-nowrap"
          style={{ borderColor: "rgba(197,165,114,0.3)", color: "var(--altura-gold)", backgroundColor: "rgba(197,165,114,0.08)" }}>
          <Building2 className="h-3 w-3" /> Route to Operations
        </button>
      );
    }
    if (dest === "back_office") {
      return (
        <button onClick={() => routeOrders(orderIds)}
          className="flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium border whitespace-nowrap"
          style={{ borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)", backgroundColor: "rgba(255,255,255,0.04)" }}>
          <Package className="h-3 w-3" /> Route to Back Office
        </button>
      );
    }
    const sel = brokerSel[rowKey] ?? "";
    return (
      <div className="flex items-center gap-1.5">
        <select value={sel}
          onChange={(e) => setBrokerSel((prev) => ({ ...prev, [rowKey]: e.target.value }))}
          className="rounded border px-1.5 py-1 text-xs"
          style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)" }}>
          <option value="">Select broker…</option>
          {BROKER_NAMES.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
        <button disabled={!sel}
          onClick={() => routeOrders(orderIds, sel)}
          className="flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-opacity whitespace-nowrap"
          style={{
            backgroundColor: "rgba(34,197,94,0.12)",
            color: "var(--status-positive)",
            border: "1px solid rgba(34,197,94,0.25)",
            opacity: sel ? 1 : 0.4,
          }}>
          <Send className="h-3 w-3" />
          {orderIds.length > 1 ? `Route All (${orderIds.length})` : "Route"}
        </button>
      </div>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* ── Section 1: Compliance Review ─────────────────────────────────── */}
      {pendingOrders.length > 0 && (
        <div className="rounded-lg border px-4 py-3 flex items-center gap-2 text-sm"
          style={{ borderColor: "rgba(245,158,11,0.3)", backgroundColor: "rgba(245,158,11,0.06)", color: "var(--status-warning)" }}>
          <AlertTriangle className="h-4 w-4 flex-shrink-0" />
          <span>
            <strong>{pendingOrders.length}</strong> order{pendingOrders.length > 1 ? "s" : ""} awaiting compliance review
          </span>
        </div>
      )}

      <div className="altura-card overflow-hidden">
        <div className="px-5 py-4 border-b" style={{ borderColor: "var(--altura-border)" }}>
          <h3 className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>Compliance Review Queue</h3>
          <p className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>
            Orders escalated by the rules engine for manual approval or rejection
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: `1px solid var(--altura-border)` }}>
                {["", "Order ID", "Fund", "Security", "Side", "Qty", "Value", "Submitted", "Decision", ""].map((h) => (
                  <th key={h} className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider"
                    style={{ color: "var(--altura-text-muted)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pendingOrders.length === 0 && reviewedOrders.length === 0 && (
                <tr>
                  <td colSpan={10} className="px-5 py-10 text-center text-sm" style={{ color: "var(--altura-text-muted)" }}>
                    No orders awaiting compliance review
                  </td>
                </tr>
              )}
              {[...pendingOrders, ...reviewedOrders].map((o, i, arr) => {
                const cr = o.compliance_result;
                const isExpanded = expandedReviewId === o.id;
                const isReviewing = reviewingId === o.id;
                const isPending = o.status === "pending_compliance";
                return (
                  <>
                    <tr key={o.id} className="cursor-pointer hover:bg-white/[0.02] transition-colors"
                      style={{
                        borderBottom: (!isExpanded && !isReviewing && i < arr.length - 1) ? `1px solid var(--altura-border)` : undefined,
                        backgroundColor: isPending ? "rgba(245,158,11,0.02)" : undefined,
                      }}
                      onClick={() => { if (!isReviewing) setExpandedReviewId(isExpanded ? null : o.id); }}>
                      <td className="px-5 py-3 w-8">
                        {isExpanded
                          ? <ChevronDown className="h-3.5 w-3.5" style={{ color: "var(--altura-text-muted)" }} />
                          : <ChevronRight className="h-3.5 w-3.5" style={{ color: "var(--altura-text-muted)" }} />}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs font-medium" style={{ color: "var(--altura-gold)" }}>{o.id}</td>
                      <td className="px-5 py-3 text-xs" style={{ color: "var(--altura-text-muted)" }}>{FUND_FULL[o.fund_id] ?? o.fund_id}</td>
                      <td className="px-5 py-3">
                        <div className="font-mono font-medium text-xs" style={{ color: "var(--altura-text-primary)" }}>{o.security_ticker}</div>
                        <div className="text-xs" style={{ color: "var(--altura-text-muted)" }}>{o.security_name}</div>
                      </td>
                      <td className="px-5 py-3">
                        <span className="rounded-full px-2 py-0.5 text-xs font-semibold uppercase"
                          style={{ backgroundColor: o.side === "buy" ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)", color: o.side === "buy" ? "var(--status-positive)" : "var(--status-negative)" }}>
                          {o.side}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-xs" style={{ color: "var(--altura-text-secondary)" }}>{o.quantity.toLocaleString()}</td>
                      <td className="px-5 py-3 text-xs font-medium" style={{ color: "var(--altura-gold)" }}>{formatNZD(o.estimated_value_nzd, true)}</td>
                      <td className="px-5 py-3 text-xs" style={{ color: "var(--altura-text-muted)" }}>
                        {o.submitted_at ? new Date(o.submitted_at).toLocaleTimeString("en-NZ", { hour: "2-digit", minute: "2-digit" }) : "—"}
                      </td>
                      <td className="px-5 py-3">
                        {isPending ? (
                          <span className="flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium w-fit"
                            style={{ backgroundColor: "rgba(245,158,11,0.12)", color: "var(--status-warning)" }}>
                            <Clock className="h-3 w-3" /> Awaiting review
                          </span>
                        ) : cr?.reviewer_decision === "approved" ? (
                          <span className="flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium w-fit"
                            style={{ backgroundColor: "rgba(34,197,94,0.1)", color: "var(--status-positive)" }}>
                            <CheckCircle2 className="h-3 w-3" /> Approved
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium w-fit"
                            style={{ backgroundColor: "rgba(239,68,68,0.12)", color: "var(--status-negative)" }}>
                            <XCircle className="h-3 w-3" /> Rejected
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3" onClick={(e) => e.stopPropagation()}>
                        {isPending && (isReviewing ? (
                          <span className="text-xs" style={{ color: "var(--altura-text-muted)" }}>↓ reviewing</span>
                        ) : (
                          <button onClick={() => { setReviewingId(o.id); setExpandedReviewId(null); }}
                            className="rounded-md px-2.5 py-1 text-xs font-medium border"
                            style={{ borderColor: "var(--altura-gold-muted)", color: "var(--altura-gold)", backgroundColor: "rgba(197,165,114,0.08)" }}>
                            Review
                          </button>
                        ))}
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr key={`${o.id}-detail`} style={{ borderBottom: i < arr.length - 1 ? `1px solid var(--altura-border)` : undefined }}>
                        <td colSpan={10} className="px-5 py-4" style={{ backgroundColor: "var(--altura-navy-elevated)" }}>
                          <div className="text-xs space-y-2">
                            <div className="font-medium mb-1" style={{ color: "var(--altura-text-secondary)" }}>Rules triggered:</div>
                            {cr?.rules_triggered.map((t) => (
                              <div key={t.rule_id} className="flex items-start gap-2">
                                {t.action === "reject"
                                  ? <XCircle className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" style={{ color: "var(--status-negative)" }} />
                                  : <AlertTriangle className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" style={{ color: "var(--status-warning)" }} />}
                                <div>
                                  <span className="font-medium" style={{ color: "var(--altura-text-primary)" }}>{t.rule_name}</span>
                                  <span className="ml-2" style={{ color: "var(--altura-text-muted)" }}>{t.reason}</span>
                                </div>
                              </div>
                            ))}
                            {!cr?.rules_triggered.length && <span style={{ color: "var(--altura-text-muted)" }}>No rules triggered</span>}
                            {o.notes && <div className="pt-1"><span className="font-medium" style={{ color: "var(--altura-text-secondary)" }}>PM notes: </span><span className="italic" style={{ color: "var(--altura-text-muted)" }}>"{o.notes}"</span></div>}
                            {cr?.reviewer_notes && <div><span className="font-medium" style={{ color: "var(--altura-text-secondary)" }}>Review notes: </span><span className="italic" style={{ color: "var(--altura-text-muted)" }}>"{cr.reviewer_notes}"</span></div>}
                          </div>
                        </td>
                      </tr>
                    )}

                    {isReviewing && (
                      <tr key={`${o.id}-review`} style={{ borderBottom: i < arr.length - 1 ? `1px solid var(--altura-border)` : undefined }}>
                        <td colSpan={10} className="px-5 py-4"
                          style={{ backgroundColor: "rgba(197,165,114,0.04)", borderLeft: "3px solid var(--altura-gold-muted)" }}>
                          <div className="text-xs space-y-3">
                            <div className="font-medium" style={{ color: "var(--altura-text-primary)" }}>
                              Reviewing {o.id} — {o.security_ticker} {o.side.toUpperCase()} {o.quantity.toLocaleString()} @ {formatNZD(o.estimated_value_nzd, true)}
                            </div>
                            <div className="space-y-1">
                              {cr?.rules_triggered.map((t) => (
                                <div key={t.rule_id} className="flex items-start gap-2">
                                  {t.action === "reject"
                                    ? <XCircle className="h-3.5 w-3.5 mt-0.5" style={{ color: "var(--status-negative)" }} />
                                    : <AlertTriangle className="h-3.5 w-3.5 mt-0.5" style={{ color: "var(--status-warning)" }} />}
                                  <span style={{ color: "var(--altura-text-muted)" }}>{t.rule_name}: {t.reason}</span>
                                </div>
                              ))}
                            </div>
                            <div>
                              <label className="block mb-1" style={{ color: "var(--altura-text-secondary)" }}>Review notes (optional)</label>
                              <textarea rows={2} value={reviewNotes} onChange={(e) => setReviewNotes(e.target.value)}
                                className="w-full rounded-md border px-3 py-2 text-sm resize-none"
                                style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }}
                                placeholder="Enter rationale for approval or rejection…" />
                            </div>
                            <div className="flex items-center gap-3">
                              <button onClick={() => handleDecision(o.id, "approved")}
                                className="flex items-center gap-1.5 rounded-md px-4 py-1.5 text-sm font-medium"
                                style={{ backgroundColor: "rgba(34,197,94,0.15)", color: "var(--status-positive)", border: "1px solid rgba(34,197,94,0.3)" }}>
                                <CheckCircle2 className="h-3.5 w-3.5" /> Approve Order
                              </button>
                              <button onClick={() => handleDecision(o.id, "rejected")}
                                className="flex items-center gap-1.5 rounded-md px-4 py-1.5 text-sm font-medium"
                                style={{ backgroundColor: "rgba(239,68,68,0.12)", color: "var(--status-negative)", border: "1px solid rgba(239,68,68,0.25)" }}>
                                <XCircle className="h-3.5 w-3.5" /> Reject Order
                              </button>
                              <button onClick={() => { setReviewingId(null); setReviewNotes(""); }}
                                className="text-sm" style={{ color: "var(--altura-text-muted)" }}>Cancel</button>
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
      </div>

      {/* ── Section 2: Execution Queue ────────────────────────────────────── */}
      <div className="altura-card overflow-hidden">
        <div className="px-5 py-4 border-b flex items-center justify-between gap-4" style={{ borderColor: "var(--altura-border)" }}>
          <div>
            <h3 className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>Execution Queue</h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>
              Compliance-approved orders ready to route to broker, operations, or back office
            </p>
          </div>
          {/* Aggregation toggle */}
          <button onClick={() => setAggregateEnabled((v) => !v)}
            className="flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium border transition-colors"
            style={{
              borderColor: aggregateEnabled ? "var(--altura-gold-muted)" : "var(--altura-border)",
              color: aggregateEnabled ? "var(--altura-gold)" : "var(--altura-text-muted)",
              backgroundColor: aggregateEnabled ? "rgba(197,165,114,0.08)" : "transparent",
            }}>
            <Layers className="h-3.5 w-3.5" />
            Aggregate by ticker: {aggregateEnabled ? "On" : "Off"}
          </button>
        </div>

        {/* Bulk action bar */}
        {someSelected && (
          <div className="px-5 py-2.5 border-b flex items-center gap-3"
            style={{ borderColor: "var(--altura-border)", backgroundColor: "rgba(59,130,246,0.05)" }}>
            <span className="text-xs font-medium" style={{ color: "var(--status-info)" }}>
              {selectedIds.size} order{selectedIds.size > 1 ? "s" : ""} selected
            </span>
            <select value={bulkBroker} onChange={(e) => setBulkBroker(e.target.value)}
              className="rounded border px-1.5 py-1 text-xs"
              style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)" }}>
              <option value="">Select broker for all…</option>
              {BROKER_NAMES.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
            <button disabled={!bulkBroker}
              onClick={() => { routeOrders(Array.from(selectedIds), bulkBroker); setBulkBroker(""); }}
              className="flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-opacity"
              style={{
                backgroundColor: "rgba(34,197,94,0.12)",
                color: "var(--status-positive)",
                border: "1px solid rgba(34,197,94,0.25)",
                opacity: bulkBroker ? 1 : 0.5,
              }}>
              <Send className="h-3 w-3" /> Route Selected
            </button>
            <button onClick={() => setSelectedIds(new Set())}
              className="ml-auto text-xs" style={{ color: "var(--altura-text-muted)" }}>Clear selection</button>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: `1px solid var(--altura-border)` }}>
                <th className="px-4 py-3 w-8">
                  <input type="checkbox" checked={allSelected}
                    onChange={toggleSelectAll}
                    className="rounded"
                    style={{ accentColor: "var(--altura-gold)" }} />
                </th>
                {["Security", "Fund(s)", "Side", "Qty", "Value (NZD)", "Dest.", "Broker / Route", ""].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider"
                    style={{ color: "var(--altura-text-muted)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {approvedOrders.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-5 py-10 text-center text-sm" style={{ color: "var(--altura-text-muted)" }}>
                    No orders in the execution queue — all approved orders have been routed
                  </td>
                </tr>
              )}
              {executionGroups.map((g) => {
                const isParent = g.type === "parent";
                const isExpanded = expandedParents.has(g.key);
                const groupIds = g.orders.map((o) => o.id);
                const groupSelected = groupIds.every((id) => selectedIds.has(id));

                return (
                  <>
                    {/* Parent / Single row */}
                    <tr key={g.key}
                      className="hover:bg-white/[0.02] transition-colors"
                      style={{
                        borderBottom: `1px solid var(--altura-border)`,
                        backgroundColor: isParent ? "rgba(197,165,114,0.03)" : undefined,
                      }}>
                      <td className="px-4 py-3 w-8" onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" checked={groupSelected}
                          onChange={() => toggleGroup(g)}
                          className="rounded"
                          style={{ accentColor: "var(--altura-gold)" }} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {isParent && (
                            <button onClick={() => setExpandedParents((prev) => {
                              const next = new Set(prev);
                              next.has(g.key) ? next.delete(g.key) : next.add(g.key);
                              return next;
                            })}>
                              {isExpanded
                                ? <ChevronDown className="h-3.5 w-3.5" style={{ color: "var(--altura-text-muted)" }} />
                                : <ChevronRight className="h-3.5 w-3.5" style={{ color: "var(--altura-text-muted)" }} />}
                            </button>
                          )}
                          <div>
                            <span className="font-mono font-semibold text-xs" style={{ color: "var(--altura-text-primary)" }}>{g.ticker}</span>
                            <div className="text-xs" style={{ color: "var(--altura-text-muted)" }}>{g.name}</div>
                          </div>
                          {isParent && (
                            <span className="rounded-full px-1.5 py-0.5 text-xs font-medium"
                              style={{ backgroundColor: "rgba(197,165,114,0.15)", color: "var(--altura-gold)" }}>
                              {g.orders.length} orders
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {g.funds.map((f) => (
                          <span key={f} className="inline-block font-mono rounded px-1.5 py-0.5 mr-1 mb-0.5"
                            style={{ backgroundColor: "rgba(197,165,114,0.1)", color: "var(--altura-gold)" }}>
                            {FUND_SHORT[f] ?? f}
                          </span>
                        ))}
                      </td>
                      <td className="px-4 py-3">
                        {g.side === "mixed" ? (
                          <span className="text-xs" style={{ color: "var(--altura-text-muted)" }}>Mixed</span>
                        ) : (
                          <span className="rounded-full px-2 py-0.5 text-xs font-semibold uppercase"
                            style={{ backgroundColor: g.side === "buy" ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)", color: g.side === "buy" ? "var(--status-positive)" : "var(--status-negative)" }}>
                            {g.side}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs" style={{ color: "var(--altura-text-secondary)" }}>
                        {g.totalQty.toLocaleString()}
                        {isParent && <div style={{ color: "var(--altura-text-muted)" }}>combined</div>}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium" style={{ color: "var(--altura-gold)" }}>
                        {formatNZD(g.totalValue, true)}
                      </td>
                      <td className="px-4 py-3">
                        <DestBadge dest={g.destination} />
                      </td>
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <BrokerCell rowKey={g.key} dest={g.destination} orderIds={groupIds} />
                      </td>
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        {isParent && (
                          <button
                            onClick={() => setSplitTickers((prev) => { const next = new Set(prev); next.add(g.ticker); return next; })}
                            className="flex items-center gap-1 rounded px-2 py-1 text-xs border transition-colors"
                            style={{ borderColor: "var(--altura-border)", color: "var(--altura-text-muted)" }}
                            title="Disaggregate — route child orders individually">
                            <GitBranch className="h-3 w-3" /> Split
                          </button>
                        )}
                      </td>
                    </tr>

                    {/* Expanded child rows */}
                    {isParent && isExpanded && (
                      <tr key={`${g.key}-children`} style={{ borderBottom: `1px solid var(--altura-border)` }}>
                        <td colSpan={9} className="px-0 py-0" style={{ backgroundColor: "var(--altura-navy-elevated)" }}>
                          <table className="w-full text-xs">
                            <tbody>
                              {g.orders.map((o) => {
                                const childDest = getOrderDest(o);
                                const childSel = selectedIds.has(o.id);
                                return (
                                  <tr key={o.id} style={{ borderBottom: `1px solid rgba(255,255,255,0.04)` }}>
                                    <td className="pl-16 pr-4 py-2.5 w-8">
                                      <input type="checkbox" checked={childSel}
                                        onChange={() => {
                                          const next = new Set(selectedIds);
                                          childSel ? next.delete(o.id) : next.add(o.id);
                                          setSelectedIds(next);
                                        }}
                                        style={{ accentColor: "var(--altura-gold)" }} />
                                    </td>
                                    <td className="px-4 py-2.5">
                                      <span className="font-mono text-xs" style={{ color: "var(--altura-text-muted)" }}>{o.id}</span>
                                      {o.notes && <div className="text-xs italic mt-0.5" style={{ color: "var(--altura-text-muted)", maxWidth: 240, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{o.notes}</div>}
                                    </td>
                                    <td className="px-4 py-2.5">
                                      <span className="font-mono rounded px-1.5 py-0.5"
                                        style={{ backgroundColor: "rgba(197,165,114,0.1)", color: "var(--altura-gold)" }}>
                                        {FUND_SHORT[o.fund_id] ?? o.fund_id}
                                      </span>
                                    </td>
                                    <td className="px-4 py-2.5">
                                      <span className="rounded-full px-2 py-0.5 text-xs font-semibold uppercase"
                                        style={{ backgroundColor: o.side === "buy" ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)", color: o.side === "buy" ? "var(--status-positive)" : "var(--status-negative)" }}>
                                        {o.side}
                                      </span>
                                    </td>
                                    <td className="px-4 py-2.5" style={{ color: "var(--altura-text-secondary)" }}>{o.quantity.toLocaleString()}</td>
                                    <td className="px-4 py-2.5" style={{ color: "var(--altura-gold)" }}>{formatNZD(o.estimated_value_nzd, true)}</td>
                                    <td className="px-4 py-2.5"><DestBadge dest={childDest} /></td>
                                    <td className="px-4 py-2.5" onClick={(e) => e.stopPropagation()}>
                                      <BrokerCell rowKey={o.id} dest={childDest} orderIds={[o.id]} />
                                    </td>
                                    <td />
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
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

// ─── Tab 4: Order Rules Engine ─────────────────────────────────────────────────

const ACTION_BADGE: Record<string, { bg: string; color: string; label: string }> = {
  auto_approve:    { bg: "rgba(34,197,94,0.1)",   color: "var(--status-positive)", label: "Auto-approve" },
  require_approval:{ bg: "rgba(245,158,11,0.12)", color: "var(--status-warning)",  label: "Require approval" },
  reject:          { bg: "rgba(239,68,68,0.15)",  color: "var(--status-negative)", label: "Reject" },
};

function renderConditionGroup(group: ComplianceEngineRule["condition_group"], depth = 0): React.ReactNode {
  return (
    <div className={depth > 0 ? "ml-4 pl-3 border-l" : ""} style={{ borderColor: "var(--altura-border)" }}>
      <span className="text-xs font-semibold mr-2"
        style={{ color: group.logic === "AND" ? "var(--status-info)" : "var(--status-warning)" }}>
        {group.logic}
      </span>
      <div className="space-y-1 mt-1">
        {group.conditions.map((c, i) => {
          if ("logic" in c) {
            return <div key={i}>{renderConditionGroup(c, depth + 1)}</div>;
          }
          return (
            <div key={i} className="flex items-center gap-2 text-xs">
              <span className="font-mono rounded px-1.5 py-0.5 text-xs"
                style={{ backgroundColor: "rgba(59,130,246,0.1)", color: "var(--status-info)" }}>
                {c.field}
              </span>
              <span style={{ color: "var(--altura-text-muted)" }}>
                {c.operator.replace(/_/g, " ")}
              </span>
              <span className="font-mono rounded px-1.5 py-0.5"
                style={{ backgroundColor: "rgba(197,165,114,0.1)", color: "var(--altura-gold)" }}>
                {Array.isArray(c.value) ? `[${(c.value as string[]).join(", ")}]` : String(c.value)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function OrderRulesTab() {
  const [rules, setRules] = useState<ComplianceEngineRule[]>(COMPLIANCE_ENGINE_RULES);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const toggleEnabled = (ruleId: string) => {
    setRules((prev) => prev.map((r) =>
      r.rule_id === ruleId ? { ...r, enabled: !r.enabled } : r
    ));
  };

  const sortedRules = [...rules].sort((a, b) => a.priority - b.priority);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm" style={{ color: "var(--altura-text-secondary)" }}>
            {rules.filter((r) => r.enabled).length} of {rules.length} rules active
          </p>
          <p className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>
            Rules evaluated in priority order. Most restrictive result wins (reject &gt; require_approval &gt; auto_approve).
          </p>
        </div>
        <button
          className="flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium border"
          style={{ borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)", backgroundColor: "transparent", opacity: 0.5, cursor: "not-allowed" }}
          disabled title="New rule creation coming soon">
          <Plus className="h-4 w-4" />
          New Rule
        </button>
      </div>

      <div className="altura-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: `1px solid var(--altura-border)` }}>
                {["", "Priority", "Rule", "Condition summary", "Action", "Applies to", "Enabled"].map((h) => (
                  <th key={h} className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider"
                    style={{ color: "var(--altura-text-muted)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sortedRules.map((rule, i) => {
                const isExpanded = expandedId === rule.rule_id;
                const ab = ACTION_BADGE[rule.action];
                const firstCond = rule.condition_group.conditions[0];
                const condSummary = !("logic" in firstCond)
                  ? `${firstCond.field} ${firstCond.operator.replace(/_/g, " ")} ${Array.isArray(firstCond.value) ? `[${(firstCond.value as string[]).slice(0, 3).join(", ")}…]` : firstCond.value}`
                  : `${rule.condition_group.logic} group`;

                return (
                  <>
                    <tr key={rule.rule_id}
                      className="cursor-pointer hover:bg-white/[0.02] transition-colors"
                      style={{
                        borderBottom: (!isExpanded && i < sortedRules.length - 1) ? `1px solid var(--altura-border)` : undefined,
                        opacity: rule.enabled ? 1 : 0.5,
                      }}
                      onClick={() => setExpandedId(isExpanded ? null : rule.rule_id)}>
                      <td className="px-5 py-3">
                        {isExpanded ? <ChevronDown className="h-3.5 w-3.5" style={{ color: "var(--altura-text-muted)" }} />
                          : <ChevronRight className="h-3.5 w-3.5" style={{ color: "var(--altura-text-muted)" }} />}
                      </td>
                      <td className="px-5 py-3">
                        <span className="font-mono text-xs font-bold"
                          style={{ color: rule.action === "reject" ? "var(--status-negative)" : "var(--altura-gold)" }}>
                          {rule.priority}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <div className="font-medium text-xs" style={{ color: "var(--altura-text-primary)" }}>{rule.name}</div>
                        <div className="font-mono text-xs" style={{ color: "var(--altura-text-muted)" }}>{rule.rule_id}</div>
                      </td>
                      <td className="px-5 py-3 text-xs font-mono max-w-[240px]" style={{ color: "var(--altura-text-muted)" }}>
                        <span className="block truncate">{condSummary}</span>
                      </td>
                      <td className="px-5 py-3">
                        <span className="rounded-full px-2 py-0.5 text-xs font-medium"
                          style={{ backgroundColor: ab.bg, color: ab.color }}>
                          {ab.label}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-xs" style={{ color: "var(--altura-text-muted)" }}>
                        {rule.applies_to_funds === "all" ? "All Funds" : (rule.applies_to_funds as string[]).join(", ")}
                      </td>
                      <td className="px-5 py-3" onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => toggleEnabled(rule.rule_id)} className="flex items-center gap-1.5 text-xs">
                          {rule.enabled
                            ? <ToggleRight className="h-5 w-5" style={{ color: "var(--status-positive)" }} />
                            : <ToggleLeft className="h-5 w-5" style={{ color: "var(--altura-text-muted)" }} />}
                          <span style={{ color: rule.enabled ? "var(--status-positive)" : "var(--altura-text-muted)" }}>
                            {rule.enabled ? "On" : "Off"}
                          </span>
                        </button>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr key={`${rule.rule_id}-detail`}
                        style={{ borderBottom: i < sortedRules.length - 1 ? `1px solid var(--altura-border)` : undefined }}>
                        <td colSpan={7} className="px-5 py-4" style={{ backgroundColor: "var(--altura-navy-elevated)" }}>
                          <div className="grid grid-cols-2 gap-6 text-xs">
                            <div>
                              <div className="font-medium mb-2" style={{ color: "var(--altura-text-secondary)" }}>Description</div>
                              <p style={{ color: "var(--altura-text-muted)" }}>{rule.description}</p>
                              <div className="mt-3 space-y-1">
                                <div className="flex justify-between">
                                  <span style={{ color: "var(--altura-text-muted)" }}>Created by</span>
                                  <span style={{ color: "var(--altura-text-secondary)" }}>{rule.created_by}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span style={{ color: "var(--altura-text-muted)" }}>Last updated</span>
                                  <span style={{ color: "var(--altura-text-secondary)" }}>{rule.updated_at.slice(0, 10)}</span>
                                </div>
                              </div>
                            </div>
                            <div>
                              <div className="font-medium mb-2" style={{ color: "var(--altura-text-secondary)" }}>Condition Logic</div>
                              {renderConditionGroup(rule.condition_group)}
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
      </div>
    </div>
  );
}

// ─── Tab 5: Investable Universe ───────────────────────────────────────────────

const FUND_NAME: Record<string, string> = {
  "f-nzg": "NZ Growth Fund",
  "f-pif": "Pacific Income Fund",
  "f-ghf": "Global Hedge Fund",
};

function UniverseTab() {
  const [universes, setUniverses] = useState<InvestableUniverse[]>(INVESTABLE_UNIVERSES);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const toggleEnabled = (id: string) => {
    setUniverses((prev) => prev.map((u) => u.id === id ? { ...u, enabled: !u.enabled } : u));
  };

  return (
    <div className="space-y-6">
      {/* Explainer */}
      <div className="rounded-lg border px-5 py-4 text-sm space-y-1"
        style={{ borderColor: "var(--altura-border)", backgroundColor: "rgba(59,130,246,0.04)" }}>
        <div className="font-medium" style={{ color: "var(--altura-text-primary)" }}>How investable universes work</div>
        <div style={{ color: "var(--altura-text-muted)" }}>
          Universe checks run <strong style={{ color: "var(--altura-text-secondary)" }}>before</strong> the compliance rules engine.
          A <span style={{ color: "var(--status-positive)" }}>whitelist</span> allows ONLY listed securities;
          a <span style={{ color: "var(--status-negative)" }}>blacklist</span> blocks listed securities.
          Universe violations immediately reject the order — no further rule evaluation occurs.
        </div>
      </div>

      {universes.map((u) => {
        const isExpanded = expandedId === u.id;
        return (
          <div key={u.id} className="altura-card overflow-hidden"
            style={{
              borderColor: !u.enabled ? "rgba(255,255,255,0.04)" : undefined,
              opacity: u.enabled ? 1 : 0.6,
            }}>
            <div className="px-5 py-4 flex items-start justify-between cursor-pointer"
              style={{ borderBottom: isExpanded ? `1px solid var(--altura-border)` : undefined }}
              onClick={() => setExpandedId(isExpanded ? null : u.id)}>
              <div className="flex items-start gap-3">
                {isExpanded
                  ? <ChevronDown className="h-4 w-4 mt-0.5 flex-shrink-0" style={{ color: "var(--altura-text-muted)" }} />
                  : <ChevronRight className="h-4 w-4 mt-0.5 flex-shrink-0" style={{ color: "var(--altura-text-muted)" }} />}
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm" style={{ color: "var(--altura-text-primary)" }}>{u.name}</span>
                    <span className="rounded-full px-2 py-0.5 text-xs font-medium"
                      style={{
                        backgroundColor: u.mode === "whitelist" ? "rgba(34,197,94,0.12)" : "rgba(239,68,68,0.12)",
                        color: u.mode === "whitelist" ? "var(--status-positive)" : "var(--status-negative)",
                      }}>
                      {u.mode}
                    </span>
                    <span className="font-mono text-xs" style={{ color: "var(--altura-text-muted)" }}>{u.id}</span>
                  </div>
                  <div className="text-xs mt-1" style={{ color: "var(--altura-text-muted)" }}>{u.description}</div>
                  <div className="flex items-center gap-3 mt-2 text-xs" style={{ color: "var(--altura-text-muted)" }}>
                    <span>{u.security_ids.length} securities</span>
                    <span>·</span>
                    <span>
                      Assigned to: {u.assigned_fund_ids.map((id) => FUND_NAME[id] ?? id).join(", ")}
                    </span>
                    <span>·</span>
                    <span>Updated {u.updated_at.slice(0, 10)}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3 ml-4" onClick={(e) => e.stopPropagation()}>
                <button onClick={() => toggleEnabled(u.id)} className="flex items-center gap-1.5 text-xs">
                  {u.enabled
                    ? <ToggleRight className="h-5 w-5" style={{ color: "var(--status-positive)" }} />
                    : <ToggleLeft className="h-5 w-5" style={{ color: "var(--altura-text-muted)" }} />}
                  <span style={{ color: u.enabled ? "var(--status-positive)" : "var(--altura-text-muted)" }}>
                    {u.enabled ? "Active" : "Disabled"}
                  </span>
                </button>
              </div>
            </div>

            {isExpanded && (
              <div className="px-5 py-4 grid grid-cols-2 gap-6" style={{ backgroundColor: "var(--altura-navy-elevated)" }}>
                <div>
                  <div className="text-xs font-medium mb-3" style={{ color: "var(--altura-text-secondary)" }}>
                    {u.mode === "whitelist" ? "Permitted securities" : "Excluded securities"}{" "}
                    <span style={{ color: "var(--altura-text-muted)" }}>({u.security_ids.length})</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(u.security_tickers ?? u.security_ids).map((t) => (
                      <span key={t} className="font-mono rounded px-2 py-0.5 text-xs"
                        style={{
                          backgroundColor: u.mode === "whitelist" ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)",
                          color: u.mode === "whitelist" ? "var(--status-positive)" : "var(--status-negative)",
                        }}>
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium mb-3" style={{ color: "var(--altura-text-secondary)" }}>
                    Assigned funds
                  </div>
                  <div className="space-y-1.5">
                    {u.assigned_fund_ids.map((fid) => (
                      <div key={fid} className="flex items-center gap-2 text-xs">
                        <span className="font-mono w-8" style={{ color: "var(--altura-gold)" }}>
                          {fid.replace("f-", "").toUpperCase()}
                        </span>
                        <span style={{ color: "var(--altura-text-secondary)" }}>{FUND_NAME[fid] ?? fid}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 text-xs space-y-1" style={{ color: "var(--altura-text-muted)" }}>
                    <div>Created by {u.created_by}</div>
                    <div>Last updated {u.updated_at.slice(0, 10)}</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Tab 6: Audit Log ──────────────────────────────────────────────────────────

function AuditLogTab() {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [filterUser, setFilterUser] = useState("all");
  const [filterAction, setFilterAction] = useState("all");

  const users = ["all", ...Array.from(new Set(MOCK_AUDIT_LOG.map((e) => e.user)))];
  const actions: ("all" | AuditAction)[] = ["all", "create", "update", "delete", "approve", "reject", "login", "export", "run_check"];

  const filtered = MOCK_AUDIT_LOG.filter((e) => {
    if (filterUser !== "all" && e.user !== filterUser) return false;
    if (filterAction !== "all" && e.action !== filterAction) return false;
    return true;
  });

  const exportCSV = () => {
    const header = "Timestamp,User,Role,Action,Entity,EntityID,Details\n";
    const rows = filtered.map((e) => `"${e.timestamp}","${e.user}","${e.userRole}","${e.action}","${e.entity}","${e.entityId}","${e.details}"`).join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit_log_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <label className="text-xs" style={{ color: "var(--altura-text-muted)" }}>User:</label>
          <select className="rounded border px-2 py-1 text-xs"
            style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)" }}
            value={filterUser} onChange={(e) => setFilterUser(e.target.value)}>
            {users.map((u) => <option key={u} value={u}>{u === "all" ? "All Users" : u}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs" style={{ color: "var(--altura-text-muted)" }}>Action:</label>
          <select className="rounded border px-2 py-1 text-xs capitalize"
            style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)" }}
            value={filterAction} onChange={(e) => setFilterAction(e.target.value)}>
            {actions.map((a) => <option key={a} value={a}>{a === "all" ? "All Actions" : a}</option>)}
          </select>
        </div>
        <div className="ml-auto">
          <button onClick={exportCSV}
            className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium border"
            style={{ borderColor: "var(--altura-border)", color: "var(--altura-gold)", backgroundColor: "rgba(197,165,114,0.08)" }}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="altura-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: `1px solid var(--altura-border)` }}>
                {["Timestamp", "User", "Role", "Action", "Entity", "Details"].map((h) => (
                  <th key={h} className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider"
                    style={{ color: "var(--altura-text-muted)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((entry, i) => {
                const actionStyle = ACTION_STYLE[entry.action];
                const isExpanded = expandedId === entry.id;
                return (
                  <>
                    <tr key={entry.id} className="cursor-pointer hover:bg-white/[0.02] transition-colors"
                      style={{ borderBottom: (!isExpanded && i < filtered.length - 1) ? `1px solid var(--altura-border)` : undefined }}
                      onClick={() => setExpandedId(isExpanded ? null : entry.id)}>
                      <td className="px-5 py-3 text-xs font-mono" style={{ color: "var(--altura-text-muted)" }}>{entry.timestamp}</td>
                      <td className="px-5 py-3 text-xs font-medium" style={{ color: "var(--altura-text-primary)" }}>{entry.user}</td>
                      <td className="px-5 py-3 text-xs" style={{ color: "var(--altura-text-muted)" }}>{entry.userRole}</td>
                      <td className="px-5 py-3">
                        <span className="rounded-full px-2 py-0.5 text-xs font-medium capitalize"
                          style={{ backgroundColor: actionStyle.bg, color: actionStyle.color }}>
                          {entry.action.replace("_", " ")}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-xs" style={{ color: "var(--altura-text-secondary)" }}>
                        <span className="capitalize">{entry.entity.replace(/_/g, " ")}</span>
                        {" "}
                        <span className="font-mono" style={{ color: "var(--altura-text-muted)" }}>{entry.entityId}</span>
                      </td>
                      <td className="px-5 py-3 text-xs" style={{ color: "var(--altura-text-muted)", maxWidth: 280 }}>
                        <span className="block truncate">{entry.details}</span>
                      </td>
                    </tr>
                    {isExpanded && (entry.oldValue || entry.newValue) && (
                      <tr key={`${entry.id}-detail`}
                        style={{ borderBottom: i < filtered.length - 1 ? `1px solid var(--altura-border)` : undefined }}>
                        <td colSpan={6} className="px-5 py-3" style={{ backgroundColor: "var(--altura-navy-elevated)" }}>
                          <div className="grid grid-cols-2 gap-4 text-xs">
                            {entry.oldValue && (
                              <div>
                                <div className="font-medium mb-1" style={{ color: "var(--status-negative)" }}>Before</div>
                                <pre className="rounded p-2 font-mono overflow-x-auto text-xs"
                                  style={{ backgroundColor: "rgba(239,68,68,0.08)", color: "var(--altura-text-secondary)" }}>
                                  {entry.oldValue}
                                </pre>
                              </div>
                            )}
                            {entry.newValue && (
                              <div>
                                <div className="font-medium mb-1" style={{ color: "var(--status-positive)" }}>After</div>
                                <pre className="rounded p-2 font-mono overflow-x-auto text-xs"
                                  style={{ backgroundColor: "rgba(34,197,94,0.08)", color: "var(--altura-text-secondary)" }}>
                                  {entry.newValue}
                                </pre>
                              </div>
                            )}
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
          Showing {filtered.length} of {MOCK_AUDIT_LOG.length} entries
        </div>
      </div>
    </div>
  );
}

// ─── Page ──────────────────────────────────────────────────────────────────────

const TABS = [
  { id: "dashboard",   label: "Dashboard" },
  { id: "rules",       label: "Portfolio Rules" },
  { id: "order_queue", label: "Order Queue" },
  { id: "order_rules", label: "Order Rules Engine" },
  { id: "universe",    label: "Investable Universe" },
  { id: "audit",       label: "Audit Log" },
];

export default function CompliancePage() {
  const [activeTab, setActiveTab] = useState("dashboard");

  const breachCount = MOCK_COMPLIANCE_RULES.filter((r) => r.status === "breach").length;
  const warningCount = MOCK_COMPLIANCE_RULES.filter((r) => r.status === "warning").length;
  const pendingOrderCount = getPendingComplianceOrders().length;

  const tabs = TABS.map((t) => ({
    ...t,
    badge: t.id === "rules" && breachCount > 0 ? breachCount
      : t.id === "order_queue" && pendingOrderCount > 0 ? pendingOrderCount
      : undefined,
  }));

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight" style={{ color: "var(--altura-text-primary)" }}>Compliance</h1>
          <p className="text-sm mt-1" style={{ color: "var(--altura-text-secondary)" }}>
            Regulatory monitoring, order approval, and audit trail
          </p>
        </div>
        <div className="flex items-center gap-2">
          {pendingOrderCount > 0 && (
            <span className="flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
              style={{ backgroundColor: "rgba(245,158,11,0.15)", color: "var(--status-warning)", border: "1px solid rgba(245,158,11,0.3)" }}>
              <Clock className="h-3.5 w-3.5" />
              {pendingOrderCount} order{pendingOrderCount > 1 ? "s" : ""} pending review
            </span>
          )}
          {breachCount > 0 && (
            <span className="flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
              style={{ backgroundColor: "rgba(239,68,68,0.15)", color: "var(--status-negative)", border: "1px solid rgba(239,68,68,0.3)" }}>
              <XCircle className="h-3.5 w-3.5" />
              {breachCount} breach{breachCount > 1 ? "es" : ""}
            </span>
          )}
          {warningCount > 0 && (
            <span className="flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
              style={{ backgroundColor: "rgba(245,158,11,0.15)", color: "var(--status-warning)", border: "1px solid rgba(245,158,11,0.3)" }}>
              <AlertTriangle className="h-3.5 w-3.5" />
              {warningCount} warning{warningCount > 1 ? "s" : ""}
            </span>
          )}
        </div>
      </div>

      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      <div>
        {activeTab === "dashboard"   && <ComplianceDashboardTab />}
        {activeTab === "rules"       && <RulesTab />}
        {activeTab === "order_queue" && <OrderQueueTab />}
        {activeTab === "order_rules" && <OrderRulesTab />}
        {activeTab === "universe"    && <UniverseTab />}
        {activeTab === "audit"       && <AuditLogTab />}
      </div>
    </div>
  );
}
