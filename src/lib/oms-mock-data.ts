// =============================================================================
// Altura OMS Mock Data
// Order management, compliance engine, FX orders, corporate actions, dividends.
// Imported by buyside, compliance, and orders pages.
// =============================================================================

import type {
  OmsOrder,
  OrderFill,
  ComplianceEngineRule,
  ComplianceResult,
  FxOrder,
  InvestableUniverse,
  HoldingType,
  PmTradingLimit,
  OrgAuthorityConfig,
} from "@/types/orders";
import type {
  CorporateAction,
  CorporateActionElection,
  Dividend,
  DividendReceipt,
} from "@/types/corporate-actions";

// ─── Fund reference data (mirrors mock-data.ts) ──────────────────────────────

export const FUND_AUM: Record<string, number> = {
  "f-nzg": 145_280_000,
  "f-pif": 87_450_000,
  "f-ghf": 62_100_000,
};

// ─── Broker Configuration ─────────────────────────────────────────────────────

export interface BrokerConfig {
  id: string;
  name: string;
  code: string;
  exchanges: string[];
  markets_served: string[];
  connectivity: string;
  status: "active" | "inactive" | "testing";
  contact_name: string;
  contact_email: string;
  default_for_exchanges?: string[];
}

export const BROKERS: BrokerConfig[] = [
  {
    id: "forsyth-barr",
    name: "Forsyth Barr",
    code: "FB",
    exchanges: ["NZX"],
    markets_served: ["NZX"],
    connectivity: "FIX 4.4",
    status: "active",
    contact_name: "Mark Williams",
    contact_email: "mwilliams@forsythbarr.co.nz",
    default_for_exchanges: ["NZX"],
  },
  {
    id: "jarden",
    name: "Jarden Securities",
    code: "JAR",
    exchanges: ["NZX", "ASX"],
    markets_served: ["NZX", "ASX"],
    connectivity: "FIX 4.4",
    status: "active",
    contact_name: "Sophie Turner",
    contact_email: "sturner@jarden.co.nz",
  },
  {
    id: "craigs",
    name: "Craigs Investment Partners",
    code: "CIP",
    exchanges: ["NZX"],
    markets_served: ["NZX"],
    connectivity: "Manual",
    status: "active",
    contact_name: "David Park",
    contact_email: "dpark@craigs.co.nz",
  },
  {
    id: "anz-markets",
    name: "ANZ Markets",
    code: "ANZ",
    exchanges: ["NZX", "ASX", "Fixed Income"],
    markets_served: ["NZX", "ASX", "SGX", "Fixed Income"],
    connectivity: "Bloomberg EMSX",
    status: "active",
    contact_name: "Lisa Chen",
    contact_email: "lchen@anz.com",
    default_for_exchanges: ["Fixed Income"],
  },
  {
    id: "macquarie",
    name: "Macquarie Securities",
    code: "MQG",
    exchanges: ["ASX", "NZX"],
    markets_served: ["ASX", "NZX", "SGX", "HKEX"],
    connectivity: "FIX 4.4",
    status: "active",
    contact_name: "Sam Reid",
    contact_email: "sreid@macquarie.com",
    default_for_exchanges: ["ASX"],
  },
  {
    id: "interactive-brokers",
    name: "Interactive Brokers",
    code: "IB",
    exchanges: ["NASDAQ", "NYSE", "ASX", "LSE"],
    markets_served: ["NASDAQ", "NYSE", "ASX", "LSE", "TSE", "HKEX", "SGX"],
    connectivity: "FIX 4.4 / API",
    status: "active",
    contact_name: "IB Client Services",
    contact_email: "ibcs@ibkr.com",
    default_for_exchanges: ["NASDAQ", "NYSE"],
  },
  {
    id: "goldman-sachs",
    name: "Goldman Sachs",
    code: "GS",
    exchanges: ["NYSE", "NASDAQ", "LSE"],
    markets_served: ["NYSE", "NASDAQ", "LSE", "TSE", "HKEX"],
    connectivity: "Bloomberg EMSX",
    status: "active",
    contact_name: "Tom Fischer",
    contact_email: "tfischer@gs.com",
  },
  {
    id: "westpac",
    name: "Westpac Institutional",
    code: "WBC",
    exchanges: ["NZX", "ASX", "Fixed Income"],
    markets_served: ["NZX", "ASX", "Fixed Income"],
    connectivity: "Manual / Phone",
    status: "testing",
    contact_name: "Anna White",
    contact_email: "a.white@westpac.co.nz",
  },
];

// ─── Commission Rates ─────────────────────────────────────────────────────────

export interface CommissionRate {
  market: string;
  rate_bps: number;
  min_nzd: number;
  per_contract?: string;
  notes: string;
}

export const COMMISSION_RATES: CommissionRate[] = [
  { market: "NZX",                rate_bps: 8, min_nzd: 40,  notes: "Standard NZX equity rate" },
  { market: "ASX",                rate_bps: 7, min_nzd: 35,  notes: "Standard ASX equity rate" },
  { market: "NASDAQ",             rate_bps: 5, min_nzd: 25,  notes: "US equity — tiered at higher volumes" },
  { market: "NYSE",               rate_bps: 5, min_nzd: 25,  notes: "US equity — tiered at higher volumes" },
  { market: "LSE",                rate_bps: 6, min_nzd: 30,  notes: "UK equity" },
  { market: "Fixed Income (NZD)", rate_bps: 3, min_nzd: 100, notes: "Fixed income — basis points on face value" },
  { market: "Fixed Income (USD)", rate_bps: 4, min_nzd: 150, notes: "Foreign fixed income" },
  { market: "Derivatives (NZX)",  rate_bps: 0, min_nzd: 0,   per_contract: "$2.50 NZD/contract", notes: "Per-contract rate" },
  { market: "Derivatives (CBOE)", rate_bps: 0, min_nzd: 0,   per_contract: "USD $1.50/contract", notes: "Per-contract rate" },
];

// ─── PM Users ─────────────────────────────────────────────────────────────────

export interface PmUser {
  id: string;
  name: string;
  role: string;
  email: string;
}

export const PM_USERS: PmUser[] = [
  { id: "user-jt-001", name: "James Tait",  role: "portfolio_manager", email: "j.tait@altura.nz" },
  { id: "user-rk-001", name: "Rachel Kim",  role: "portfolio_manager", email: "r.kim@altura.nz" },
  { id: "user-sc-001", name: "Sarah Chen",  role: "compliance",        email: "s.chen@altura.nz" },
  { id: "user-lp-001", name: "Lisa Park",   role: "operations",        email: "l.park@altura.nz" },
  { id: "user-mk-001", name: "Mike K",      role: "master",            email: "mike@altura.nz" },
];

// ─── PM Trading Limits ────────────────────────────────────────────────────────

export const PM_TRADING_LIMITS: PmTradingLimit[] = [
  {
    pm_id: "user-jt-001",
    pm_name: "James Tait",
    allowed_fund_ids: ["f-nzg", "f-ghf"],
    allowed_markets: ["NZX", "ASX", "NASDAQ", "NYSE", "LSE"],
    max_single_order_nzd: 2_000_000,
    max_daily_nzd: 10_000_000,
  },
  {
    pm_id: "user-rk-001",
    pm_name: "Rachel Kim",
    allowed_fund_ids: ["f-pif"],
    allowed_markets: ["NZX", "Fixed Income"],
    max_single_order_nzd: 5_000_000,
    max_daily_nzd: 15_000_000,
  },
];

// ─── Org Authority Configuration ──────────────────────────────────────────────

export const ORG_AUTHORITY_CONFIG: OrgAuthorityConfig = {
  ultimate_authority_role: "compliance",
  ultimate_authority_user_id: "user-sc-001",
  ultimate_authority_name: "Sarah Chen",
  super_user_id: "user-mk-001",
  super_user_name: "Mike K",
};

// ─── Compliance Engine Rules ──────────────────────────────────────────────────

export const COMPLIANCE_ENGINE_RULES: ComplianceEngineRule[] = [
  {
    rule_id: "CR-E001",
    name: "Small Trade Fast Track",
    description: "Automatically approve orders under $50,000 NZD — low risk, no manual review needed",
    condition_group: {
      logic: "AND",
      conditions: [
        { field: "order_value_nzd", operator: "less_than", value: 50_000 },
      ],
    },
    action: "auto_approve",
    priority: 10,
    enabled: true,
    applies_to_funds: "all",
    created_by: "Sarah Chen",
    created_at: "2025-01-15T09:00:00Z",
    updated_at: "2025-01-15T09:00:00Z",
  },
  {
    rule_id: "CR-E002",
    name: "Concentration Limit",
    description: "Reject any trade that would push a single position above 14% of fund NAV post-trade",
    condition_group: {
      logic: "AND",
      conditions: [
        { field: "position_weight_post_trade", operator: "greater_than", value: 14.0 },
      ],
    },
    action: "reject",
    priority: 5,
    enabled: true,
    applies_to_funds: "all",
    created_by: "Sarah Chen",
    created_at: "2025-01-15T09:00:00Z",
    updated_at: "2025-06-10T14:30:00Z",
  },
  {
    rule_id: "CR-E003",
    name: "Large Trade Review",
    description: "Flag orders exceeding $1,000,000 NZD for manual compliance sign-off",
    condition_group: {
      logic: "AND",
      conditions: [
        { field: "order_value_nzd", operator: "greater_than", value: 1_000_000 },
      ],
    },
    action: "require_approval",
    priority: 20,
    enabled: true,
    applies_to_funds: "all",
    created_by: "Sarah Chen",
    created_at: "2025-01-15T09:00:00Z",
    updated_at: "2025-01-15T09:00:00Z",
  },
  {
    rule_id: "CR-E004",
    name: "Sell Order Review",
    description: "All sell orders require compliance review — elevated scrutiny on position reduction",
    condition_group: {
      logic: "AND",
      conditions: [
        { field: "order_side", operator: "equals", value: "sell" },
      ],
    },
    action: "require_approval",
    priority: 30,
    enabled: true,
    applies_to_funds: "all",
    created_by: "Sarah Chen",
    created_at: "2025-01-15T09:00:00Z",
    updated_at: "2026-02-01T10:00:00Z",
  },
  {
    rule_id: "CR-E005",
    name: "Foreign Currency Review",
    description: "Non-NZD trades require review due to FX risk and hedging policy requirements",
    condition_group: {
      logic: "AND",
      conditions: [
        { field: "security_currency", operator: "in", value: ["AUD", "USD", "GBP", "EUR", "JPY"] },
      ],
    },
    action: "require_approval",
    priority: 25,
    enabled: true,
    applies_to_funds: "all",
    created_by: "Sarah Chen",
    created_at: "2025-01-15T09:00:00Z",
    updated_at: "2025-01-15T09:00:00Z",
  },
  {
    rule_id: "CR-E006",
    name: "FUM Threshold — 2%",
    description: "Trades exceeding 2% of fund FUM require escalation approval",
    condition_group: {
      logic: "AND",
      conditions: [
        { field: "order_value_pct_fum", operator: "greater_than", value: 2.0 },
      ],
    },
    action: "require_approval",
    priority: 15,
    enabled: true,
    applies_to_funds: "all",
    created_by: "Sarah Chen",
    created_at: "2025-01-15T09:00:00Z",
    updated_at: "2025-01-15T09:00:00Z",
  },
];

// ─── Order Fills ──────────────────────────────────────────────────────────────

const FILLS: Record<string, OrderFill[]> = {
  "ORD-101": [
    { id: "FILL-101-1", order_id: "ORD-101", fill_quantity: 10_000, fill_price: 22.48, fill_time: "2026-04-01T10:12:00Z", broker_execution_id: "FB-EX-44112", commission: 168, currency: "NZD" },
    { id: "FILL-101-2", order_id: "ORD-101", fill_quantity: 10_000, fill_price: 22.52, fill_time: "2026-04-01T10:45:00Z", broker_execution_id: "FB-EX-44118", commission: 169, currency: "NZD" },
  ],
  "ORD-201": [
    { id: "FILL-201-1", order_id: "ORD-201", fill_quantity: 100_000, fill_price: 102.50, fill_time: "2026-04-01T11:30:00Z", broker_execution_id: "ANZ-EX-78821", commission: 2_050, currency: "NZD" },
  ],
  "ORD-301": [
    { id: "FILL-301-1", order_id: "ORD-301", fill_quantity: 1_200, fill_price: 414.80, fill_time: "2026-04-01T13:15:00Z", broker_execution_id: "IB-EX-994421", commission: 720, currency: "USD" },
  ],
  "ORD-302": [
    { id: "FILL-302-1", order_id: "ORD-302", fill_quantity: 100, fill_price: 25.10, fill_time: "2026-04-01T14:02:00Z", broker_execution_id: "GS-EX-11293", commission: 40, currency: "USD" },
  ],
};

// ─── Compliance Results ───────────────────────────────────────────────────────

const CR_RESULTS_NEW: Record<string, ComplianceResult> = {
  "ORD-501": {
    order_id: "ORD-501",
    decision: "auto_approved",
    evaluated_at: "2026-04-03T08:30:00Z",
    rules_triggered: [],
  },
  "ORD-502": {
    order_id: "ORD-502",
    decision: "pending_review",
    evaluated_at: "2026-04-03T08:35:00Z",
    rules_triggered: [
      { rule_id: "CR-E003", rule_name: "Large Trade Review", action: "require_approval", reason: "Order value $1,350,000 NZD exceeds $1,000,000 threshold" },
    ],
    reviewer_name: "Sarah Chen",
    reviewer_id: "user-sc-001",
    reviewed_at: "2026-04-03T09:15:00Z",
    reviewer_decision: "approved",
    reviewer_notes: "FPH cross-fund rebalance — within mandate. Approved.",
  },
  "ORD-503": {
    order_id: "ORD-503",
    decision: "pending_review",
    evaluated_at: "2026-04-03T08:40:00Z",
    rules_triggered: [
      { rule_id: "CR-E003", rule_name: "Large Trade Review", action: "require_approval", reason: "Order value $1,580,000 NZD exceeds $1,000,000 threshold" },
    ],
    reviewer_name: "Sarah Chen",
    reviewer_id: "user-sc-001",
    reviewed_at: "2026-04-03T09:30:00Z",
    reviewer_decision: "approved",
    reviewer_notes: "AIA buy for GHF — within equity allocation limits. Approved.",
  },
};

const CR_RESULTS: Record<string, ComplianceResult> = {
  "ORD-101": {
    order_id: "ORD-101",
    decision: "auto_approved",
    evaluated_at: "2026-04-01T09:00:00Z",
    rules_triggered: [], // No rules fired — auto_approved by default
  },
  "ORD-102": {
    order_id: "ORD-102",
    decision: "pending_review",
    evaluated_at: "2026-04-01T09:10:00Z",
    rules_triggered: [
      { rule_id: "CR-E003", rule_name: "Large Trade Review", action: "require_approval", reason: "Order value $1,580,000 NZD exceeds $1,000,000 threshold" },
    ],
    reviewer_name: "Sarah Chen",
    reviewer_id: "user-sc-001",
    reviewed_at: "2026-04-01T11:05:00Z",
    reviewer_decision: "approved",
    reviewer_notes: "AIA target weight is 8%, current 7.2% — trade reduces drift. Approved.",
  },
  "ORD-103": {
    order_id: "ORD-103",
    decision: "pending_review",
    evaluated_at: "2026-04-01T09:22:00Z",
    rules_triggered: [
      { rule_id: "CR-E003", rule_name: "Large Trade Review", action: "require_approval", reason: "Order value $1,312,000 NZD exceeds $1,000,000 threshold" },
      { rule_id: "CR-E004", rule_name: "Sell Order Review", action: "require_approval", reason: "All sell orders require manual compliance approval" },
    ],
  },
  "ORD-104": {
    order_id: "ORD-104",
    decision: "rejected",
    evaluated_at: "2026-04-01T09:28:00Z",
    rules_triggered: [
      { rule_id: "CR-E002", rule_name: "Concentration Limit", action: "reject", reason: "Position weight post-trade 16.5% would exceed the 14.0% limit for FPH.NZ" },
      { rule_id: "CR-E003", rule_name: "Large Trade Review", action: "require_approval", reason: "Order value $4,500,000 NZD exceeds $1,000,000 threshold" },
      { rule_id: "CR-E006", rule_name: "FUM Threshold — 2%", action: "require_approval", reason: "Order is 3.10% of NZG FUM, exceeds 2.0% threshold" },
    ],
  },
  "ORD-201": {
    order_id: "ORD-201",
    decision: "pending_review",
    evaluated_at: "2026-03-31T09:45:00Z",
    rules_triggered: [
      { rule_id: "CR-E003", rule_name: "Large Trade Review", action: "require_approval", reason: "Order value $10,250,000 NZD exceeds $1,000,000 threshold" },
      { rule_id: "CR-E006", rule_name: "FUM Threshold — 2%", action: "require_approval", reason: "Order is 11.72% of PIF FUM, exceeds 2.0% threshold" },
    ],
    reviewer_name: "Sarah Chen",
    reviewer_id: "user-sc-001",
    reviewed_at: "2026-03-31T11:00:00Z",
    reviewer_decision: "approved",
    reviewer_notes: "NZGB28 is a core PIF holding. Purchase within mandate limits. Approved.",
  },
  "ORD-202": {
    order_id: "ORD-202",
    decision: "pending_review",
    evaluated_at: "2026-04-01T09:55:00Z",
    rules_triggered: [
      { rule_id: "CR-E003", rule_name: "Large Trade Review", action: "require_approval", reason: "Order value $4,990,000 NZD exceeds $1,000,000 threshold" },
      { rule_id: "CR-E004", rule_name: "Sell Order Review", action: "require_approval", reason: "All sell orders require manual compliance approval" },
    ],
  },
  "ORD-301": {
    order_id: "ORD-301",
    decision: "pending_review",
    evaluated_at: "2026-04-01T10:00:00Z",
    rules_triggered: [
      { rule_id: "CR-E003", rule_name: "Large Trade Review", action: "require_approval", reason: "Order value $1,638,216 NZD exceeds $1,000,000 threshold" },
      { rule_id: "CR-E005", rule_name: "Foreign Currency Review", action: "require_approval", reason: "Security currency USD — FX hedging review required" },
      { rule_id: "CR-E006", rule_name: "FUM Threshold — 2%", action: "require_approval", reason: "Order is 2.64% of GHF FUM, exceeds 2.0% threshold" },
    ],
    reviewer_name: "Sarah Chen",
    reviewer_id: "user-sc-001",
    reviewed_at: "2026-04-01T11:45:00Z",
    reviewer_decision: "approved",
    reviewer_notes: "MSFT within USD exposure limit. FX hedge to be placed via Westpac same day. Approved.",
  },
  "ORD-302": {
    order_id: "ORD-302",
    decision: "auto_approved",
    evaluated_at: "2026-04-01T10:05:00Z",
    rules_triggered: [
      { rule_id: "CR-E001", rule_name: "Small Trade Fast Track", action: "auto_approve", reason: "Order value $40,726 NZD is below $50,000 fast-track threshold" },
    ],
  },
};

// ─── OMS Orders ───────────────────────────────────────────────────────────────

export const OMS_ORDERS: OmsOrder[] = [
  // ── f-nzg ──────────────────────────────────────────────────────────────────
  {
    id: "ORD-101",
    fund_id: "f-nzg",
    security_id: "s-fph",
    security_ticker: "FPH.NZ",
    security_name: "Fisher & Paykel Healthcare",
    order_type: "equity",
    side: "buy",
    quantity: 20_000,
    price_type: "limit",
    limit_price: 22.50,
    currency: "NZD",
    fx_rate_to_nzd: 1.0,
    estimated_value_nzd: 450_000,
    status: "settled",
    broker: "Forsyth Barr",
    broker_order_id: "FB-ORD-88421",
    fills: FILLS["ORD-101"],
    filled_quantity: 20_000,
    avg_fill_price: 22.50,
    total_commission: 337,
    compliance_result: CR_RESULTS["ORD-101"],
    trade_date: "2026-04-01",
    settlement_date: "2026-04-03",
    created_by: "James Tait",
    created_by_id: "user-jt-001",
    created_at: "2026-04-01T08:55:00Z",
    submitted_at: "2026-04-01T09:00:00Z",
    compliance_checked_at: "2026-04-01T09:00:00Z",
    compliance_reviewed_at: "2026-04-01T09:00:00Z",
    compliance_decision_by: "auto-approved: Small Trade Fast Track",
    compliance_decision_by_id: "system",
    approved_at: "2026-04-01T09:00:00Z",
    routed_by: "James Tait",
    routed_by_id: "user-jt-001",
    routed_at: "2026-04-01T09:00:30Z",
    sent_to_broker_at: "2026-04-01T09:01:00Z",
    first_fill_at: "2026-04-01T10:12:00Z",
    filled_at: "2026-04-01T10:45:00Z",
    settled_at: "2026-04-03T16:00:00Z",
    source: "manual",
  },
  {
    id: "ORD-102",
    fund_id: "f-nzg",
    security_id: "s-aia",
    security_ticker: "AIA.NZ",
    security_name: "Auckland International Airport",
    order_type: "equity",
    side: "buy",
    quantity: 200_000,
    price_type: "limit",
    limit_price: 7.90,
    currency: "NZD",
    fx_rate_to_nzd: 1.0,
    estimated_value_nzd: 1_580_000,
    status: "sent_to_broker",
    broker: "Jarden",
    broker_order_id: "JAR-ORD-22941",
    fills: [],
    filled_quantity: 0,
    total_commission: 0,
    compliance_result: CR_RESULTS["ORD-102"],
    created_by: "James Tait",
    created_by_id: "user-jt-001",
    created_at: "2026-04-01T09:05:00Z",
    submitted_at: "2026-04-01T09:10:00Z",
    compliance_checked_at: "2026-04-01T09:10:00Z",
    compliance_reviewed_at: "2026-04-01T11:05:00Z",
    compliance_decision_by: "Sarah Chen",
    compliance_decision_by_id: "user-sc-001",
    approved_at: "2026-04-01T11:05:00Z",
    routed_by: "James Tait",
    routed_by_id: "user-jt-001",
    routed_at: "2026-04-01T11:08:00Z",
    sent_to_broker_at: "2026-04-01T11:10:00Z",
    source: "rebalancing",
    notes: "AIA drifting below target — rebalance buy",
  },
  {
    id: "ORD-103",
    fund_id: "f-nzg",
    security_id: "s-spk",
    security_ticker: "SPK.NZ",
    security_name: "Spark New Zealand",
    order_type: "equity",
    side: "sell",
    quantity: 400_000,
    price_type: "limit",
    limit_price: 3.28,
    currency: "NZD",
    fx_rate_to_nzd: 1.0,
    estimated_value_nzd: 1_312_000,
    status: "pending_compliance",
    broker: "Craigs Investment Partners",
    fills: [],
    filled_quantity: 0,
    total_commission: 0,
    compliance_result: CR_RESULTS["ORD-103"],
    created_by: "James Tait",
    created_at: "2026-04-01T09:18:00Z",
    submitted_at: "2026-04-01T09:22:00Z",
    source: "manual",
    notes: "Reducing SPK exposure — overweight vs benchmark",
  },
  {
    id: "ORD-104",
    fund_id: "f-nzg",
    security_id: "s-fph",
    security_ticker: "FPH.NZ",
    security_name: "Fisher & Paykel Healthcare",
    order_type: "equity",
    side: "buy",
    quantity: 200_000,
    price_type: "market",
    currency: "NZD",
    fx_rate_to_nzd: 1.0,
    estimated_value_nzd: 4_500_000,
    status: "rejected",
    broker: "Forsyth Barr",
    fills: [],
    filled_quantity: 0,
    total_commission: 0,
    compliance_result: CR_RESULTS["ORD-104"],
    created_by: "James Tait",
    created_at: "2026-04-01T09:25:00Z",
    submitted_at: "2026-04-01T09:28:00Z",
    compliance_reviewed_at: "2026-04-01T09:28:00Z",
    source: "manual",
    notes: "Attempting to add to FPH on dip",
  },

  // ── f-pif ──────────────────────────────────────────────────────────────────
  {
    id: "ORD-201",
    fund_id: "f-pif",
    security_id: "s-nzgb28",
    security_ticker: "NZGB28",
    security_name: "NZ Govt Bond 4.50% 2028",
    order_type: "fixed_income",
    side: "buy",
    quantity: 100_000,
    price_type: "limit",
    limit_price: 102.50,
    currency: "NZD",
    fx_rate_to_nzd: 1.0,
    estimated_value_nzd: 10_250_000,
    status: "filled",
    broker: "ANZ Markets",
    broker_order_id: "ANZ-ORD-65512",
    fills: FILLS["ORD-201"],
    filled_quantity: 100_000,
    avg_fill_price: 102.50,
    total_commission: 2_050,
    compliance_result: CR_RESULTS["ORD-201"],
    trade_date: "2026-04-01",
    settlement_date: "2026-04-03",
    created_by: "Rachel Kim",
    created_at: "2026-03-31T09:40:00Z",
    submitted_at: "2026-03-31T09:45:00Z",
    compliance_reviewed_at: "2026-03-31T11:00:00Z",
    sent_to_broker_at: "2026-03-31T11:05:00Z",
    first_fill_at: "2026-04-01T11:30:00Z",
    filled_at: "2026-04-01T11:30:00Z",
    source: "rebalancing",
    notes: "NZGB28 target weight undershoot — mandate top-up",
  },
  {
    id: "ORD-202",
    fund_id: "f-pif",
    security_id: "s-wcdb",
    security_ticker: "WCDB",
    security_name: "Westpac NZ Senior Bond",
    order_type: "fixed_income",
    side: "sell",
    quantity: 50_000,
    price_type: "limit",
    limit_price: 99.80,
    currency: "NZD",
    fx_rate_to_nzd: 1.0,
    estimated_value_nzd: 4_990_000,
    status: "pending_compliance",
    broker: "Westpac Institutional",
    fills: [],
    filled_quantity: 0,
    total_commission: 0,
    compliance_result: CR_RESULTS["ORD-202"],
    created_by: "Rachel Kim",
    created_at: "2026-04-01T09:50:00Z",
    submitted_at: "2026-04-01T09:55:00Z",
    source: "manual",
    notes: "WCDB trading slightly below par — take profit on position",
  },

  // ── f-ghf ──────────────────────────────────────────────────────────────────
  {
    id: "ORD-301",
    fund_id: "f-ghf",
    security_id: "s-msft",
    security_ticker: "MSFT",
    security_name: "Microsoft Corporation",
    order_type: "equity",
    side: "buy",
    quantity: 2_000,
    price_type: "limit",
    limit_price: 415.00,
    currency: "USD",
    fx_rate_to_nzd: 1.626,
    estimated_value_nzd: 1_348_380,
    status: "partially_filled",
    broker: "Interactive Brokers",
    broker_order_id: "IB-ORD-994400",
    fills: FILLS["ORD-301"],
    filled_quantity: 1_200,
    avg_fill_price: 414.80,
    total_commission: 720,
    compliance_result: CR_RESULTS["ORD-301"],
    trade_date: "2026-04-01",
    created_by: "James Tait",
    created_at: "2026-04-01T09:58:00Z",
    submitted_at: "2026-04-01T10:00:00Z",
    compliance_reviewed_at: "2026-04-01T11:45:00Z",
    sent_to_broker_at: "2026-04-01T11:50:00Z",
    first_fill_at: "2026-04-01T13:15:00Z",
    source: "manual",
    notes: "Adding to MSFT on weakness — target 8.5% weight",
  },
  {
    id: "ORD-302",
    fund_id: "f-ghf",
    security_id: "s-sp500p",
    security_ticker: "SPX PUT",
    security_name: "S&P 500 Dec 2025 Put 4800",
    order_type: "derivative",
    side: "sell",
    quantity: 100,
    price_type: "limit",
    limit_price: 25.00,
    currency: "USD",
    fx_rate_to_nzd: 1.626,
    estimated_value_nzd: 40_650,
    status: "filled",
    broker: "Goldman Sachs",
    broker_order_id: "GS-ORD-11280",
    fills: FILLS["ORD-302"],
    filled_quantity: 100,
    avg_fill_price: 25.10,
    total_commission: 40,
    compliance_result: CR_RESULTS["ORD-302"],
    trade_date: "2026-04-01",
    settlement_date: "2026-04-03",
    created_by: "James Tait",
    created_at: "2026-04-01T10:03:00Z",
    submitted_at: "2026-04-01T10:05:00Z",
    compliance_reviewed_at: "2026-04-01T10:05:00Z",
    sent_to_broker_at: "2026-04-01T10:06:00Z",
    first_fill_at: "2026-04-01T14:02:00Z",
    filled_at: "2026-04-01T14:02:00Z",
    source: "manual",
    notes: "Trimming SPX put hedge — rally in equities reduces need",
    holding_type: "EXTERNAL_FUND",
    routing: {
      destination: "back_office",
      holding_type: "EXTERNAL_FUND",
      reason: "External fund subscription/redemption — Back Office contacts fund administrator directly",
      external_manager: "Goldman Sachs AM",
    },
  },

  // ── Fund of Funds orders ───────────────────────────────────────────────────
  // Demonstrates the three routing paths: DIRECT_ASSET → broker, INTERNAL_FUND → operations,
  // EXTERNAL_FUND → back_office.
  {
    id: "ORD-401",
    fund_id: "f-nzg",
    security_id: "s-pif-internal",
    security_ticker: "PIF (Internal)",
    security_name: "Pacific Income Fund — Internal Subscription",
    order_type: "equity",
    side: "buy",
    quantity: 1,                      // 1 unit = $2,500,000 NZD subscription
    price_type: "market",
    currency: "NZD",
    fx_rate_to_nzd: 1.0,
    estimated_value_nzd: 2_500_000,
    status: "approved",
    broker: "N/A — Internal",
    fills: [],
    filled_quantity: 0,
    total_commission: 0,
    compliance_result: {
      order_id: "ORD-401",
      decision: "pending_review",
      evaluated_at: "2026-04-02T09:15:00Z",
      rules_triggered: [
        { rule_id: "CR-E003", rule_name: "Large Trade Review", action: "require_approval", reason: "Order value $2,500,000 NZD exceeds $1,000,000 threshold" },
        { rule_id: "CR-E006", rule_name: "FUM Threshold — 2%", action: "require_approval", reason: "Order is 1.72% of NZG FUM, near 2.0% threshold" },
      ],
      reviewer_name: "Sarah Chen",
      reviewer_id: "user-sc-001",
      reviewed_at: "2026-04-02T10:30:00Z",
      reviewer_decision: "approved",
      reviewer_notes: "Approved internal PIF subscription — within allocation limits.",
    },
    created_by: "James Tait",
    created_at: "2026-04-02T09:10:00Z",
    submitted_at: "2026-04-02T09:15:00Z",
    compliance_reviewed_at: "2026-04-02T10:30:00Z",
    source: "manual",
    notes: "NZG adding income allocation via internal PIF subscription",
    holding_type: "INTERNAL_FUND",
    routing: {
      destination: "operations",
      holding_type: "INTERNAL_FUND",
      reason: "Internal fund subscription/redemption — Operations must instruct Back Office",
      target_fund_id: "f-pif",
    },
  },
  {
    id: "ORD-402",
    fund_id: "f-ghf",
    security_id: "s-msci-world",
    security_ticker: "MSCI WORLD ETF",
    security_name: "iShares MSCI World ETF (External)",
    order_type: "equity",
    side: "buy",
    quantity: 50_000,
    price_type: "limit",
    limit_price: 8.40,
    currency: "USD",
    fx_rate_to_nzd: 1.626,
    estimated_value_nzd: 683_400,
    status: "pending_compliance",
    broker: "N/A — Back Office",
    fills: [],
    filled_quantity: 0,
    total_commission: 0,
    compliance_result: {
      order_id: "ORD-402",
      decision: "pending_review",
      evaluated_at: "2026-04-02T11:00:00Z",
      rules_triggered: [
        { rule_id: "CR-E005", rule_name: "Foreign Currency Review", action: "require_approval", reason: "Security currency USD — FX hedging review required" },
      ],
    },
    created_by: "James Tait",
    created_at: "2026-04-02T10:55:00Z",
    submitted_at: "2026-04-02T11:00:00Z",
    source: "rebalancing",
    notes: "Adding global equity exposure via MSCI World ETF — external fund administrator required",
    holding_type: "EXTERNAL_FUND",
    routing: {
      destination: "back_office",
      holding_type: "EXTERNAL_FUND",
      reason: "External fund subscription/redemption — Back Office contacts fund administrator directly",
      external_manager: "BlackRock Fund Administration",
    },
  },
  {
    id: "ORD-403",
    fund_id: "f-pif",
    security_id: "s-nzg-internal",
    security_ticker: "NZG (Internal)",
    security_name: "NZ Growth Fund — Internal Redemption",
    order_type: "equity",
    side: "sell",
    quantity: 1,                      // 1 unit = $1,200,000 NZD redemption
    price_type: "market",
    currency: "NZD",
    fx_rate_to_nzd: 1.0,
    estimated_value_nzd: 1_200_000,
    status: "draft",
    broker: "N/A — Internal",
    fills: [],
    filled_quantity: 0,
    total_commission: 0,
    created_by: "Rachel Kim",
    created_at: "2026-04-02T14:00:00Z",
    source: "manual",
    notes: "Reducing NZG exposure — redeeming internal units to reweight towards fixed income",
    holding_type: "INTERNAL_FUND",
  },

  // ── Execution queue demo orders ────────────────────────────────────────────
  // FPH.NZ appears in both NZG and PIF → will be aggregated into a parent row
  // when order aggregation is enabled. AIA.NZ is a standalone GHF order.
  {
    id: "ORD-501",
    fund_id: "f-nzg",
    security_id: "s-fph",
    security_ticker: "FPH.NZ",
    security_name: "Fisher & Paykel Healthcare",
    order_type: "equity",
    side: "buy",
    quantity: 35_000,
    price_type: "limit",
    limit_price: 22.50,
    currency: "NZD",
    fx_rate_to_nzd: 1.0,
    estimated_value_nzd: 787_500,
    status: "approved",
    broker: "",
    fills: [],
    filled_quantity: 0,
    total_commission: 0,
    compliance_result: CR_RESULTS_NEW["ORD-501"],
    created_by: "James Tait",
    created_by_id: "user-jt-001",
    created_at: "2026-04-03T08:25:00Z",
    submitted_at: "2026-04-03T08:30:00Z",
    compliance_checked_at: "2026-04-03T08:30:00Z",
    compliance_reviewed_at: "2026-04-03T08:30:00Z",
    compliance_decision_by: "auto-approved: Small Trade Fast Track",
    compliance_decision_by_id: "system",
    approved_at: "2026-04-03T08:30:05Z",
    source: "rebalancing",
    notes: "FPH below target in NZG — rebalance buy",
  },
  {
    id: "ORD-502",
    fund_id: "f-pif",
    security_id: "s-fph",
    security_ticker: "FPH.NZ",
    security_name: "Fisher & Paykel Healthcare",
    order_type: "equity",
    side: "buy",
    quantity: 20_000,
    price_type: "limit",
    limit_price: 22.50,
    currency: "NZD",
    fx_rate_to_nzd: 1.0,
    estimated_value_nzd: 450_000,
    status: "approved",
    broker: "",
    fills: [],
    filled_quantity: 0,
    total_commission: 0,
    compliance_result: CR_RESULTS_NEW["ORD-502"],
    created_by: "Rachel Kim",
    created_by_id: "user-rk-001",
    created_at: "2026-04-03T08:30:00Z",
    submitted_at: "2026-04-03T08:35:00Z",
    compliance_checked_at: "2026-04-03T08:35:00Z",
    compliance_reviewed_at: "2026-04-03T09:15:00Z",
    compliance_decision_by: "Sarah Chen",
    compliance_decision_by_id: "user-sc-001",
    approved_at: "2026-04-03T09:15:30Z",
    source: "rebalancing",
    notes: "FPH cross-fund accumulation from PIF rebalance",
  },
  {
    id: "ORD-503",
    fund_id: "f-ghf",
    security_id: "s-aia",
    security_ticker: "AIA.NZ",
    security_name: "Auckland International Airport",
    order_type: "equity",
    side: "buy",
    quantity: 200_000,
    price_type: "limit",
    limit_price: 7.90,
    currency: "NZD",
    fx_rate_to_nzd: 1.0,
    estimated_value_nzd: 1_580_000,
    status: "approved",
    broker: "",
    fills: [],
    filled_quantity: 0,
    total_commission: 0,
    compliance_result: CR_RESULTS_NEW["ORD-503"],
    created_by: "James Tait",
    created_by_id: "user-jt-001",
    created_at: "2026-04-03T08:35:00Z",
    submitted_at: "2026-04-03T08:40:00Z",
    compliance_checked_at: "2026-04-03T08:40:00Z",
    compliance_reviewed_at: "2026-04-03T09:30:00Z",
    compliance_decision_by: "Sarah Chen",
    compliance_decision_by_id: "user-sc-001",
    approved_at: "2026-04-03T09:30:10Z",
    source: "manual",
    notes: "Adding AIA to GHF for NZ income and yield exposure",
  },
];

export function getOmsOrdersByFund(fundId: string): OmsOrder[] {
  return OMS_ORDERS.filter((o) => o.fund_id === fundId);
}

export function getPendingComplianceOrders(): OmsOrder[] {
  return OMS_ORDERS.filter((o) => o.status === "pending_compliance");
}

export function getApprovedOrders(): OmsOrder[] {
  return OMS_ORDERS.filter((o) => o.status === "approved");
}

/** Short display name for a fund ID. */
export const FUND_SHORT: Record<string, string> = {
  "f-nzg": "NZG",
  "f-pif": "PIF",
  "f-ghf": "GHF",
};

export const FUND_FULL: Record<string, string> = {
  "f-nzg": "NZ Growth Fund",
  "f-pif": "Pacific Income Fund",
  "f-ghf": "Global Hedge Fund",
};


// ─── FX Orders ────────────────────────────────────────────────────────────────

export const FX_ORDERS: FxOrder[] = [
  {
    id: "FX-001",
    fund_id: "f-nzg",
    fx_order_type: "spot",
    base_currency: "USD",
    quote_currency: "NZD",
    currency_pair: "USD/NZD",
    rate: 1.6260,
    buy_amount: 3_000_000,      // USD (for AAPL settlement top-up)
    sell_amount: 4_878_000,     // NZD
    broker: "Westpac",
    broker_deal_id: "WBC-FX-44901",
    status: "settled",
    value_date: "2026-04-03",
    linked_equity_order_id: "ORD-101",
    compliance_result: {
      order_id: "FX-001",
      decision: "auto_approved",
      evaluated_at: "2026-04-01T09:05:00Z",
      rules_triggered: [],
    },
    created_by: "James Tait",
    created_at: "2026-04-01T09:02:00Z",
    settled_at: "2026-04-03T16:00:00Z",
    notes: "USD required for AAPL holding top-up settlement",
  },
  {
    id: "FX-002",
    fund_id: "f-ghf",
    fx_order_type: "forward",
    base_currency: "NZD",
    quote_currency: "USD",
    currency_pair: "NZD/USD",
    rate: 0.6050,               // 3M forward rate (slight discount to spot)
    buy_amount: 4_878_000,      // NZD (what we get at maturity)
    sell_amount: 2_951_190,     // USD (what we pay at maturity)
    broker: "ANZ",
    broker_deal_id: "ANZ-FX-FWD-12841",
    status: "approved",
    tenor: "3M",
    maturity_date: "2026-07-03",
    notional_nzd: 4_878_000,
    hedge_ratio: 80,
    underlying_exposure_id: "h-ghf-msft",
    compliance_result: {
      order_id: "FX-002",
      decision: "pending_review",
      evaluated_at: "2026-04-01T12:00:00Z",
      rules_triggered: [
        { rule_id: "CR-E003", rule_name: "Large Trade Review", action: "require_approval", reason: "Notional NZD $4,878,000 exceeds $1,000,000 threshold" },
      ],
      reviewer_name: "Sarah Chen",
      reviewer_id: "user-sc-001",
      reviewed_at: "2026-04-01T13:00:00Z",
      reviewer_decision: "approved",
      reviewer_notes: "80% hedge on USD MSFT exposure — within hedging policy. Approved.",
    },
    created_by: "James Tait",
    created_at: "2026-04-01T11:50:00Z",
    notes: "3M forward to hedge 80% of MSFT USD exposure",
  },
  {
    id: "FX-003",
    fund_id: "f-pif",
    fx_order_type: "spot",
    base_currency: "AUD",
    quote_currency: "NZD",
    currency_pair: "AUD/NZD",
    rate: 1.0941,
    buy_amount: 2_000_000,      // AUD (for AUD cash account top-up)
    sell_amount: 2_188_200,     // NZD
    broker: "BNZ",
    status: "pending_compliance",
    value_date: "2026-04-03",
    compliance_result: {
      order_id: "FX-003",
      decision: "pending_review",
      evaluated_at: "2026-04-01T14:00:00Z",
      rules_triggered: [
        { rule_id: "CR-E003", rule_name: "Large Trade Review", action: "require_approval", reason: "Order value $2,188,200 NZD exceeds $1,000,000 threshold" },
        { rule_id: "CR-E005", rule_name: "Foreign Currency Review", action: "require_approval", reason: "AUD FX — hedging policy review required" },
      ],
    },
    created_by: "Rachel Kim",
    created_at: "2026-04-01T13:55:00Z",
    notes: "Top up AUD cash account for upcoming AU bond purchase",
  },
];

export function getFxOrdersByFund(fundId: string): FxOrder[] {
  return FX_ORDERS.filter((o) => o.fund_id === fundId);
}

// ─── Corporate Actions ────────────────────────────────────────────────────────

export const CORPORATE_ACTIONS: CorporateAction[] = [
  {
    id: "CA-001",
    security_id: "s-fph",
    security_ticker: "FPH.NZ",
    security_name: "Fisher & Paykel Healthcare",
    action_type: "dividend_reinvestment_plan",
    is_mandatory: false,
    announcement_date: "2026-03-25",
    ex_date: "2026-04-08",
    record_date: "2026-04-09",
    effective_date: "2026-04-08",
    election_deadline: "2026-04-10",
    status: "pending_decision",
    source: "iress",
    description: "FPH FY2026 Interim DRP — shareholders may elect to reinvest interim dividend of $0.16/share at a 2% discount to the 5-day VWAP",
    default_election: "lapse",
    created_at: "2026-03-25T10:00:00Z",
    updated_at: "2026-03-25T10:00:00Z",
  },
  {
    id: "CA-002",
    security_id: "s-csl",
    security_ticker: "CSL",
    security_name: "CSL Limited",
    action_type: "stock_split",
    is_mandatory: true,
    announcement_date: "2026-03-15",
    ex_date: "2026-05-01",
    record_date: "2026-05-02",
    effective_date: "2026-05-01",
    status: "classified",
    source: "bloomberg",
    description: "CSL 3-for-1 stock split effective 1 May 2026. Every 1 share becomes 3 shares at ⅓ the price.",
    ratio_new: 3,
    ratio_old: 1,
    price_adjustment_factor: 0.3333,
    quantity_adjustment_factor: 3.0,
    created_at: "2026-03-15T09:00:00Z",
    updated_at: "2026-03-28T14:00:00Z",
  },
  {
    id: "CA-003",
    security_id: "s-spk",
    security_ticker: "SPK.NZ",
    security_name: "Spark New Zealand",
    action_type: "name_change",
    is_mandatory: true,
    announcement_date: "2026-02-10",
    effective_date: "2026-04-15",
    status: "applied",
    source: "iress",
    description: "Spark New Zealand Limited rebrands to Spark Digital NZ Limited effective 15 April 2026. Ticker remains SPK.NZ.",
    new_name: "Spark Digital NZ Limited",
    new_ticker: "SPK.NZ",
    processed_by: "Lisa Park",
    processed_at: "2026-04-15T09:00:00Z",
    created_at: "2026-02-10T10:00:00Z",
    updated_at: "2026-04-15T09:00:00Z",
  },
  {
    id: "CA-004",
    security_id: "s-atm",
    security_ticker: "ATM.NZ",
    security_name: "The a2 Milk Company",
    action_type: "rights_issue",
    is_mandatory: false,
    announcement_date: "2026-03-28",
    ex_date: "2026-04-12",
    record_date: "2026-04-13",
    effective_date: "2026-04-28",
    election_deadline: "2026-04-20",
    status: "pending_decision",
    source: "iress",
    description: "ATM 1-for-5 renounceable rights issue at $8.00 per new share (27% discount to last close $10.96). Shareholders may take up, sell, or let lapse.",
    rights_ratio: 0.2,
    rights_price: 8.00,
    rights_currency: "NZD",
    theoretical_ex_rights_price: 10.13,
    default_election: "lapse",
    price_adjustment_factor: 0.924,
    created_at: "2026-03-28T09:00:00Z",
    updated_at: "2026-03-28T09:00:00Z",
  },
];

export function getCorpActionsByFund(fundId: string): CorporateAction[] {
  // Return corporate actions for securities held in the fund
  const fundSecurities: Record<string, string[]> = {
    "f-nzg": ["s-fph", "s-spk", "s-mft", "s-atm", "s-mel", "s-aia", "s-csl", "s-aapl"],
    "f-pif": ["s-nzgb28", "s-nzgb31", "s-anzb", "s-wcdb", "s-fbu", "s-pct"],
    "f-ghf": ["s-fph", "s-msft", "s-bhp", "s-aapl", "s-nzgb31"],
  };
  const secs = fundSecurities[fundId] ?? [];
  return CORPORATE_ACTIONS.filter((ca) => secs.includes(ca.security_id));
}

export const CORP_ACTION_ELECTIONS: CorporateActionElection[] = [
  {
    id: "EL-001",
    corporate_action_id: "CA-004",
    fund_id: "f-nzg",
    election: "take_up",
    quantity_elected: 1_500_000,  // f-nzg holds 1,500,000 ATM shares → taking up all 300,000 new shares
    elected_by: "James Tait",
    elected_at: "2026-04-10T10:00:00Z",
    compliance_approved: false,
    notes: "Taking up full rights allocation at $8.00. Remains within mandate.",
  },
];

// ─── Dividends ────────────────────────────────────────────────────────────────

export const DIVIDENDS: Dividend[] = [
  {
    id: "DIV-001",
    security_id: "s-fph",
    security_ticker: "FPH.NZ",
    security_name: "Fisher & Paykel Healthcare",
    dividend_type: "interim",
    announcement_date: "2026-03-25",
    ex_date: "2026-04-08",
    record_date: "2026-04-09",
    pay_date: "2026-04-22",
    amount_per_share: 0.16,
    currency: "NZD",
    imputation_credit_per_share: 0.0444,
    nz_withholding_tax_pct: 33,
    status: "confirmed",
    source: "iress",
    created_at: "2026-03-25T10:00:00Z",
    updated_at: "2026-03-25T10:00:00Z",
  },
  {
    id: "DIV-002",
    security_id: "s-spk",
    security_ticker: "SPK.NZ",
    security_name: "Spark New Zealand",
    dividend_type: "ordinary",
    announcement_date: "2026-02-20",
    ex_date: "2026-03-15",
    record_date: "2026-03-16",
    pay_date: "2026-04-01",
    amount_per_share: 0.125,
    currency: "NZD",
    imputation_credit_per_share: 0.0347,
    nz_withholding_tax_pct: 33,
    status: "paid",
    source: "iress",
    created_at: "2026-02-20T10:00:00Z",
    updated_at: "2026-04-01T16:00:00Z",
  },
  {
    id: "DIV-003",
    security_id: "s-mel",
    security_ticker: "MEL.NZ",
    security_name: "Meridian Energy",
    dividend_type: "interim",
    announcement_date: "2026-04-01",
    ex_date: "2026-05-01",
    record_date: "2026-05-02",
    pay_date: "2026-05-15",
    amount_per_share: 0.082,
    currency: "NZD",
    imputation_credit_per_share: 0.0228,
    nz_withholding_tax_pct: 33,
    status: "announced",
    source: "iress",
    created_at: "2026-04-01T10:00:00Z",
    updated_at: "2026-04-01T10:00:00Z",
  },
  {
    id: "DIV-004",
    security_id: "s-csl",
    security_ticker: "CSL",
    security_name: "CSL Limited",
    dividend_type: "final",
    announcement_date: "2026-03-20",
    ex_date: "2026-04-10",
    record_date: "2026-04-11",
    pay_date: "2026-04-24",
    amount_per_share: 1.43,
    currency: "AUD",
    franking_pct: 20,
    franking_credit_per_share: 0.1224,
    au_withholding_tax_pct: 15,
    status: "confirmed",
    source: "bloomberg",
    created_at: "2026-03-20T09:00:00Z",
    updated_at: "2026-03-20T09:00:00Z",
  },
  {
    id: "DIV-005",
    security_id: "s-aapl",
    security_ticker: "AAPL",
    security_name: "Apple Inc.",
    dividend_type: "ordinary",
    announcement_date: "2026-03-22",
    ex_date: "2026-04-10",
    record_date: "2026-04-11",
    pay_date: "2026-05-01",
    amount_per_share: 0.25,
    currency: "USD",
    au_withholding_tax_pct: 15,
    status: "confirmed",
    source: "bloomberg",
    created_at: "2026-03-22T09:00:00Z",
    updated_at: "2026-03-22T09:00:00Z",
  },
];

export const DIVIDEND_RECEIPTS: DividendReceipt[] = [
  {
    id: "DR-001",
    dividend_id: "DIV-002",   // SPK.NZ paid
    fund_id: "f-nzg",
    quantity_on_record_date: 3_000_000,
    gross_amount_local: 375_000,
    withholding_tax_local: 123_750,
    net_amount_local: 251_250,
    fx_rate: 1.0,
    net_amount_nzd: 251_250,
    currency: "NZD",
    status: "received",
    received_date: "2026-04-01",
    cash_movement_id: "CM-004",
  },
  {
    id: "DR-002",
    dividend_id: "DIV-001",   // FPH projected
    fund_id: "f-nzg",
    quantity_on_record_date: 1_220_000,
    gross_amount_local: 195_200,
    withholding_tax_local: 64_416,
    net_amount_local: 130_784,
    fx_rate: 1.0,
    net_amount_nzd: 130_784,
    currency: "NZD",
    status: "projected",
  },
  {
    id: "DR-003",
    dividend_id: "DIV-004",   // CSL projected (f-nzg holds 50K CSL)
    fund_id: "f-nzg",
    quantity_on_record_date: 50_000,
    gross_amount_local: 71_500,
    withholding_tax_local: 10_725,
    net_amount_local: 60_775,
    fx_rate: 1.0941,
    net_amount_nzd: 66_514,
    franking_credit_nzd: 13_409,
    currency: "AUD",
    status: "projected",
  },
];

// Re-export key functions from types so pages only need to import from one place
export { evaluateOrderCompliance, checkInvestableUniverse, routeOrder } from "@/types/orders";

// ─── Fund of Funds — Holding Type Map ─────────────────────────────────────────
// Maps security_id → HoldingType for the securities in our mock universe.
// Direct assets are the default; fund holdings are called out explicitly.

export const HOLDING_TYPE_MAP: Record<string, HoldingType> = {
  // External fund holdings
  "s-sp500p":       "EXTERNAL_FUND",  // S&P 500 Put — structured product via external counterparty
  "s-vixc":         "EXTERNAL_FUND",  // VIX Call — OTC derivative via external dealer
  "s-msci-world":   "EXTERNAL_FUND",  // iShares MSCI World ETF — external fund administrator
  // Internal fund holdings (subscriptions/redemptions within Altura)
  "s-pif-internal": "INTERNAL_FUND",  // Pacific Income Fund internal units
  "s-nzg-internal": "INTERNAL_FUND",  // NZ Growth Fund internal units
  // Everything else defaults to DIRECT_ASSET
};

export function getHoldingType(securityId: string): HoldingType {
  return HOLDING_TYPE_MAP[securityId] ?? "DIRECT_ASSET";
}

// ─── Investable Universes ─────────────────────────────────────────────────────

export const INVESTABLE_UNIVERSES: InvestableUniverse[] = [
  {
    id: "UNI-001",
    name: "NZG Approved Universe",
    description: "NZ Growth Fund — permitted securities. Only securities on this list may be purchased for NZG.",
    mode: "whitelist",
    security_ids: [
      "s-fph", "s-spk", "s-mft", "s-atm", "s-mel", "s-aia", "s-fbu", "s-pct",
      "s-csl", "s-bhp",
      "s-aapl", "s-msft",
      "s-nzgb28", "s-nzgb31", "s-anzb", "s-wcdb",
      "s-nzdfwd", "s-sp500p", "s-vixc",
      "s-nzdcash", "s-audcash", "s-usdcash",
    ],
    security_tickers: [
      "FPH.NZ", "SPK.NZ", "MFT.NZ", "ATM.NZ", "MEL.NZ", "AIA.NZ", "FBU.NZ", "PCT.NZ",
      "CSL", "BHP",
      "AAPL", "MSFT",
      "NZGB28", "NZGB31", "ANZB", "WCDB",
      "NZD/USD FWD", "SPX PUT", "VIX CALL",
      "NZD CASH", "AUD CASH", "USD CASH",
    ],
    assigned_fund_ids: ["f-nzg"],
    enabled: true,
    created_by: "Sarah Chen",
    created_at: "2025-01-15T09:00:00Z",
    updated_at: "2026-02-01T10:00:00Z",
  },
  {
    id: "UNI-002",
    name: "ESG Exclusion List — All Funds",
    description: "Global ESG exclusion list. Applies to all funds. Securities on this list cannot be purchased regardless of other permissions.",
    mode: "blacklist",
    security_ids: [
      // In a real system these would be securities like tobacco, gambling, weapons manufacturers.
      // Using placeholder IDs that don't exist in our mock data — won't trigger for current securities.
      "s-tobacco-001", "s-gambling-001", "s-weapons-001",
      "s-coal-001", "s-fossil-fuel-001",
    ],
    security_tickers: [
      "ALTRIA", "BTI", "MO",       // Tobacco
      "MGM", "LVS", "WYNN",        // Gambling
      "LMT", "RTX", "NOC",         // Defence/weapons (illustrative)
      "ARCH", "BTU",               // Coal
    ],
    assigned_fund_ids: ["f-nzg", "f-pif", "f-ghf"],
    enabled: true,
    created_by: "Sarah Chen",
    created_at: "2025-01-15T09:00:00Z",
    updated_at: "2025-06-15T14:00:00Z",
  },
  {
    id: "UNI-003",
    name: "PIF Fixed Income Universe",
    description: "Pacific Income Fund — approved fixed income and yield securities only.",
    mode: "whitelist",
    security_ids: [
      "s-nzgb28", "s-nzgb31", "s-anzb", "s-wcdb",
      "s-fbu", "s-pct",             // Property/infrastructure with yield characteristics
      "s-nzdfwd",                   // FX hedges
      "s-nzdcash", "s-audcash",
    ],
    security_tickers: [
      "NZGB28", "NZGB31", "ANZB", "WCDB",
      "FBU.NZ", "PCT.NZ",
      "NZD/USD FWD",
      "NZD CASH", "AUD CASH",
    ],
    assigned_fund_ids: ["f-pif"],
    enabled: true,
    created_by: "Sarah Chen",
    created_at: "2025-01-15T09:00:00Z",
    updated_at: "2025-01-15T09:00:00Z",
  },
];

export function getUniversesByFund(fundId: string): InvestableUniverse[] {
  return INVESTABLE_UNIVERSES.filter((u) => u.assigned_fund_ids.includes(fundId) && u.enabled);
}

export function getDividendsByFund(fundId: string): Dividend[] {
  const fundSecurities: Record<string, string[]> = {
    "f-nzg": ["s-fph", "s-spk", "s-mft", "s-atm", "s-mel", "s-aia", "s-csl", "s-aapl"],
    "f-pif": ["s-nzgb28", "s-nzgb31", "s-anzb", "s-wcdb", "s-fbu", "s-pct"],
    "f-ghf": ["s-fph", "s-msft", "s-bhp", "s-aapl", "s-nzgb31"],
  };
  const secs = fundSecurities[fundId] ?? [];
  return DIVIDENDS.filter((d) => secs.includes(d.security_id));
}
