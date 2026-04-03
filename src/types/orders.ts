// =============================================================================
// Altura OMS — Order Types
// Full order lifecycle with compliance gate, FX orders, and state machine.
// =============================================================================

// ─── Order State Machine ──────────────────────────────────────────────────────

/**
 * Full order lifecycle states.
 *
 *   draft
 *     └─► pending_compliance
 *           ├─► approved  ──► sent_to_broker ──► partially_filled ──► filled ──► settled
 *           └─► rejected
 *
 *   Any state (except settled/rejected) ──► cancelled
 */
export type OmsOrderStatus =
  | "draft"              // PM created, not yet submitted for compliance
  | "pending_compliance" // Submitted, awaiting compliance gate evaluation
  | "approved"           // Compliance approved, ready to send to broker
  | "rejected"           // Compliance rejected — cannot proceed
  | "sent_to_broker"     // Order transmitted to broker
  | "partially_filled"   // Partial fill received
  | "filled"             // Fully filled
  | "settled"            // T+2/T+3 settlement complete
  | "cancelled";         // Cancelled at any stage (except settled/rejected)

export type OmsOrderType =
  | "equity"
  | "fixed_income"
  | "fx_spot"
  | "fx_forward"
  | "derivative";

export type OmsOrderSide = "buy" | "sell";
export type OmsPriceType = "market" | "limit" | "stop" | "stop_limit";
export type OmsOrderSource = "manual" | "rebalancing" | "corporate_action";

/** Valid state transitions (enforced by the compliance/OMS service). */
export const ORDER_STATE_TRANSITIONS: Record<OmsOrderStatus, OmsOrderStatus[]> = {
  draft:              ["pending_compliance", "cancelled"],
  pending_compliance: ["approved", "rejected", "cancelled"],
  approved:           ["sent_to_broker", "cancelled"],
  rejected:           [],
  sent_to_broker:     ["partially_filled", "filled", "cancelled"],
  partially_filled:   ["filled", "cancelled"],
  filled:             ["settled"],
  settled:            [],
  cancelled:          [],
};

// ─── Order Fill ───────────────────────────────────────────────────────────────

export interface OrderFill {
  id: string;
  order_id: string;
  fill_quantity: number;
  fill_price: number;
  fill_time: string;            // ISO timestamp
  broker_execution_id?: string; // Broker's internal execution reference
  commission: number;
  currency: string;
  notes?: string;
}

// ─── Full OMS Order ───────────────────────────────────────────────────────────

export interface OmsOrder {
  id: string;
  fund_id: string;
  security_id: string;
  security_ticker: string;
  security_name: string;
  order_type: OmsOrderType;
  side: OmsOrderSide;
  quantity: number;
  price_type: OmsPriceType;
  limit_price?: number;
  stop_price?: number;
  currency: string;             // Security's native currency
  fx_rate_to_nzd: number;       // FX rate at order creation time
  estimated_value_nzd: number;  // quantity × price × fx_rate
  status: OmsOrderStatus;

  // Broker
  broker: string;
  broker_order_id?: string;

  // Fill tracking
  fills: OrderFill[];
  filled_quantity: number;
  avg_fill_price?: number;
  total_commission: number;

  // Compliance
  compliance_result?: ComplianceResult;

  // Settlement
  trade_date?: string;
  settlement_date?: string;

  // Lifecycle timestamps
  created_by: string;           // PM name (display)
  created_by_id?: string;       // PM user ID
  created_at: string;
  submitted_at?: string;
  compliance_checked_at?: string;  // When the compliance engine ran (auto-eval)
  compliance_reviewed_at?: string; // When a compliance officer manually reviewed
  compliance_decision_by?: string; // "auto-approved: <rule>" or reviewer name
  compliance_decision_by_id?: string;
  approved_at?: string;            // When status moved to "approved"
  sent_to_broker_at?: string;
  routed_by?: string;              // Who assigned broker routing
  routed_by_id?: string;
  routed_at?: string;              // When broker routing was assigned
  first_fill_at?: string;
  filled_at?: string;
  settled_at?: string;
  cancelled_at?: string;

  source: OmsOrderSource;
  notes?: string;

  // Fund of Funds routing — set at order creation based on security's holding type
  holding_type?: HoldingType;
  routing?: OrderRoutingResult;
}

// ─── Compliance Rules Engine ──────────────────────────────────────────────────

/**
 * Fields available for condition evaluation.
 * Each field resolves to a scalar or string at evaluation time.
 */
export type ComplianceConditionField =
  | "order_value_nzd"           // Absolute NZD value of the order
  | "order_value_pct_fum"       // Order value as % of fund FUM
  | "position_weight_post_trade" // Projected weight of security post-trade (%)
  | "asset_class"               // "equity" | "fixed_income" | "fx_spot" | "fx_forward" | "derivative"
  | "order_side"                // "buy" | "sell"
  | "security_currency"         // "NZD" | "AUD" | "USD" | ...
  | "security_exchange"         // "NZX" | "ASX" | "NASDAQ" | ...
  | "broker"                    // Broker name string
  | "order_source"              // "manual" | "rebalancing" | "corporate_action"
  | "rebalancing_drift_reduction"; // % drift reduction this trade achieves (0-100)

export type ComplianceConditionOperator =
  | "less_than"
  | "greater_than"
  | "less_than_or_equal"
  | "greater_than_or_equal"
  | "equals"
  | "not_equals"
  | "in"
  | "not_in";

/** Leaf condition: a single field/operator/value test. */
export interface ComplianceCondition {
  field: ComplianceConditionField;
  operator: ComplianceConditionOperator;
  value: number | string | string[];
}

export type ComplianceLogic = "AND" | "OR";

/** Composable condition group — can contain leaf conditions or nested groups. */
export interface ComplianceConditionGroup {
  logic: ComplianceLogic;
  conditions: (ComplianceCondition | ComplianceConditionGroup)[];
}

export type ComplianceAction =
  | "auto_approve"    // Order clears immediately, no human review needed
  | "require_approval" // Order goes to compliance queue for manual review
  | "reject";          // Order is hard-blocked

/**
 * Order-level compliance rule for the approval engine.
 * Distinct from the portfolio-level ComplianceRule (concentration/asset class/liquidity checks).
 */
export interface ComplianceEngineRule {
  rule_id: string;
  name: string;
  description: string;
  condition_group: ComplianceConditionGroup;
  action: ComplianceAction;
  /**
   * Evaluation priority — lower number = evaluated first.
   * Most restrictive result (reject > require_approval > auto_approve) wins overall.
   */
  priority: number;
  enabled: boolean;
  applies_to_funds: string[] | "all";
  created_by: string;
  created_at: string;
  updated_at: string;
}

// ─── Compliance Evaluation Result ────────────────────────────────────────────

export type ComplianceDecision =
  | "auto_approved"   // No require_approval or reject rules fired
  | "pending_review"  // At least one require_approval rule fired (no reject)
  | "rejected";       // At least one reject rule fired

export interface ComplianceRuleTrigger {
  rule_id: string;
  rule_name: string;
  action: ComplianceAction;
  reason: string; // Human-readable explanation
}

export interface ComplianceResult {
  order_id: string;
  decision: ComplianceDecision;
  evaluated_at: string;
  rules_triggered: ComplianceRuleTrigger[];
  // Populated when a compliance officer manually reviews a pending_review order
  reviewer_id?: string;
  reviewer_name?: string;
  reviewed_at?: string;
  reviewer_decision?: "approved" | "rejected";
  reviewer_notes?: string;
}

// ─── Compliance Evaluation Function ──────────────────────────────────────────

interface OrderEvaluationContext {
  order_value_nzd: number;
  order_value_pct_fum: number;
  position_weight_post_trade: number;
  asset_class: string;
  order_side: string;
  security_currency: string;
  security_exchange: string;
  broker: string;
  order_source: string;
  rebalancing_drift_reduction: number;
}

function isConditionGroup(
  c: ComplianceCondition | ComplianceConditionGroup
): c is ComplianceConditionGroup {
  return "logic" in c;
}

function evaluateLeaf(
  cond: ComplianceCondition,
  ctx: OrderEvaluationContext
): boolean {
  const fieldValue = (ctx as unknown as Record<string, unknown>)[cond.field];
  const v = cond.value;
  switch (cond.operator) {
    case "less_than":             return Number(fieldValue) < Number(v);
    case "greater_than":          return Number(fieldValue) > Number(v);
    case "less_than_or_equal":    return Number(fieldValue) <= Number(v);
    case "greater_than_or_equal": return Number(fieldValue) >= Number(v);
    case "equals":                return String(fieldValue) === String(v);
    case "not_equals":            return String(fieldValue) !== String(v);
    case "in":                    return (v as string[]).includes(String(fieldValue));
    case "not_in":                return !(v as string[]).includes(String(fieldValue));
    default:                      return false;
  }
}

function evaluateGroup(
  group: ComplianceConditionGroup,
  ctx: OrderEvaluationContext
): boolean {
  const results = group.conditions.map((c) =>
    isConditionGroup(c) ? evaluateGroup(c, ctx) : evaluateLeaf(c, ctx)
  );
  return group.logic === "AND" ? results.every(Boolean) : results.some(Boolean);
}

/**
 * Evaluates all enabled compliance engine rules against an order context.
 * Most restrictive action wins: reject > require_approval > auto_approve.
 */
export function evaluateOrderCompliance(
  orderId: string,
  ctx: {
    order_value_nzd: number;
    fund_aum_nzd: number;
    position_weight_post_trade?: number;
    asset_class: string;
    order_side: string;
    security_currency: string;
    security_exchange: string;
    broker: string;
    order_source: string;
    rebalancing_drift_reduction?: number;
  },
  rules: ComplianceEngineRule[]
): ComplianceResult {
  const evalCtx: OrderEvaluationContext = {
    order_value_nzd: ctx.order_value_nzd,
    order_value_pct_fum: (ctx.order_value_nzd / ctx.fund_aum_nzd) * 100,
    position_weight_post_trade: ctx.position_weight_post_trade ?? 0,
    asset_class: ctx.asset_class,
    order_side: ctx.order_side,
    security_currency: ctx.security_currency,
    security_exchange: ctx.security_exchange,
    broker: ctx.broker,
    order_source: ctx.order_source,
    rebalancing_drift_reduction: ctx.rebalancing_drift_reduction ?? 0,
  };

  const triggered: ComplianceRuleTrigger[] = [];

  const sorted = [...rules]
    .filter(
      (r) =>
        r.enabled &&
        (r.applies_to_funds === "all" ||
          r.applies_to_funds.includes(orderId.split("-")[0]))
    )
    .sort((a, b) => a.priority - b.priority);

  for (const rule of sorted) {
    if (evaluateGroup(rule.condition_group, evalCtx)) {
      triggered.push({
        rule_id: rule.rule_id,
        rule_name: rule.name,
        action: rule.action,
        reason: rule.description,
      });
    }
  }

  let decision: ComplianceDecision = "auto_approved";
  for (const t of triggered) {
    if (t.action === "reject") {
      decision = "rejected";
      break;
    }
    if (t.action === "require_approval") {
      decision = "pending_review";
    }
  }

  return {
    order_id: orderId,
    decision,
    evaluated_at: new Date().toISOString(),
    rules_triggered: triggered,
  };
}

// ─── Fund of Funds — Holding Types & Order Routing ────────────────────────────

/**
 * Distinguishes what a fund position represents:
 *   DIRECT_ASSET   — a stock, bond, derivative, or cash holding
 *   INTERNAL_FUND  — a position in another Altura-managed fund (same org)
 *   EXTERNAL_FUND  — a position in a third-party fund (e.g. an ETF, external manager)
 *
 * The holding type determines how orders are routed after the compliance gate.
 */
export type HoldingType = "DIRECT_ASSET" | "INTERNAL_FUND" | "EXTERNAL_FUND";

/**
 * Where the order goes after compliance approval.
 *   broker       — DIRECT_ASSET orders: sent to broker via normal execution channel
 *   operations   — INTERNAL_FUND orders: routed to Operations, who instruct Back Office
 *   back_office  — EXTERNAL_FUND orders: routed directly to Back Office for fund subscription/redemption
 */
export type OrderDestination = "broker" | "operations" | "back_office";

export interface OrderRoutingResult {
  destination: OrderDestination;
  holding_type: HoldingType;
  reason: string;
  /** For internal fund orders: the internal fund ID being traded. */
  target_fund_id?: string;
  /** For external fund orders: the external fund manager / admin contact. */
  external_manager?: string;
}

/**
 * Determines where a compliant order should be routed based on the holding type.
 *
 * Routing logic:
 *   DIRECT_ASSET   → broker         (normal execution via IRESS/Bloomberg EMSX/FIX)
 *   INTERNAL_FUND  → operations     (Operations team raises subscription/redemption with Back Office)
 *   EXTERNAL_FUND  → back_office    (Back Office deals directly with external fund administrator)
 */
export function routeOrder(
  order: Pick<OmsOrder, "id" | "security_id" | "status">,
  holdingType: HoldingType,
  metadata?: { target_fund_id?: string; external_manager?: string }
): OrderRoutingResult {
  if (order.status !== "approved") {
    throw new Error(`Cannot route order ${order.id} — status is "${order.status}", must be "approved"`);
  }

  switch (holdingType) {
    case "DIRECT_ASSET":
      return {
        destination: "broker",
        holding_type: holdingType,
        reason: "Direct asset order — route to broker for market execution",
      };

    case "INTERNAL_FUND":
      return {
        destination: "operations",
        holding_type: holdingType,
        reason: "Internal fund subscription/redemption — Operations must instruct Back Office",
        target_fund_id: metadata?.target_fund_id,
      };

    case "EXTERNAL_FUND":
      return {
        destination: "back_office",
        holding_type: holdingType,
        reason: "External fund subscription/redemption — Back Office contacts fund administrator directly",
        external_manager: metadata?.external_manager,
      };
  }
}

// ─── Investable Universe ───────────────────────────────────────────────────────

/**
 * Universe mode controls how the list is applied:
 *   whitelist   — fund can ONLY invest in securities on this list (controlled/approved universe)
 *   blacklist   — fund can invest in anything EXCEPT securities on this list (exclusion list)
 */
export type UniverseMode = "whitelist" | "blacklist";

/**
 * An investable universe is a named set of securities that defines what a fund
 * is permitted to hold. Universe check runs BEFORE the compliance rules engine.
 * A universe violation immediately rejects the order (no further rule evaluation).
 */
export interface InvestableUniverse {
  id: string;
  name: string;
  description: string;
  mode: UniverseMode;
  /** Security IDs that are whitelisted (if mode=whitelist) or blacklisted (if mode=blacklist). */
  security_ids: string[];
  /** Optional: tickers for display (derived from security_ids at runtime). */
  security_tickers?: string[];
  /** Funds this universe is assigned to. */
  assigned_fund_ids: string[];
  enabled: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

/**
 * Result of checking an order against the investable universe.
 */
export interface UniverseCheckResult {
  passed: boolean;
  universe_id?: string;
  universe_name?: string;
  mode?: UniverseMode;
  reason: string;
}

/**
 * Checks whether an order is permitted by the fund's investable universe.
 * This runs BEFORE the compliance rules engine.
 * If no universe is assigned to the fund, the check passes automatically.
 */
export function checkInvestableUniverse(
  order: Pick<OmsOrder, "security_id" | "fund_id">,
  universes: InvestableUniverse[]
): UniverseCheckResult {
  const fundUniverses = universes.filter(
    (u) => u.enabled && u.assigned_fund_ids.includes(order.fund_id)
  );

  if (fundUniverses.length === 0) {
    return { passed: true, reason: "No investable universe assigned to this fund — all securities permitted" };
  }

  for (const universe of fundUniverses) {
    const isListed = universe.security_ids.includes(order.security_id);

    if (universe.mode === "whitelist" && !isListed) {
      return {
        passed: false,
        universe_id: universe.id,
        universe_name: universe.name,
        mode: "whitelist",
        reason: `Security is not in the fund's approved investable universe "${universe.name}"`,
      };
    }

    if (universe.mode === "blacklist" && isListed) {
      return {
        passed: false,
        universe_id: universe.id,
        universe_name: universe.name,
        mode: "blacklist",
        reason: `Security is on the fund's exclusion list "${universe.name}"`,
      };
    }
  }

  return { passed: true, reason: "Security passes all investable universe checks" };
}

// ─── FX Orders ────────────────────────────────────────────────────────────────

export type FxOrderType = "spot" | "forward";
export type FxBroker = "Westpac" | "CBA" | "ANZ" | "BNZ";
export type FxTenor = "1W" | "2W" | "1M" | "2M" | "3M" | "6M" | "9M" | "1Y";

export interface FxOrder {
  id: string;
  fund_id: string;
  fx_order_type: FxOrderType;

  // Currency pair
  base_currency: string;        // Currency being bought
  quote_currency: string;       // Currency being sold
  currency_pair: string;        // e.g. "USD/NZD"
  rate: number;                 // Quote per 1 base (e.g. 1.626 NZD per 1 USD)

  // Amounts
  buy_amount: number;           // In base_currency
  sell_amount: number;          // In quote_currency

  // Broker
  broker: FxBroker;
  broker_deal_id?: string;

  // Lifecycle
  status: OmsOrderStatus;

  // Spot FX
  value_date?: string;                  // Settlement date for spot
  linked_equity_order_id?: string;      // If hedging a stock purchase settlement

  // Forward / hedge FX
  tenor?: FxTenor;
  maturity_date?: string;
  notional_nzd?: number;
  hedge_ratio?: number;                 // % of underlying exposure hedged (0–100)
  underlying_exposure_id?: string;      // Holding ID being hedged

  // Compliance
  compliance_result?: ComplianceResult;

  // Timestamps
  created_by: string;
  created_at: string;
  settled_at?: string;
  notes?: string;
}

// ─── PM Trading Limits ────────────────────────────────────────────────────────

/**
 * Per-PM trading permission configuration.
 * Checked at order creation AND at the compliance gate.
 * Orders outside these limits are flagged for manual review.
 */
export interface PmTradingLimit {
  pm_id: string;
  pm_name: string;
  /** Fund IDs this PM is permitted to trade. */
  allowed_fund_ids: string[];
  /** Exchange codes this PM can access (e.g. "NZX", "ASX", "NASDAQ"). */
  allowed_markets: string[];
  /** Maximum value of a single order (NZD). */
  max_single_order_nzd: number;
  /** Maximum total value traded in one day (NZD). */
  max_daily_nzd: number;
}

/**
 * Org-level authority configuration.
 * The "ultimate authority" can approve anything, configurable per client.
 * The "super user" has authority over all aspects (assigned by Superadmin).
 */
export interface OrgAuthorityConfig {
  /** Role that holds ultimate approval authority (configurable per client). */
  ultimate_authority_role: "portfolio_manager" | "compliance" | "master";
  ultimate_authority_user_id?: string;
  ultimate_authority_name?: string;
  /** Single org-level super user with authority over all aspects (set by Superadmin). */
  super_user_id: string;
  super_user_name: string;
}
