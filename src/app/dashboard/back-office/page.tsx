"use client";

import { useState, useMemo } from "react";
import {
  AlertCircle, CheckCircle2, ArrowUpDown, MessageSquare,
  TrendingUp, TrendingDown, Clock, XCircle, Send, FileCheck,
} from "lucide-react";
import { Tabs } from "@/components/ui/Tabs";
import { MOCK_FUNDS, formatNZD, formatDate } from "@/lib/mock-data";
import {
  MOCK_SETTLEMENT_QUEUE,
  MOCK_RECONCILIATION,
  MOCK_NAV_CALCULATIONS,
} from "@/lib/settlement-mock-data";
import type {
  ReconciliationItem,
  BreakStatus,
  MatchStatus,
  SettlementProcessingStatus,
  SettlementItem,
} from "@/types/settlement";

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

const MATCH_STATUS_META: Record<MatchStatus, { label: string; bg: string; color: string }> = {
  matched:   { label: "Matched",   bg: "rgba(34,197,94,0.1)",  color: "var(--status-positive)" },
  break:     { label: "Break",     bg: "rgba(239,68,68,0.1)",  color: "var(--status-negative)" },
  unmatched: { label: "Unmatched", bg: "rgba(245,158,11,0.1)", color: "var(--status-warning)" },
};

const BREAK_STATUS_META: Record<BreakStatus, { label: string; bg: string; color: string }> = {
  open:          { label: "Open",          bg: "rgba(239,68,68,0.1)",  color: "var(--status-negative)" },
  investigating: { label: "Investigating", bg: "rgba(245,158,11,0.1)", color: "var(--status-warning)" },
  resolved:      { label: "Resolved",      bg: "rgba(34,197,94,0.1)",  color: "var(--status-positive)" },
  escalated:     { label: "Escalated",     bg: "rgba(239,68,68,0.15)", color: "var(--status-negative)" },
};

function SummaryCard({ label, value, color, sub }: { label: string; value: string | number; color?: string; sub?: string }) {
  return (
    <div className="altura-card p-4">
      <div className="text-xs mb-1" style={{ color: "var(--altura-text-muted)" }}>{label}</div>
      <div className="text-2xl font-semibold" style={{ color: color ?? "var(--altura-text-primary)" }}>{value}</div>
      {sub && <div className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>{sub}</div>}
    </div>
  );
}

// ─── Tab 1: Settlements ───────────────────────────────────────────────────────
// Cross-fund, cross-client view of all settlements for Back Office admin.

function SettlementsTab() {
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterFund, setFilterFund] = useState<string>("all");

  const filtered = useMemo(() => {
    return MOCK_SETTLEMENT_QUEUE.filter((s) => {
      if (filterStatus !== "all" && s.status !== filterStatus) return false;
      if (filterFund !== "all" && s.fund_id !== filterFund) return false;
      return true;
    });
  }, [filterStatus, filterFund]);

  const byStatus = (status: SettlementProcessingStatus) => MOCK_SETTLEMENT_QUEUE.filter((s) => s.status === status).length;

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="grid grid-cols-5 gap-3">
        <SummaryCard label="Total Items"        value={MOCK_SETTLEMENT_QUEUE.length} />
        <SummaryCard label="Pending"            value={byStatus("pending_settlement")} color="var(--status-warning)" />
        <SummaryCard label="Instructed"         value={byStatus("instructed")}         color="var(--status-info)" />
        <SummaryCard label="Matched"            value={byStatus("matched")}            color="#A78BFA" />
        <SummaryCard label="Failed"             value={byStatus("failed")}             color="var(--status-negative)" />
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          {(["all", "pending_settlement", "instructed", "matched", "settled", "failed"] as const).map((s) => {
            const meta = s === "all" ? null : SETTLEMENT_STATUS_META[s];
            return (
              <button key={s} onClick={() => setFilterStatus(s)}
                className="rounded-full px-3 py-1 text-xs font-medium capitalize transition-colors"
                style={{
                  backgroundColor: filterStatus === s ? (meta?.bg ?? "rgba(197,165,114,0.15)") : "rgba(255,255,255,0.04)",
                  color: filterStatus === s ? (meta?.color ?? "var(--altura-gold)") : "var(--altura-text-muted)",
                  border: `1px solid ${filterStatus === s ? (meta?.color ?? "var(--altura-gold-muted)") : "transparent"}`,
                }}>
                {s === "all" ? "All" : (meta?.label ?? s)}
              </button>
            );
          })}
        </div>
        <select
          className="rounded border px-3 py-1.5 text-xs"
          style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)" }}
          value={filterFund} onChange={(e) => setFilterFund(e.target.value)}>
          <option value="all">All Funds</option>
          {MOCK_FUNDS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
      </div>

      {/* Table */}
      <div className="altura-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--altura-border)" }}>
                {["Order ID", "Fund", "Security", "Side", "Qty", "Fill Price", "Value (NZD)", "Trade Date", "Settle Date", "Broker", "Custodian", "Status"].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider whitespace-nowrap"
                    style={{ color: "var(--altura-text-muted)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((item: SettlementItem, idx) => {
                const meta = SETTLEMENT_STATUS_META[item.status];
                const Icon = meta.icon;
                const isOverdue = item.settlement_date < "2026-04-07" && item.status !== "settled";
                return (
                  <tr key={item.id}
                    style={{
                      borderBottom: idx < filtered.length - 1 ? "1px solid var(--altura-border)" : undefined,
                      backgroundColor: item.status === "failed" ? "rgba(239,68,68,0.03)" : undefined,
                    }}>
                    <td className="px-4 py-3 font-mono text-xs" style={{ color: "var(--altura-text-muted)" }}>{item.order_id}</td>
                    <td className="px-4 py-3">
                      <div className="font-mono text-xs font-medium" style={{ color: "var(--altura-gold)" }}>{item.fund_ticker}</div>
                      <div className="text-xs" style={{ color: "var(--altura-text-muted)" }}>{item.fund_name}</div>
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
                    <td className="px-4 py-3 text-xs font-mono" style={{ color: "var(--altura-text-secondary)" }}>{item.quantity.toLocaleString()}</td>
                    <td className="px-4 py-3 text-xs font-mono" style={{ color: "var(--altura-text-secondary)" }}>
                      {item.currency} {item.fill_price.toFixed(item.fill_price < 10 ? 4 : 2)}
                    </td>
                    <td className="px-4 py-3 font-medium text-sm" style={{ color: "var(--altura-text-primary)" }}>{formatNZDCompact(item.value_nzd)}</td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap" style={{ color: "var(--altura-text-muted)" }}>{formatDate(item.trade_date)}</td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap"
                      style={{ color: isOverdue ? "var(--status-negative)" : "var(--altura-text-secondary)" }}>
                      {formatDate(item.settlement_date)}
                      {isOverdue && <span className="ml-1 text-xs font-medium" style={{ color: "var(--status-negative)" }}>Overdue</span>}
                    </td>
                    <td className="px-4 py-3 text-xs" style={{ color: "var(--altura-text-secondary)" }}>{item.broker}</td>
                    <td className="px-4 py-3 text-xs" style={{ color: "var(--altura-text-secondary)" }}>{item.custodian}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium"
                        style={{ backgroundColor: meta.bg, color: meta.color }}>
                        <Icon className="h-3 w-3" />
                        {meta.label}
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

// ─── Tab 2: Reconciliation ────────────────────────────────────────────────────

function ReconciliationTab() {
  const [items, setItems] = useState<ReconciliationItem[]>(MOCK_RECONCILIATION);
  const [filterType, setFilterType] = useState<string>("all");
  const [filterMatch, setFilterMatch] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [noteModal, setNoteModal] = useState<{ id: string; note: string } | null>(null);

  const total    = items.length;
  const matched  = items.filter((i) => i.match_status === "matched").length;
  const breaks   = items.filter((i) => i.match_status === "break").length;
  const unmatched = items.filter((i) => i.match_status === "unmatched").length;

  const filtered = useMemo(() => {
    return items.filter((i) => {
      if (filterType !== "all" && i.recon_type !== filterType) return false;
      if (filterMatch !== "all" && i.match_status !== filterMatch) return false;
      return true;
    });
  }, [items, filterType, filterMatch]);

  function updateBreakStatus(id: string, status: BreakStatus) {
    setItems((prev) => prev.map((i) =>
      i.id === id
        ? { ...i, break_status: status, updated_at: new Date().toISOString(), ...(status === "resolved" ? { resolved_by: "Sarah Chen", resolved_at: new Date().toISOString() } : {}) }
        : i
    ));
  }

  function addNote(id: string, note: string) {
    setItems((prev) => prev.map((i) =>
      i.id === id ? { ...i, notes: note, updated_at: new Date().toISOString() } : i
    ));
    setNoteModal(null);
  }

  return (
    <div className="space-y-4">
      {/* Summary cards */}
      <div className="grid grid-cols-4 gap-3">
        <SummaryCard label="Total Items"  value={total}     />
        <SummaryCard label="Matched"      value={matched}   color="var(--status-positive)" sub="Clean" />
        <SummaryCard label="Breaks"       value={breaks}    color="var(--status-negative)" sub="Require investigation" />
        <SummaryCard label="Unmatched"    value={unmatched} color="var(--status-warning)"  sub="No counterpart found" />
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          {(["all", "position", "trade", "cash"] as const).map((t) => (
            <button key={t} onClick={() => setFilterType(t)}
              className="rounded-full px-3 py-1 text-xs font-medium capitalize transition-colors"
              style={{
                backgroundColor: filterType === t ? "rgba(197,165,114,0.15)" : "rgba(255,255,255,0.04)",
                color: filterType === t ? "var(--altura-gold)" : "var(--altura-text-muted)",
                border: `1px solid ${filterType === t ? "var(--altura-gold-muted)" : "transparent"}`,
              }}>
              {t === "all" ? "All Types" : t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          {(["all", "matched", "break", "unmatched"] as const).map((m) => {
            const meta = m === "all" ? null : MATCH_STATUS_META[m];
            return (
              <button key={m} onClick={() => setFilterMatch(m)}
                className="rounded-full px-3 py-1 text-xs font-medium capitalize transition-colors"
                style={{
                  backgroundColor: filterMatch === m ? (meta?.bg ?? "rgba(197,165,114,0.15)") : "rgba(255,255,255,0.04)",
                  color: filterMatch === m ? (meta?.color ?? "var(--altura-gold)") : "var(--altura-text-muted)",
                  border: `1px solid ${filterMatch === m ? (meta?.color ?? "var(--altura-gold-muted)") : "transparent"}`,
                }}>
                {m === "all" ? "All Status" : meta?.label ?? m}
              </button>
            );
          })}
        </div>
      </div>

      {/* Table */}
      <div className="altura-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--altura-border)" }}>
                {["Fund", "Type", "Security", "Internal", "External", "Difference", "Status", "Break Type", "Break Status", "Actions"].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider whitespace-nowrap"
                    style={{ color: "var(--altura-text-muted)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((item, idx) => {
                const matchMeta   = MATCH_STATUS_META[item.match_status];
                const breakMeta   = item.break_status ? BREAK_STATUS_META[item.break_status] : null;
                const isExpanded  = expandedId === item.id;
                const isBreak     = item.match_status !== "matched";

                const internalDisplay = item.recon_type === "cash"
                  ? (item.internal_value != null ? formatNZDCompact(item.internal_value) : "—")
                  : (item.internal_qty != null ? item.internal_qty.toLocaleString() : "—");

                const externalDisplay = item.recon_type === "cash"
                  ? (item.external_value != null ? formatNZDCompact(item.external_value) : "—")
                  : (item.external_qty != null ? item.external_qty.toLocaleString() : "—");

                const diffValue = item.recon_type === "cash"
                  ? item.value_difference
                  : item.qty_difference;

                return (
                  <>
                    <tr key={item.id}
                      className={isBreak ? "cursor-pointer hover:bg-white/[0.02] transition-colors" : ""}
                      style={{
                        borderBottom: !isExpanded && idx < filtered.length - 1 ? "1px solid var(--altura-border)" : undefined,
                        backgroundColor: item.match_status === "break" ? "rgba(239,68,68,0.02)" : undefined,
                      }}
                      onClick={() => isBreak && setExpandedId(isExpanded ? null : item.id)}>

                      <td className="px-4 py-3">
                        <span className="font-mono text-xs font-medium" style={{ color: "var(--altura-gold)" }}>{item.fund_ticker}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded px-1.5 py-0.5 text-xs capitalize"
                          style={{ backgroundColor: "rgba(255,255,255,0.05)", color: "var(--altura-text-secondary)" }}>
                          {item.recon_type}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {item.security_ticker ? (
                          <div>
                            <span className="font-medium text-sm" style={{ color: "var(--altura-text-primary)" }}>{item.security_ticker}</span>
                            <div className="text-xs" style={{ color: "var(--altura-text-muted)" }}>{item.security_name}</div>
                          </div>
                        ) : (
                          <span className="text-xs" style={{ color: "var(--altura-text-muted)" }}>Cash</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs font-mono" style={{ color: "var(--altura-text-secondary)" }}>{internalDisplay}</td>
                      <td className="px-4 py-3 text-xs font-mono" style={{ color: "var(--altura-text-secondary)" }}>{externalDisplay}</td>
                      <td className="px-4 py-3 text-xs font-mono font-medium"
                        style={{ color: diffValue != null && diffValue !== 0 ? "var(--status-negative)" : "var(--altura-text-muted)" }}>
                        {diffValue != null && diffValue !== 0 ? (diffValue > 0 ? `+${diffValue.toLocaleString()}` : diffValue.toLocaleString()) : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium"
                          style={{ backgroundColor: matchMeta.bg, color: matchMeta.color }}>
                          {item.match_status === "matched" && <CheckCircle2 className="h-3 w-3" />}
                          {item.match_status === "break" && <AlertCircle className="h-3 w-3" />}
                          {matchMeta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs" style={{ color: "var(--altura-text-muted)" }}>
                        {item.break_type ? item.break_type.replace(/_/g, " ") : "—"}
                      </td>
                      <td className="px-4 py-3">
                        {breakMeta ? (
                          <span className="rounded-full px-2 py-0.5 text-xs font-medium"
                            style={{ backgroundColor: breakMeta.bg, color: breakMeta.color }}>
                            {breakMeta.label}
                          </span>
                        ) : <span style={{ color: "var(--altura-text-muted)" }}>—</span>}
                      </td>
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        {isBreak && (
                          <div className="flex items-center gap-1.5">
                            {item.break_status === "open" && (
                              <button onClick={() => updateBreakStatus(item.id, "investigating")}
                                className="rounded px-2 py-1 text-xs font-medium"
                                style={{ backgroundColor: "rgba(245,158,11,0.1)", color: "var(--status-warning)", border: "1px solid rgba(245,158,11,0.2)" }}>
                                Investigate
                              </button>
                            )}
                            {item.break_status === "investigating" && (
                              <button onClick={() => updateBreakStatus(item.id, "resolved")}
                                className="rounded px-2 py-1 text-xs font-medium"
                                style={{ backgroundColor: "rgba(34,197,94,0.1)", color: "var(--status-positive)", border: "1px solid rgba(34,197,94,0.2)" }}>
                                Resolve
                              </button>
                            )}
                            <button onClick={() => setNoteModal({ id: item.id, note: item.notes ?? "" })}
                              className="rounded px-2 py-1 text-xs"
                              style={{ backgroundColor: "rgba(255,255,255,0.05)", color: "var(--altura-text-muted)", border: "1px solid var(--altura-border)" }}>
                              <MessageSquare className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr key={`${item.id}-detail`} style={{ borderBottom: "1px solid var(--altura-border)" }}>
                        <td colSpan={10} className="px-6 py-4">
                          <div className="grid grid-cols-3 gap-6 text-xs rounded-lg p-4"
                            style={{ backgroundColor: "rgba(255,255,255,0.02)", border: "1px solid var(--altura-border)" }}>
                            <div>
                              <div className="font-semibold mb-2" style={{ color: "var(--altura-text-secondary)" }}>Break Details</div>
                              <div className="space-y-1.5">
                                {[
                                  ["Fund",        item.fund_name],
                                  ["Recon Type",  item.recon_type],
                                  ["Recon Date",  formatDate(item.recon_date)],
                                  ["Break Type",  item.break_type?.replace(/_/g, " ") ?? "—"],
                                  ["Internal",    internalDisplay],
                                  ["External",    externalDisplay],
                                  ["Difference",  diffValue != null ? String(diffValue) : "—"],
                                ].map(([k, v]) => (
                                  <div key={k} className="flex justify-between gap-4">
                                    <span style={{ color: "var(--altura-text-muted)" }}>{k}</span>
                                    <span className="capitalize" style={{ color: "var(--altura-text-secondary)" }}>{v}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                            <div>
                              <div className="font-semibold mb-2" style={{ color: "var(--altura-text-secondary)" }}>Investigation Notes</div>
                              {item.notes ? (
                                <p style={{ color: "var(--altura-text-secondary)" }}>{item.notes}</p>
                              ) : (
                                <span style={{ color: "var(--altura-text-muted)" }}>No notes yet</span>
                              )}
                              {item.assigned_to && (
                                <div className="mt-2" style={{ color: "var(--altura-text-muted)" }}>
                                  Assigned to: <span style={{ color: "var(--altura-gold)" }}>{item.assigned_to}</span>
                                </div>
                              )}
                            </div>
                            {item.resolved_by && (
                              <div>
                                <div className="font-semibold mb-2" style={{ color: "var(--status-positive)" }}>Resolution</div>
                                <div className="space-y-1">
                                  <div style={{ color: "var(--altura-text-secondary)" }}>Resolved by {item.resolved_by}</div>
                                  {item.resolved_at && (
                                    <div style={{ color: "var(--altura-text-muted)" }}>{new Date(item.resolved_at).toLocaleString("en-NZ")}</div>
                                  )}
                                </div>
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

      {/* Note modal */}
      {noteModal !== null && (
        <div className="fixed inset-0 flex items-center justify-center z-50" style={{ backgroundColor: "rgba(0,0,0,0.6)" }}
          onClick={() => setNoteModal(null)}>
          <div className="rounded-xl p-6 w-full max-w-md" style={{ backgroundColor: "var(--altura-navy-elevated)", border: "1px solid var(--altura-border)" }}
            onClick={(e) => e.stopPropagation()}>
            <h3 className="text-sm font-semibold mb-3" style={{ color: "var(--altura-text-primary)" }}>Investigation Notes</h3>
            <textarea
              rows={4}
              className="w-full rounded border px-3 py-2 text-sm resize-none mb-4"
              style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }}
              placeholder="Add notes about this reconciliation break…"
              value={noteModal.note}
              onChange={(e) => setNoteModal((prev) => prev ? { ...prev, note: e.target.value } : null)}
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setNoteModal(null)}
                className="rounded px-3 py-1.5 text-xs border"
                style={{ borderColor: "var(--altura-border)", color: "var(--altura-text-muted)" }}>Cancel</button>
              <button onClick={() => addNote(noteModal.id, noteModal.note)}
                className="rounded px-3 py-1.5 text-xs font-medium"
                style={{ backgroundColor: "var(--altura-gold)", color: "var(--altura-navy)" }}>Save Note</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Tab 3: NAV Calculation ───────────────────────────────────────────────────

function NavCalculationTab() {
  const [expanded, setExpanded] = useState<string | null>(null);

  const NAV_STATUS_META = {
    draft:     { label: "Draft",     bg: "rgba(245,158,11,0.1)",  color: "var(--status-warning)" },
    reviewed:  { label: "Reviewed",  bg: "rgba(59,130,246,0.1)",  color: "var(--status-info)" },
    published: { label: "Published", bg: "rgba(34,197,94,0.1)",   color: "var(--status-positive)" },
  };

  return (
    <div className="space-y-4">
      {/* Header summary */}
      <div className="grid grid-cols-3 gap-4">
        {MOCK_FUNDS.map((f) => {
          const nav = MOCK_NAV_CALCULATIONS.find((n) => n.fund_id === f.id);
          const statusMeta = nav ? NAV_STATUS_META[nav.status] : null;
          return (
            <div key={f.id} className="altura-card p-4">
              <div className="flex items-center justify-between mb-1">
                <span className="font-mono text-xs font-medium" style={{ color: "var(--altura-gold)" }}>{f.ticker}</span>
                {statusMeta && (
                  <span className="rounded-full px-2 py-0.5 text-xs font-medium"
                    style={{ backgroundColor: statusMeta.bg, color: statusMeta.color }}>{statusMeta.label}</span>
                )}
              </div>
              <div className="text-sm font-medium mb-0.5" style={{ color: "var(--altura-text-muted)" }}>{f.name}</div>
              {nav ? (
                <>
                  <div className="text-xl font-semibold mt-2" style={{ color: "var(--altura-text-primary)" }}>
                    {formatNZD(nav.current_nav, true)}
                  </div>
                  <div className="flex items-center gap-1.5 mt-1">
                    {nav.nav_change >= 0
                      ? <TrendingUp className="h-3.5 w-3.5" style={{ color: "var(--status-positive)" }} />
                      : <TrendingDown className="h-3.5 w-3.5" style={{ color: "var(--status-negative)" }} />}
                    <span className="text-xs font-medium"
                      style={{ color: nav.nav_change >= 0 ? "var(--status-positive)" : "var(--status-negative)" }}>
                      {nav.nav_change >= 0 ? "+" : ""}{formatNZDCompact(nav.nav_change)} ({nav.nav_change_pct.toFixed(3)}%)
                    </span>
                  </div>
                  <div className="mt-2 pt-2 border-t text-xs" style={{ borderColor: "var(--altura-border)", color: "var(--altura-text-muted)" }}>
                    NAV/Unit: <span style={{ color: "var(--altura-text-secondary)" }}>${nav.nav_per_unit.toFixed(3)}</span>
                    <span className="mx-1.5">·</span>
                    Units: <span style={{ color: "var(--altura-text-secondary)" }}>{(nav.units_on_issue / 1_000_000).toFixed(1)}M</span>
                  </div>
                </>
              ) : (
                <div className="text-sm mt-2" style={{ color: "var(--altura-text-muted)" }}>No NAV data</div>
              )}
              <div className="gold-accent-line mt-3" />
            </div>
          );
        })}
      </div>

      {/* Detailed NAV breakdown */}
      {MOCK_NAV_CALCULATIONS.map((nav) => {
        const statusMeta = NAV_STATUS_META[nav.status];
        const isExpanded = expanded === nav.fund_id;
        return (
          <div key={nav.fund_id} className="altura-card overflow-hidden">
            <div
              className="px-5 py-4 flex items-center justify-between cursor-pointer hover:bg-white/[0.02] transition-colors"
              onClick={() => setExpanded(isExpanded ? null : nav.fund_id)}>
              <div className="flex items-center gap-3">
                <span className="font-mono text-sm font-medium" style={{ color: "var(--altura-gold)" }}>{nav.fund_ticker}</span>
                <span className="text-sm" style={{ color: "var(--altura-text-primary)" }}>{nav.fund_name}</span>
                <span className="text-xs" style={{ color: "var(--altura-text-muted)" }}>NAV date: {formatDate(nav.nav_date)}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="rounded-full px-2 py-0.5 text-xs font-medium"
                  style={{ backgroundColor: statusMeta.bg, color: statusMeta.color }}>{statusMeta.label}</span>
                <span className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>{formatNZD(nav.current_nav, true)}</span>
                <ArrowUpDown className="h-4 w-4" style={{ color: "var(--altura-text-muted)", transform: isExpanded ? "rotate(180deg)" : undefined }} />
              </div>
            </div>

            {isExpanded && (
              <div className="border-t px-5 pb-5 pt-4" style={{ borderColor: "var(--altura-border)" }}>
                <div className="text-xs font-semibold mb-3" style={{ color: "var(--altura-text-secondary)" }}>NAV Components</div>
                <div className="space-y-2">
                  {nav.components.map((comp) => (
                    <div key={comp.label} className="flex items-center justify-between py-2 px-3 rounded"
                      style={{ backgroundColor: "rgba(255,255,255,0.02)" }}>
                      <div>
                        <div className="text-sm" style={{ color: "var(--altura-text-primary)" }}>{comp.label}</div>
                        {comp.description && (
                          <div className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>{comp.description}</div>
                        )}
                      </div>
                      <div className="text-sm font-medium font-mono"
                        style={{ color: comp.value_nzd < 0 ? "var(--status-negative)" : "var(--altura-text-primary)" }}>
                        {comp.value_nzd < 0 ? "-" : "+"}{formatNZD(Math.abs(comp.value_nzd), true)}
                      </div>
                    </div>
                  ))}
                  <div className="flex items-center justify-between py-2 px-3 rounded border-t mt-2 font-semibold"
                    style={{ borderColor: "var(--altura-gold-muted)", backgroundColor: "rgba(197,165,114,0.04)" }}>
                    <span style={{ color: "var(--altura-gold)" }}>Total NAV</span>
                    <span className="font-mono" style={{ color: "var(--altura-gold)" }}>{formatNZD(nav.current_nav, true)}</span>
                  </div>
                </div>
                <div className="mt-3 text-xs" style={{ color: "var(--altura-text-muted)" }}>
                  Calculated by {nav.calculated_by} at {new Date(nav.calculated_at).toLocaleString("en-NZ")}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Tab 4: Reporting ─────────────────────────────────────────────────────────

function ReportingTab() {
  const REPORT_TYPES = [
    { id: "quarterly_report",      label: "Quarterly Fund Report",        description: "Investor-facing quarterly performance summary for each fund", status: "available" },
    { id: "compliance_report",     label: "Compliance Report",            description: "Compliance exceptions, breaches, and remediation log", status: "available" },
    { id: "fma_report",            label: "FMA Regulatory Report",        description: "Quarterly reporting to the Financial Markets Authority", status: "coming_soon" },
    { id: "tax_report",            label: "Investor Tax Report",          description: "PIE tax attribution certificates and annual tax statements", status: "coming_soon" },
    { id: "audit_trail",           label: "Audit Trail Export",           description: "Full audit log of all actions (settlements, recon, NAV)", status: "available" },
    { id: "settlement_report",     label: "Settlement Report",            description: "Daily settlement activity and counterparty summary", status: "available" },
    { id: "recon_report",          label: "Reconciliation Report",        description: "Daily recon results including all breaks and resolutions", status: "available" },
    { id: "investor_statement",    label: "Investor Statements",          description: "Individual investor holdings and transaction statements", status: "coming_soon" },
  ];

  return (
    <div className="space-y-4">
      <div className="rounded-lg px-4 py-3 flex items-start gap-3"
        style={{ backgroundColor: "rgba(197,165,114,0.08)", border: "1px solid rgba(197,165,114,0.2)" }}>
        <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" style={{ color: "var(--altura-gold)" }} />
        <div className="text-sm" style={{ color: "var(--altura-text-secondary)" }}>
          Reporting is under construction. Report generation, scheduling, and distribution will be available here.
          Available reports can be downloaded manually for now.
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {REPORT_TYPES.map((report) => (
          <div key={report.id} className="altura-card p-4 flex items-start justify-between gap-4">
            <div>
              <div className="font-medium text-sm mb-1" style={{ color: "var(--altura-text-primary)" }}>{report.label}</div>
              <div className="text-xs" style={{ color: "var(--altura-text-muted)" }}>{report.description}</div>
            </div>
            {report.status === "available" ? (
              <button className="flex-shrink-0 rounded px-3 py-1.5 text-xs font-medium"
                style={{ backgroundColor: "rgba(197,165,114,0.12)", color: "var(--altura-gold)", border: "1px solid var(--altura-gold-muted)" }}>
                Export
              </button>
            ) : (
              <span className="flex-shrink-0 rounded px-2.5 py-1 text-xs"
                style={{ backgroundColor: "rgba(255,255,255,0.04)", color: "var(--altura-text-muted)" }}>
                Soon
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

const TABS = [
  { id: "settlements",    label: "Settlements" },
  { id: "reconciliation", label: "Reconciliation" },
  { id: "nav",            label: "NAV Calculation" },
  { id: "reporting",      label: "Reporting" },
];

export default function BackOfficePage() {
  const [activeTab, setActiveTab] = useState("settlements");

  const breakCount = MOCK_RECONCILIATION.filter(
    (r) => r.match_status === "break" && r.break_status !== "resolved"
  ).length;

  const tabs = TABS.map((t) => ({
    ...t,
    badge: t.id === "reconciliation" && breakCount > 0 ? breakCount : undefined,
  }));

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight" style={{ color: "var(--altura-text-primary)" }}>Back Office</h1>
        <p className="text-sm mt-1" style={{ color: "var(--altura-text-secondary)" }}>
          Fund administration, daily reconciliation, and NAV calculations
        </p>
      </div>

      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      <div>
        {activeTab === "settlements"    && <SettlementsTab />}
        {activeTab === "reconciliation" && <ReconciliationTab />}
        {activeTab === "nav"            && <NavCalculationTab />}
        {activeTab === "reporting"      && <ReportingTab />}
      </div>
    </div>
  );
}
