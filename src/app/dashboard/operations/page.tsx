"use client";

import { useState, useMemo } from "react";
import {
  CheckSquare, Square, Upload, AlertCircle, CheckCircle, Clock,
  XCircle, ArrowRight, Send, FileCheck, CheckCircle2, RefreshCw,
} from "lucide-react";
import { Tabs } from "@/components/ui/Tabs";
import {
  MOCK_FUNDS,
  MOCK_CASH_MOVEMENTS,
  MOCK_IMPORT_BATCHES,
  MOCK_DAILY_TASKS,
  formatNZD,
  formatDate,
  type DailyTask,
  type CashMovementType,
  type ImportStatus,
} from "@/lib/mock-data";
import {
  MOCK_SETTLEMENT_QUEUE,
  MOCK_SETTLEMENT_AUDIT,
  MOCK_CASH_SETTLEMENT_SUMMARY,
} from "@/lib/settlement-mock-data";
import type { SettlementItem, SettlementProcessingStatus } from "@/types/settlement";

// ─── Shared helpers ───────────────────────────────────────────────────────────

function formatNZDCompact(n: number): string {
  if (Math.abs(n) >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (Math.abs(n) >= 1_000) return `$${(n / 1_000).toFixed(0)}K`;
  return `$${n.toFixed(0)}`;
}

const SETTLEMENT_STATUS_META: Record<SettlementProcessingStatus, { label: string; bg: string; color: string; icon: React.ElementType }> = {
  pending_settlement: { label: "Pending",    bg: "rgba(245,158,11,0.1)",  color: "var(--status-warning)",  icon: Clock },
  instructed:         { label: "Instructed", bg: "rgba(59,130,246,0.1)",  color: "var(--status-info)",     icon: Send },
  matched:            { label: "Matched",    bg: "rgba(139,92,246,0.1)",  color: "#A78BFA",                icon: FileCheck },
  settled:            { label: "Settled",    bg: "rgba(34,197,94,0.1)",   color: "var(--status-positive)", icon: CheckCircle2 },
  failed:             { label: "Failed",     bg: "rgba(239,68,68,0.1)",   color: "var(--status-negative)", icon: XCircle },
};

const IMPORT_STATUS_STYLE: Record<ImportStatus, { bg: string; color: string }> = {
  success:    { bg: "rgba(34,197,94,0.1)",  color: "var(--status-positive)" },
  failed:     { bg: "rgba(239,68,68,0.1)",  color: "var(--status-negative)" },
  partial:    { bg: "rgba(245,158,11,0.1)", color: "var(--status-warning)" },
  processing: { bg: "rgba(59,130,246,0.1)", color: "var(--status-info)" },
};

const MOVEMENT_TYPE_STYLE: Record<CashMovementType, { bg: string; color: string }> = {
  investment:  { bg: "rgba(34,197,94,0.1)",  color: "var(--status-positive)" },
  redemption:  { bg: "rgba(239,68,68,0.1)",  color: "var(--status-negative)" },
  dividend:    { bg: "rgba(197,165,114,0.1)", color: "var(--altura-gold)" },
  interest:    { bg: "rgba(197,165,114,0.1)", color: "var(--altura-gold-muted)" },
  fee:         { bg: "rgba(239,68,68,0.08)", color: "var(--status-negative)" },
  settlement:  { bg: "rgba(59,130,246,0.1)", color: "var(--status-info)" },
};

function StatusBadge({ status, meta }: { status: string; meta: { label: string; bg: string; color: string; icon?: React.ElementType } }) {
  const Icon = meta.icon;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium"
      style={{ backgroundColor: meta.bg, color: meta.color }}>
      {Icon && <Icon className="h-3 w-3" />}
      {meta.label ?? status}
    </span>
  );
}

function SummaryCard({ label, value, color, sub }: { label: string; value: string | number; color?: string; sub?: string }) {
  return (
    <div className="altura-card p-4">
      <div className="text-xs mb-1" style={{ color: "var(--altura-text-muted)" }}>{label}</div>
      <div className="text-2xl font-semibold" style={{ color: color ?? "var(--altura-text-primary)" }}>{value}</div>
      {sub && <div className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>{sub}</div>}
    </div>
  );
}

// ─── Tab 1: Settlement Queue ──────────────────────────────────────────────────

function SettlementQueueTab() {
  const [items, setItems] = useState<SettlementItem[]>(MOCK_SETTLEMENT_QUEUE);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [failReason, setFailReason] = useState<{ id: string; reason: string } | null>(null);

  const pending    = items.filter((i) => i.status === "pending_settlement").length;
  const instructed = items.filter((i) => i.status === "instructed").length;
  const matched    = items.filter((i) => i.status === "matched").length;
  const failed     = items.filter((i) => i.status === "failed").length;

  const filtered = useMemo(() =>
    filterStatus === "all" ? items : items.filter((i) => i.status === filterStatus),
    [items, filterStatus]
  );

  const now = new Date().toISOString();
  const CURRENT_USER = "Sarah Chen";

  function transition(ids: string[], toStatus: SettlementProcessingStatus) {
    setItems((prev) => prev.map((item) => {
      if (!ids.includes(item.id)) return item;
      const update: Partial<SettlementItem> = { status: toStatus, updated_at: now };
      if (toStatus === "instructed") { update.instructed_by = CURRENT_USER; update.instructed_at = now; }
      if (toStatus === "matched")    { update.matched_by    = CURRENT_USER; update.matched_at    = now; }
      if (toStatus === "settled")    { update.settled_by    = CURRENT_USER; update.settled_at    = now; }
      return { ...item, ...update };
    }));
    setSelected(new Set());
  }

  function failItem(id: string, reason: string) {
    setItems((prev) => prev.map((item) =>
      item.id === id ? { ...item, status: "failed", failed_reason: reason, updated_at: now } : item
    ));
    setFailReason(null);
  }

  const canInstructAll  = Array.from(selected).every((id) => items.find((i) => i.id === id)?.status === "pending_settlement");
  const canMatchAll     = Array.from(selected).every((id) => items.find((i) => i.id === id)?.status === "instructed");
  const canSettleAll    = Array.from(selected).every((id) => items.find((i) => i.id === id)?.status === "matched");

  return (
    <div className="space-y-4">
      {/* Summary cards */}
      <div className="grid grid-cols-5 gap-3">
        <SummaryCard label="Pending Settlement" value={pending}    color="var(--status-warning)" />
        <SummaryCard label="Instructed"          value={instructed} color="var(--status-info)" />
        <SummaryCard label="Matched"             value={matched}    color="#A78BFA" />
        <SummaryCard label="Settled (Today)"     value={items.filter((i) => i.status === "settled").length} color="var(--status-positive)" />
        <SummaryCard label="Failed"              value={failed}     color="var(--status-negative)" />
      </div>

      {/* Filters + batch actions */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          {(["all", "pending_settlement", "instructed", "matched", "settled", "failed"] as const).map((s) => {
            const count = s === "all" ? items.length : items.filter((i) => i.status === s).length;
            const meta = s === "all" ? null : SETTLEMENT_STATUS_META[s];
            return (
              <button key={s} onClick={() => setFilterStatus(s)}
                className="rounded-full px-3 py-1 text-xs font-medium transition-colors capitalize"
                style={{
                  backgroundColor: filterStatus === s ? (meta?.bg ?? "rgba(197,165,114,0.15)") : "rgba(255,255,255,0.04)",
                  color: filterStatus === s ? (meta?.color ?? "var(--altura-gold)") : "var(--altura-text-muted)",
                  border: `1px solid ${filterStatus === s ? (meta?.color ?? "var(--altura-gold-muted)") : "transparent"}`,
                }}>
                {s === "all" ? "All" : (meta?.label ?? s)} ({count})
              </button>
            );
          })}
        </div>

        {selected.size > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs" style={{ color: "var(--altura-text-muted)" }}>{selected.size} selected</span>
            {canInstructAll && (
              <button onClick={() => transition(Array.from(selected), "instructed")}
                className="flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium"
                style={{ backgroundColor: "rgba(59,130,246,0.12)", color: "var(--status-info)", border: "1px solid rgba(59,130,246,0.25)" }}>
                <Send className="h-3 w-3" /> Mark Instructed
              </button>
            )}
            {canMatchAll && (
              <button onClick={() => transition(Array.from(selected), "matched")}
                className="flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium"
                style={{ backgroundColor: "rgba(139,92,246,0.12)", color: "#A78BFA", border: "1px solid rgba(139,92,246,0.25)" }}>
                <FileCheck className="h-3 w-3" /> Mark Matched
              </button>
            )}
            {canSettleAll && (
              <button onClick={() => transition(Array.from(selected), "settled")}
                className="flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium"
                style={{ backgroundColor: "rgba(34,197,94,0.12)", color: "var(--status-positive)", border: "1px solid rgba(34,197,94,0.25)" }}>
                <CheckCircle2 className="h-3 w-3" /> Mark Settled
              </button>
            )}
            <button onClick={() => setSelected(new Set())}
              className="text-xs px-2 py-1.5 rounded border"
              style={{ borderColor: "var(--altura-border)", color: "var(--altura-text-muted)" }}>
              Clear
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="altura-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--altura-border)" }}>
                <th className="w-8 px-4 py-3">
                  <input type="checkbox"
                    checked={filtered.length > 0 && filtered.every((i) => selected.has(i.id))}
                    onChange={(e) => setSelected(e.target.checked ? new Set(filtered.map((i) => i.id)) : new Set())}
                    className="rounded"
                  />
                </th>
                {["Order ID", "Fund", "Security", "Side", "Qty", "Fill Price", "Value (NZD)", "Trade Date", "Settle Date", "Broker", "Status", "Actions"].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider whitespace-nowrap"
                    style={{ color: "var(--altura-text-muted)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((item, idx) => {
                const meta = SETTLEMENT_STATUS_META[item.status];
                const isExpanded = expandedId === item.id;
                const isSelected = selected.has(item.id);
                const isToday = item.settlement_date === "2026-04-07";
                const isOverdue = item.settlement_date < "2026-04-07" && item.status !== "settled";

                return (
                  <>
                    <tr key={item.id}
                      className="cursor-pointer transition-colors hover:bg-white/[0.02]"
                      style={{
                        borderBottom: !isExpanded && idx < filtered.length - 1 ? "1px solid var(--altura-border)" : undefined,
                        backgroundColor: isSelected ? "rgba(197,165,114,0.04)" : undefined,
                      }}
                      onClick={() => setExpandedId(isExpanded ? null : item.id)}>

                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" checked={isSelected}
                          onChange={(e) => {
                            const next = new Set(selected);
                            e.target.checked ? next.add(item.id) : next.delete(item.id);
                            setSelected(next);
                          }}
                          className="rounded"
                        />
                      </td>
                      <td className="px-4 py-3 font-mono text-xs" style={{ color: "var(--altura-text-muted)" }}>{item.order_id}</td>
                      <td className="px-4 py-3">
                        <span className="font-mono text-xs font-medium" style={{ color: "var(--altura-gold)" }}>{item.fund_ticker}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-sm" style={{ color: "var(--altura-text-primary)" }}>{item.security_ticker}</div>
                        <div className="text-xs" style={{ color: "var(--altura-text-muted)" }}>{item.security_name}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded px-1.5 py-0.5 text-xs font-medium uppercase"
                          style={{
                            backgroundColor: item.side === "buy" ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)",
                            color: item.side === "buy" ? "var(--status-positive)" : "var(--status-negative)",
                          }}>
                          {item.side}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs font-mono" style={{ color: "var(--altura-text-secondary)" }}>
                        {item.quantity.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-xs font-mono" style={{ color: "var(--altura-text-secondary)" }}>
                        {item.currency} {item.fill_price.toFixed(item.fill_price < 10 ? 4 : 2)}
                      </td>
                      <td className="px-4 py-3 font-medium text-sm" style={{ color: "var(--altura-text-primary)" }}>
                        {formatNZDCompact(item.value_nzd)}
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap" style={{ color: "var(--altura-text-muted)" }}>
                        {formatDate(item.trade_date)}
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap"
                        style={{ color: isOverdue ? "var(--status-negative)" : isToday ? "var(--status-warning)" : "var(--altura-text-secondary)" }}>
                        {formatDate(item.settlement_date)}
                        {isToday && item.status !== "settled" && (
                          <span className="ml-1.5 text-xs font-medium" style={{ color: "var(--status-warning)" }}>Today</span>
                        )}
                        {isOverdue && (
                          <span className="ml-1.5 text-xs font-medium" style={{ color: "var(--status-negative)" }}>Overdue</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs" style={{ color: "var(--altura-text-secondary)" }}>{item.broker}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={item.status} meta={meta} />
                      </td>
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-1.5">
                          {item.status === "pending_settlement" && (
                            <button onClick={() => transition([item.id], "instructed")}
                              className="rounded px-2 py-1 text-xs font-medium whitespace-nowrap"
                              style={{ backgroundColor: "rgba(59,130,246,0.12)", color: "var(--status-info)", border: "1px solid rgba(59,130,246,0.2)" }}>
                              Instruct
                            </button>
                          )}
                          {item.status === "instructed" && (
                            <button onClick={() => transition([item.id], "matched")}
                              className="rounded px-2 py-1 text-xs font-medium"
                              style={{ backgroundColor: "rgba(139,92,246,0.12)", color: "#A78BFA", border: "1px solid rgba(139,92,246,0.2)" }}>
                              Matched
                            </button>
                          )}
                          {item.status === "matched" && (
                            <button onClick={() => transition([item.id], "settled")}
                              className="rounded px-2 py-1 text-xs font-medium"
                              style={{ backgroundColor: "rgba(34,197,94,0.12)", color: "var(--status-positive)", border: "1px solid rgba(34,197,94,0.2)" }}>
                              Settle
                            </button>
                          )}
                          {item.status !== "settled" && item.status !== "failed" && (
                            <button onClick={() => setFailReason({ id: item.id, reason: "" })}
                              className="rounded px-2 py-1 text-xs"
                              style={{ backgroundColor: "rgba(239,68,68,0.08)", color: "var(--status-negative)", border: "1px solid rgba(239,68,68,0.15)" }}>
                              Fail
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>

                    {/* Expanded row — audit trail */}
                    {isExpanded && (
                      <tr key={`${item.id}-detail`} style={{ borderBottom: "1px solid var(--altura-border)" }}>
                        <td colSpan={13} className="px-6 py-4">
                          <div className="grid grid-cols-3 gap-6 text-xs rounded-lg p-4"
                            style={{ backgroundColor: "rgba(255,255,255,0.02)", border: "1px solid var(--altura-border)" }}>

                            {/* Details */}
                            <div>
                              <div className="font-semibold mb-2" style={{ color: "var(--altura-text-secondary)" }}>Settlement Details</div>
                              <div className="space-y-1.5">
                                {[
                                  ["Custodian",    item.custodian],
                                  ["Cycle",        item.settlement_cycle.toUpperCase()],
                                  ["Currency",     item.currency],
                                  ["FX Rate",      item.fx_rate_to_nzd.toFixed(4)],
                                  ["Value (NZD)",  formatNZD(item.value_nzd)],
                                ].map(([k, v]) => (
                                  <div key={k} className="flex justify-between gap-4">
                                    <span style={{ color: "var(--altura-text-muted)" }}>{k}</span>
                                    <span style={{ color: "var(--altura-text-secondary)" }}>{v}</span>
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* Audit trail */}
                            <div>
                              <div className="font-semibold mb-2" style={{ color: "var(--altura-text-secondary)" }}>Audit Trail</div>
                              <div className="space-y-2">
                                {MOCK_SETTLEMENT_AUDIT.filter((a) => a.settlement_id === item.id).map((entry) => (
                                  <div key={entry.id} className="flex items-start gap-2">
                                    <div className="mt-0.5 h-1.5 w-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: "var(--altura-gold)" }} />
                                    <div>
                                      <span className="capitalize font-medium" style={{ color: "var(--altura-text-primary)" }}>{entry.action}</span>
                                      <span style={{ color: "var(--altura-text-muted)" }}> by {entry.performed_by}</span>
                                      <div style={{ color: "var(--altura-text-muted)" }}>{new Date(entry.performed_at).toLocaleString("en-NZ")}</div>
                                      {entry.notes && <div className="mt-0.5 italic" style={{ color: "var(--altura-text-muted)" }}>"{entry.notes}"</div>}
                                    </div>
                                  </div>
                                ))}
                                {MOCK_SETTLEMENT_AUDIT.filter((a) => a.settlement_id === item.id).length === 0 && (
                                  <span style={{ color: "var(--altura-text-muted)" }}>No audit entries yet</span>
                                )}
                              </div>
                            </div>

                            {/* Failed reason */}
                            {item.status === "failed" && item.failed_reason && (
                              <div>
                                <div className="font-semibold mb-2" style={{ color: "var(--status-negative)" }}>Failure Reason</div>
                                <p style={{ color: "var(--altura-text-secondary)" }}>{item.failed_reason}</p>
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
      </div>

      {/* Fail modal */}
      {failReason !== null && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ backgroundColor: "rgba(0,0,0,0.6)" }}
          onClick={() => setFailReason(null)}>
          <div className="rounded-xl p-6 w-full max-w-md" style={{ backgroundColor: "var(--altura-navy-elevated)", border: "1px solid var(--altura-border)" }}
            onClick={(e) => e.stopPropagation()}>
            <h3 className="text-sm font-semibold mb-3" style={{ color: "var(--altura-text-primary)" }}>Flag Settlement as Failed</h3>
            <label className="block text-xs mb-1" style={{ color: "var(--altura-text-secondary)" }}>Reason</label>
            <textarea
              rows={3}
              className="w-full rounded border px-3 py-2 text-sm resize-none mb-4"
              style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }}
              placeholder="Describe why this settlement failed…"
              value={failReason.reason}
              onChange={(e) => setFailReason((prev) => prev ? { ...prev, reason: e.target.value } : null)}
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setFailReason(null)}
                className="rounded px-3 py-1.5 text-xs border"
                style={{ borderColor: "var(--altura-border)", color: "var(--altura-text-muted)" }}>Cancel</button>
              <button
                disabled={!failReason.reason.trim()}
                onClick={() => failItem(failReason.id, failReason.reason)}
                className="rounded px-3 py-1.5 text-xs font-medium"
                style={{
                  backgroundColor: failReason.reason.trim() ? "rgba(239,68,68,0.8)" : "rgba(239,68,68,0.2)",
                  color: failReason.reason.trim() ? "#fff" : "var(--status-negative)",
                  cursor: failReason.reason.trim() ? "pointer" : "not-allowed",
                }}>
                Flag as Failed
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Tab 2: Cash Management ───────────────────────────────────────────────────

function CashManagementTab() {
  const [showForm, setShowForm] = useState(false);
  const [movements, setMovements] = useState(MOCK_CASH_MOVEMENTS);
  const [form, setForm] = useState({ fundId: "f-nzg", type: "investment" as CashMovementType, amount: "", counterparty: "", notes: "" });

  const handleAdd = () => {
    setMovements((prev) => [{
      id: `CM-${String(Date.now()).slice(-3)}`,
      date: new Date().toISOString().slice(0, 10),
      fundId: form.fundId,
      type: form.type,
      amount: form.type === "redemption" || form.type === "fee" ? -(parseFloat(form.amount) || 0) : (parseFloat(form.amount) || 0),
      currency: "NZD",
      counterparty: form.counterparty,
      status: "pending" as const,
      notes: form.notes || undefined,
    }, ...prev]);
    setShowForm(false);
    setForm({ fundId: "f-nzg", type: "investment", amount: "", counterparty: "", notes: "" });
  };

  // Net cash by settlement date
  const settlementsByDate = useMemo(() => {
    const grouped: Record<string, typeof MOCK_CASH_SETTLEMENT_SUMMARY> = {};
    MOCK_CASH_SETTLEMENT_SUMMARY.forEach((s) => {
      if (!grouped[s.settlement_date]) grouped[s.settlement_date] = [];
      grouped[s.settlement_date].push(s);
    });
    return Object.entries(grouped).sort(([a], [b]) => a.localeCompare(b));
  }, []);

  return (
    <div className="space-y-4">
      {/* Net cash impact by settlement date */}
      <div className="altura-card overflow-hidden">
        <div className="px-5 py-4 border-b" style={{ borderColor: "var(--altura-border)" }}>
          <h3 className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>Cash Impact — Pending Settlements</h3>
          <p className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>Net settlement cash by date (buys = outflows, sells = inflows)</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--altura-border)" }}>
                {["Date", "Fund", "Inflows", "Outflows", "Net", "Items"].map((h) => (
                  <th key={h} className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider"
                    style={{ color: "var(--altura-text-muted)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {settlementsByDate.flatMap(([date, rows]) =>
                rows.map((row, i) => (
                  <tr key={`${date}-${row.fund_id}`}
                    style={{ borderBottom: "1px solid var(--altura-border)" }}>
                    <td className="px-5 py-3 text-xs whitespace-nowrap" style={{ color: "var(--altura-text-muted)" }}>
                      {i === 0 ? formatDate(date) : ""}
                    </td>
                    <td className="px-5 py-3">
                      <span className="font-mono text-xs font-medium" style={{ color: "var(--altura-gold)" }}>{row.fund_ticker}</span>
                    </td>
                    <td className="px-5 py-3 text-xs font-mono" style={{ color: row.inflows_nzd > 0 ? "var(--status-positive)" : "var(--altura-text-muted)" }}>
                      {row.inflows_nzd > 0 ? `+${formatNZDCompact(row.inflows_nzd)}` : "—"}
                    </td>
                    <td className="px-5 py-3 text-xs font-mono" style={{ color: row.outflows_nzd > 0 ? "var(--status-negative)" : "var(--altura-text-muted)" }}>
                      {row.outflows_nzd > 0 ? `-${formatNZDCompact(row.outflows_nzd)}` : "—"}
                    </td>
                    <td className="px-5 py-3 text-xs font-mono font-medium"
                      style={{ color: row.net_nzd >= 0 ? "var(--status-positive)" : "var(--status-negative)" }}>
                      {row.net_nzd >= 0 ? "+" : ""}{formatNZDCompact(row.net_nzd)}
                    </td>
                    <td className="px-5 py-3 text-xs" style={{ color: "var(--altura-text-muted)" }}>{row.item_count}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Cash balances */}
      <div className="grid grid-cols-3 gap-4">
        {MOCK_FUNDS.map((f) => (
          <div key={f.id} className="altura-card p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono font-medium" style={{ color: "var(--altura-gold)" }}>{f.ticker}</span>
              <span className="text-xs" style={{ color: "var(--altura-text-muted)" }}>NZD</span>
            </div>
            <div className="text-xl font-semibold" style={{ color: "var(--altura-text-primary)" }}>{formatNZD(f.cashBalance, true)}</div>
            <div className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>{((f.cashBalance / f.aum) * 100).toFixed(1)}% of AUM</div>
            <div className="gold-accent-line mt-3" />
          </div>
        ))}
      </div>

      {/* Cash movements */}
      <div className="altura-card overflow-hidden">
        <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: "var(--altura-border)" }}>
          <h3 className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>Cash Movements</h3>
          <button onClick={() => setShowForm((v) => !v)}
            className="rounded-md px-3 py-1.5 text-xs font-medium"
            style={{ backgroundColor: "var(--altura-gold)", color: "var(--altura-navy)" }}>
            + Add Movement
          </button>
        </div>

        {showForm && (
          <div className="px-5 py-4 border-b grid grid-cols-2 gap-4"
            style={{ borderColor: "var(--altura-border)", backgroundColor: "var(--altura-navy-elevated)" }}>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: "var(--altura-text-secondary)" }}>Fund</label>
              <select className="w-full rounded border px-3 py-2 text-sm"
                style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }}
                value={form.fundId} onChange={(e) => setForm((f) => ({ ...f, fundId: e.target.value }))}>
                {MOCK_FUNDS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: "var(--altura-text-secondary)" }}>Type</label>
              <select className="w-full rounded border px-3 py-2 text-sm capitalize"
                style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }}
                value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as CashMovementType }))}>
                {(["investment", "redemption", "dividend", "interest", "fee", "settlement"] as CashMovementType[]).map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: "var(--altura-text-secondary)" }}>Amount (NZD)</label>
              <input type="number" placeholder="0.00" className="w-full rounded border px-3 py-2 text-sm"
                style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }}
                value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: "var(--altura-text-secondary)" }}>Counterparty</label>
              <input type="text" placeholder="Counterparty name" className="w-full rounded border px-3 py-2 text-sm"
                style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }}
                value={form.counterparty} onChange={(e) => setForm((f) => ({ ...f, counterparty: e.target.value }))} />
            </div>
            <div className="col-span-2 flex justify-end gap-2">
              <button onClick={() => setShowForm(false)} className="rounded px-3 py-1.5 text-xs border"
                style={{ borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)" }}>Cancel</button>
              <button onClick={handleAdd} className="rounded px-3 py-1.5 text-xs font-medium"
                style={{ backgroundColor: "var(--altura-gold)", color: "var(--altura-navy)" }}>Save</button>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--altura-border)" }}>
                {["Date", "Fund", "Type", "Amount", "Counterparty", "Status"].map((h) => (
                  <th key={h} className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider"
                    style={{ color: "var(--altura-text-muted)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {movements.map((m, i) => {
                const typeStyle = MOVEMENT_TYPE_STYLE[m.type];
                return (
                  <tr key={m.id} style={{ borderBottom: i < movements.length - 1 ? "1px solid var(--altura-border)" : undefined }}>
                    <td className="px-5 py-3 text-xs" style={{ color: "var(--altura-text-muted)" }}>{formatDate(m.date)}</td>
                    <td className="px-5 py-3">
                      <span className="font-mono text-xs" style={{ color: "var(--altura-gold)" }}>
                        {MOCK_FUNDS.find((f) => f.id === m.fundId)?.ticker ?? m.fundId}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <span className="rounded-full px-2 py-0.5 text-xs font-medium capitalize"
                        style={{ backgroundColor: typeStyle.bg, color: typeStyle.color }}>
                        {m.type}
                      </span>
                    </td>
                    <td className="px-5 py-3 font-medium"
                      style={{ color: m.amount < 0 ? "var(--status-negative)" : "var(--status-positive)" }}>
                      {m.amount < 0 ? "-" : "+"}{formatNZD(Math.abs(m.amount))}
                    </td>
                    <td className="px-5 py-3 text-xs" style={{ color: "var(--altura-text-secondary)" }}>{m.counterparty}</td>
                    <td className="px-5 py-3">
                      <span className="rounded-full px-2 py-0.5 text-xs font-medium capitalize"
                        style={{
                          backgroundColor: m.status === "processed" ? "rgba(34,197,94,0.1)" : m.status === "failed" ? "rgba(239,68,68,0.1)" : "rgba(245,158,11,0.1)",
                          color: m.status === "processed" ? "var(--status-positive)" : m.status === "failed" ? "var(--status-negative)" : "var(--status-warning)",
                        }}>
                        {m.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── Tab 3: Daily Dashboard ───────────────────────────────────────────────────

function DailyDashboardTab() {
  const [tasks, setTasks] = useState<DailyTask[]>(MOCK_DAILY_TASKS);
  const toggle = (id: string) => setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  const pendingHigh = tasks.filter((t) => !t.done && t.priority === "high").length;
  const lastImport = MOCK_IMPORT_BATCHES[0];

  return (
    <div className="grid grid-cols-3 gap-6">
      <div className="col-span-2 altura-card">
        <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: "var(--altura-border)" }}>
          <div>
            <h3 className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>Today's Tasks</h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>
              {tasks.filter((t) => t.done).length}/{tasks.length} complete
            </p>
          </div>
          {pendingHigh > 0 && (
            <span className="rounded-full px-2 py-0.5 text-xs font-semibold"
              style={{ backgroundColor: "rgba(239,68,68,0.15)", color: "var(--status-negative)" }}>
              {pendingHigh} urgent
            </span>
          )}
        </div>
        <ul className="divide-y" style={{ borderColor: "var(--altura-border)" }}>
          {tasks.map((task) => (
            <li key={task.id} className="flex items-center gap-3 px-5 py-3 cursor-pointer hover:bg-white/[0.02] transition-colors"
              onClick={() => toggle(task.id)}>
              {task.done
                ? <CheckSquare className="h-4 w-4 flex-shrink-0" style={{ color: "var(--status-positive)" }} />
                : <Square className="h-4 w-4 flex-shrink-0" style={{ color: "var(--altura-text-muted)" }} />}
              <span className="flex-1 text-sm"
                style={{ color: task.done ? "var(--altura-text-muted)" : "var(--altura-text-primary)", textDecoration: task.done ? "line-through" : undefined }}>
                {task.label}
              </span>
              {!task.done && task.priority === "high" && (
                <span className="text-xs rounded px-1.5 py-0.5" style={{ backgroundColor: "rgba(239,68,68,0.1)", color: "var(--status-negative)" }}>High</span>
              )}
              {task.dueTime && !task.done && (
                <span className="text-xs" style={{ color: "var(--altura-text-muted)" }}>{task.dueTime}</span>
              )}
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-4">
        <div className="altura-card p-4">
          <div className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: "var(--altura-text-muted)" }}>Last Data Import</div>
          <div className="flex items-center gap-2 mb-1">
            {lastImport.status === "success"
              ? <CheckCircle className="h-4 w-4" style={{ color: "var(--status-positive)" }} />
              : <AlertCircle className="h-4 w-4" style={{ color: "var(--status-warning)" }} />}
            <span className="text-sm font-medium" style={{ color: "var(--altura-text-primary)" }}>{lastImport.source}</span>
          </div>
          <div className="text-xs mb-2" style={{ color: "var(--altura-text-muted)" }}>{lastImport.date}</div>
          <div className="text-xs" style={{ color: "var(--altura-text-secondary)" }}>
            {lastImport.rowsProcessed} rows — {lastImport.errors === 0 ? "No errors" : `${lastImport.errors} errors`}
          </div>
          <div className="gold-accent-line mt-3" />
        </div>
        <div className="altura-card p-4">
          <div className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: "var(--altura-text-muted)" }}>Cash by Fund</div>
          <div className="space-y-2">
            {MOCK_FUNDS.map((f) => (
              <div key={f.id} className="flex items-center justify-between">
                <span className="text-xs font-mono" style={{ color: "var(--altura-gold)" }}>{f.ticker}</span>
                <span className="text-xs" style={{ color: "var(--altura-text-secondary)" }}>{formatNZD(f.cashBalance, true)}</span>
              </div>
            ))}
          </div>
          <div className="gold-accent-line mt-3" />
        </div>
      </div>
    </div>
  );
}

// ─── Tab 4: Data Imports ──────────────────────────────────────────────────────

function DataImportsTab() {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  return (
    <div className="space-y-4">
      <div
        className="rounded-xl border-2 border-dashed p-8 text-center transition-colors"
        style={{
          borderColor: isDragging ? "var(--altura-gold)" : "var(--altura-border)",
          backgroundColor: isDragging ? "rgba(197,165,114,0.05)" : "var(--altura-navy-surface)",
        }}
        onDragEnter={() => setIsDragging(true)}
        onDragLeave={() => setIsDragging(false)}
        onDragOver={(e) => e.preventDefault()}
        onDrop={() => setIsDragging(false)}>
        <Upload className="h-8 w-8 mx-auto mb-3" style={{ color: isDragging ? "var(--altura-gold)" : "var(--altura-text-muted)" }} />
        <p className="text-sm font-medium mb-1" style={{ color: "var(--altura-text-primary)" }}>Drop CSV file here or click to upload</p>
        <p className="text-xs" style={{ color: "var(--altura-text-muted)" }}>Supports NZX prices, custodian holdings, Bloomberg rates</p>
        <button className="mt-4 rounded-md px-4 py-2 text-sm font-medium"
          style={{ backgroundColor: "rgba(197,165,114,0.15)", color: "var(--altura-gold)", border: "1px solid var(--altura-gold-muted)" }}>
          Browse Files
        </button>
      </div>

      <div className="altura-card overflow-hidden">
        <div className="px-5 py-4 border-b" style={{ borderColor: "var(--altura-border)" }}>
          <h3 className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>Import History</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--altura-border)" }}>
                {["Date", "Source", "File", "Status", "Rows", "Errors"].map((h) => (
                  <th key={h} className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider"
                    style={{ color: "var(--altura-text-muted)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MOCK_IMPORT_BATCHES.map((batch, i) => {
                const s = IMPORT_STATUS_STYLE[batch.status];
                const isExpanded = expandedId === batch.id;
                return (
                  <>
                    <tr key={batch.id} className="cursor-pointer hover:bg-white/[0.02] transition-colors"
                      style={{ borderBottom: (!isExpanded && i < MOCK_IMPORT_BATCHES.length - 1) ? "1px solid var(--altura-border)" : undefined }}
                      onClick={() => setExpandedId(isExpanded ? null : batch.id)}>
                      <td className="px-5 py-3 text-xs" style={{ color: "var(--altura-text-muted)" }}>{batch.date}</td>
                      <td className="px-5 py-3 font-medium" style={{ color: "var(--altura-text-primary)" }}>{batch.source}</td>
                      <td className="px-5 py-3 font-mono text-xs" style={{ color: "var(--altura-text-secondary)" }}>{batch.fileName}</td>
                      <td className="px-5 py-3">
                        <span className="rounded-full px-2 py-0.5 text-xs font-medium capitalize"
                          style={{ backgroundColor: s.bg, color: s.color }}>{batch.status}</span>
                      </td>
                      <td className="px-5 py-3 text-xs" style={{ color: "var(--altura-text-secondary)" }}>{batch.rowsProcessed}/{batch.rowsTotal}</td>
                      <td className="px-5 py-3 text-xs" style={{ color: batch.errors > 0 ? "var(--status-negative)" : "var(--altura-text-muted)" }}>
                        {batch.errors > 0 ? batch.errors : "—"}
                      </td>
                    </tr>
                    {isExpanded && batch.errorLog && (
                      <tr key={`${batch.id}-log`}
                        style={{ borderBottom: i < MOCK_IMPORT_BATCHES.length - 1 ? "1px solid var(--altura-border)" : undefined }}>
                        <td colSpan={6} className="px-5 py-3" style={{ backgroundColor: "rgba(239,68,68,0.04)" }}>
                          <div className="text-xs font-medium mb-2" style={{ color: "var(--status-negative)" }}>Error Log</div>
                          <ul className="space-y-1">
                            {batch.errorLog.map((err, j) => (
                              <li key={j} className="flex items-start gap-2 text-xs font-mono" style={{ color: "var(--altura-text-muted)" }}>
                                <AlertCircle className="h-3 w-3 flex-shrink-0 mt-0.5" style={{ color: "var(--status-negative)" }} />
                                {err}
                              </li>
                            ))}
                          </ul>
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

// ─── Page ─────────────────────────────────────────────────────────────────────

const TABS = [
  { id: "queue",     label: "Settlement Queue" },
  { id: "cash",      label: "Cash Management" },
  { id: "daily",     label: "Daily Dashboard" },
  { id: "imports",   label: "Data Imports" },
];

export default function OperationsPage() {
  const [activeTab, setActiveTab] = useState("queue");

  const pendingCount = MOCK_SETTLEMENT_QUEUE.filter((s) => s.status === "pending_settlement").length;
  const failedCount  = MOCK_SETTLEMENT_QUEUE.filter((s) => s.status === "failed").length;
  const alertCount   = pendingCount + failedCount;

  const tabs = TABS.map((t) => ({
    ...t,
    badge: t.id === "queue" && alertCount > 0 ? alertCount : undefined,
  }));

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight" style={{ color: "var(--altura-text-primary)" }}>Operations</h1>
        <p className="text-sm mt-1" style={{ color: "var(--altura-text-secondary)" }}>
          Settlement processing, cash management, and daily operations
        </p>
      </div>

      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      <div>
        {activeTab === "queue"   && <SettlementQueueTab />}
        {activeTab === "cash"    && <CashManagementTab />}
        {activeTab === "daily"   && <DailyDashboardTab />}
        {activeTab === "imports" && <DataImportsTab />}
      </div>
    </div>
  );
}
