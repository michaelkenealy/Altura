"use client";

import { useState } from "react";
import {
  Save, Wifi, WifiOff, Layers, Building2, Package, Send,
  ChevronDown, ChevronRight, Pencil, Check, X, Shield, Plus, Trash2,
} from "lucide-react";
import { Tabs } from "@/components/ui/Tabs";
import {
  BROKERS, COMMISSION_RATES, PM_TRADING_LIMITS, PM_USERS, ORG_AUTHORITY_CONFIG,
  type BrokerConfig, type CommissionRate,
} from "@/lib/oms-mock-data";
import type { PmTradingLimit, OrgAuthorityConfig } from "@/types/orders";

// ─── Tab 1: General ───────────────────────────────────────────────────────────

function GeneralTab() {
  const [org, setOrg] = useState("Altura Asset Management");
  const [timezone, setTimezone] = useState("Pacific/Auckland");
  const [dateFormat, setDateFormat] = useState("DD/MM/YYYY");
  const [currency, setCurrency] = useState("NZD");
  const [saved, setSaved] = useState(false);

  const save = () => { setSaved(true); setTimeout(() => setSaved(false), 2000); };

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="altura-card p-6 space-y-5">
        <h3 className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>Organisation</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--altura-text-secondary)" }}>Organisation Name</label>
            <input value={org} onChange={(e) => setOrg(e.target.value)}
              className="w-full rounded-md border px-3 py-2 text-sm"
              style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--altura-text-secondary)" }}>Base Currency</label>
              <select value={currency} onChange={(e) => setCurrency(e.target.value)}
                className="w-full rounded-md border px-3 py-2 text-sm"
                style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }}>
                {["NZD", "AUD", "USD", "GBP", "EUR"].map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--altura-text-secondary)" }}>Timezone</label>
              <select value={timezone} onChange={(e) => setTimezone(e.target.value)}
                className="w-full rounded-md border px-3 py-2 text-sm"
                style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }}>
                {["Pacific/Auckland", "Australia/Sydney", "America/New_York", "Europe/London", "Asia/Singapore"].map((tz) => <option key={tz}>{tz}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--altura-text-secondary)" }}>Date Format</label>
            <select value={dateFormat} onChange={(e) => setDateFormat(e.target.value)}
              className="w-full rounded-md border px-3 py-2 text-sm"
              style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }}>
              {["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"].map((f) => <option key={f}>{f}</option>)}
            </select>
          </div>
        </div>
      </div>

      <button onClick={save}
        className="flex items-center gap-2 rounded-md px-5 py-2 text-sm font-medium transition-colors"
        style={{ backgroundColor: saved ? "rgba(34,197,94,0.15)" : "var(--altura-gold)", color: saved ? "var(--status-positive)" : "var(--altura-navy)" }}>
        {saved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
        {saved ? "Saved" : "Save Changes"}
      </button>
    </div>
  );
}

// ─── Tab 2: OMS Settings ──────────────────────────────────────────────────────

const EXCHANGE_DEFAULT_MAP: Record<string, string> = {
  NZX: "Forsyth Barr",
  ASX: "Macquarie Securities",
  NASDAQ: "Interactive Brokers",
  NYSE: "Interactive Brokers",
  LSE: "Goldman Sachs",
  "Fixed Income": "ANZ Markets",
};

function OmsSettingsTab() {
  const [aggregateEnabled, setAggregateEnabled] = useState(true);
  const [autoRouteThreshold, setAutoRouteThreshold] = useState(50_000);
  const [autoRouteEnabled, setAutoRouteEnabled] = useState(false);
  const [defaultBrokers, setDefaultBrokers] = useState<Record<string, string>>(EXCHANGE_DEFAULT_MAP);
  const [saved, setSaved] = useState(false);

  const save = () => { setSaved(true); setTimeout(() => setSaved(false), 2000); };

  const BROKER_NAMES = BROKERS.map((b) => b.name);

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Order Aggregation */}
      <div className="altura-card p-6 space-y-4">
        <h3 className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>Order Aggregation</h3>
        <div className="rounded-lg border px-4 py-3 text-xs"
          style={{ borderColor: "var(--altura-border)", backgroundColor: "rgba(59,130,246,0.04)", color: "var(--altura-text-muted)" }}>
          When enabled, the execution queue groups orders for the same security across multiple funds into a single parent row.
          PMs can split a parent to route child orders individually using the <strong style={{ color: "var(--altura-text-secondary)" }}>Split</strong> button.
        </div>
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-medium" style={{ color: "var(--altura-text-primary)" }}>Aggregate same-ticker orders across funds</div>
            <div className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>Creates parent/child structure in the execution queue</div>
          </div>
          <button onClick={() => setAggregateEnabled((v) => !v)}
            className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors"
            style={{
              backgroundColor: aggregateEnabled ? "rgba(34,197,94,0.12)" : "rgba(255,255,255,0.06)",
              color: aggregateEnabled ? "var(--status-positive)" : "var(--altura-text-muted)",
              border: `1px solid ${aggregateEnabled ? "rgba(34,197,94,0.25)" : "var(--altura-border)"}`,
            }}>
            <Layers className="h-4 w-4" />
            {aggregateEnabled ? "Enabled" : "Disabled"}
          </button>
        </div>
      </div>

      {/* Auto-route */}
      <div className="altura-card p-6 space-y-4">
        <h3 className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>Auto-Route Small Orders</h3>
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-medium" style={{ color: "var(--altura-text-primary)" }}>Enable auto-routing</div>
            <div className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>
              Orders below the threshold are automatically sent to the default broker without PM action
            </div>
          </div>
          <button onClick={() => setAutoRouteEnabled((v) => !v)}
            className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors"
            style={{
              backgroundColor: autoRouteEnabled ? "rgba(34,197,94,0.12)" : "rgba(255,255,255,0.06)",
              color: autoRouteEnabled ? "var(--status-positive)" : "var(--altura-text-muted)",
              border: `1px solid ${autoRouteEnabled ? "rgba(34,197,94,0.25)" : "var(--altura-border)"}`,
            }}>
            {autoRouteEnabled ? "Enabled" : "Disabled"}
          </button>
        </div>
        {autoRouteEnabled && (
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--altura-text-secondary)" }}>
              Auto-route threshold (NZD)
            </label>
            <div className="flex items-center gap-2">
              <span className="text-sm" style={{ color: "var(--altura-text-muted)" }}>$</span>
              <input type="number" value={autoRouteThreshold}
                onChange={(e) => setAutoRouteThreshold(Number(e.target.value))}
                className="rounded-md border px-3 py-2 text-sm w-40"
                style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }} />
              <span className="text-xs" style={{ color: "var(--altura-text-muted)" }}>NZD — orders below this value auto-route</span>
            </div>
          </div>
        )}
      </div>

      {/* Default brokers by exchange */}
      <div className="altura-card p-6 space-y-4">
        <h3 className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>Default Broker by Exchange</h3>
        <p className="text-xs" style={{ color: "var(--altura-text-muted)" }}>
          Used for auto-routing and as the pre-selected broker in the execution queue when no broker has been manually chosen.
        </p>
        <div className="space-y-3">
          {Object.entries(defaultBrokers).map(([exchange, broker]) => (
            <div key={exchange} className="flex items-center gap-3">
              <span className="text-xs font-mono w-28 font-medium" style={{ color: "var(--altura-text-primary)" }}>{exchange}</span>
              <select value={broker}
                onChange={(e) => setDefaultBrokers((prev) => ({ ...prev, [exchange]: e.target.value }))}
                className="flex-1 rounded-md border px-3 py-1.5 text-xs"
                style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-secondary)" }}>
                {BROKER_NAMES.map((b) => <option key={b}>{b}</option>)}
              </select>
            </div>
          ))}
        </div>
      </div>

      <button onClick={save}
        className="flex items-center gap-2 rounded-md px-5 py-2 text-sm font-medium transition-colors"
        style={{ backgroundColor: saved ? "rgba(34,197,94,0.15)" : "var(--altura-gold)", color: saved ? "var(--status-positive)" : "var(--altura-navy)" }}>
        {saved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
        {saved ? "Saved" : "Save Changes"}
      </button>
    </div>
  );
}

// ─── Tab 3: Brokers ───────────────────────────────────────────────────────────

const ALL_MARKETS = ["NZX", "ASX", "NYSE", "NASDAQ", "LSE", "TSE", "HKEX", "SGX", "Fixed Income"];

function MarketsSelect({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const toggle = (m: string) =>
    onChange(value.includes(m) ? value.filter((x) => x !== m) : [...value, m]);
  return (
    <div className="flex flex-wrap gap-1.5">
      {ALL_MARKETS.map((m) => {
        const active = value.includes(m);
        return (
          <button key={m} type="button" onClick={() => toggle(m)}
            className="rounded-full px-2.5 py-0.5 text-xs font-mono font-medium transition-colors"
            style={{
              backgroundColor: active ? "rgba(59,130,246,0.18)" : "rgba(255,255,255,0.05)",
              color: active ? "var(--status-info)" : "var(--altura-text-muted)",
              border: `1px solid ${active ? "rgba(59,130,246,0.35)" : "var(--altura-border)"}`,
            }}>
            {m}
          </button>
        );
      })}
    </div>
  );
}

function BrokersTab() {
  const [brokers, setBrokers] = useState<BrokerConfig[]>(BROKERS);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBuf, setEditBuf] = useState<Partial<BrokerConfig>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const startEdit = (b: BrokerConfig) => {
    setEditingId(b.id);
    setEditBuf({ ...b });
    setExpandedId(b.id);
  };

  const saveEdit = (id: string) => {
    setBrokers((prev) => prev.map((b) => b.id === id ? { ...b, ...editBuf } as BrokerConfig : b));
    setEditingId(null);
    setEditBuf({});
    setSaved(id);
    setTimeout(() => setSaved(null), 1500);
  };

  const cancelEdit = () => { setEditingId(null); setEditBuf({}); };

  const CONN_STYLE: Record<string, { color: string; bg: string }> = {
    "FIX 4.4":         { color: "var(--status-positive)", bg: "rgba(34,197,94,0.1)" },
    "FIX 4.4 / API":   { color: "var(--status-positive)", bg: "rgba(34,197,94,0.1)" },
    "Bloomberg EMSX":  { color: "var(--status-info)",     bg: "rgba(59,130,246,0.1)" },
    "Manual":          { color: "var(--altura-text-muted)", bg: "rgba(255,255,255,0.06)" },
    "Manual / Phone":  { color: "var(--altura-text-muted)", bg: "rgba(255,255,255,0.06)" },
  };

  const STATUS_STYLE: Record<string, { color: string }> = {
    active:  { color: "var(--status-positive)" },
    testing: { color: "var(--status-warning)" },
    inactive:{ color: "var(--status-negative)" },
  };

  return (
    <div className="space-y-4">
      <div className="altura-card overflow-hidden">
        <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: "var(--altura-border)" }}>
          <div>
            <h3 className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>Broker Connections</h3>
            <p className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>
              Manage broker configurations, connectivity type, and contact details
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs" style={{ color: "var(--altura-text-muted)" }}>
            <span className="inline-block w-2 h-2 rounded-full" style={{ backgroundColor: "var(--status-positive)" }} /> Active
            <span className="inline-block w-2 h-2 rounded-full ml-2" style={{ backgroundColor: "var(--status-warning)" }} /> Testing
            <span className="inline-block w-2 h-2 rounded-full ml-2" style={{ backgroundColor: "var(--status-negative)" }} /> Inactive
          </div>
        </div>
        <div className="divide-y" style={{ borderColor: "var(--altura-border)" }}>
          {brokers.map((b) => {
            const isExpanded = expandedId === b.id;
            const isEditing = editingId === b.id;
            const isSaved = saved === b.id;
            const connStyle = CONN_STYLE[b.connectivity] ?? { color: "var(--altura-text-muted)", bg: "rgba(255,255,255,0.04)" };
            const statusStyle = STATUS_STYLE[b.status] ?? STATUS_STYLE.inactive;

            return (
              <div key={b.id} style={{ borderBottomColor: "var(--altura-border)" }}>
                <div className="px-5 py-4 flex items-center gap-4 cursor-pointer hover:bg-white/[0.01] transition-colors"
                  onClick={() => !isEditing && setExpandedId(isExpanded ? null : b.id)}>
                  <div className="flex-1 flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: statusStyle.color }} />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>{b.name}</span>
                        <span className="font-mono text-xs" style={{ color: "var(--altura-text-muted)" }}>{b.code}</span>
                        {isSaved && (
                          <span className="flex items-center gap-1 text-xs" style={{ color: "var(--status-positive)" }}>
                            <Check className="h-3 w-3" /> Saved
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-xs" style={{ color: "var(--altura-text-muted)" }}>
                        <span className="rounded-full px-2 py-0.5" style={{ backgroundColor: connStyle.bg, color: connStyle.color }}>
                          {b.connectivity}
                        </span>
                        <span>{b.markets_served.join(", ")}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                    {isEditing ? (
                      <>
                        <button onClick={() => saveEdit(b.id)}
                          className="flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium"
                          style={{ backgroundColor: "rgba(34,197,94,0.12)", color: "var(--status-positive)", border: "1px solid rgba(34,197,94,0.25)" }}>
                          <Check className="h-3 w-3" /> Save
                        </button>
                        <button onClick={cancelEdit}
                          className="flex items-center gap-1 rounded-md px-2.5 py-1 text-xs"
                          style={{ color: "var(--altura-text-muted)" }}>
                          <X className="h-3 w-3" /> Cancel
                        </button>
                      </>
                    ) : (
                      <button onClick={() => startEdit(b)}
                        className="flex items-center gap-1 rounded-md px-2.5 py-1 text-xs border"
                        style={{ borderColor: "var(--altura-border)", color: "var(--altura-text-muted)" }}>
                        <Pencil className="h-3 w-3" /> Edit
                      </button>
                    )}
                    {!isEditing && (isExpanded
                      ? <ChevronDown className="h-4 w-4" style={{ color: "var(--altura-text-muted)" }} />
                      : <ChevronRight className="h-4 w-4" style={{ color: "var(--altura-text-muted)" }} />)}
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-5 pb-4 pt-0"
                    style={{ backgroundColor: "var(--altura-navy-elevated)" }}>
                    {isEditing ? (
                      <div className="space-y-3 text-xs">
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block mb-1 font-medium" style={{ color: "var(--altura-text-secondary)" }}>Connectivity</label>
                            <select value={editBuf.connectivity ?? b.connectivity}
                              onChange={(e) => setEditBuf((prev) => ({ ...prev, connectivity: e.target.value }))}
                              className="w-full rounded border px-2.5 py-1.5"
                              style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }}>
                              {["FIX 4.4", "FIX 4.4 / API", "Bloomberg EMSX", "Manual", "Manual / Phone"].map((c) => <option key={c}>{c}</option>)}
                            </select>
                          </div>
                          <div>
                            <label className="block mb-1 font-medium" style={{ color: "var(--altura-text-secondary)" }}>Status</label>
                            <select value={editBuf.status ?? b.status}
                              onChange={(e) => setEditBuf((prev) => ({ ...prev, status: e.target.value as BrokerConfig["status"] }))}
                              className="w-full rounded border px-2.5 py-1.5"
                              style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }}>
                              {["active", "testing", "inactive"].map((s) => <option key={s}>{s}</option>)}
                            </select>
                          </div>
                          <div>
                            <label className="block mb-1 font-medium" style={{ color: "var(--altura-text-secondary)" }}>Contact Name</label>
                            <input value={editBuf.contact_name ?? b.contact_name}
                              onChange={(e) => setEditBuf((prev) => ({ ...prev, contact_name: e.target.value }))}
                              className="w-full rounded border px-2.5 py-1.5"
                              style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }} />
                          </div>
                          <div>
                            <label className="block mb-1 font-medium" style={{ color: "var(--altura-text-secondary)" }}>Contact Email</label>
                            <input value={editBuf.contact_email ?? b.contact_email}
                              onChange={(e) => setEditBuf((prev) => ({ ...prev, contact_email: e.target.value }))}
                              className="w-full rounded border px-2.5 py-1.5"
                              style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }} />
                          </div>
                        </div>
                        <div>
                          <label className="block mb-1.5 font-medium" style={{ color: "var(--altura-text-secondary)" }}>Markets Served</label>
                          <MarketsSelect
                            value={editBuf.markets_served ?? b.markets_served}
                            onChange={(v) => setEditBuf((prev) => ({ ...prev, markets_served: v }))}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3 text-xs">
                        <div className="grid grid-cols-3 gap-4">
                          <div>
                            <div className="font-medium mb-0.5" style={{ color: "var(--altura-text-secondary)" }}>Contact</div>
                            <div style={{ color: "var(--altura-text-primary)" }}>{b.contact_name}</div>
                            <div style={{ color: "var(--altura-text-muted)" }}>{b.contact_email}</div>
                          </div>
                          <div>
                            <div className="font-medium mb-0.5" style={{ color: "var(--altura-text-secondary)" }}>Routing Exchanges</div>
                            <div className="flex flex-wrap gap-1">
                              {b.exchanges.map((ex) => (
                                <span key={ex} className="font-mono rounded px-1.5 py-0.5"
                                  style={{ backgroundColor: "rgba(59,130,246,0.1)", color: "var(--status-info)" }}>{ex}</span>
                              ))}
                            </div>
                          </div>
                          <div>
                            <div className="font-medium mb-0.5" style={{ color: "var(--altura-text-secondary)" }}>Status</div>
                            <span className="capitalize" style={{ color: statusStyle.color }}>{b.status}</span>
                            {b.default_for_exchanges && (
                              <div className="mt-1" style={{ color: "var(--altura-text-muted)" }}>
                                Default for: {b.default_for_exchanges.join(", ")}
                              </div>
                            )}
                          </div>
                        </div>
                        <div>
                          <div className="font-medium mb-1" style={{ color: "var(--altura-text-secondary)" }}>Markets Served</div>
                          <div className="flex flex-wrap gap-1">
                            {b.markets_served.map((m) => (
                              <span key={m} className="font-mono rounded-full px-2.5 py-0.5"
                                style={{ backgroundColor: "rgba(59,130,246,0.1)", color: "var(--status-info)", border: "1px solid rgba(59,130,246,0.2)" }}>{m}</span>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Tab 4: Commission Rates ──────────────────────────────────────────────────

function CommissionTab() {
  const [rates, setRates] = useState<CommissionRate[]>(COMMISSION_RATES);
  const [editingMarket, setEditingMarket] = useState<string | null>(null);
  const [editBuf, setEditBuf] = useState<Partial<CommissionRate>>({});
  const [saved, setSaved] = useState<string | null>(null);

  const startEdit = (r: CommissionRate) => {
    setEditingMarket(r.market);
    setEditBuf({ ...r });
  };

  const saveEdit = (market: string) => {
    setRates((prev) => prev.map((r) => r.market === market ? { ...r, ...editBuf } as CommissionRate : r));
    setEditingMarket(null);
    setSaved(market);
    setTimeout(() => setSaved(null), 1500);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border px-4 py-3 text-xs"
        style={{ borderColor: "var(--altura-border)", backgroundColor: "rgba(59,130,246,0.04)", color: "var(--altura-text-muted)" }}>
        Commission rates are applied to the estimated value of each order for pre-trade cost analysis.
        Actual broker invoices may differ. Min NZD applies where the basis-point rate would produce a lower charge.
      </div>

      <div className="altura-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: `1px solid var(--altura-border)` }}>
              {["Market", "Rate (bps)", "Min NZD", "Per-Contract", "Notes", ""].map((h) => (
                <th key={h} className="px-5 py-3 text-left text-xs font-medium uppercase tracking-wider"
                  style={{ color: "var(--altura-text-muted)" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rates.map((r, i) => {
              const isEditing = editingMarket === r.market;
              const isSaved = saved === r.market;
              return (
                <tr key={r.market}
                  style={{ borderBottom: i < rates.length - 1 ? `1px solid var(--altura-border)` : undefined }}>
                  <td className="px-5 py-3">
                    <span className="font-mono text-xs font-medium" style={{ color: "var(--altura-text-primary)" }}>{r.market}</span>
                    {isSaved && <span className="ml-2 text-xs" style={{ color: "var(--status-positive)" }}>✓ Saved</span>}
                  </td>
                  <td className="px-5 py-3">
                    {isEditing ? (
                      <input type="number" value={editBuf.rate_bps ?? 0}
                        onChange={(e) => setEditBuf((p) => ({ ...p, rate_bps: Number(e.target.value) }))}
                        className="rounded border px-2 py-1 text-xs w-20"
                        style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }} />
                    ) : (
                      <span className="text-xs" style={{ color: r.rate_bps > 0 ? "var(--altura-text-secondary)" : "var(--altura-text-muted)" }}>
                        {r.rate_bps > 0 ? `${r.rate_bps} bps` : "—"}
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3">
                    {isEditing ? (
                      <input type="number" value={editBuf.min_nzd ?? 0}
                        onChange={(e) => setEditBuf((p) => ({ ...p, min_nzd: Number(e.target.value) }))}
                        className="rounded border px-2 py-1 text-xs w-24"
                        style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }} />
                    ) : (
                      <span className="text-xs" style={{ color: "var(--altura-text-secondary)" }}>
                        {r.min_nzd > 0 ? `$${r.min_nzd.toLocaleString()}` : "—"}
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-xs" style={{ color: "var(--altura-text-muted)" }}>
                    {r.per_contract ?? "—"}
                  </td>
                  <td className="px-5 py-3 text-xs" style={{ color: "var(--altura-text-muted)" }}>
                    {isEditing ? (
                      <input value={editBuf.notes ?? ""}
                        onChange={(e) => setEditBuf((p) => ({ ...p, notes: e.target.value }))}
                        className="rounded border px-2 py-1 text-xs w-full"
                        style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }} />
                    ) : r.notes}
                  </td>
                  <td className="px-5 py-3 w-28">
                    {isEditing ? (
                      <div className="flex items-center gap-2">
                        <button onClick={() => saveEdit(r.market)}
                          className="flex items-center gap-1 rounded px-2 py-1 text-xs"
                          style={{ backgroundColor: "rgba(34,197,94,0.12)", color: "var(--status-positive)", border: "1px solid rgba(34,197,94,0.25)" }}>
                          <Check className="h-3 w-3" /> Save
                        </button>
                        <button onClick={() => setEditingMarket(null)}
                          className="text-xs" style={{ color: "var(--altura-text-muted)" }}>
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <button onClick={() => startEdit(r)}
                        className="flex items-center gap-1 rounded px-2 py-1 text-xs border"
                        style={{ borderColor: "var(--altura-border)", color: "var(--altura-text-muted)" }}>
                        <Pencil className="h-3 w-3" /> Edit
                      </button>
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

// ─── Tab 5: PM Trading Limits ─────────────────────────────────────────────────

const FUND_SHORT_MAP: Record<string, string> = {
  "f-nzg": "NZ Growth Fund (NZG)",
  "f-pif": "Pacific Income Fund (PIF)",
  "f-ghf": "Global Hedge Fund (GHF)",
};

const MARKET_OPTIONS = ["NZX", "ASX", "NASDAQ", "NYSE", "LSE", "Fixed Income", "FX", "CBOE"];
const AUTHORITY_ROLE_LABELS: Record<OrgAuthorityConfig["ultimate_authority_role"], string> = {
  portfolio_manager: "Portfolio Manager",
  compliance: "Compliance Officer",
  master: "Master / CIO",
};

function PmLimitsTab() {
  const [limits, setLimits] = useState<PmTradingLimit[]>(PM_TRADING_LIMITS);
  const [authorityConfig, setAuthorityConfig] = useState<OrgAuthorityConfig>(ORG_AUTHORITY_CONFIG);
  const [editingPmId, setEditingPmId] = useState<string | null>(null);
  const [editBuf, setEditBuf] = useState<Partial<PmTradingLimit>>({});
  const [saved, setSaved] = useState<string | null>(null);

  const pmUsers = PM_USERS.filter((u) => u.role === "portfolio_manager");

  const startEdit = (l: PmTradingLimit) => { setEditingPmId(l.pm_id); setEditBuf({ ...l }); };
  const cancelEdit = () => { setEditingPmId(null); setEditBuf({}); };
  const saveEdit = (pmId: string) => {
    setLimits((prev) => prev.map((l) => l.pm_id === pmId ? { ...l, ...editBuf } as PmTradingLimit : l));
    setEditingPmId(null);
    setEditBuf({});
    setSaved(pmId);
    setTimeout(() => setSaved(null), 1500);
  };

  function toggleMarket(market: string) {
    const current = editBuf.allowed_markets ?? [];
    const next = current.includes(market)
      ? current.filter((m) => m !== market)
      : [...current, market];
    setEditBuf((p) => ({ ...p, allowed_markets: next }));
  }

  function toggleFund(fundId: string) {
    const current = editBuf.allowed_fund_ids ?? [];
    const next = current.includes(fundId)
      ? current.filter((f) => f !== fundId)
      : [...current, fundId];
    setEditBuf((p) => ({ ...p, allowed_fund_ids: next }));
  }

  const saveAuthority = () => {
    setSaved("authority");
    setTimeout(() => setSaved(null), 1500);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Info */}
      <div className="rounded-lg border px-4 py-3 text-xs"
        style={{ borderColor: "var(--altura-border)", backgroundColor: "rgba(59,130,246,0.04)", color: "var(--altura-text-muted)" }}>
        <strong style={{ color: "var(--altura-text-secondary)" }}>PM Trading Limits</strong> control which funds, markets, and order sizes each
        Portfolio Manager is permitted to trade. Limits are checked at order creation and at the compliance gate.
        Orders outside these limits are flagged for manual review. The "Ultimate Authority" role can approve anything.
      </div>

      {/* Per-PM limits */}
      <div className="altura-card overflow-hidden">
        <div className="px-5 py-4 border-b" style={{ borderColor: "var(--altura-border)" }}>
          <h3 className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>Per-PM Permissions</h3>
          <p className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>
            Configure fund access, market permissions, and order size limits for each Portfolio Manager.
          </p>
        </div>

        {pmUsers.length === 0 ? (
          <div className="px-5 py-8 text-sm text-center" style={{ color: "var(--altura-text-muted)" }}>
            No Portfolio Managers found
          </div>
        ) : pmUsers.map((user) => {
          const limit = limits.find((l) => l.pm_id === user.id);
          const isEditing = editingPmId === user.id;
          const isSaved = saved === user.id;
          const hasLimit = !!limit;

          return (
            <div key={user.id} className="border-b last:border-b-0" style={{ borderColor: "var(--altura-border)" }}>
              <div className="px-5 py-4">
                {/* Header row */}
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>{user.name}</span>
                      {isSaved && <span className="text-xs flex items-center gap-1" style={{ color: "var(--status-positive)" }}><Check className="h-3 w-3" /> Saved</span>}
                    </div>
                    <div className="text-xs mt-0.5" style={{ color: "var(--altura-text-muted)" }}>{user.email}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isEditing ? (
                      <>
                        <button onClick={() => saveEdit(user.id)}
                          className="flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium"
                          style={{ backgroundColor: "rgba(34,197,94,0.12)", color: "var(--status-positive)", border: "1px solid rgba(34,197,94,0.25)" }}>
                          <Check className="h-3 w-3" /> Save
                        </button>
                        <button onClick={cancelEdit}
                          className="flex items-center gap-1 rounded px-2.5 py-1 text-xs"
                          style={{ color: "var(--altura-text-muted)" }}>
                          <X className="h-3 w-3" /> Cancel
                        </button>
                      </>
                    ) : (
                      <button onClick={() => startEdit(limit ?? { pm_id: user.id, pm_name: user.name, allowed_fund_ids: [], allowed_markets: [], max_single_order_nzd: 1_000_000, max_daily_nzd: 5_000_000 })}
                        className="flex items-center gap-1 rounded px-2.5 py-1 text-xs border"
                        style={{ borderColor: "var(--altura-border)", color: "var(--altura-text-muted)" }}>
                        <Pencil className="h-3 w-3" /> {hasLimit ? "Edit" : "Set Limits"}
                      </button>
                    )}
                  </div>
                </div>

                {isEditing ? (
                  <div className="space-y-4 pt-2">
                    {/* Allowed funds */}
                    <div>
                      <label className="block text-xs font-medium mb-2" style={{ color: "var(--altura-text-secondary)" }}>Allowed Funds</label>
                      <div className="flex flex-wrap gap-2">
                        {Object.entries(FUND_SHORT_MAP).map(([id, name]) => {
                          const allowed = (editBuf.allowed_fund_ids ?? []).includes(id);
                          return (
                            <button key={id} onClick={() => toggleFund(id)}
                              className="rounded-full px-3 py-1 text-xs font-medium transition-colors"
                              style={{
                                backgroundColor: allowed ? "rgba(197,165,114,0.15)" : "rgba(255,255,255,0.04)",
                                color: allowed ? "var(--altura-gold)" : "var(--altura-text-muted)",
                                border: `1px solid ${allowed ? "var(--altura-gold-muted)" : "var(--altura-border)"}`,
                              }}>
                              {name}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Allowed markets */}
                    <div>
                      <label className="block text-xs font-medium mb-2" style={{ color: "var(--altura-text-secondary)" }}>Allowed Markets</label>
                      <div className="flex flex-wrap gap-2">
                        {MARKET_OPTIONS.map((market) => {
                          const allowed = (editBuf.allowed_markets ?? []).includes(market);
                          return (
                            <button key={market} onClick={() => toggleMarket(market)}
                              className="rounded-full px-3 py-1 text-xs font-medium transition-colors"
                              style={{
                                backgroundColor: allowed ? "rgba(59,130,246,0.12)" : "rgba(255,255,255,0.04)",
                                color: allowed ? "var(--status-info)" : "var(--altura-text-muted)",
                                border: `1px solid ${allowed ? "rgba(59,130,246,0.25)" : "var(--altura-border)"}`,
                              }}>
                              {market}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Dollar limits */}
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--altura-text-secondary)" }}>
                          Max Single Order (NZD)
                        </label>
                        <div className="flex items-center gap-2">
                          <span className="text-sm" style={{ color: "var(--altura-text-muted)" }}>$</span>
                          <input type="number" value={editBuf.max_single_order_nzd ?? 0}
                            onChange={(e) => setEditBuf((p) => ({ ...p, max_single_order_nzd: Number(e.target.value) }))}
                            className="rounded-md border px-3 py-2 text-sm w-full"
                            style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }} />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--altura-text-secondary)" }}>
                          Max Daily Total (NZD)
                        </label>
                        <div className="flex items-center gap-2">
                          <span className="text-sm" style={{ color: "var(--altura-text-muted)" }}>$</span>
                          <input type="number" value={editBuf.max_daily_nzd ?? 0}
                            onChange={(e) => setEditBuf((p) => ({ ...p, max_daily_nzd: Number(e.target.value) }))}
                            className="rounded-md border px-3 py-2 text-sm w-full"
                            style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }} />
                        </div>
                      </div>
                    </div>
                  </div>
                ) : hasLimit ? (
                  <div className="grid grid-cols-3 gap-4 text-xs">
                    <div>
                      <div className="font-medium mb-1" style={{ color: "var(--altura-text-muted)" }}>Funds</div>
                      <div className="flex flex-wrap gap-1">
                        {limit!.allowed_fund_ids.map((id) => (
                          <span key={id} className="rounded-full px-2 py-0.5 font-medium"
                            style={{ backgroundColor: "rgba(197,165,114,0.12)", color: "var(--altura-gold)" }}>
                            {id.replace("f-", "").toUpperCase()}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="font-medium mb-1" style={{ color: "var(--altura-text-muted)" }}>Markets</div>
                      <div className="flex flex-wrap gap-1">
                        {limit!.allowed_markets.map((m) => (
                          <span key={m} className="rounded-full px-2 py-0.5"
                            style={{ backgroundColor: "rgba(59,130,246,0.1)", color: "var(--status-info)" }}>
                            {m}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="font-medium mb-1" style={{ color: "var(--altura-text-muted)" }}>Order Limits</div>
                      <div className="space-y-0.5">
                        <div style={{ color: "var(--altura-text-secondary)" }}>
                          Single: <span className="font-medium">${(limit!.max_single_order_nzd / 1_000_000).toFixed(1)}M NZD</span>
                        </div>
                        <div style={{ color: "var(--altura-text-secondary)" }}>
                          Daily: <span className="font-medium">${(limit!.max_daily_nzd / 1_000_000).toFixed(0)}M NZD</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs" style={{ color: "var(--altura-text-muted)" }}>
                    No trading limits configured — PM has unrestricted access. Click "Set Limits" to configure.
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Ultimate authority configuration */}
      <div className="altura-card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4" style={{ color: "var(--altura-gold)" }} />
          <h3 className="text-sm font-semibold" style={{ color: "var(--altura-text-primary)" }}>Ultimate Authority</h3>
        </div>
        <p className="text-xs" style={{ color: "var(--altura-text-muted)" }}>
          The "Ultimate Authority" role can approve any order regardless of trading limits. Configurable per client.
          The "Super User" is assigned by the Superadmin and has authority over all aspects of the platform.
        </p>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--altura-text-secondary)" }}>
              Ultimate Authority Role
            </label>
            <select
              value={authorityConfig.ultimate_authority_role}
              onChange={(e) => setAuthorityConfig((p) => ({ ...p, ultimate_authority_role: e.target.value as OrgAuthorityConfig["ultimate_authority_role"] }))}
              className="w-full rounded-md border px-3 py-2 text-sm"
              style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }}>
              {(Object.entries(AUTHORITY_ROLE_LABELS) as [OrgAuthorityConfig["ultimate_authority_role"], string][]).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--altura-text-secondary)" }}>
              Named Authority (optional)
            </label>
            <input
              value={authorityConfig.ultimate_authority_name ?? ""}
              onChange={(e) => setAuthorityConfig((p) => ({ ...p, ultimate_authority_name: e.target.value }))}
              placeholder="e.g. Sarah Chen"
              className="w-full rounded-md border px-3 py-2 text-sm"
              style={{ backgroundColor: "var(--altura-navy-surface)", borderColor: "var(--altura-border)", color: "var(--altura-text-primary)" }} />
          </div>
        </div>

        <div className="rounded-lg border px-4 py-3 text-xs"
          style={{ borderColor: "rgba(197,165,114,0.2)", backgroundColor: "rgba(197,165,114,0.05)" }}>
          <div className="font-medium mb-1" style={{ color: "var(--altura-gold)" }}>Super User (Assigned by Superadmin)</div>
          <div style={{ color: "var(--altura-text-secondary)" }}>
            {authorityConfig.super_user_name} — has authority over all platform aspects for this organisation.
            Contact your Superadmin to change this.
          </div>
        </div>

        <button onClick={saveAuthority}
          className="flex items-center gap-2 rounded-md px-5 py-2 text-sm font-medium transition-colors"
          style={{
            backgroundColor: saved === "authority" ? "rgba(34,197,94,0.15)" : "var(--altura-gold)",
            color: saved === "authority" ? "var(--status-positive)" : "var(--altura-navy)",
          }}>
          {saved === "authority" ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
          {saved === "authority" ? "Saved" : "Save Authority Settings"}
        </button>
      </div>
    </div>
  );
}

// ─── Page ──────────────────────────────────────────────────────────────────────

const SETTINGS_TABS = [
  { id: "general",    label: "General" },
  { id: "oms",        label: "OMS Settings" },
  { id: "brokers",    label: "Brokers" },
  { id: "commission", label: "Commission Rates" },
  { id: "pm_limits",  label: "PM Trading Limits" },
];

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState("general");

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight" style={{ color: "var(--altura-text-primary)" }}>Settings</h1>
        <p className="text-sm mt-1" style={{ color: "var(--altura-text-secondary)" }}>
          Platform configuration, broker connections, and OMS preferences
        </p>
      </div>

      <Tabs tabs={SETTINGS_TABS} activeTab={activeTab} onChange={setActiveTab} />

      <div>
        {activeTab === "general"    && <GeneralTab />}
        {activeTab === "oms"        && <OmsSettingsTab />}
        {activeTab === "brokers"    && <BrokersTab />}
        {activeTab === "commission" && <CommissionTab />}
        {activeTab === "pm_limits"  && <PmLimitsTab />}
      </div>
    </div>
  );
}
