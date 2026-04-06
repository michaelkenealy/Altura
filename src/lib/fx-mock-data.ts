// =============================================================================
// Altura FX Mock Data
// NZD-base FX orders: spot, forward, NDF, hedge tracking, P&L.
// NZ bank brokers: Westpac, ANZ, BNZ, CBA.
// =============================================================================

import type { FxOrder, FxOrderType, FxBroker, FxTenor, OmsOrderStatus } from "@/types/orders";

// ─── Currency Pairs (NZD base) ────────────────────────────────────────────────

export interface FxCurrencyPair {
  pair: string;       // e.g. "NZD/USD"
  base: string;
  quote: string;
  spot_rate: number;  // Units of quote per 1 NZD (or base per 1 NZD for inversions)
  pip_size: number;
  typical_spread_pips: number;
}

export const FX_CURRENCY_PAIRS: FxCurrencyPair[] = [
  { pair: "NZD/USD", base: "NZD", quote: "USD", spot_rate: 0.5842, pip_size: 0.0001, typical_spread_pips: 1.2 },
  { pair: "NZD/AUD", base: "NZD", quote: "AUD", spot_rate: 0.9138, pip_size: 0.0001, typical_spread_pips: 1.5 },
  { pair: "NZD/GBP", base: "NZD", quote: "GBP", spot_rate: 0.4621, pip_size: 0.0001, typical_spread_pips: 2.0 },
  { pair: "NZD/EUR", base: "NZD", quote: "EUR", spot_rate: 0.5364, pip_size: 0.0001, typical_spread_pips: 1.8 },
  { pair: "NZD/JPY", base: "NZD", quote: "JPY", spot_rate: 88.42,  pip_size: 0.01,   typical_spread_pips: 1.5 },
  { pair: "USD/NZD", base: "USD", quote: "NZD", spot_rate: 1.7117, pip_size: 0.0001, typical_spread_pips: 1.2 },
  { pair: "AUD/NZD", base: "AUD", quote: "NZD", spot_rate: 1.0943, pip_size: 0.0001, typical_spread_pips: 1.5 },
  { pair: "GBP/NZD", base: "GBP", quote: "NZD", spot_rate: 2.1641, pip_size: 0.0001, typical_spread_pips: 2.0 },
  { pair: "EUR/NZD", base: "EUR", quote: "NZD", spot_rate: 1.8643, pip_size: 0.0001, typical_spread_pips: 1.8 },
];

// ─── FX Brokers ───────────────────────────────────────────────────────────────

export interface FxBrokerConfig {
  id: FxBroker;
  name: string;
  code: string;
  pairs: string[];          // Supported currency pairs
  connectivity: string;
  status: "active" | "inactive" | "testing";
  contact_name: string;
  contact_email: string;
  phone: string;
  min_deal_size_nzd: number;
  spot_settlement_days: number; // T+N for spot FX
}

export const FX_BROKERS: FxBrokerConfig[] = [
  {
    id: "Westpac",
    name: "Westpac Institutional Bank",
    code: "WBC",
    pairs: ["NZD/USD", "NZD/AUD", "NZD/GBP", "NZD/EUR", "NZD/JPY", "USD/NZD", "AUD/NZD"],
    connectivity: "FX Connect / Phone",
    status: "active",
    contact_name: "Andrew Forsyth",
    contact_email: "a.forsyth@westpac.co.nz",
    phone: "+64 9 367 7080",
    min_deal_size_nzd: 100_000,
    spot_settlement_days: 2,
  },
  {
    id: "ANZ",
    name: "ANZ Markets",
    code: "ANZ",
    pairs: ["NZD/USD", "NZD/AUD", "NZD/GBP", "NZD/EUR", "NZD/JPY", "USD/NZD", "AUD/NZD", "GBP/NZD", "EUR/NZD"],
    connectivity: "ANZ FX Online / Bloomberg",
    status: "active",
    contact_name: "Lisa Chen",
    contact_email: "lisa.chen@anz.com",
    phone: "+64 9 252 5100",
    min_deal_size_nzd: 50_000,
    spot_settlement_days: 2,
  },
  {
    id: "BNZ",
    name: "BNZ Markets",
    code: "BNZ",
    pairs: ["NZD/USD", "NZD/AUD", "NZD/GBP", "NZD/EUR", "NZD/JPY", "USD/NZD", "AUD/NZD"],
    connectivity: "BNZ FX / Phone",
    status: "active",
    contact_name: "Mark Hobson",
    contact_email: "mark.hobson@bnz.co.nz",
    phone: "+64 4 474 6000",
    min_deal_size_nzd: 100_000,
    spot_settlement_days: 2,
  },
  {
    id: "CBA",
    name: "Commonwealth Bank Institutional",
    code: "CBA",
    pairs: ["NZD/USD", "NZD/AUD", "AUD/NZD", "NZD/JPY"],
    connectivity: "CommSec FX / Phone",
    status: "active",
    contact_name: "Sophie Marshall",
    contact_email: "s.marshall@cba.com.au",
    phone: "+61 2 9378 2000",
    min_deal_size_nzd: 250_000,
    spot_settlement_days: 2,
  },
];

// ─── FX Exposure Tracking ─────────────────────────────────────────────────────

export type FxExposureType = "equity" | "fixed_income" | "fund_subscription" | "dividend" | "other";

export interface FxExposure {
  id: string;
  fund_id: string;
  security_id?: string;
  security_name?: string;
  currency: string;           // Foreign currency of the exposure
  exposure_amount: number;    // In foreign currency
  exposure_nzd: number;       // NZD equivalent at current rate
  fx_rate: number;            // Rate used for NZD conversion
  exposure_type: FxExposureType;
  hedge_ratio: number;        // 0–100% currently hedged
  hedged_amount_nzd: number;
  unhedged_amount_nzd: number;
  linked_hedge_ids: string[]; // FX order IDs hedging this exposure
  as_of_date: string;
}

export const FX_EXPOSURES: FxExposure[] = [
  {
    id: "exp-usd-001",
    fund_id: "f-nzg",
    security_id: "s-aapl",
    security_name: "Apple Inc.",
    currency: "USD",
    exposure_amount: 4_200_000,
    exposure_nzd: 7_189_200,
    fx_rate: 1.7117,
    exposure_type: "equity",
    hedge_ratio: 75,
    hedged_amount_nzd: 5_391_900,
    unhedged_amount_nzd: 1_797_300,
    linked_hedge_ids: ["fx-fwd-001", "fx-fwd-003"],
    as_of_date: "2026-04-07",
  },
  {
    id: "exp-aud-001",
    fund_id: "f-nzg",
    security_id: "s-csl",
    security_name: "CSL Limited",
    currency: "AUD",
    exposure_amount: 3_500_000,
    exposure_nzd: 3_830_050,
    fx_rate: 1.0943,
    exposure_type: "equity",
    hedge_ratio: 50,
    hedged_amount_nzd: 1_915_025,
    unhedged_amount_nzd: 1_915_025,
    linked_hedge_ids: ["fx-fwd-002"],
    as_of_date: "2026-04-07",
  },
  {
    id: "exp-usd-002",
    fund_id: "f-ghf",
    security_name: "US Fixed Income Portfolio",
    currency: "USD",
    exposure_amount: 8_000_000,
    exposure_nzd: 13_693_600,
    fx_rate: 1.7117,
    exposure_type: "fixed_income",
    hedge_ratio: 100,
    hedged_amount_nzd: 13_693_600,
    unhedged_amount_nzd: 0,
    linked_hedge_ids: ["fx-fwd-004"],
    as_of_date: "2026-04-07",
  },
  {
    id: "exp-gbp-001",
    fund_id: "f-ghf",
    security_name: "UK Equity Basket",
    currency: "GBP",
    exposure_amount: 1_800_000,
    exposure_nzd: 3_895_380,
    fx_rate: 2.1641,
    exposure_type: "equity",
    hedge_ratio: 0,
    hedged_amount_nzd: 0,
    unhedged_amount_nzd: 3_895_380,
    linked_hedge_ids: [],
    as_of_date: "2026-04-07",
  },
  {
    id: "exp-aud-002",
    fund_id: "f-pif",
    security_name: "AUD Fixed Income",
    currency: "AUD",
    exposure_amount: 12_000_000,
    exposure_nzd: 13_131_600,
    fx_rate: 1.0943,
    exposure_type: "fixed_income",
    hedge_ratio: 80,
    hedged_amount_nzd: 10_505_280,
    unhedged_amount_nzd: 2_626_320,
    linked_hedge_ids: ["fx-fwd-005"],
    as_of_date: "2026-04-07",
  },
];

// ─── FX P&L ───────────────────────────────────────────────────────────────────

export interface FxPnL {
  order_id: string;
  realized_pnl_nzd?: number;   // For settled positions
  unrealized_pnl_nzd?: number; // For live forwards/hedges
  entry_rate: number;
  current_rate: number;
  notional_nzd: number;
}

// ─── Mock FX Orders ───────────────────────────────────────────────────────────

export const FX_ORDERS: FxOrder[] = [
  // ── Spot Orders ──────────────────────────────────────────────────────────────

  {
    id: "fx-spot-001",
    fund_id: "f-nzg",
    fx_order_type: "spot",
    base_currency: "USD",
    quote_currency: "NZD",
    currency_pair: "USD/NZD",
    rate: 1.7095,
    buy_amount: 2_000_000,
    sell_amount: 3_419_000,
    broker: "ANZ",
    status: "filled",
    value_date: "2026-04-09",
    linked_equity_order_id: "ord-aapl-buy",
    created_by: "James Tait",
    created_at: "2026-04-07T09:15:00.000Z",
    notes: "USD purchase for AAPL accumulation",
    compliance_result: {
      order_id: "fx-spot-001",
      decision: "auto_approved",
      evaluated_at: "2026-04-07T09:15:05.000Z",
      rules_triggered: [],
    },
  },
  {
    id: "fx-spot-002",
    fund_id: "f-pif",
    fx_order_type: "spot",
    base_currency: "AUD",
    quote_currency: "NZD",
    currency_pair: "AUD/NZD",
    rate: 1.0951,
    buy_amount: 5_000_000,
    sell_amount: 5_475_500,
    broker: "Westpac",
    status: "sent_to_broker",
    value_date: "2026-04-09",
    created_by: "Rachel Kim",
    created_at: "2026-04-07T10:22:00.000Z",
    notes: "AUD purchase for AU bond settlement",
    compliance_result: {
      order_id: "fx-spot-002",
      decision: "auto_approved",
      evaluated_at: "2026-04-07T10:22:08.000Z",
      rules_triggered: [],
    },
  },
  {
    id: "fx-spot-003",
    fund_id: "f-ghf",
    fx_order_type: "spot",
    base_currency: "GBP",
    quote_currency: "NZD",
    currency_pair: "GBP/NZD",
    rate: 2.1688,
    buy_amount: 750_000,
    sell_amount: 1_626_600,
    broker: "ANZ",
    status: "pending_compliance",
    value_date: "2026-04-09",
    created_by: "James Tait",
    created_at: "2026-04-07T11:05:00.000Z",
  },
  {
    id: "fx-spot-004",
    fund_id: "f-nzg",
    fx_order_type: "spot",
    base_currency: "EUR",
    quote_currency: "NZD",
    currency_pair: "EUR/NZD",
    rate: 1.8692,
    buy_amount: 1_200_000,
    sell_amount: 2_243_040,
    broker: "BNZ",
    status: "draft",
    created_by: "Rachel Kim",
    created_at: "2026-04-07T13:45:00.000Z",
    notes: "EUR purchase for European equity exposure",
  },

  // ── Forward / Hedge Orders ────────────────────────────────────────────────────

  {
    id: "fx-fwd-001",
    fund_id: "f-nzg",
    fx_order_type: "forward",
    base_currency: "NZD",
    quote_currency: "USD",
    currency_pair: "NZD/USD",
    rate: 0.5812,
    buy_amount: 3_000_000,
    sell_amount: 1_743_600,
    broker: "ANZ",
    status: "filled",
    tenor: "3M",
    maturity_date: "2026-07-07",
    notional_nzd: 3_000_000,
    hedge_ratio: 75,
    underlying_exposure_id: "exp-usd-001",
    created_by: "James Tait",
    created_at: "2026-01-07T09:00:00.000Z",
    settled_at: undefined,
    notes: "Hedge 75% of Apple USD exposure — 3-month forward",
    compliance_result: {
      order_id: "fx-fwd-001",
      decision: "auto_approved",
      evaluated_at: "2026-01-07T09:00:12.000Z",
      rules_triggered: [],
    },
  },
  {
    id: "fx-fwd-002",
    fund_id: "f-nzg",
    fx_order_type: "forward",
    base_currency: "NZD",
    quote_currency: "AUD",
    currency_pair: "NZD/AUD",
    rate: 0.9102,
    buy_amount: 1_900_000,
    sell_amount: 1_729_380,
    broker: "Westpac",
    status: "filled",
    tenor: "6M",
    maturity_date: "2026-10-07",
    notional_nzd: 1_900_000,
    hedge_ratio: 50,
    underlying_exposure_id: "exp-aud-001",
    created_by: "James Tait",
    created_at: "2026-01-07T09:30:00.000Z",
    notes: "Hedge 50% of CSL AUD exposure — 6-month forward",
    compliance_result: {
      order_id: "fx-fwd-002",
      decision: "auto_approved",
      evaluated_at: "2026-01-07T09:30:08.000Z",
      rules_triggered: [],
    },
  },
  {
    id: "fx-fwd-003",
    fund_id: "f-nzg",
    fx_order_type: "forward",
    base_currency: "NZD",
    quote_currency: "USD",
    currency_pair: "NZD/USD",
    rate: 0.5790,
    buy_amount: 2_400_000,
    sell_amount: 1_389_600,
    broker: "BNZ",
    status: "sent_to_broker",
    tenor: "1M",
    maturity_date: "2026-05-07",
    notional_nzd: 2_400_000,
    hedge_ratio: 75,
    underlying_exposure_id: "exp-usd-001",
    created_by: "James Tait",
    created_at: "2026-04-05T14:00:00.000Z",
    notes: "Roll hedge — USD exposure top-up",
    compliance_result: {
      order_id: "fx-fwd-003",
      decision: "pending_review",
      evaluated_at: "2026-04-05T14:00:15.000Z",
      rules_triggered: [
        {
          rule_id: "r-fx-002",
          rule_name: "Large forward — manual review",
          action: "require_approval",
          reason: "Forward > NZD 2M requires compliance sign-off",
        },
      ],
      reviewer_id: "user-sc-001",
      reviewer_name: "Sarah Chen",
      reviewed_at: "2026-04-05T15:30:00.000Z",
      reviewer_decision: "approved",
      reviewer_notes: "Hedging existing exposure, approved.",
    },
  },
  {
    id: "fx-fwd-004",
    fund_id: "f-ghf",
    fx_order_type: "forward",
    base_currency: "NZD",
    quote_currency: "USD",
    currency_pair: "NZD/USD",
    rate: 0.5838,
    buy_amount: 13_700_000,
    sell_amount: 7_998_060,
    broker: "ANZ",
    status: "approved",
    tenor: "1Y",
    maturity_date: "2027-04-07",
    notional_nzd: 13_700_000,
    hedge_ratio: 100,
    underlying_exposure_id: "exp-usd-002",
    created_by: "James Tait",
    created_at: "2026-04-06T08:00:00.000Z",
    notes: "Full hedge on US fixed income portfolio — 1-year forward",
    compliance_result: {
      order_id: "fx-fwd-004",
      decision: "pending_review",
      evaluated_at: "2026-04-06T08:00:20.000Z",
      rules_triggered: [
        {
          rule_id: "r-fx-001",
          rule_name: "Large FX order — manual review required",
          action: "require_approval",
          reason: "FX order > NZD 10M requires compliance officer approval",
        },
      ],
      reviewer_id: "user-sc-001",
      reviewer_name: "Sarah Chen",
      reviewed_at: "2026-04-06T10:00:00.000Z",
      reviewer_decision: "approved",
      reviewer_notes: "Full hedge on US FI portfolio, policy compliant.",
    },
  },
  {
    id: "fx-fwd-005",
    fund_id: "f-pif",
    fx_order_type: "forward",
    base_currency: "NZD",
    quote_currency: "AUD",
    currency_pair: "NZD/AUD",
    rate: 0.9115,
    buy_amount: 10_500_000,
    sell_amount: 9_570_750,
    broker: "CBA",
    status: "sent_to_broker",
    tenor: "6M",
    maturity_date: "2026-10-07",
    notional_nzd: 10_500_000,
    hedge_ratio: 80,
    underlying_exposure_id: "exp-aud-002",
    created_by: "Rachel Kim",
    created_at: "2026-04-06T11:00:00.000Z",
    notes: "80% hedge on AUD fixed income exposure",
    compliance_result: {
      order_id: "fx-fwd-005",
      decision: "auto_approved",
      evaluated_at: "2026-04-06T11:00:10.000Z",
      rules_triggered: [],
    },
  },
  {
    id: "fx-fwd-006",
    fund_id: "f-ghf",
    fx_order_type: "forward",
    base_currency: "NZD",
    quote_currency: "GBP",
    currency_pair: "NZD/GBP",
    rate: 0.4605,
    buy_amount: 3_900_000,
    sell_amount: 1_795_950,
    broker: "ANZ",
    status: "pending_compliance",
    tenor: "3M",
    maturity_date: "2026-07-07",
    notional_nzd: 3_900_000,
    hedge_ratio: 100,
    underlying_exposure_id: "exp-gbp-001",
    created_by: "James Tait",
    created_at: "2026-04-07T08:30:00.000Z",
    notes: "Initiating hedge on UK equity exposure",
  },
];

// ─── FX P&L data ──────────────────────────────────────────────────────────────

export const FX_PNL: FxPnL[] = [
  {
    order_id: "fx-fwd-001",
    unrealized_pnl_nzd: 47_200,
    entry_rate: 0.5812,
    current_rate: 0.5842,
    notional_nzd: 3_000_000,
  },
  {
    order_id: "fx-fwd-002",
    unrealized_pnl_nzd: -18_400,
    entry_rate: 0.9102,
    current_rate: 0.9138,
    notional_nzd: 1_900_000,
  },
  {
    order_id: "fx-fwd-003",
    unrealized_pnl_nzd: 9_800,
    entry_rate: 0.5790,
    current_rate: 0.5842,
    notional_nzd: 2_400_000,
  },
  {
    order_id: "fx-fwd-004",
    unrealized_pnl_nzd: -32_100,
    entry_rate: 0.5838,
    current_rate: 0.5842,
    notional_nzd: 13_700_000,
  },
  {
    order_id: "fx-fwd-005",
    unrealized_pnl_nzd: 21_500,
    entry_rate: 0.9115,
    current_rate: 0.9138,
    notional_nzd: 10_500_000,
  },
];

// ─── Fund short names ─────────────────────────────────────────────────────────

export const FX_FUND_SHORT: Record<string, string> = {
  "f-nzg": "NZG",
  "f-pif": "PIF",
  "f-ghf": "GHF",
};

export const FX_FUND_NAMES: Record<string, string> = {
  "f-nzg": "NZ Growth Fund",
  "f-pif": "Pacific Income Fund",
  "f-ghf": "Global Hedge Fund",
};
