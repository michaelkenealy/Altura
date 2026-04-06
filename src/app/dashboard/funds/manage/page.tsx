"use client";

import { useState, useMemo } from "react";
import {
  Plus, Edit2, Trash2, ChevronDown, ChevronRight, Save, X,
  Briefcase, Users, Building2, Settings2, CheckCircle2, AlertTriangle,
} from "lucide-react";
import { FUNDS, type MockFund } from "@/lib/mock-data";
import { PM_USERS, BROKERS, type PmUser, type BrokerConfig } from "@/lib/oms-mock-data";

// ─── Extended fund type for management ───────────────────────────────────────

export type FundType = "direct" | "fund_of_funds";
export type SettlementCycle = "T+0" | "T+1" | "T+2" | "T+3";
export type ComplianceThresholdLevel = "strict" | "standard" | "permissive";

export interface FundBrokerRelationship {
  broker_id: string;
  broker_name: string;
  default_for: string[];   // asset types this broker handles for this fund
  active: boolean;
}

export interface FundPmAssignment {
  pm_id: string;
  pm_name: string;
  pm_role: string;
  can_trade: boolean;
  can_approve: boolean;
  daily_limit_nzd: number;
}

export interface FundSettings {
  settlement_cycle_equity: SettlementCycle;
  settlement_cycle_fx: SettlementCycle;
  settlement_cycle_fi: SettlementCycle;
  compliance_threshold: ComplianceThresholdLevel;
  max_single_trade_pct: number;    // max % of AUM per single trade
  max_position_pct: number;        // max % of AUM per position
  reporting_currency: string;
  performance_fee_pct: number;
  management_fee_pct: number;
  benchmark: string;
}

export interface ManagedFund extends MockFund {
  fund_type: FundType;
  benchmark: string;
  pm_assignments: FundPmAssignment[];
  broker_relationships: FundBrokerRelationship[];
  settings: FundSettings;
}

// ─── Mock extended data ───────────────────────────────────────────────────────

const DEFAULT_SETTINGS: FundSettings = {
  settlement_cycle_equity: "T+2",
  settlement_cycle_fx: "T+1",
  settlement_cycle_fi: "T+2",
  compliance_threshold: "standard",
  max_single_trade_pct: 5,
  max_position_pct: 15,
  reporting_currency: "NZD",
  performance_fee_pct: 20,
  management_fee_pct: 1.0,
  benchmark: "NZX 50",
};

const MANAGED_FUNDS: ManagedFund[] = FUNDS.map((f, i) => ({
  ...f,
  fund_type: "direct" as FundType,
  benchmark: i === 0 ? "NZX 50" : i === 1 ? "NZ Composite Bond Index" : "MSCI World",
  pm_assignments: [
    {
      pm_id: "user-jt-001",
      pm_name: "James Tait",
      pm_role: "portfolio_manager",
      can_trade: true,
      can_approve: false,
      daily_limit_nzd: f.id === "f-pif" ? 5_000_000 : 2_000_000,
    },
    ...(f.id !== "f-pif"
      ? [{
          pm_id: "user-rk-001",
          pm_name: "Rachel Kim",
          pm_role: "portfolio_manager",
          can_trade: false,
          can_approve: false,
          daily_limit_nzd: 1_000_000,
        }]
      : []),
    {
      pm_id: "user-mk-001",
      pm_name: "Mike K",
      pm_role: "master",
      can_trade: true,
      can_approve: true,
      daily_limit_nzd: 50_000_000,
    },
  ],
  broker_relationships: [
    { broker_id: "forsyth-barr", broker_name: "Forsyth Barr", default_for: ["NZX"], active: true },
    { broker_id: "anz-markets",  broker_name: "ANZ Markets",   default_for: ["Fixed Income"], active: true },
    ...(f.id !== "f-pif"
      ? [{ broker_id: "interactive-brokers", broker_name: "Interactive Brokers", default_for: ["NASDAQ", "NYSE"], active: true }]
      : []),
  ],
  settings: {
    ...DEFAULT_SETTINGS,
    benchmark: i === 0 ? "NZX 50" : i === 1 ? "NZ Composite Bond Index" : "MSCI World",
    management_fee_pct: i === 1 ? 0.65 : 1.0,
  },
}));

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtAUM(n: number) {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  return `$${(n / 1_000).toFixed(0)}k`;
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-NZ", { day: "2-digit", month: "short", year: "numeric" });
}

// ─── Status badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: MockFund["status"] }) {
  const styles: Record<MockFund["status"], { bg: string; color: string; label: string }> = {
    active:      { bg: "rgba(34,197,94,0.1)",   color: "var(--status-positive)", label: "Active" },
    inactive:    { bg: "rgba(148,163,184,0.1)", color: "var(--altura-text-muted)", label: "Inactive" },
    closed:      { bg: "rgba(239,68,68,0.1)",   color: "var(--status-negative)", label: "Closed" },
    soft_closed: { bg: "rgba(245,158,11,0.1)",  color: "var(--status-warning)", label: "Soft Closed" },
  };
  const s = styles[status];
  return (
    <span className="rounded-full px-2 py-0.5 text-xs font-medium" style={{ backgroundColor: s.bg, color: s.color }}>
      {s.label}
    </span>
  );
}

// ─── Edit modal ───────────────────────────────────────────────────────────────

interface EditFundModalProps {
  fund: ManagedFund | null;   // null = create new
  onSave: (fund: ManagedFund) => void;
  onClose: () => void;
}

function EditFundModal({ fund, onSave, onClose }: EditFundModalProps) {
  const isNew = fund === null;
  const [form, setForm] = useState<Partial<ManagedFund>>(
    fund ?? {
      id: `f-${Date.now()}`,
      name: "",
      code: "",
      strategy: "",
      description: "",
      inception_date: new Date().toISOString().split("T")[0],
      currency: "NZD",
      aum: 0,
      nav: 1.0,
      nav_date: new Date().toISOString().split("T")[0],
      status: "active",
      manager_id: "mgr-1",
      fund_type: "direct",
      benchmark: "NZX 50",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      pm_assignments: [],
      broker_relationships: [],
      settings: { ...DEFAULT_SETTINGS },
    }
  );
  const [activeSection, setActiveSection] = useState<"details" | "settings">("details");

  function set<K extends keyof ManagedFund>(key: K, value: ManagedFund[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function setSettings<K extends keyof FundSettings>(key: K, value: FundSettings[K]) {
    setForm((prev) => ({
      ...prev,
      settings: { ...(prev.settings ?? DEFAULT_SETTINGS), [key]: value },
    }));
  }

  function handleSave() {
    if (!form.name || !form.code) return;
    onSave(form as ManagedFund);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: "rgba(0,0,0,0.6)" }}>
      <div
        className="rounded-xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col"
        style={{ backgroundColor: "var(--altura-navy)", border: "1px solid var(--altura-border)" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: "1px solid var(--altura-border)" }}>
          <h2 className="text-lg font-semibold" style={{ color: "var(--altura-text-primary)" }}>
            {isNew ? "Create Fund" : `Edit — ${fund.name}`}
          </h2>
          <button onClick={onClose} className="rounded p-1.5 transition-colors" style={{ color: "var(--altura-text-muted)" }}>
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section tabs */}
        <div className="flex gap-1 px-6 pt-4" style={{ borderBottom: "1px solid var(--altura-border)" }}>
          {(["details", "settings"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setActiveSection(s)}
              className="pb-3 px-1 text-sm font-medium border-b-2 transition-colors capitalize"
              style={{
                borderColor: activeSection === s ? "var(--altura-gold)" : "transparent",
                color: activeSection === s ? "var(--altura-gold)" : "var(--altura-text-muted)",
              }}
            >
              {s === "details" ? "Fund Details" : "Settings & Fees"}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 px-6 py-5 flex flex-col gap-5">
          {activeSection === "details" && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Fund Name *">
                  <input
                    value={form.name ?? ""}
                    onChange={(e) => set("name", e.target.value)}
                    placeholder="e.g. NZ Growth Fund"
                    className="field-input"
                  />
                </Field>
                <Field label="Code *">
                  <input
                    value={form.code ?? ""}
                    onChange={(e) => set("code", e.target.value.toUpperCase())}
                    placeholder="e.g. NZG"
                    maxLength={6}
                    className="field-input font-mono"
                  />
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Field label="Fund Type">
                  <select
                    value={form.fund_type ?? "direct"}
                    onChange={(e) => set("fund_type", e.target.value as FundType)}
                    className="field-input"
                  >
                    <option value="direct">Direct</option>
                    <option value="fund_of_funds">Fund of Funds</option>
                  </select>
                </Field>
                <Field label="Status">
                  <select
                    value={form.status ?? "active"}
                    onChange={(e) => set("status", e.target.value as MockFund["status"])}
                    className="field-input"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="soft_closed">Soft Closed</option>
                    <option value="closed">Closed</option>
                  </select>
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Field label="Base Currency">
                  <select
                    value={form.currency ?? "NZD"}
                    onChange={(e) => set("currency", e.target.value)}
                    className="field-input"
                  >
                    {["NZD", "AUD", "USD", "GBP", "EUR"].map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Inception Date">
                  <input
                    type="date"
                    value={form.inception_date ?? ""}
                    onChange={(e) => set("inception_date", e.target.value)}
                    className="field-input"
                  />
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Field label="Strategy">
                  <input
                    value={form.strategy ?? ""}
                    onChange={(e) => set("strategy", e.target.value)}
                    placeholder="e.g. Long/Short Equity"
                    className="field-input"
                  />
                </Field>
                <Field label="Benchmark">
                  <input
                    value={form.benchmark ?? ""}
                    onChange={(e) => set("benchmark", e.target.value)}
                    placeholder="e.g. NZX 50"
                    className="field-input"
                  />
                </Field>
              </div>

              <Field label="Description">
                <textarea
                  value={form.description ?? ""}
                  onChange={(e) => set("description", e.target.value)}
                  placeholder="Fund description..."
                  rows={3}
                  className="field-input resize-none"
                />
              </Field>

              <div className="grid grid-cols-2 gap-4">
                <Field label="AUM (NZD)">
                  <input
                    type="number"
                    value={form.aum ?? 0}
                    onChange={(e) => set("aum", Number(e.target.value))}
                    className="field-input tabular-nums"
                  />
                </Field>
                <Field label="NAV">
                  <input
                    type="number"
                    step="0.0001"
                    value={form.nav ?? 1}
                    onChange={(e) => set("nav", Number(e.target.value))}
                    className="field-input tabular-nums"
                  />
                </Field>
              </div>
            </>
          )}

          {activeSection === "settings" && form.settings && (
            <>
              <SectionHeading>Settlement Cycles</SectionHeading>
              <div className="grid grid-cols-3 gap-4">
                {(["settlement_cycle_equity", "settlement_cycle_fx", "settlement_cycle_fi"] as const).map((k) => (
                  <Field key={k} label={k.replace("settlement_cycle_", "").replace("fi", "Fixed Income").replace("fx", "FX").replace("equity", "Equity")}>
                    <select
                      value={form.settings![k]}
                      onChange={(e) => setSettings(k, e.target.value as SettlementCycle)}
                      className="field-input"
                    >
                      {["T+0", "T+1", "T+2", "T+3"].map((v) => <option key={v} value={v}>{v}</option>)}
                    </select>
                  </Field>
                ))}
              </div>

              <SectionHeading>Compliance Thresholds</SectionHeading>
              <div className="grid grid-cols-3 gap-4">
                <Field label="Threshold Level">
                  <select
                    value={form.settings.compliance_threshold}
                    onChange={(e) => setSettings("compliance_threshold", e.target.value as ComplianceThresholdLevel)}
                    className="field-input"
                  >
                    <option value="strict">Strict</option>
                    <option value="standard">Standard</option>
                    <option value="permissive">Permissive</option>
                  </select>
                </Field>
                <Field label="Max Single Trade (% AUM)">
                  <input
                    type="number"
                    min={0.1}
                    max={100}
                    step={0.1}
                    value={form.settings.max_single_trade_pct}
                    onChange={(e) => setSettings("max_single_trade_pct", Number(e.target.value))}
                    className="field-input tabular-nums"
                  />
                </Field>
                <Field label="Max Position (% AUM)">
                  <input
                    type="number"
                    min={0.1}
                    max={100}
                    step={0.1}
                    value={form.settings.max_position_pct}
                    onChange={(e) => setSettings("max_position_pct", Number(e.target.value))}
                    className="field-input tabular-nums"
                  />
                </Field>
              </div>

              <SectionHeading>Fees</SectionHeading>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Management Fee (% p.a.)">
                  <input
                    type="number"
                    min={0}
                    max={5}
                    step={0.01}
                    value={form.settings.management_fee_pct}
                    onChange={(e) => setSettings("management_fee_pct", Number(e.target.value))}
                    className="field-input tabular-nums"
                  />
                </Field>
                <Field label="Performance Fee (%)">
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step={0.5}
                    value={form.settings.performance_fee_pct}
                    onChange={(e) => setSettings("performance_fee_pct", Number(e.target.value))}
                    className="field-input tabular-nums"
                  />
                </Field>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4" style={{ borderTop: "1px solid var(--altura-border)" }}>
          <button
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm font-medium"
            style={{ color: "var(--altura-text-muted)", border: "1px solid var(--altura-border)" }}
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!form.name || !form.code}
            className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-opacity disabled:opacity-40"
            style={{ backgroundColor: "rgba(197,165,114,0.15)", color: "var(--altura-gold)", border: "1px solid rgba(197,165,114,0.3)" }}
          >
            <Save className="w-3.5 h-3.5" />
            {isNew ? "Create Fund" : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-medium uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>
        {label}
      </label>
      {children}
    </div>
  );
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-xs font-semibold uppercase tracking-widest pt-2" style={{ color: "var(--altura-text-muted)", borderBottom: "1px solid var(--altura-border)", paddingBottom: "8px" }}>
      {children}
    </div>
  );
}

// ─── Delete confirm ───────────────────────────────────────────────────────────

function DeleteConfirmModal({ fund, onConfirm, onClose }: {
  fund: ManagedFund; onConfirm: () => void; onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: "rgba(0,0,0,0.6)" }}>
      <div className="rounded-xl w-full max-w-md p-6 flex flex-col gap-4"
        style={{ backgroundColor: "var(--altura-navy)", border: "1px solid var(--altura-border)" }}>
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0" style={{ color: "var(--status-negative)" }} />
          <div>
            <h3 className="font-semibold" style={{ color: "var(--altura-text-primary)" }}>Delete Fund</h3>
            <p className="text-sm mt-1" style={{ color: "var(--altura-text-secondary)" }}>
              Are you sure you want to delete <strong>{fund.name}</strong> ({fund.code})? This action cannot be undone.
            </p>
          </div>
        </div>
        <div className="flex gap-3 justify-end">
          <button onClick={onClose} className="rounded-lg px-4 py-2 text-sm"
            style={{ color: "var(--altura-text-muted)", border: "1px solid var(--altura-border)" }}>
            Cancel
          </button>
          <button onClick={onConfirm} className="rounded-lg px-4 py-2 text-sm font-medium"
            style={{ backgroundColor: "rgba(239,68,68,0.15)", color: "var(--status-negative)", border: "1px solid rgba(239,68,68,0.3)" }}>
            Delete Fund
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── PM Assignments panel ─────────────────────────────────────────────────────

function PmAssignmentsPanel({ fund, onUpdate }: { fund: ManagedFund; onUpdate: (f: ManagedFund) => void }) {
  const assignedIds = new Set(fund.pm_assignments.map((a) => a.pm_id));
  const unassigned = PM_USERS.filter((u) => !assignedIds.has(u.id));

  function addPm(pm: PmUser) {
    onUpdate({
      ...fund,
      pm_assignments: [
        ...fund.pm_assignments,
        { pm_id: pm.id, pm_name: pm.name, pm_role: pm.role, can_trade: true, can_approve: false, daily_limit_nzd: 1_000_000 },
      ],
    });
  }

  function removePm(pmId: string) {
    onUpdate({ ...fund, pm_assignments: fund.pm_assignments.filter((a) => a.pm_id !== pmId) });
  }

  function updateAssignment(pmId: string, key: keyof FundPmAssignment, value: boolean | number) {
    onUpdate({
      ...fund,
      pm_assignments: fund.pm_assignments.map((a) =>
        a.pm_id === pmId ? { ...a, [key]: value } : a
      ),
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Assigned PMs */}
      {fund.pm_assignments.length === 0 ? (
        <div className="text-sm py-4 text-center" style={{ color: "var(--altura-text-muted)" }}>No PMs assigned</div>
      ) : (
        <div className="rounded-lg overflow-hidden" style={{ border: "1px solid var(--altura-border)" }}>
          <table className="w-full text-sm">
            <thead>
              <tr style={{ backgroundColor: "rgba(255,255,255,0.02)", borderBottom: "1px solid var(--altura-border)" }}>
                <th className="text-left px-4 py-2.5 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>PM</th>
                <th className="text-left px-4 py-2.5 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Role</th>
                <th className="text-center px-4 py-2.5 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Can Trade</th>
                <th className="text-center px-4 py-2.5 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Can Approve</th>
                <th className="text-right px-4 py-2.5 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Daily Limit</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {fund.pm_assignments.map((a) => (
                <tr key={a.pm_id} style={{ borderBottom: "1px solid var(--altura-border)" }}>
                  <td className="px-4 py-3 font-medium" style={{ color: "var(--altura-text-primary)" }}>{a.pm_name}</td>
                  <td className="px-4 py-3 text-xs capitalize" style={{ color: "var(--altura-text-muted)" }}>{a.pm_role.replace(/_/g, " ")}</td>
                  <td className="px-4 py-3 text-center">
                    <Toggle value={a.can_trade} onChange={(v) => updateAssignment(a.pm_id, "can_trade", v)} />
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Toggle value={a.can_approve} onChange={(v) => updateAssignment(a.pm_id, "can_approve", v)} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <input
                      type="number"
                      value={a.daily_limit_nzd}
                      onChange={(e) => updateAssignment(a.pm_id, "daily_limit_nzd", Number(e.target.value))}
                      className="text-right tabular-nums text-xs w-28 rounded px-2 py-1"
                      style={{ backgroundColor: "rgba(255,255,255,0.04)", color: "var(--altura-text-secondary)", border: "1px solid var(--altura-border)" }}
                    />
                  </td>
                  <td className="px-3 py-3">
                    <button onClick={() => removePm(a.pm_id)} className="rounded p-1 transition-colors" style={{ color: "var(--altura-text-muted)" }}>
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add PM */}
      {unassigned.length > 0 && (
        <div className="flex items-center gap-3">
          <select
            id={`add-pm-${fund.id}`}
            className="rounded px-3 py-1.5 text-sm flex-1"
            style={{ backgroundColor: "var(--altura-navy-surface)", color: "var(--altura-text-secondary)", border: "1px solid var(--altura-border)" }}
            defaultValue=""
            onChange={(e) => {
              const pm = PM_USERS.find((u) => u.id === e.target.value);
              if (pm) { addPm(pm); e.target.value = ""; }
            }}
          >
            <option value="" disabled>Add PM...</option>
            {unassigned.map((u) => (
              <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}

// ─── Broker relationships panel ───────────────────────────────────────────────

function BrokerRelationshipsPanel({ fund, onUpdate }: { fund: ManagedFund; onUpdate: (f: ManagedFund) => void }) {
  const assignedIds = new Set(fund.broker_relationships.map((b) => b.broker_id));
  const available = BROKERS.filter((b) => !assignedIds.has(b.id) && b.status === "active");

  function addBroker(broker: BrokerConfig) {
    onUpdate({
      ...fund,
      broker_relationships: [
        ...fund.broker_relationships,
        { broker_id: broker.id, broker_name: broker.name, default_for: [], active: true },
      ],
    });
  }

  function removeBroker(brokerId: string) {
    onUpdate({ ...fund, broker_relationships: fund.broker_relationships.filter((b) => b.broker_id !== brokerId) });
  }

  function toggleActive(brokerId: string, active: boolean) {
    onUpdate({
      ...fund,
      broker_relationships: fund.broker_relationships.map((b) =>
        b.broker_id === brokerId ? { ...b, active } : b
      ),
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {fund.broker_relationships.length === 0 ? (
        <div className="text-sm py-4 text-center" style={{ color: "var(--altura-text-muted)" }}>No brokers assigned</div>
      ) : (
        <div className="rounded-lg overflow-hidden" style={{ border: "1px solid var(--altura-border)" }}>
          <table className="w-full text-sm">
            <thead>
              <tr style={{ backgroundColor: "rgba(255,255,255,0.02)", borderBottom: "1px solid var(--altura-border)" }}>
                <th className="text-left px-4 py-2.5 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Broker</th>
                <th className="text-left px-4 py-2.5 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Markets Served</th>
                <th className="text-left px-4 py-2.5 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Default For</th>
                <th className="text-center px-4 py-2.5 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Active</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {fund.broker_relationships.map((b) => {
                const cfg = BROKERS.find((br) => br.id === b.broker_id);
                return (
                  <tr key={b.broker_id} style={{ borderBottom: "1px solid var(--altura-border)" }}>
                    <td className="px-4 py-3">
                      <div className="font-medium" style={{ color: "var(--altura-text-primary)" }}>{b.broker_name}</div>
                      {cfg && <div className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>{cfg.connectivity}</div>}
                    </td>
                    <td className="px-4 py-3">
                      {cfg && (
                        <div className="flex flex-wrap gap-1">
                          {cfg.markets_served.map((m) => (
                            <span key={m} className="font-mono rounded px-1.5 py-0.5 text-xs"
                              style={{ backgroundColor: "rgba(59,130,246,0.1)", color: "var(--status-info)", border: "1px solid rgba(59,130,246,0.15)" }}>{m}</span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {b.default_for.length === 0
                          ? <span className="text-xs" style={{ color: "var(--altura-text-muted)" }}>None</span>
                          : b.default_for.map((d) => (
                            <span key={d} className="rounded px-1.5 py-0.5 text-xs"
                              style={{ backgroundColor: "rgba(255,255,255,0.06)", color: "var(--altura-text-secondary)" }}>{d}</span>
                          ))
                        }
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Toggle value={b.active} onChange={(v) => toggleActive(b.broker_id, v)} />
                    </td>
                    <td className="px-3 py-3">
                      <button onClick={() => removeBroker(b.broker_id)} className="rounded p-1" style={{ color: "var(--altura-text-muted)" }}>
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {available.length > 0 && (
        <select
          className="rounded px-3 py-1.5 text-sm"
          style={{ backgroundColor: "var(--altura-navy-surface)", color: "var(--altura-text-secondary)", border: "1px solid var(--altura-border)" }}
          defaultValue=""
          onChange={(e) => {
            const b = BROKERS.find((br) => br.id === e.target.value);
            if (b) { addBroker(b); e.currentTarget.value = ""; }
          }}
        >
          <option value="" disabled>Add broker...</option>
          {available.map((b) => <option key={b.id} value={b.id}>{b.name} — {b.markets_served.join(", ")}</option>)}
        </select>
      )}
    </div>
  );
}

// ─── Toggle component ─────────────────────────────────────────────────────────

function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!value)}
      className="rounded-full w-8 h-4 transition-colors relative"
      style={{ backgroundColor: value ? "rgba(34,197,94,0.3)" : "rgba(255,255,255,0.08)" }}
    >
      <span
        className="absolute top-0.5 rounded-full w-3 h-3 transition-transform"
        style={{
          left: "2px",
          transform: value ? "translateX(16px)" : "translateX(0)",
          backgroundColor: value ? "var(--status-positive)" : "var(--altura-text-muted)",
        }}
      />
    </button>
  );
}

// ─── Fund row (expandable) ────────────────────────────────────────────────────

type ExpandSection = "pm" | "brokers" | "settings";

function FundRow({ fund, onEdit, onDelete, onUpdate }: {
  fund: ManagedFund;
  onEdit: () => void;
  onDelete: () => void;
  onUpdate: (f: ManagedFund) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [expandSection, setExpandSection] = useState<ExpandSection>("pm");

  return (
    <>
      <tr
        className="cursor-pointer transition-colors"
        style={{ borderBottom: "1px solid var(--altura-border)", backgroundColor: expanded ? "rgba(197,165,114,0.04)" : undefined }}
        onClick={() => setExpanded((v) => !v)}
        onMouseEnter={(e) => { if (!expanded) e.currentTarget.style.backgroundColor = "rgba(255,255,255,0.02)"; }}
        onMouseLeave={(e) => { if (!expanded) e.currentTarget.style.backgroundColor = ""; }}
      >
        <td className="px-3 py-4 w-8">
          {expanded
            ? <ChevronDown className="w-3.5 h-3.5" style={{ color: "var(--altura-text-muted)" }} />
            : <ChevronRight className="w-3.5 h-3.5" style={{ color: "var(--altura-text-muted)" }} />}
        </td>
        <td className="px-4 py-4">
          <div className="font-semibold" style={{ color: "var(--altura-text-primary)" }}>{fund.name}</div>
          <div className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>{fund.description}</div>
        </td>
        <td className="px-4 py-4">
          <span className="font-mono text-xs font-semibold rounded px-2 py-0.5"
            style={{ backgroundColor: "rgba(197,165,114,0.12)", color: "var(--altura-gold)" }}>
            {fund.code}
          </span>
        </td>
        <td className="px-4 py-4 text-xs" style={{ color: "var(--altura-text-secondary)" }}>{fund.currency}</td>
        <td className="px-4 py-4 text-xs capitalize" style={{ color: "var(--altura-text-muted)" }}>
          {fund.fund_type.replace(/_/g, " ")}
        </td>
        <td className="px-4 py-4 font-semibold tabular-nums text-sm" style={{ color: "var(--altura-text-primary)" }}>
          {fmtAUM(fund.aum)}
        </td>
        <td className="px-4 py-4 tabular-nums text-sm font-mono" style={{ color: "var(--altura-text-secondary)" }}>
          {fund.nav.toFixed(4)}
        </td>
        <td className="px-4 py-4 text-xs" style={{ color: "var(--altura-text-muted)" }}>
          {fmtDate(fund.inception_date)}
        </td>
        <td className="px-4 py-4 text-xs" style={{ color: "var(--altura-text-muted)" }}>
          {fund.benchmark}
        </td>
        <td className="px-4 py-4"><StatusBadge status={fund.status} /></td>
        <td className="px-4 py-4">
          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={onEdit}
              className="rounded p-1.5 transition-colors"
              style={{ color: "var(--altura-text-muted)", border: "1px solid var(--altura-border)" }}
              title="Edit fund"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onDelete}
              className="rounded p-1.5 transition-colors"
              style={{ color: "var(--status-negative)", border: "1px solid rgba(239,68,68,0.2)" }}
              title="Delete fund"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </td>
      </tr>

      {expanded && (
        <tr style={{ borderBottom: "1px solid var(--altura-border)", backgroundColor: "rgba(197,165,114,0.02)" }}>
          <td colSpan={11} className="px-6 py-5">
            {/* Sub-section tabs */}
            <div className="flex gap-4 mb-4" style={{ borderBottom: "1px solid var(--altura-border)" }}>
              {([
                { id: "pm", icon: Users, label: `PMs (${fund.pm_assignments.length})` },
                { id: "brokers", icon: Building2, label: `Brokers (${fund.broker_relationships.length})` },
                { id: "settings", icon: Settings2, label: "Settings" },
              ] as { id: ExpandSection; icon: typeof Users; label: string }[]).map((s) => (
                <button
                  key={s.id}
                  onClick={() => setExpandSection(s.id)}
                  className="flex items-center gap-1.5 pb-3 text-xs font-semibold border-b-2 transition-colors"
                  style={{
                    borderColor: expandSection === s.id ? "var(--altura-gold)" : "transparent",
                    color: expandSection === s.id ? "var(--altura-gold)" : "var(--altura-text-muted)",
                  }}
                >
                  <s.icon className="w-3.5 h-3.5" />
                  {s.label}
                </button>
              ))}
            </div>

            {expandSection === "pm" && (
              <PmAssignmentsPanel fund={fund} onUpdate={onUpdate} />
            )}
            {expandSection === "brokers" && (
              <BrokerRelationshipsPanel fund={fund} onUpdate={onUpdate} />
            )}
            {expandSection === "settings" && (
              <FundSettingsDisplay settings={fund.settings} />
            )}
          </td>
        </tr>
      )}
    </>
  );
}

// ─── Settings display ─────────────────────────────────────────────────────────

function FundSettingsDisplay({ settings }: { settings: FundSettings }) {
  return (
    <div className="grid grid-cols-3 gap-6 text-sm">
      <div className="flex flex-col gap-3">
        <div className="text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Settlement Cycles</div>
        <SRow label="Equity" value={settings.settlement_cycle_equity} />
        <SRow label="FX" value={settings.settlement_cycle_fx} />
        <SRow label="Fixed Income" value={settings.settlement_cycle_fi} />
      </div>
      <div className="flex flex-col gap-3">
        <div className="text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Compliance</div>
        <SRow label="Threshold" value={settings.compliance_threshold} capitalize />
        <SRow label="Max Single Trade" value={`${settings.max_single_trade_pct}% of AUM`} />
        <SRow label="Max Position" value={`${settings.max_position_pct}% of AUM`} />
      </div>
      <div className="flex flex-col gap-3">
        <div className="text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Fees</div>
        <SRow label="Management Fee" value={`${settings.management_fee_pct}% p.a.`} />
        <SRow label="Performance Fee" value={`${settings.performance_fee_pct}%`} />
        <SRow label="Reporting CCY" value={settings.reporting_currency} />
      </div>
    </div>
  );
}

function SRow({ label, value, capitalize = false }: { label: string; value: string; capitalize?: boolean }) {
  return (
    <div className="flex justify-between gap-2 text-xs">
      <span style={{ color: "var(--altura-text-muted)" }}>{label}</span>
      <span className={capitalize ? "capitalize" : ""} style={{ color: "var(--altura-text-secondary)" }}>{value}</span>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function FundManagePage() {
  const [funds, setFunds] = useState<ManagedFund[]>(MANAGED_FUNDS);
  const [editTarget, setEditTarget] = useState<ManagedFund | null | "new">(undefined as unknown as ManagedFund);
  const [deleteTarget, setDeleteTarget] = useState<ManagedFund | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showDelete, setShowDelete] = useState(false);

  function openCreate() { setEditTarget(null); setShowModal(true); }
  function openEdit(f: ManagedFund) { setEditTarget(f); setShowModal(true); }
  function openDelete(f: ManagedFund) { setDeleteTarget(f); setShowDelete(true); }

  function handleSave(updated: ManagedFund) {
    setFunds((prev) => {
      const idx = prev.findIndex((f) => f.id === updated.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = updated;
        return next;
      }
      return [...prev, updated];
    });
    setShowModal(false);
  }

  function handleDelete() {
    if (!deleteTarget) return;
    setFunds((prev) => prev.filter((f) => f.id !== deleteTarget.id));
    setShowDelete(false);
    setDeleteTarget(null);
  }

  function handleUpdate(updated: ManagedFund) {
    setFunds((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
  }

  const totalAUM = funds.reduce((s, f) => s + f.aum, 0);
  const activeCount = funds.filter((f) => f.status === "active").length;

  return (
    <div className="flex flex-col gap-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: "var(--altura-text-primary)" }}>Fund Management</h1>
          <p className="text-sm mt-1" style={{ color: "var(--altura-text-muted)" }}>
            Create, configure, and manage funds — PM assignments, broker relationships, and settings
          </p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors"
          style={{ backgroundColor: "rgba(197,165,114,0.12)", color: "var(--altura-gold)", border: "1px solid rgba(197,165,114,0.25)" }}
        >
          <Plus className="w-4 h-4" />
          New Fund
        </button>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-lg p-4 flex flex-col gap-1" style={{ backgroundColor: "var(--altura-navy-surface)", border: "1px solid var(--altura-border)" }}>
          <div className="text-xs uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Total Funds Under Management</div>
          <div className="text-xl font-bold tabular-nums" style={{ color: "var(--altura-gold)" }}>{fmtAUM(totalAUM)}</div>
          <div className="text-xs" style={{ color: "var(--altura-text-muted)" }}>{activeCount} active fund{activeCount !== 1 ? "s" : ""}</div>
        </div>
        <div className="rounded-lg p-4 flex flex-col gap-1" style={{ backgroundColor: "var(--altura-navy-surface)", border: "1px solid var(--altura-border)" }}>
          <div className="text-xs uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Funds</div>
          <div className="text-xl font-bold" style={{ color: "var(--altura-text-primary)" }}>{funds.length}</div>
          <div className="text-xs" style={{ color: "var(--altura-text-muted)" }}>{funds.filter((f) => f.fund_type === "fund_of_funds").length} fund of funds</div>
        </div>
        <div className="rounded-lg p-4 flex flex-col gap-1" style={{ backgroundColor: "var(--altura-navy-surface)", border: "1px solid var(--altura-border)" }}>
          <div className="text-xs uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>PM Assignments</div>
          <div className="text-xl font-bold" style={{ color: "var(--altura-text-primary)" }}>
            {new Set(funds.flatMap((f) => f.pm_assignments.map((a) => a.pm_id))).size}
          </div>
          <div className="text-xs" style={{ color: "var(--altura-text-muted)" }}>unique PMs across all funds</div>
        </div>
      </div>

      {/* Funds table */}
      <div className="rounded-lg overflow-hidden" style={{ border: "1px solid var(--altura-border)" }}>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr style={{ backgroundColor: "rgba(255,255,255,0.02)", borderBottom: "1px solid var(--altura-border)" }}>
              <th className="w-8" />
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Fund Name</th>
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Code</th>
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>CCY</th>
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Type</th>
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>AUM</th>
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>NAV</th>
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Inception</th>
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Benchmark</th>
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Status</th>
              <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--altura-text-muted)" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {funds.length === 0 ? (
              <tr>
                <td colSpan={11} className="px-4 py-12 text-center text-sm" style={{ color: "var(--altura-text-muted)" }}>
                  No funds. Click &ldquo;New Fund&rdquo; to create one.
                </td>
              </tr>
            ) : (
              funds.map((fund) => (
                <FundRow
                  key={fund.id}
                  fund={fund}
                  onEdit={() => openEdit(fund)}
                  onDelete={() => openDelete(fund)}
                  onUpdate={handleUpdate}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modals */}
      {showModal && (
        <EditFundModal
          fund={editTarget as ManagedFund | null}
          onSave={handleSave}
          onClose={() => setShowModal(false)}
        />
      )}
      {showDelete && deleteTarget && (
        <DeleteConfirmModal
          fund={deleteTarget}
          onConfirm={handleDelete}
          onClose={() => { setShowDelete(false); setDeleteTarget(null); }}
        />
      )}
    </div>
  );
}
