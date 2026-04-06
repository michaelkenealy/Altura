// =============================================================================
// Altura OMS — Settlement & Reconciliation Types
// Settlement processing queue, audit trail, and daily reconciliation system.
// =============================================================================

import type { OmsOrderSide } from "./orders";

// ─── Settlement Processing ────────────────────────────────────────────────────

/**
 * Lifecycle of a settlement item after a PM accepts fills on the Live Orders view.
 *
 *   pending_settlement
 *     └─► instructed   (Ops sends instruction to custodian)
 *           └─► matched    (custodian confirms match)
 *                 └─► settled  (settlement complete)
 *
 *   Any state ──► failed  (with reason)
 */
export type SettlementProcessingStatus =
  | "pending_settlement"  // Fill accepted by PM, awaiting ops instruction
  | "instructed"          // Ops sent settlement instruction to custodian
  | "matched"             // Custodian confirmed match
  | "settled"             // Settlement complete
  | "failed";             // Settlement failed — see failed_reason

/**
 * Settlement type determines the T+N cycle.
 *   equity    → T+2
 *   fx        → T+1
 *   cash      → T+0
 *   bond      → T+2 (NZ govt), T+3 (offshore)
 */
export type SettlementCycle = "equity" | "fx" | "cash" | "bond";

/** A single item in the settlement processing queue. Created when a PM accepts fills. */
export interface SettlementItem {
  id: string;
  order_id: string;
  fund_id: string;
  fund_name: string;
  fund_ticker: string;
  security_ticker: string;
  security_name: string;
  side: OmsOrderSide;
  quantity: number;
  fill_price: number;
  currency: string;
  fx_rate_to_nzd: number;
  value_nzd: number;
  trade_date: string;
  settlement_date: string;
  settlement_cycle: SettlementCycle;
  broker: string;
  custodian: string;
  status: SettlementProcessingStatus;
  failed_reason?: string;

  // Audit trail — populated as ops progresses the item
  instructed_by?: string;
  instructed_at?: string;
  matched_by?: string;
  matched_at?: string;
  settled_by?: string;
  settled_at?: string;

  created_at: string;
  updated_at: string;
}

/** Audit log entry for any action taken on a settlement item. */
export interface SettlementAuditEntry {
  id: string;
  settlement_id: string;
  action: "created" | "instructed" | "matched" | "settled" | "failed" | "note_added";
  from_status?: SettlementProcessingStatus;
  to_status?: SettlementProcessingStatus;
  performed_by: string;
  performed_by_id: string;
  performed_at: string;
  notes?: string;
}

// ─── Net Cash by Settlement Date ─────────────────────────────────────────────

/** Aggregated cash impact of pending settlements on a given date. */
export interface CashSettlementSummary {
  settlement_date: string;
  fund_id: string;
  fund_ticker: string;
  inflows_nzd: number;    // Sells settling — cash coming in
  outflows_nzd: number;   // Buys settling — cash going out
  net_nzd: number;        // inflows - outflows
  item_count: number;
}

// ─── Reconciliation ───────────────────────────────────────────────────────────

/**
 * Type of reconciliation:
 *   position  — Altura internal positions vs custodian holdings
 *   trade     — Altura trade records vs broker confirmations
 *   cash      — Expected cash balance vs actual custodian cash
 */
export type ReconType = "position" | "trade" | "cash";

/** Whether the internal and external records agree. */
export type MatchStatus = "matched" | "break" | "unmatched";

/** Category of discrepancy when match_status is 'break' or 'unmatched'. */
export type BreakType =
  | "qty_mismatch"        // Quantity/units differ
  | "price_mismatch"      // Price differs (trade recon)
  | "value_mismatch"      // Cash amount differs
  | "missing_internal"    // Present at custodian/broker, missing internally
  | "missing_external";   // Present internally, missing at custodian/broker

/** Workflow status of a reconciliation break. */
export type BreakStatus = "open" | "investigating" | "resolved" | "escalated";

/**
 * A single line in the daily reconciliation run.
 * Mostly matched — a handful will be breaks requiring investigation.
 */
export interface ReconciliationItem {
  id: string;
  fund_id: string;
  fund_name: string;
  fund_ticker: string;
  recon_date: string;
  recon_type: ReconType;

  // Security (null for cash recon)
  security_ticker?: string;
  security_name?: string;

  // Quantity reconciliation (position and trade recon)
  internal_qty?: number;
  external_qty?: number;
  qty_difference?: number;   // internal_qty - external_qty

  // Value reconciliation (all types)
  internal_value?: number;   // NZD
  external_value?: number;   // NZD
  value_difference?: number; // internal_value - external_value

  // Match state
  match_status: MatchStatus;
  break_type?: BreakType;
  break_status?: BreakStatus;

  // Investigation workflow
  assigned_to?: string;
  assigned_to_id?: string;
  notes?: string;
  resolved_by?: string;
  resolved_by_id?: string;
  resolved_at?: string;

  created_at: string;
  updated_at: string;
}

// ─── NAV Calculation ──────────────────────────────────────────────────────────

/** Component breakdown of a fund's NAV calculation. */
export interface NavComponent {
  label: string;
  value_nzd: number;
  description?: string;
}

export interface FundNavCalculation {
  fund_id: string;
  fund_name: string;
  fund_ticker: string;
  nav_date: string;
  previous_nav: number;
  current_nav: number;
  nav_change: number;
  nav_change_pct: number;
  units_on_issue: number;
  nav_per_unit: number;
  previous_nav_per_unit: number;
  components: NavComponent[];
  calculated_by: string;
  calculated_at: string;
  status: "draft" | "reviewed" | "published";
}
