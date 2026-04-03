"use client";

import { useState } from "react";
import {
  ChevronDown, Plus, X, TrendingUp, TrendingDown,
  Shield, AlertTriangle, XCircle, CheckCircle2,
  Clock, ChevronRight, ArrowRightLeft, Calendar,
} from "lucide-react";
import { Tabs } from "@/components/ui/Tabs";
import {
  MOCK_FUNDS,
  MOCK_CASH_PROJECTIONS,
  MOCK_MODEL_PORTFOLIO,
  MOCK_SETTLEMENTS,
  formatNZD,
  formatDate,
} from "@/lib/mock-data";
import {
  OMS_ORDERS,
  FX_ORDERS,
  CORPORATE_ACTIONS,
  DIVIDENDS,
  COMPLIANCE_ENGINE_RULES,
  FUND_AUM,
  evaluateOrderCompliance,
  getOmsOrdersByFund,
  getFxOrdersByFund,
  getCorpActionsByFund,
  getDividendsByFund,
} from "@/lib/oms-mock-data";
import type { OmsOrder, OmsOrderStatus, OmsOrderSide, OmsPriceType, OmsOrderSource } from "@/types/orders";
import type { CorporateAction } from "@/types/corporate-actions";

// ─── Status helpers ────────────────────────────────────────────────────────────

const OMS_STATUS_STYLES: Record<OmsOrderStatus, { bg: string; color: string; label: string }> = {
  draft:              { bg: "rgba(148,163,184,0.1)",  color: "var(--altura-text-muted)",    label: "Draft" },
  pending_compliance: { bg: "rgba(245,158,11,0.12)",  color: "var(--status-warning)",        label: "Pending Review" },
  approved:           { bg: "rgba(59,130,246,0.1)",   color: "var(--status-info)",           label: "Approved" },
  rejected:           { bg: "rgba(239,68,68,0.15)",   color: "var(--status-negative)",       label: "Rejected" },
  sent_to_broker:     { bg: "rgba(59,130,246,0.15)",  color: "#60A5FA",                      label: "Sent" },
  partially_filled:   { bg: "rgba(245,158,11,0.15)",  color: "#FBBF24",                      label: "Partial" },
  filled:             { bg: "rgba(34,197,94,0.1)",    color: "var(--status-positive)",       label: "Filled" },
  settled:            { bg: "rgba(34,197,94,0.08)",   color: "var(--altura-text-muted)",     label: "Settled" },
  cancelled:          { bg: "rgba(239,68,68,0.08)",   color: "var(--altura-text-muted)",     label: "Cancelled" },
};

const COMPLIANCE_DECISION_STYLES = {
  auto_approved: { bg: "rgba(34,197,94,0.1)",   color: "var(--status-positive)", icon: CheckCircle2, label: "Auto-approved" },
  pending_review:{ bg: "rgba(245,158,11,0.12)", color: "var(--status-warning)",  icon: Clock,        label: "Pending review" },
  rejected:      { bg: "rgba(239,68,68,0.15)",  color: "var(--status-negative)", icon: XCircle,      label: "Rejected" },
} as const;

function OmsStatusBadge({ status }: { status: OmsOrderStatus }) {
  const s = OMS_STATUS_STYLES[status];
  return (
    <span className="rounded-full px-2 py-0.5 text-xs font-medium"
      style={{ backgroundColor: s.bg, color: s.color }}>
      {s.label}
    </span>
  );
}

function ComplianceBadge({ decision }: { decision: "auto_approved" | "pending_review" | "rejected" }) {
  const s = COMPLIANCE_DECISION_STYLES[decision];
  const Icon = s.icon;
  return (
    <span className="flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium w-fit"
      style={{ backgroundColor: s.bg, color: s.color }}>
      <Icon className="h-3 w-3" />
      {s.label}
    </span>
  );
}

// ─── New Order Modal ───────────────────────────────────────────────────────────

interface NewOrderForm {
  fundId: string;
  security_ticker: string;
  security_id: string;
  side: OmsOrderSide;
  quantity: string;
  price_type: OmsPriceType;
  limit_price: string;
  broker: string;
  notes: string;
}

const BLANK_FORM = (fundId: string): NewOrderForm => ({
  fundId, security_ticker: "", security_id: "", side: "buy",
  quantity: "", price_type: "limit", limit_price: "", broker: "", notes: "",
});

const SECURITY_OPTIONS = [
  { id: "s-fph", ticker: "FPH.NZ", name: "Fisher & Paykel Healthcare", currency: "NZD", exchange: "NZX" },
  { id: "s-spk", ticker: "SPK.NZ", name: "Spark New Zealand", currency: "NZD", exchange: "NZX" },
  { id: "s-mft", ticker: "MFT.NZ", name: "Mainfreight", currency: "NZD", exchange: "NZX" },
  { id: "s-mel", ticker: "MEL.NZ", name: "Meridian Energy", currency: "NZD", exchange: "NZX" },
  { id: "s-aia", ticker: "AIA.NZ", name: "Auckland Airport", currency: "NZD", exchange: "NZX" },
  { id: "s-atm", ticker: "ATM.NZ", name: "The a2 Milk Company", currency: "NZD", exchange: "NZX" },
  { id: "s-csl", ticker: "CSL", name: "CSL Limited", currency: "AUD", exchange: "ASX" },
  { id: "s-bhp", ticker: "BHP", name: "BHP Group", currency: "AUD", exchange: "ASX" },
  { id: "s-aapl", ticker: "AAPL", name: "Apple Inc.", currency: "USD", exchange: "NASDAQ" },
  { id: "s-msft", ticker: "MSFT", name: "Microsoft", currency: "USD", exchange: "NASDAQ" },
  { id: "s-nzgb28", ticker: "NZGB28", name: "NZ Govt Bond 4.50% 2028", currency: "NZD", exchange: "NZDX" },
  { id: "s-nzgb31", ticker: "NZGB31", name: "NZ Govt Bond 5.00% 2031", currency: "NZD", exchange: "NZDX" },
];

const BROKERS = [
  "Forsyth Barr", "Craigs Investment Partners", "Jarden",
  "Macquarie Securities", "ANZ Markets", "Westpac Institutional",
  "Interactive Brokers", "Goldman Sachs",
];

function NewOrderModal({
  fundId, onClose, onSubmit,
}: {
  fundId: string;
  onClose: () => void;
  onSubmit: (order: OmsOrder) => void;
}) {
  const [form, setForm] = useState<NewOrderForm>(BLANK_FORM(fundId));
  const [submitting, setSubmitting] = useState(false);
  const [preview, setPreview] = useState<{ value: number; pctFum: number } | null>(null);

  const set = (k: keyof NewOrderForm, v: string) => {
    setForm((f) => {
      const next = { ...f, [k]: v };
      if (k === "security_ticker") {
        const sec = SECURITY_OPTIONS.find((s) => s.ticker === v);
        if (sec) next.security_id = sec.id;
      }
      // Live compliance preview
      const qty = parseInt(next.quantity) || 0;
      const price = parseFloat(next.limit_price) || 0;
      if (qty > 0 && price > 0) {
        const fxRate = SECURITY_OPTIONS.find((s) => s.ticker === next.security_ticker)?.currency === "NZD" ? 1.0
          : SECURITY_OPTIONS.find((s) => s.ticker === next.security_ticker)?.currency === "AUD" ? 1.0941 : 1.626;
        const val = qty * price * fxRate;
        const aum = FUND_AUM[next.fundId] ?? FUND_AUM["f-nzg"];
        setPreview({ value: val, pctFum: (val / aum) * 100 });
      } else {
        setPreview(null);
      }
      return next;
    });
  };

  const handleSubmit = () => {
    setSubmitting(true);
    const sec = SECURITY_OPTIONS.find((s) => s.ticker === form.security_ticker);
    if (!sec || !form.quantity || !form.broker) { setSubmitting(false); return; }

    const fxRate = sec.currency === "NZD" ? 1.0 : sec.currency === "AUD" ? 1.0941 : 1.626;
    const qty = parseInt(form.quantity);
    const price = parseFloat(form.limit_price) || 0;
    const valueNzd = qty * (price || 0) * fxRate;

    const evalCtx = {
      order_value_nzd: valueNzd,
      fund_aum_nzd: FUND_AUM[form.fundId] ?? FUND_AUM["f-nzg"],
      position_weight_post_trade: 0,
      asset_class: "equity",
      order_side: form.side,
      security_currency: sec.currency,
      security_exchange: sec.exchange,
      broker: form.broker,
      order_source: "manual",
    };
    const id = `ORD-${String(Date.now()).slice(-5)}`;
    const complianceResult = evaluateOrderCompliance(id, evalCtx, COMPLIANCE_ENGINE_RULES);
    const status: OmsOrderStatus =
      complianceResult.decision === "auto_approved" ? "approved" :
      complianceResult.decision === "rejected" ? "rejected" : "pending_compliance";

    const newOrder: OmsOrder = {
      id,
      fund_id: form.fundId,
      security_id: sec.id,
      security_ticker: sec.ticker,
      security_name: sec.name,
      order_type: "equity",
      side: form.side,
      quantity: qty,
      price_type: form.price_type,
      limit_price: price || undefined,
      currency: sec.currency,
      fx_rate_to_nzd: fxRate,
      estimated_value_nzd: valueNzd,
      status,
      broker: form.broker,
      fills: [],
      filled_quantity: 0,
      total_commission: 0,
      compliance_result: complianceResult,
      created_by: "James Tait",
      created_at: new Date().toISOString(),
      submitted_at: new Date().toISOString(),
      compliance_reviewed_at: complianceResult.decision !== "pending_review" ? new Date().toISOString() : undefined,
      source: "manual" as OmsOrderSource,
      notes: form.notes || undefined,
    };

    setTimeout(() => {
      onSubmit(newOrder);
      setSubmitting(false);
      onClose();
    }, 600);
  };

  const selectedSec = SECURITY_OPTIONS.find((s) => s.ticker === form.security_ticker);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(10,22,40,0.88)" }}>
      <div className="w-full max-w-lg rounded-xl border p-6"
        style={{ backgroundColor: "var(--altura-navy-elevated)", borderColor: "var(--altura-border)" }}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold" style={{ color: "var(--altura-text-primary)" }}>New Order</h2>
          <button onClick={onClose} style={{ color: "var(--altura-text-muted)" }}><X className="h-5 w-5" /></button>
        </div>

        <div className="space-y-4">
          {/* Fund */}
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: "var(--altura-text-secondary)" }}>Fund</label>
            <select className="w-full rounded-md border px-3 py-2 text-sm"
              style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }}
              value={form.fundId} onChange={(e) => set("fundId", e.target.value)}>
              {MOCK_FUNDS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </div>

          {/* Security */}
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: "var(--altura-text-secondary)" }}>Security</label>
            <select className="w-full rounded-md border px-3 py-2 text-sm"
              style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }}
              value={form.security_ticker} onChange={(e) => set("security_ticker", e.target.value)}>
              <option value="">Select security…</option>
              {SECURITY_OPTIONS.map((s) => (
                <option key={s.id} value={s.ticker}>{s.ticker} — {s.name} ({s.currency})</option>
              ))}
            </select>
          </div>

          {/* Side + Price Type */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: "var(--altura-text-secondary)" }}>Side</label>
              <div className="flex rounded-md overflow-hidden border" style={{ borderColor: "var(--altura-border)" }}>
                {(["buy", "sell"] as OmsOrderSide[]).map((side) => (
                  <button key={side} onClick={() => set("side", side)}
                    className="flex-1 py-2 text-sm font-medium capitalize transition-colors"
                    style={{
                      backgroundColor: form.side === side
                        ? side === "buy" ? "rgba(34,197,94,0.2)" : "rgba(239,68,68,0.2)"
                        : "var(--altura-navy-surface)",
                      color: form.side === side
                        ? side === "buy" ? "var(--status-positive)" : "var(--status-negative)"
                        : "var(--altura-text-muted)",
                    }}>
                    {side}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: "var(--altura-text-secondary)" }}>Price Type</label>
              <select className="w-full rounded-md border px-3 py-2 text-sm"
                style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }}
                value={form.price_type} onChange={(e) => set("price_type", e.target.value)}>
                <option value="limit">Limit</option>
                <option value="market">Market</option>
                <option value="stop">Stop</option>
              </select>
            </div>
          </div>

          {/* Qty + Limit Price */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: "var(--altura-text-secondary)" }}>Quantity</label>
              <input type="number" placeholder="0"
                className="w-full rounded-md border px-3 py-2 text-sm"
                style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }}
                value={form.quantity} onChange={(e) => set("quantity", e.target.value)} />
            </div>
            {form.price_type !== "market" && (
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: "var(--altura-text-secondary)" }}>
                  Limit Price {selectedSec ? `(${selectedSec.currency})` : ""}
                </label>
                <input type="number" placeholder="0.00"
                  className="w-full rounded-md border px-3 py-2 text-sm"
                  style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }}
                  value={form.limit_price} onChange={(e) => set("limit_price", e.target.value)} />
              </div>
            )}
          </div>

          {/* Broker */}
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: "var(--altura-text-secondary)" }}>Broker</label>
            <select className="w-full rounded-md border px-3 py-2 text-sm"
              style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }}
              value={form.broker} onChange={(e) => set("broker", e.target.value)}>
              <option value="">Select broker…</option>
              {BROKERS.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>

          {/* Compliance preview */}
          {preview && (
            <div className="rounded-lg border px-4 py-3 text-xs space-y-1"
              style={{ borderColor: "var(--altura-border)", backgroundColor: "rgba(197,165,114,0.04)" }}>
              <div className="flex items-center justify-between">
                <span style={{ color: "var(--altura-text-muted)" }}>Estimated value</span>
                <span className="font-medium" style={{ color: "var(--altura-gold)" }}>{formatNZD(preview.value)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span style={{ color: "var(--altura-text-muted)" }}>% of FUM</span>
                <span style={{ color: preview.pctFum > 2 ? "var(--status-warning)" : "var(--altura-text-secondary)" }}>
                  {preview.pctFum.toFixed(2)}%
                </span>
              </div>
              <div className="flex items-center justify-between pt-0.5">
                <span style={{ color: "var(--altura-text-muted)" }}>Compliance gate</span>
                <span style={{ color: preview.value < 50_000 ? "var(--status-positive)" : preview.value > 1_000_000 ? "var(--status-warning)" : "var(--altura-text-secondary)" }}>
                  {preview.value < 50_000 ? "Auto-approve likely" : preview.value > 1_000_000 ? "Manual review required" : "Evaluating…"}
                </span>
              </div>
            </div>
          )}

          {/* Notes */}
          <div>
            <label className="block text-xs font-medium mb-1" style={{ color: "var(--altura-text-secondary)" }}>Notes</label>
            <textarea rows={2} className="w-full rounded-md border px-3 py-2 text-sm resize-none"
              style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }}
              value={form.notes} onChange={(e) => set("notes", e.target.value)} />
          </div>
        </div>

        <div className="flex gap-3 mt-5">
          <button onClick={onClose} className="flex-1 rounded-md border py-2 text-sm"
            style={{ borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)", backgroundColor: "transparent" }}>
            Cancel
          </button>
          <button onClick={handleSubmit} disabled={submitting}
            className="flex-1 rounded-md py-2 text-sm font-medium transition-opacity"
            style={{ backgroundColor: "var(--altura-gold)", color: "var(--altura-navy)", opacity: submitting ? 0.7 : 1 }}>
            {submitting ? "Submitting…" : "Submit for Compliance"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Tab: Funds Summary ────────────────────────────────────────────────────────

function FundsSummaryTab({ fundId }: { fundId: string }) {
  const fund = MOCK_FUNDS.find((f) => f.id === fundId)!;
  const projections = MOCK_CASH_PROJECTIONS[fundId] ?? [];
  const pendingSettlements = MOCK_SETTLEMENTS.filter(
    (s) => s.fundId === fundId && (s.status === "pending" || s.status === "overdue")
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "AUM", value: formatNZD(fund.aum, true), sub: "Assets Under Management" },
          { label: "NAV per Unit", value: `$${fund.nav.toFixed(4)}`, sub: `As at ${formatDate(fund.navDate)}` },
          { label: "Cash Balance", value: formatNZD(fund.cashBalance, true), sub: `${((fund.cashBalance / fund.aum) * 100).toFixed(1)}% of AUM` },
        ].map((m) => (
          <div key={m.label} className="altura-card p-4">
            <div className="text-xs font-medium uppercase tracking-wider mb-2" style={{ color: "var(--altura-text-muted)" }}>{m.label}</div>
            <div className="text-xl font-semibold" style={{ color: "var(--altura-text-primary)" }}>{m.value}</div>
            <div className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>{m.sub}</div>
            <div className="gold-accent-line mt-3" />
          </div>
        ))}
      </div>

      <div className="altura-card">
        <div className="px-5 py-4 border-b" style={{ borderColor: "var(--altura-border)" }}>
          <h3 className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>5-Day Cash Projection</h3>
          <p className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>Forward cash flow forecast including T+2 settlements</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: `1px solid var(--altura-border)` }}>
                {["Date", "Opening Cash", "Inflows", "Outflows", "Settlements", "Projected Balance"].map((h) => (
                  <th key={h} className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider" style={{ color: "var(--altura-text-muted)" }}>{h}</th>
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

      <div className="altura-card">
        <div className="px-5 py-4 border-b" style={{ borderColor: "var(--altura-border)" }}>
          <h3 className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>
            Pending Settlements
            {pendingSettlements.length > 0 && (
              <span className="ml-2 rounded-full px-2 py-0.5 text-xs"
                style={{ backgroundColor: "rgba(245,158,11,0.15)", color: "var(--status-warning)" }}>
                {pendingSettlements.length}
              </span>
            )}
          </h3>
        </div>
        {pendingSettlements.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm" style={{ color: "var(--altura-text-muted)" }}>No pending settlements</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: `1px solid var(--altura-border)` }}>
                  {["Trade ID", "Security", "Settlement Date", "Amount", "Counterparty", "Status"].map((h) => (
                    <th key={h} className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider" style={{ color: "var(--altura-text-muted)" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pendingSettlements.map((s, i) => (
                  <tr key={s.id} style={{
                    borderBottom: i < pendingSettlements.length - 1 ? `1px solid var(--altura-border)` : undefined,
                    backgroundColor: s.status === "overdue" ? "rgba(239,68,68,0.04)" : undefined,
                  }}>
                    <td className="px-5 py-3 font-mono text-xs" style={{ color: "var(--altura-text-muted)" }}>{s.tradeId}</td>
                    <td className="px-5 py-3 font-medium" style={{ color: "var(--altura-text-primary)" }}>{s.security}</td>
                    <td className="px-5 py-3" style={{ color: s.status === "overdue" ? "var(--status-negative)" : "var(--altura-text-secondary)" }}>
                      {formatDate(s.settlementDate)}
                    </td>
                    <td className="px-5 py-3" style={{ color: "var(--altura-text-secondary)" }}>{formatNZD(s.amount)}</td>
                    <td className="px-5 py-3" style={{ color: "var(--altura-text-secondary)" }}>{s.counterparty}</td>
                    <td className="px-5 py-3">
                      <span className="rounded-full px-2 py-0.5 text-xs font-medium capitalize"
                        style={{
                          backgroundColor: s.status === "overdue" ? "rgba(239,68,68,0.15)" : "rgba(245,158,11,0.1)",
                          color: s.status === "overdue" ? "var(--status-negative)" : "var(--status-warning)",
                        }}>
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

// ─── Tab: Model Portfolio ─────────────────────────────────────────────────────

function ModelPortfolioTab({ fundId }: { fundId: string }) {
  const holdings = MOCK_MODEL_PORTFOLIO[fundId] ?? [];
  return (
    <div className="altura-card">
      <div className="px-5 py-4 border-b" style={{ borderColor: "var(--altura-border)" }}>
        <h3 className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>Model Portfolio — Target vs Actual</h3>
        <p className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>Drift threshold: ±1.0% triggers rebalance recommendation</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: `1px solid var(--altura-border)` }}>
              {["Security / Asset", "Asset Class", "Target %", "Actual %", "Drift %", "Drift Bar", "Action"].map((h) => (
                <th key={h} className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider" style={{ color: "var(--altura-text-muted)" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {holdings.map((h, i) => {
              const needsAction = Math.abs(h.driftPct) >= 1.0;
              const isOverweight = h.driftPct > 0;
              const driftColor = !needsAction ? "var(--altura-text-muted)"
                : isOverweight ? "var(--status-warning)" : "var(--status-info)";
              return (
                <tr key={h.id} style={{
                  borderBottom: i < holdings.length - 1 ? `1px solid var(--altura-border)` : undefined,
                  backgroundColor: needsAction ? "rgba(197,165,114,0.03)" : undefined,
                }}>
                  <td className="px-5 py-3 font-medium" style={{ color: "var(--altura-text-primary)", maxWidth: 240 }}>
                    <span className="block truncate">{h.security}</span>
                  </td>
                  <td className="px-5 py-3">
                    <span className="rounded-full px-2 py-0.5 text-xs" style={{ backgroundColor: "rgba(59,130,246,0.1)", color: "var(--status-info)" }}>
                      {h.assetClass}
                    </span>
                  </td>
                  <td className="px-5 py-3" style={{ color: "var(--altura-text-secondary)" }}>{h.targetPct.toFixed(1)}%</td>
                  <td className="px-5 py-3 font-medium" style={{ color: "var(--altura-text-primary)" }}>{h.actualPct.toFixed(1)}%</td>
                  <td className="px-5 py-3 font-medium" style={{ color: driftColor }}>
                    {h.driftPct > 0 ? "+" : ""}{h.driftPct.toFixed(1)}%
                  </td>
                  <td className="px-5 py-3" style={{ minWidth: 100 }}>
                    <div className="relative h-2 rounded-full overflow-hidden" style={{ backgroundColor: "var(--altura-border)", width: 80 }}>
                      <div className="absolute top-0 h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min(Math.abs(h.driftPct) / 3 * 100, 100)}%`,
                          left: h.driftPct < 0 ? undefined : "50%",
                          right: h.driftPct >= 0 ? undefined : "50%",
                          backgroundColor: !needsAction ? "var(--altura-gold-muted)"
                            : isOverweight ? "var(--status-warning)" : "var(--status-info)",
                        }} />
                      <div className="absolute top-0 bottom-0 w-px" style={{ left: "50%", backgroundColor: "var(--altura-border)" }} />
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    {needsAction ? (
                      <span className="flex items-center gap-1 text-xs font-medium" style={{ color: isOverweight ? "var(--status-warning)" : "var(--status-info)" }}>
                        {isOverweight ? <TrendingDown className="h-3 w-3" /> : <TrendingUp className="h-3 w-3" />}
                        {isOverweight ? "Trim" : "Add"}
                      </span>
                    ) : (
                      <span className="text-xs" style={{ color: "var(--altura-text-muted)" }}>—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Tab: Orders ───────────────────────────────────────────────────────────────

const STATUS_FILTERS = [
  { key: "all",               label: "All" },
  { key: "pending_compliance",label: "Pending Review" },
  { key: "active",            label: "Active" },
  { key: "filled",            label: "Filled" },
  { key: "settled",           label: "Settled" },
];

function OrdersTab({ fundId }: { fundId: string }) {
  const [showModal, setShowModal] = useState(false);
  const [orders, setOrders] = useState<OmsOrder[]>(getOmsOrdersByFund(fundId));
  const [filterStatus, setFilterStatus] = useState("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filteredOrders = orders.filter((o) => {
    if (filterStatus === "all") return true;
    if (filterStatus === "active") return ["approved", "sent_to_broker", "partially_filled"].includes(o.status);
    return o.status === filterStatus;
  });

  const handleSubmit = (order: OmsOrder) => {
    setOrders((prev) => [order, ...prev]);
  };

  const pendingCount = orders.filter((o) => o.status === "pending_compliance").length;

  return (
    <>
      {showModal && (
        <NewOrderModal fundId={fundId} onClose={() => setShowModal(false)} onSubmit={handleSubmit} />
      )}

      <div className="space-y-4">
        {/* Summary metrics */}
        <div className="grid grid-cols-4 gap-3">
          {[
            { label: "Total Orders", value: orders.length.toString() },
            { label: "Pending Review", value: pendingCount.toString(), alert: pendingCount > 0 },
            { label: "Active", value: orders.filter((o) => ["approved","sent_to_broker","partially_filled"].includes(o.status)).length.toString() },
            { label: "Total Value", value: formatNZD(orders.reduce((s, o) => s + o.estimated_value_nzd, 0), true) },
          ].map((m) => (
            <div key={m.label} className="altura-card p-3"
              style={{ borderColor: m.alert ? "rgba(245,158,11,0.25)" : undefined }}>
              <div className="text-xs" style={{ color: "var(--altura-text-muted)" }}>{m.label}</div>
              <div className="text-xl font-semibold mt-1"
                style={{ color: m.alert ? "var(--status-warning)" : "var(--altura-text-primary)" }}>
                {m.value}
              </div>
            </div>
          ))}
        </div>

        <div className="altura-card">
          <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: "var(--altura-border)" }}>
            <div className="flex items-center gap-3">
              <h3 className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>Order Blotter</h3>
              <div className="flex gap-1">
                {STATUS_FILTERS.map((f) => {
                  const cnt = f.key === "all" ? orders.length
                    : f.key === "active" ? orders.filter((o) => ["approved","sent_to_broker","partially_filled"].includes(o.status)).length
                    : orders.filter((o) => o.status === f.key).length;
                  return (
                    <button key={f.key} onClick={() => setFilterStatus(f.key)}
                      className="rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors"
                      style={{
                        backgroundColor: filterStatus === f.key ? "rgba(197,165,114,0.15)" : "rgba(255,255,255,0.04)",
                        color: filterStatus === f.key ? "var(--altura-gold)" : "var(--altura-text-muted)",
                        border: `1px solid ${filterStatus === f.key ? "var(--altura-gold-muted)" : "transparent"}`,
                      }}>
                      {f.label} {cnt > 0 && `(${cnt})`}
                    </button>
                  );
                })}
              </div>
            </div>
            <button onClick={() => setShowModal(true)}
              className="flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium"
              style={{ backgroundColor: "var(--altura-gold)", color: "var(--altura-navy)" }}>
              <Plus className="h-4 w-4" />
              New Order
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: `1px solid var(--altura-border)` }}>
                  {["", "Date", "Security", "Side", "Qty / Filled", "Value (NZD)", "Broker", "Compliance", "Status"].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider"
                      style={{ color: "var(--altura-text-muted)" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-5 py-10 text-center text-sm" style={{ color: "var(--altura-text-muted)" }}>
                      No orders match this filter
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((o, i) => {
                    const isExpanded = expandedId === o.id;
                    const cr = o.compliance_result;
                    return (
                      <>
                        <tr key={o.id}
                          className="cursor-pointer hover:bg-white/[0.02] transition-colors"
                          style={{
                            borderBottom: (!isExpanded && i < filteredOrders.length - 1) ? `1px solid var(--altura-border)` : undefined,
                            backgroundColor: o.status === "rejected" ? "rgba(239,68,68,0.03)"
                              : o.status === "pending_compliance" ? "rgba(245,158,11,0.02)" : undefined,
                          }}
                          onClick={() => setExpandedId(isExpanded ? null : o.id)}>
                          <td className="px-4 py-3">
                            {isExpanded
                              ? <ChevronDown className="h-3.5 w-3.5" style={{ color: "var(--altura-text-muted)" }} />
                              : <ChevronRight className="h-3.5 w-3.5" style={{ color: "var(--altura-text-muted)" }} />}
                          </td>
                          <td className="px-4 py-3 text-xs" style={{ color: "var(--altura-text-muted)" }}>
                            {formatDate(o.created_at.slice(0, 10))}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-mono font-medium text-sm" style={{ color: "var(--altura-text-primary)" }}>{o.security_ticker}</div>
                            <div className="text-xs truncate max-w-[140px]" style={{ color: "var(--altura-text-muted)" }}>{o.security_name}</div>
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
                            <span>{o.quantity.toLocaleString()}</span>
                            {o.filled_quantity > 0 && (
                              <span style={{ color: "var(--altura-text-muted)" }}>
                                {" / "}{o.filled_quantity.toLocaleString()}
                                {" "}({Math.round((o.filled_quantity / o.quantity) * 100)}%)
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs font-medium" style={{ color: "var(--altura-gold)" }}>
                            {formatNZD(o.estimated_value_nzd, true)}
                          </td>
                          <td className="px-4 py-3 text-xs" style={{ color: "var(--altura-text-secondary)" }}>{o.broker}</td>
                          <td className="px-4 py-3">
                            {cr && <ComplianceBadge decision={cr.decision} />}
                          </td>
                          <td className="px-4 py-3">
                            <OmsStatusBadge status={o.status} />
                          </td>
                        </tr>

                        {isExpanded && (
                          <tr key={`${o.id}-detail`}
                            style={{ borderBottom: i < filteredOrders.length - 1 ? `1px solid var(--altura-border)` : undefined }}>
                            <td colSpan={9} className="px-4 py-4"
                              style={{ backgroundColor: "var(--altura-navy-elevated)" }}>
                              <div className="grid grid-cols-2 gap-6 text-xs">

                                {/* Compliance detail */}
                                <div>
                                  <div className="font-medium mb-2" style={{ color: "var(--altura-text-secondary)" }}>
                                    Compliance Gate
                                  </div>
                                  {cr ? (
                                    <div className="space-y-2">
                                      {cr.rules_triggered.length === 0 ? (
                                        <div className="flex items-center gap-1.5" style={{ color: "var(--status-positive)" }}>
                                          <CheckCircle2 className="h-3.5 w-3.5" />
                                          No rules triggered — auto-approved
                                        </div>
                                      ) : (
                                        cr.rules_triggered.map((t) => (
                                          <div key={t.rule_id} className="flex items-start gap-2">
                                            {t.action === "reject"
                                              ? <XCircle className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" style={{ color: "var(--status-negative)" }} />
                                              : <AlertTriangle className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" style={{ color: "var(--status-warning)" }} />}
                                            <div>
                                              <span className="font-medium" style={{ color: "var(--altura-text-primary)" }}>{t.rule_name}</span>
                                              <div style={{ color: "var(--altura-text-muted)" }}>{t.reason}</div>
                                            </div>
                                          </div>
                                        ))
                                      )}
                                      {cr.reviewer_name && (
                                        <div className="mt-2 pt-2 border-t" style={{ borderColor: "var(--altura-border)" }}>
                                          <span className="font-medium" style={{ color: "var(--altura-text-secondary)" }}>
                                            {cr.reviewer_decision === "approved" ? "✓ Approved" : "✗ Rejected"} by {cr.reviewer_name}
                                          </span>
                                          {cr.reviewer_notes && (
                                            <div className="mt-1 italic" style={{ color: "var(--altura-text-muted)" }}>"{cr.reviewer_notes}"</div>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <span style={{ color: "var(--altura-text-muted)" }}>Not yet evaluated</span>
                                  )}
                                </div>

                                {/* Fill detail */}
                                <div>
                                  <div className="font-medium mb-2" style={{ color: "var(--altura-text-secondary)" }}>
                                    Fills {o.fills.length > 0 && `(${o.fills.length})`}
                                  </div>
                                  {o.fills.length === 0 ? (
                                    <span style={{ color: "var(--altura-text-muted)" }}>No fills yet</span>
                                  ) : (
                                    <div className="space-y-1.5">
                                      {o.fills.map((fill) => (
                                        <div key={fill.id} className="flex items-center justify-between">
                                          <span style={{ color: "var(--altura-text-muted)" }}>
                                            {new Date(fill.fill_time).toLocaleTimeString("en-NZ", { hour: "2-digit", minute: "2-digit" })}
                                          </span>
                                          <span style={{ color: "var(--altura-text-primary)" }}>
                                            {fill.fill_quantity.toLocaleString()} @ {fill.currency !== "NZD" ? `${fill.currency} ` : "$"}{fill.fill_price.toFixed(2)}
                                          </span>
                                          <span style={{ color: "var(--altura-text-muted)" }}>
                                            comm: ${fill.commission.toFixed(0)}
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
                                  {o.settlement_date && (
                                    <div className="mt-2 pt-2 border-t flex justify-between" style={{ borderColor: "var(--altura-border)" }}>
                                      <span style={{ color: "var(--altura-text-muted)" }}>Settlement</span>
                                      <span style={{ color: "var(--altura-text-secondary)" }}>{formatDate(o.settlement_date)}</span>
                                    </div>
                                  )}
                                  {o.notes && (
                                    <div className="mt-2 italic text-xs" style={{ color: "var(--altura-text-muted)" }}>"{o.notes}"</div>
                                  )}
                                </div>
                              </div>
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
      </div>
    </>
  );
}

// ─── Tab: FX Orders ────────────────────────────────────────────────────────────

function FxOrdersTab({ fundId }: { fundId: string }) {
  const fxOrders = getFxOrdersByFund(fundId);

  const FX_STATUS_COLOR: Record<string, string> = {
    approved:      "var(--status-info)",
    settled:       "var(--altura-text-muted)",
    pending_compliance: "var(--status-warning)",
    sent_to_broker:"var(--status-positive)",
    filled:        "var(--status-positive)",
  };

  return (
    <div className="space-y-4">
      <div className="altura-card">
        <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: "var(--altura-border)" }}>
          <div>
            <h3 className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>FX Orders</h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>
              Spot and forward FX — NZ bank brokers: Westpac, CBA, ANZ, BNZ
            </p>
          </div>
        </div>
        {fxOrders.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm" style={{ color: "var(--altura-text-muted)" }}>
            No FX orders for this fund
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: `1px solid var(--altura-border)` }}>
                  {["Type", "Pair", "Buy", "Sell", "Rate", "Tenor / Value Date", "Broker", "Status"].map((h) => (
                    <th key={h} className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider"
                      style={{ color: "var(--altura-text-muted)" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {fxOrders.map((fx, i) => (
                  <tr key={fx.id} style={{ borderBottom: i < fxOrders.length - 1 ? `1px solid var(--altura-border)` : undefined }}>
                    <td className="px-5 py-3">
                      <span className="rounded-full px-2 py-0.5 text-xs font-medium capitalize"
                        style={{
                          backgroundColor: fx.fx_order_type === "forward" ? "rgba(197,165,114,0.12)" : "rgba(59,130,246,0.1)",
                          color: fx.fx_order_type === "forward" ? "var(--altura-gold)" : "var(--status-info)",
                        }}>
                        {fx.fx_order_type}
                      </span>
                    </td>
                    <td className="px-5 py-3 font-mono text-xs font-medium" style={{ color: "var(--altura-text-primary)" }}>
                      {fx.currency_pair}
                    </td>
                    <td className="px-5 py-3 text-xs" style={{ color: "var(--status-positive)" }}>
                      +{fx.base_currency} {(fx.buy_amount / 1_000_000).toFixed(2)}M
                    </td>
                    <td className="px-5 py-3 text-xs" style={{ color: "var(--status-negative)" }}>
                      -{fx.quote_currency} {(fx.sell_amount / 1_000_000).toFixed(2)}M
                    </td>
                    <td className="px-5 py-3 font-mono text-xs" style={{ color: "var(--altura-text-secondary)" }}>
                      {fx.rate.toFixed(4)}
                    </td>
                    <td className="px-5 py-3 text-xs" style={{ color: "var(--altura-text-secondary)" }}>
                      {fx.fx_order_type === "forward"
                        ? <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{fx.tenor} — {fx.maturity_date}</span>
                        : fx.value_date}
                    </td>
                    <td className="px-5 py-3 text-xs" style={{ color: "var(--altura-text-secondary)" }}>{fx.broker}</td>
                    <td className="px-5 py-3">
                      <span className="rounded-full px-2 py-0.5 text-xs font-medium capitalize"
                        style={{
                          backgroundColor: "rgba(255,255,255,0.05)",
                          color: FX_STATUS_COLOR[fx.status] ?? "var(--altura-text-muted)",
                        }}>
                        {OMS_STATUS_STYLES[fx.status as OmsOrderStatus]?.label ?? fx.status}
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

// ─── Tab: Corporate Actions ────────────────────────────────────────────────────

const CA_STATUS_STYLE: Record<string, { bg: string; color: string }> = {
  announced:       { bg: "rgba(59,130,246,0.1)",   color: "var(--status-info)" },
  classified:      { bg: "rgba(148,163,184,0.1)",  color: "var(--altura-text-muted)" },
  pending_decision:{ bg: "rgba(245,158,11,0.12)",  color: "var(--status-warning)" },
  elected:         { bg: "rgba(59,130,246,0.1)",   color: "var(--status-info)" },
  processing:      { bg: "rgba(245,158,11,0.1)",   color: "var(--status-warning)" },
  applied:         { bg: "rgba(34,197,94,0.1)",    color: "var(--status-positive)" },
  cancelled:       { bg: "rgba(239,68,68,0.1)",    color: "var(--status-negative)" },
};

function CorporateActionsTab({ fundId }: { fundId: string }) {
  const corpActions = getCorpActionsByFund(fundId);
  const dividends = getDividendsByFund(fundId);
  const [electingId, setElectingId] = useState<string | null>(null);

  const DIVIDEND_STATUS_COLOR: Record<string, string> = {
    announced:          "var(--status-info)",
    confirmed:          "var(--status-positive)",
    ex_date_passed:     "var(--status-warning)",
    record_date_passed: "var(--status-warning)",
    paid:               "var(--altura-text-muted)",
    cancelled:          "var(--status-negative)",
  };

  return (
    <div className="space-y-6">
      {/* Corporate Actions */}
      <div className="altura-card">
        <div className="px-5 py-4 border-b" style={{ borderColor: "var(--altura-border)" }}>
          <h3 className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>Corporate Actions</h3>
          <p className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>
            Pending decisions require PM election before deadline
          </p>
        </div>
        {corpActions.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm" style={{ color: "var(--altura-text-muted)" }}>
            No corporate actions for this fund
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: `1px solid var(--altura-border)` }}>
                  {["Security", "Action", "Type", "Effective Date", "Deadline", "Status", "Action"].map((h) => (
                    <th key={h} className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider"
                      style={{ color: "var(--altura-text-muted)" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {corpActions.map((ca: CorporateAction, i: number) => {
                  const s = CA_STATUS_STYLE[ca.status] ?? CA_STATUS_STYLE.announced;
                  return (
                    <tr key={ca.id} style={{
                      borderBottom: i < corpActions.length - 1 ? `1px solid var(--altura-border)` : undefined,
                      backgroundColor: ca.status === "pending_decision" ? "rgba(245,158,11,0.02)" : undefined,
                    }}>
                      <td className="px-5 py-3">
                        <div className="font-mono font-medium text-xs" style={{ color: "var(--altura-text-primary)" }}>{ca.security_ticker}</div>
                        <div className="text-xs truncate max-w-[120px]" style={{ color: "var(--altura-text-muted)" }}>{ca.security_name}</div>
                      </td>
                      <td className="px-5 py-3 text-xs" style={{ color: "var(--altura-text-secondary)", maxWidth: 200 }}>
                        <span className="block truncate">{ca.description}</span>
                      </td>
                      <td className="px-5 py-3">
                        <span className="rounded-full px-2 py-0.5 text-xs font-medium"
                          style={{
                            backgroundColor: ca.is_mandatory ? "rgba(148,163,184,0.1)" : "rgba(197,165,114,0.12)",
                            color: ca.is_mandatory ? "var(--altura-text-muted)" : "var(--altura-gold)",
                          }}>
                          {ca.is_mandatory ? "Mandatory" : "Voluntary"}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-xs" style={{ color: "var(--altura-text-secondary)" }}>
                        {formatDate(ca.effective_date)}
                      </td>
                      <td className="px-5 py-3 text-xs" style={{ color: ca.election_deadline ? "var(--status-warning)" : "var(--altura-text-muted)" }}>
                        {ca.election_deadline ? formatDate(ca.election_deadline) : "—"}
                      </td>
                      <td className="px-5 py-3">
                        <span className="rounded-full px-2 py-0.5 text-xs font-medium capitalize"
                          style={{ backgroundColor: s.bg, color: s.color }}>
                          {ca.status.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        {ca.status === "pending_decision" ? (
                          electingId === ca.id ? (
                            <div className="flex gap-1">
                              {["take_up", "lapse", "sell"].map((el) => (
                                <button key={el} onClick={() => setElectingId(null)}
                                  className="rounded px-2 py-0.5 text-xs font-medium capitalize"
                                  style={{
                                    backgroundColor: el === "take_up" ? "rgba(34,197,94,0.15)" : el === "sell" ? "rgba(59,130,246,0.15)" : "rgba(239,68,68,0.12)",
                                    color: el === "take_up" ? "var(--status-positive)" : el === "sell" ? "var(--status-info)" : "var(--status-negative)",
                                  }}>
                                  {el.replace("_", " ")}
                                </button>
                              ))}
                              <button onClick={() => setElectingId(null)} className="text-xs" style={{ color: "var(--altura-text-muted)" }}>×</button>
                            </div>
                          ) : (
                            <button onClick={() => setElectingId(ca.id)}
                              className="flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium border"
                              style={{ borderColor: "var(--altura-gold-muted)", color: "var(--altura-gold)", backgroundColor: "rgba(197,165,114,0.08)" }}>
                              <ArrowRightLeft className="h-3 w-3" />
                              Elect
                            </button>
                          )
                        ) : (
                          <span className="text-xs" style={{ color: "var(--altura-text-muted)" }}>—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Dividends */}
      <div className="altura-card">
        <div className="px-5 py-4 border-b" style={{ borderColor: "var(--altura-border)" }}>
          <h3 className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>Upcoming Dividends</h3>
          <p className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>
            Dividend schedule for securities in this fund
          </p>
        </div>
        {dividends.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm" style={{ color: "var(--altura-text-muted)" }}>No dividends scheduled</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: `1px solid var(--altura-border)` }}>
                  {["Security", "Type", "Ex-Date", "Pay Date", "Amount/Share", "Franking", "Status"].map((h) => (
                    <th key={h} className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider"
                      style={{ color: "var(--altura-text-muted)" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {dividends.map((div, i) => (
                  <tr key={div.id} style={{ borderBottom: i < dividends.length - 1 ? `1px solid var(--altura-border)` : undefined }}>
                    <td className="px-5 py-3">
                      <div className="font-mono font-medium text-xs" style={{ color: "var(--altura-text-primary)" }}>{div.security_ticker}</div>
                      <div className="text-xs truncate max-w-[120px]" style={{ color: "var(--altura-text-muted)" }}>{div.security_name}</div>
                    </td>
                    <td className="px-5 py-3 text-xs capitalize" style={{ color: "var(--altura-text-secondary)" }}>
                      {div.dividend_type}
                    </td>
                    <td className="px-5 py-3 text-xs" style={{ color: "var(--altura-text-secondary)" }}>{formatDate(div.ex_date)}</td>
                    <td className="px-5 py-3 text-xs" style={{ color: "var(--altura-text-secondary)" }}>{formatDate(div.pay_date)}</td>
                    <td className="px-5 py-3 text-xs font-medium" style={{ color: "var(--altura-gold)" }}>
                      {div.currency} {div.amount_per_share.toFixed(3)}
                    </td>
                    <td className="px-5 py-3 text-xs" style={{ color: "var(--altura-text-muted)" }}>
                      {div.franking_pct != null ? `${div.franking_pct}%` : div.imputation_credit_per_share ? "IC" : "—"}
                    </td>
                    <td className="px-5 py-3">
                      <span className="rounded-full px-2 py-0.5 text-xs font-medium capitalize"
                        style={{
                          backgroundColor: "rgba(255,255,255,0.05)",
                          color: DIVIDEND_STATUS_COLOR[div.status] ?? "var(--altura-text-muted)",
                        }}>
                        {div.status.replace(/_/g, " ")}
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

// ─── Page ─────────────────────────────────────────────────────────────────────

const TABS = [
  { id: "summary",    label: "Funds Summary" },
  { id: "model",      label: "Model Portfolio" },
  { id: "orders",     label: "Orders" },
  { id: "fx",         label: "FX Orders" },
  { id: "corp",       label: "Corp Actions" },
];

export default function BuysidePage() {
  const [selectedFundId, setSelectedFundId] = useState(MOCK_FUNDS[0].id);
  const [activeTab, setActiveTab] = useState("summary");
  const [showFundDropdown, setShowFundDropdown] = useState(false);

  const selectedFund = MOCK_FUNDS.find((f) => f.id === selectedFundId)!;

  const pendingComplianceCount = OMS_ORDERS.filter(
    (o) => o.fund_id === selectedFundId && o.status === "pending_compliance"
  ).length;

  const tabs = TABS.map((t) => ({
    ...t,
    badge: t.id === "orders" && pendingComplianceCount > 0 ? pendingComplianceCount : undefined,
  }));

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight" style={{ color: "var(--altura-text-primary)" }}>Buyside</h1>
          <p className="text-sm mt-1" style={{ color: "var(--altura-text-secondary)" }}>
            Portfolio management, order execution, and corporate actions
          </p>
        </div>

        <div className="relative">
          <button
            onClick={() => setShowFundDropdown((v) => !v)}
            className="flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium"
            style={{
              backgroundColor: "var(--altura-navy-surface)",
              borderColor: "var(--altura-border)",
              color: "var(--altura-text-primary)",
            }}>
            <span className="text-xs font-mono" style={{ color: "var(--altura-gold)" }}>{selectedFund.ticker}</span>
            {selectedFund.name}
            <ChevronDown className="h-4 w-4 ml-1" style={{ color: "var(--altura-text-muted)" }} />
          </button>

          {showFundDropdown && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setShowFundDropdown(false)} />
              <div className="absolute right-0 top-full mt-1 z-20 rounded-lg border py-1 min-w-[220px]"
                style={{ backgroundColor: "var(--altura-navy-elevated)", borderColor: "var(--altura-border)" }}>
                {MOCK_FUNDS.map((f) => (
                  <button key={f.id}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left hover:bg-white/5 transition-colors"
                    style={{ color: f.id === selectedFundId ? "var(--altura-gold)" : "var(--altura-text-secondary)" }}
                    onClick={() => { setSelectedFundId(f.id); setShowFundDropdown(false); }}>
                    <span className="font-mono text-xs w-8">{f.ticker}</span>
                    <span>{f.name}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      <div>
        {activeTab === "summary" && <FundsSummaryTab fundId={selectedFundId} />}
        {activeTab === "model"   && <ModelPortfolioTab fundId={selectedFundId} />}
        {activeTab === "orders"  && <OrdersTab fundId={selectedFundId} />}
        {activeTab === "fx"      && <FxOrdersTab fundId={selectedFundId} />}
        {activeTab === "corp"    && <CorporateActionsTab fundId={selectedFundId} />}
      </div>
    </div>
  );
}
