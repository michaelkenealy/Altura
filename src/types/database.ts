// =============================================================================
// Altura — Supabase Database Schema
//
// Documents intended table schemas as TypeScript types with inline comments
// describing RLS policy intentions and row-level security logic.
//
// Each type corresponds to a Supabase table. Supabase-generated types in
// database.types.ts will be derived from this once the schema is applied.
// =============================================================================

// ─── Core ─────────────────────────────────────────────────────────────────────

/**
 * TABLE: organizations
 * One row per Altura client (fund manager).
 *
 * RLS: All authenticated users can read their own org.
 *      Only super_admin can write.
 */
export interface DbOrganization {
  id: string;                // UUID
  name: string;
  slug: string;              // URL-safe name, unique
  plan: "starter" | "professional" | "enterprise";
  settings: Record<string, unknown>; // JSONB — org-level config
  created_at: string;
  updated_at: string;
}

/**
 * TABLE: users
 * Mirrors auth.users with additional profile data.
 *
 * RLS:
 *   SELECT — users can read their own row + admins can read all in their org
 *   INSERT — handled by auth trigger (auto-create on signup)
 *   UPDATE — users can update their own profile; admin/super_admin can update any
 *   DELETE — super_admin only
 */
export interface DbUser {
  id: string;                // UUID — matches auth.users.id
  organization_id: string;
  email: string;
  full_name: string;
  role: "super_admin" | "admin" | "portfolio_manager" | "analyst" | "trader" | "compliance_officer" | "operations" | "viewer";
  fund_access: string[];     // Array of fund IDs this user can access
  is_active: boolean;
  avatar_url?: string;
  phone?: string;
  department?: string;
  title?: string;
  last_login?: string;
  created_at: string;
  updated_at: string;
}

// ─── Funds & Holdings ─────────────────────────────────────────────────────────

/**
 * TABLE: funds
 *
 * RLS:
 *   SELECT — authenticated users who have this fund in their fund_access array
 *   INSERT/UPDATE — portfolio_manager, admin, super_admin
 *   DELETE — super_admin only
 */
export interface DbFund {
  id: string;
  organization_id: string;
  name: string;
  code: string;              // Short ticker-like code (e.g. "NZG")
  strategy: string;
  description?: string;
  inception_date: string;
  currency: string;          // Base currency (usually "NZD")
  aum: number;               // Assets under management (in base currency)
  nav: number;               // Net asset value per unit
  nav_date: string;
  status: "active" | "inactive" | "closed" | "soft_closed";
  manager_id: string;        // FK → users.id
  benchmark?: string;        // e.g. "NZX50"
  settings: Record<string, unknown>; // JSONB — fund-level config (drift thresholds, etc.)
  created_at: string;
  updated_at: string;
}

/**
 * TABLE: securities
 * Master reference data for all tradeable instruments.
 *
 * RLS: All authenticated users can read. Only admins/ops can write.
 */
export interface DbSecurity {
  id: string;
  ticker: string;
  name: string;
  asset_type: "equity" | "fixed_income" | "derivative" | "fx" | "cash";
  exchange: string;
  currency: string;
  isin?: string;
  sedol?: string;
  cusip?: string;
  country_of_risk?: string;
  sector?: string;
  industry?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/**
 * TABLE: holdings
 * Current positions per fund per security.
 *
 * RLS: Same as funds — users with fund access can read. Ops can write.
 *
 * Updated by:
 *   - Fill processing Edge Function (after trade confirmation)
 *   - Corporate action Edge Function (splits, mergers, etc.)
 *   - Manual reconciliation import
 */
export interface DbHolding {
  id: string;
  fund_id: string;           // FK → funds.id
  security_id: string;       // FK → securities.id
  quantity: number;
  avg_cost_local: number;    // Average cost in security's native currency
  avg_cost_nzd: number;
  last_price: number;        // Most recent price in local currency
  market_value_local: number;
  market_value_nzd: number;
  weight_pct: number;        // % of fund AUM
  fx_rate: number;           // Local to NZD conversion rate
  pnl_local: number;
  pnl_pct: number;
  as_of_date: string;
  created_at: string;
  updated_at: string;
}

/**
 * TABLE: price_history
 * Daily closing prices per security.
 *
 * RLS: All authenticated users can read. Only system/ops can write.
 *
 * Populated by:
 *   - Daily data vendor import (NZX, Bloomberg, FactSet, IRESS)
 *   - Manual price override with audit record
 */
export interface DbPriceHistory {
  id: string;
  security_id: string;
  price_date: string;
  open?: number;
  high?: number;
  low?: number;
  close: number;
  volume?: number;
  currency: string;
  source: string;            // "nzx" | "bloomberg" | "factset" | "iress" | "manual"
  is_adjusted: boolean;      // True if back-adjusted for corporate actions
  created_at: string;
}

// ─── Orders ───────────────────────────────────────────────────────────────────

/**
 * TABLE: orders
 * Full OMS order lifecycle.
 *
 * RLS:
 *   SELECT — users with fund access can read; compliance can read all
 *   INSERT — portfolio_manager, trader, admin (creates in "draft" state)
 *   UPDATE — complex state-machine rules:
 *     - PM can update draft orders
 *     - Compliance can set approved/rejected on pending_compliance orders
 *     - Ops can update settlement fields on filled orders
 *     - Status transitions validated by Edge Function (not RLS)
 *   DELETE — draft orders only, by creator
 */
export interface DbOrder {
  id: string;
  fund_id: string;
  security_id: string;
  order_type: "equity" | "fixed_income" | "fx_spot" | "fx_forward" | "derivative";
  side: "buy" | "sell";
  quantity: number;
  price_type: "market" | "limit" | "stop" | "stop_limit";
  limit_price?: number;
  stop_price?: number;
  currency: string;
  fx_rate_to_nzd: number;
  estimated_value_nzd: number;
  status: "draft" | "pending_compliance" | "approved" | "rejected" | "sent_to_broker" | "partially_filled" | "filled" | "settled" | "cancelled";
  broker: string;
  broker_order_id?: string;
  filled_quantity: number;
  avg_fill_price?: number;
  total_commission: number;
  trade_date?: string;
  settlement_date?: string;
  source: "manual" | "rebalancing" | "corporate_action";
  created_by: string;
  submitted_at?: string;
  compliance_reviewed_at?: string;
  sent_to_broker_at?: string;
  filled_at?: string;
  settled_at?: string;
  cancelled_at?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

/**
 * TABLE: order_fills
 * Individual fill records for partial and full order fills.
 *
 * RLS: Same read access as orders. Written by fill processing Edge Function.
 */
export interface DbOrderFill {
  id: string;
  order_id: string;          // FK → orders.id
  fill_quantity: number;
  fill_price: number;
  fill_time: string;
  broker_execution_id?: string;
  commission: number;
  currency: string;
  notes?: string;
  created_at: string;
}

/**
 * TABLE: fx_orders
 * FX spot and forward orders, linked to the main compliance gate.
 *
 * RLS: Same access pattern as orders.
 */
export interface DbFxOrder {
  id: string;
  fund_id: string;
  fx_order_type: "spot" | "forward";
  base_currency: string;
  quote_currency: string;
  currency_pair: string;
  rate: number;
  buy_amount: number;
  sell_amount: number;
  broker: "Westpac" | "CBA" | "ANZ" | "BNZ";
  broker_deal_id?: string;
  status: string;            // Same state machine as orders
  value_date?: string;
  linked_equity_order_id?: string;
  tenor?: string;
  maturity_date?: string;
  notional_nzd?: number;
  hedge_ratio?: number;
  underlying_exposure_id?: string;
  created_by: string;
  settled_at?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

// ─── Compliance ───────────────────────────────────────────────────────────────

/**
 * TABLE: compliance_engine_rules
 * Order-level approval rules (auto_approve / require_approval / reject).
 * Distinct from portfolio-level compliance_rules (concentration limits, etc.).
 *
 * RLS:
 *   SELECT — all authenticated users (PMs need to understand why orders are flagged)
 *   INSERT/UPDATE/DELETE — compliance_officer, admin, super_admin only
 */
export interface DbComplianceEngineRule {
  id: string;
  rule_id: string;           // Human-readable ID (e.g. "CR-E001")
  name: string;
  description: string;
  condition_group: Record<string, unknown>; // JSONB — ComplianceConditionGroup
  action: "auto_approve" | "require_approval" | "reject";
  priority: number;
  enabled: boolean;
  applies_to_funds: string[] | "all"; // JSONB
  created_by: string;
  created_at: string;
  updated_at: string;
}

/**
 * TABLE: compliance_results
 * Result of running the compliance engine against an order.
 *
 * RLS:
 *   SELECT — same access as the linked order
 *   INSERT — written by compliance evaluation Edge Function
 *   UPDATE — reviewer fields writable by compliance_officer only
 */
export interface DbComplianceResult {
  id: string;
  order_id: string;          // FK → orders.id (or fx_orders.id)
  order_table: "orders" | "fx_orders";
  decision: "auto_approved" | "pending_review" | "rejected";
  evaluated_at: string;
  rules_triggered: Record<string, unknown>[]; // JSONB — ComplianceRuleTrigger[]
  reviewer_id?: string;
  reviewer_name?: string;
  reviewed_at?: string;
  reviewer_decision?: "approved" | "rejected";
  reviewer_notes?: string;
  created_at: string;
  updated_at: string;
}

/**
 * TABLE: compliance_audit_log
 * Immutable record of every compliance action and decision.
 *
 * RLS:
 *   SELECT — compliance_officer, admin, super_admin
 *   INSERT — append-only; written by Edge Functions and server actions
 *   UPDATE/DELETE — denied for all roles (immutable audit trail)
 */
export interface DbComplianceAuditLog {
  id: string;
  timestamp: string;
  user_id: string;
  user_name: string;
  user_role: string;
  action: string;            // See AuditAction type
  entity_type: string;       // "order" | "compliance_rule" | "compliance_result" | ...
  entity_id: string;
  details: string;
  old_value?: Record<string, unknown>; // JSONB
  new_value?: Record<string, unknown>; // JSONB
  ip_address?: string;
  created_at: string;
}

/**
 * TABLE: portfolio_compliance_rules
 * Portfolio-level rules (concentration, asset class limits, liquidity).
 * These run daily and are separate from order-level rules.
 *
 * RLS: compliance_officer, admin, super_admin can write. All can read.
 */
export interface DbPortfolioComplianceRule {
  id: string;
  organization_id: string;
  name: string;
  description: string;
  rule_type: "concentration" | "asset_class" | "liquidity" | "custom";
  fund_id: string | "all";
  severity: "high" | "medium" | "low";
  threshold_expression: string; // Human-readable threshold
  check_query?: string;          // SQL or logic expression for automated checking
  enabled: boolean;
  created_at: string;
  updated_at: string;
}

// ─── Corporate Actions & Dividends ───────────────────────────────────────────

/**
 * TABLE: corporate_actions
 *
 * RLS:
 *   SELECT — all authenticated users
 *   INSERT/UPDATE — operations, compliance_officer, admin
 */
export interface DbCorporateAction {
  id: string;
  security_id: string;
  action_type: string;
  is_mandatory: boolean;
  announcement_date: string;
  ex_date?: string;
  record_date?: string;
  effective_date: string;
  election_deadline?: string;
  status: string;
  source: string;
  details: Record<string, unknown>; // JSONB — action-type-specific fields
  created_at: string;
  updated_at: string;
}

/**
 * TABLE: corporate_action_elections
 *
 * RLS:
 *   SELECT — users with fund access
 *   INSERT/UPDATE — portfolio_manager, admin (with compliance approval hook)
 */
export interface DbCorporateActionElection {
  id: string;
  corporate_action_id: string;
  fund_id: string;
  election: "take_up" | "lapse" | "sell" | "partial";
  quantity_elected?: number;
  elected_by: string;
  elected_at: string;
  compliance_approved: boolean;
  compliance_approved_by?: string;
  compliance_approved_at?: string;
  notes?: string;
  created_at: string;
}

/**
 * TABLE: dividends
 *
 * RLS: All authenticated users can read. Ops/admin can write.
 */
export interface DbDividend {
  id: string;
  security_id: string;
  dividend_type: string;
  announcement_date?: string;
  ex_date: string;
  record_date: string;
  pay_date: string;
  amount_per_share: number;
  currency: string;
  franking_pct?: number;
  franking_credit_per_share?: number;
  imputation_credit_per_share?: number;
  nz_withholding_tax_pct?: number;
  au_withholding_tax_pct?: number;
  status: string;
  source: string;
  created_at: string;
  updated_at: string;
}

/**
 * TABLE: dividend_receipts
 * Per-fund dividend income records.
 *
 * RLS: Users with fund access can read. Written by dividend processing Edge Function.
 */
export interface DbDividendReceipt {
  id: string;
  dividend_id: string;
  fund_id: string;
  quantity_on_record_date: number;
  gross_amount_local: number;
  withholding_tax_local: number;
  net_amount_local: number;
  fx_rate: number;
  net_amount_nzd: number;
  franking_credit_nzd?: number;
  currency: string;
  status: "projected" | "confirmed" | "received" | "reinvested";
  received_date?: string;
  cash_movement_id?: string;
  created_at: string;
}

/**
 * TABLE: cash_flows
 * All cash movements: investments, redemptions, dividends, fees, settlements.
 *
 * RLS: Users with fund access can read. Ops/admin can write.
 */
export interface DbCashFlow {
  id: string;
  fund_id: string;
  flow_date: string;
  flow_type: "investment" | "redemption" | "dividend" | "interest" | "fee" | "settlement" | "fx" | "other";
  amount: number;             // Signed — positive = inflow, negative = outflow
  currency: string;
  nzd_amount: number;
  fx_rate: number;
  counterparty?: string;
  status: "pending" | "processed" | "failed";
  reference_type?: string;    // "order" | "dividend" | "corporate_action" | ...
  reference_id?: string;      // FK to the source record
  notes?: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

/**
 * TABLE: price_adjustments
 * Back-adjustment factors for price series after corporate actions.
 *
 * RLS: All authenticated users can read. Ops/admin can write.
 */
export interface DbPriceAdjustment {
  id: string;
  security_id: string;
  corporate_action_id?: string;
  dividend_id?: string;
  adjustment_date: string;
  adjustment_type: "stock_split" | "consolidation" | "rights_issue" | "dividend" | "spin_off" | "other";
  price_factor: number;
  quantity_factor: number;
  notes?: string;
  created_at: string;
}

// =============================================================================
// EDGE FUNCTION INTENTIONS
// =============================================================================
//
// POST /functions/v1/orders-submit
//   Input:  { order: Omit<DbOrder, "id" | "created_at" | "updated_at" | "status"> }
//   Steps:
//     1. Validate order fields (quantity > 0, security exists, fund access)
//     2. Set status = "pending_compliance"
//     3. Call compliance evaluation (inline or via orders-compliance-evaluate)
//     4. Write compliance_result to compliance_results table
//     5. If auto_approved → set status = "approved"; else keep "pending_compliance"
//     6. Insert order row
//     7. Write audit log entry
//     8. Return { order, compliance_result }
//
// POST /functions/v1/orders-compliance-evaluate
//   Input:  { order_id: string }
//   Steps:
//     1. Fetch order and fund AUM
//     2. Fetch all enabled compliance_engine_rules for the fund
//     3. Run evaluateOrderCompliance() logic
//     4. Upsert compliance_results row
//     5. Update order status if auto_approved or rejected
//     6. Write audit log
//     7. Return { decision, rules_triggered }
//
// POST /functions/v1/orders-compliance-review
//   Input:  { order_id: string, decision: "approved" | "rejected", notes?: string }
//   Auth:   Requires compliance_officer / admin role
//   Steps:
//     1. Validate order is in "pending_compliance" state
//     2. Update compliance_results.reviewer_* fields
//     3. Update order.status = decision === "approved" ? "approved" : "rejected"
//     4. Write audit log
//
// POST /functions/v1/orders-fill
//   Input:  { order_id: string, fill: Omit<DbOrderFill, "id" | "order_id" | "created_at"> }
//   Steps:
//     1. Validate order is in "sent_to_broker" or "partially_filled"
//     2. Insert order_fills row
//     3. Recalculate filled_quantity, avg_fill_price, total_commission on order
//     4. Determine new status (partially_filled vs filled)
//     5. Update order row
//     6. If fully filled: set trade_date = today, settlement_date = T+2/T+3 based on asset type
//     7. Write cash_flows entry for the trade value
//     8. Write audit log
//
// CRON: daily-compliance-check (runs 09:00 NZST on weekdays)
//   Evaluates all portfolio_compliance_rules against current holdings
//   Writes results to compliance_checks table
//   Triggers alert notifications for breaches
// =============================================================================
