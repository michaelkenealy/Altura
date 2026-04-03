/**
 * finance.ts — Single source of truth for all financial domain types and constants.
 *
 * All asset type names, field names, and status values used across the platform
 * (components, mock data, API routes, database schema) must reference these
 * definitions. Never use ad-hoc string literals for financial concepts.
 */

// =============================================================================
// Asset Types — canonical IDs and display names
// =============================================================================

export const ASSET_TYPE_IDS = {
  STOCKS:         "at-1",
  FIXED_INCOME:   "at-2",
  HEDGES:         "at-3",
  CASH:           "at-4",
} as const;

export type AssetTypeId = typeof ASSET_TYPE_IDS[keyof typeof ASSET_TYPE_IDS];

export const ASSET_TYPE_NAMES = {
  [ASSET_TYPE_IDS.STOCKS]:        "Stocks",
  [ASSET_TYPE_IDS.FIXED_INCOME]:  "Fixed Income",
  [ASSET_TYPE_IDS.HEDGES]:        "Hedges",
  [ASSET_TYPE_IDS.CASH]:          "Cash",
} as const;

export type AssetTypeName = typeof ASSET_TYPE_NAMES[AssetTypeId];

/**
 * Per-asset-type capabilities — declares which fields and behaviours apply.
 * Use this to guard feature rendering (e.g., show Maturity Date only for FI/Hedges).
 */
export interface AssetTypeConfig {
  id: AssetTypeId;
  name: AssetTypeName;
  sort_order: number;
  /** Instrument has a fixed maturity / expiry date */
  has_maturity: boolean;
  /** Instrument pays periodic cash dividends */
  has_dividends: boolean;
  /** Instrument pays periodic coupons / interest */
  has_coupons: boolean;
  /** Instrument is subject to corporate actions (splits, rights, spin-offs) */
  has_corporate_actions: boolean;
  /** Instrument contributes notional exposure (for hedge instruments) */
  is_hedge: boolean;
  /** Instrument is a cash or cash-equivalent position */
  is_cash: boolean;
  /** UI colour token for allocation charts and badges */
  color: string;
}

export const ASSET_TYPE_CONFIG: Record<AssetTypeId, AssetTypeConfig> = {
  [ASSET_TYPE_IDS.STOCKS]: {
    id:                    ASSET_TYPE_IDS.STOCKS,
    name:                  "Stocks",
    sort_order:            1,
    has_maturity:          false,
    has_dividends:         true,
    has_coupons:           false,
    has_corporate_actions: true,
    is_hedge:              false,
    is_cash:               false,
    color:                 "#C5A572",  // altura-gold
  },
  [ASSET_TYPE_IDS.FIXED_INCOME]: {
    id:                    ASSET_TYPE_IDS.FIXED_INCOME,
    name:                  "Fixed Income",
    sort_order:            2,
    has_maturity:          true,
    has_dividends:         false,
    has_coupons:           true,
    has_corporate_actions: false,
    is_hedge:              false,
    is_cash:               false,
    color:                 "#3B82F6",  // blue-500
  },
  [ASSET_TYPE_IDS.HEDGES]: {
    id:                    ASSET_TYPE_IDS.HEDGES,
    name:                  "Hedges",
    sort_order:            3,
    has_maturity:          true,
    has_dividends:         false,
    has_coupons:           false,
    has_corporate_actions: false,
    is_hedge:              true,
    is_cash:               false,
    color:                 "#8B5CF6",  // violet-500
  },
  [ASSET_TYPE_IDS.CASH]: {
    id:                    ASSET_TYPE_IDS.CASH,
    name:                  "Cash",
    sort_order:            4,
    has_maturity:          false,
    has_dividends:         false,
    has_coupons:           false,
    has_corporate_actions: false,
    is_hedge:              false,
    is_cash:               true,
    color:                 "#22C55E",  // green-500
  },
};

// Helper — look up config by asset type name (for use in components that receive AssetTypeName)
export function getAssetTypeConfig(name: AssetTypeName): AssetTypeConfig {
  const entry = Object.values(ASSET_TYPE_CONFIG).find((c) => c.name === name);
  if (!entry) throw new Error(`Unknown asset type name: ${name}`);
  return entry;
}

// =============================================================================
// Cash Flow Types — canonical names for all expected cash movements
// =============================================================================

export const CASH_FLOW_TYPES = {
  ORDER_BUY:          "order_buy",
  ORDER_SELL:         "order_sell",
  ORDER_SETTLEMENT:   "order_settlement",
  STOCK_SETTLEMENT:   "stock_settlement",
  DIVIDEND:           "dividend",
  COUPON:             "coupon",
  FI_MATURITY:        "fi_maturity",
  FX_HEDGE_SETTLE:    "fx_hedge_settlement",
  FX_SETTLEMENT:      "fx_settlement",
  CAPITAL_CALL:       "capital_call",
  CAPITAL_OUTFLOW:    "capital_outflow",
  REDEMPTION:         "redemption",
  SUBSCRIPTION:       "subscription",
  INVESTMENT:         "investment",
  MANAGEMENT_FEE:     "management_fee",
  FEE:                "fee",
  EXPENSE:            "expense",
  INTEREST:           "interest",
} as const;

export type CashFlowType = typeof CASH_FLOW_TYPES[keyof typeof CASH_FLOW_TYPES];

export const CASH_FLOW_LABELS: Record<CashFlowType, string> = {
  order_buy:          "Trade Settlement (Buy)",
  order_sell:         "Trade Settlement (Sell)",
  order_settlement:   "Order Settlement",
  stock_settlement:   "Stock Settlement",
  dividend:           "Dividend",
  coupon:             "Coupon / Interest",
  fi_maturity:        "Bond Maturity",
  fx_hedge_settlement:"FX Hedge Settlement",
  fx_settlement:      "FX Settlement",
  capital_call:       "Capital Call",
  capital_outflow:    "Capital Outflow",
  redemption:         "Investor Redemption",
  subscription:       "Investor Subscription",
  investment:         "Investment",
  management_fee:     "Management / Perf. Fee",
  fee:                "Fee",
  expense:            "Fund Expense",
  interest:           "Interest",
};

/** Whether a cash flow type is inherently an inflow (positive) or outflow (negative) */
export const CASH_FLOW_DIRECTION: Record<CashFlowType, "inflow" | "outflow" | "either"> = {
  order_buy:          "outflow",
  order_sell:         "inflow",
  order_settlement:   "either",
  stock_settlement:   "either",
  dividend:           "inflow",
  coupon:             "inflow",
  fi_maturity:        "inflow",
  fx_hedge_settlement:"either",
  fx_settlement:      "either",
  capital_call:       "outflow",
  capital_outflow:    "outflow",
  redemption:         "outflow",
  subscription:       "inflow",
  investment:         "outflow",
  management_fee:     "outflow",
  fee:                "outflow",
  expense:            "outflow",
  interest:           "inflow",
};

// =============================================================================
// Order / Trade Statuses
// =============================================================================

export const ORDER_SIDE = {
  BUY:  "buy",
  SELL: "sell",
} as const;
export type OrderSide = typeof ORDER_SIDE[keyof typeof ORDER_SIDE];

export const ORDER_STATUS = {
  DRAFT:     "draft",
  PENDING:   "pending",
  SENT:      "sent",
  PARTIAL:   "partial",
  FILLED:    "filled",
  CANCELLED: "cancelled",
} as const;
export type OrderStatus = typeof ORDER_STATUS[keyof typeof ORDER_STATUS];

export const SETTLEMENT_STATUS = {
  PENDING:  "pending",
  SETTLED:  "settled",
  FAILED:   "failed",
  OVERDUE:  "overdue",
} as const;
export type SettlementStatus = typeof SETTLEMENT_STATUS[keyof typeof SETTLEMENT_STATUS];

export const CASH_FLOW_STATUS = {
  FORECAST:  "forecast",
  PROJECTED: "projected",
  CONFIRMED: "confirmed",
  SETTLED:   "settled",
  CANCELLED: "cancelled",
} as const;
export type CashFlowStatus = typeof CASH_FLOW_STATUS[keyof typeof CASH_FLOW_STATUS];

// =============================================================================
// Holding / Price field names — canonical column identifiers
// =============================================================================

/**
 * These constants define the canonical field names for holding/price data.
 * Use these when building table column definitions, API query params,
 * or database column references to guarantee consistency.
 */
// =============================================================================
// Cash Flow & Projection interfaces
// =============================================================================

export interface CashFlowItem {
  id: string;
  fund_id: string;
  type: CashFlowType;
  accrual_date: string;
  settlement_date: string;
  amount: number;
  currency: string;
  amount_nzd: number;
  counterparty: string;
  reference_id?: string;
  reference_type: string;
  status: CashFlowStatus;
  notes?: string;
}

export interface CashProjectionDay {
  date: string;
  opening_balance: number;
  inflows: number;
  outflows: number;
  net_settlements: number;
  projected_balance: number;
  items: CashFlowItem[];
}

// =============================================================================
// Holding / Price field names — canonical column identifiers
// =============================================================================

export const HOLDING_FIELDS = {
  ID:               "id",
  FUND_ID:          "fund_id",
  SECURITY_ID:      "security_id",
  QUANTITY:         "quantity",
  AVG_COST_LOCAL:   "avg_cost_local",
  AVG_COST_NZD:     "avg_cost_nzd",
  LAST_PRICE:       "last_price",
  PRIOR_CLOSE:      "prior_close",
  MARKET_VALUE_LOCAL: "market_value_local",
  MARKET_VALUE_NZD:   "market_value_nzd",
  WEIGHT_PCT:       "weight_pct",
  FX_RATE:          "fx_rate",
  PNL_LOCAL:        "pnl_local",
  PNL_PCT:          "pnl_pct",
  DAILY_PNL_LOCAL:  "daily_pnl_local",
  DAILY_PNL_PCT:    "daily_pnl_pct",
  AS_OF_DATE:       "as_of_date",
} as const;

// =============================================================================
// Cash Flow Item / Projection — interfaces for mock data and components
// =============================================================================

export interface CashFlowItem {
  id: string;
  fund_id: string;
  type: string;
  accrual_date: string;
  settlement_date: string;
  amount: number;
  currency: string;
  amount_nzd: number;
  counterparty: string;
  reference_id?: string;
  reference_type?: "order" | "transaction" | "dividend" | "coupon" | "manual";
  status: "projected" | "confirmed" | "settled" | "failed";
  notes?: string;
}

export type ThemePreference = "bloomberg" | "default" | "dark" | "light" | "high-contrast";

export interface CashProjectionDay {
  date: string;
  opening_balance: number;
  inflows: number;
  outflows: number;
  net_settlements: number;
  projected_balance: number;
  items: CashFlowItem[];
}
