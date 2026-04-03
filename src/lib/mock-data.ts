// =============================================================================
// Altura Mock Data Layer
// Comprehensive mock data matching the Supabase database schema.
// Set USE_MOCK_DATA = false when Supabase is connected.
// =============================================================================

export { ASSET_TYPE_IDS, ASSET_TYPE_CONFIG, CASH_FLOW_TYPES, CASH_FLOW_LABELS, ORDER_SIDE, ORDER_STATUS, SETTLEMENT_STATUS, CASH_FLOW_STATUS } from "@/types/finance";
export type { AssetTypeId, AssetTypeName, AssetTypeConfig, CashFlowType, CashFlowStatus, OrderSide, OrderStatus, SettlementStatus } from "@/types/finance";
import { ASSET_TYPE_IDS, ASSET_TYPE_CONFIG, type CashFlowType, type OrderSide, type OrderStatus } from "@/types/finance";

export const USE_MOCK_DATA = true;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface MockFund {
  id: string;
  name: string;
  code: string;
  strategy: string;
  description: string;
  inception_date: string;
  currency: string;
  aum: number;
  nav: number;
  nav_date: string;
  status: "active" | "inactive" | "closed" | "soft_closed";
  manager_id: string;
  created_at: string;
  updated_at: string;
}

export interface AssetType {
  id: string;
  name: "Stocks" | "Fixed Income" | "Hedges" | "Cash";
  sort_order: number;
}

export interface Security {
  id: string;
  ticker: string;
  name: string;
  asset_type_id: string;
  asset_type: AssetType;
  exchange: string;
  currency: string;
  isin?: string;
}

export interface Holding {
  id: string;
  fund_id: string;
  security_id: string;
  security: Security;
  quantity: number;
  avg_cost_local: number;
  avg_cost_nzd: number;
  last_price: number;      // current live / intraday price
  last_close: number;      // official close of the previous trading session (intraday baseline)
  prior_close: number;     // T-2 prior day close (kept for backward compat; equals last_close when not intraday)
  market_value_local: number;
  market_value_nzd: number;
  weight_pct: number;
  fx_rate: number;
  pnl_local: number;       // total unrealised P&L vs avg_cost (local ccy)
  pnl_pct: number;         // total unrealised P&L % vs avg_cost
  daily_pnl_local: number; // intraday P&L vs last_close (local ccy)
  daily_pnl_pct: number;   // intraday P&L % vs last_close
  as_of_date: string;
}

/**
 * Price adjustment record — accommodates dividends and corporate actions.
 *
 * On application:
 *  - dividend / return_of_capital: credit amount_per_share × quantity to cash; avg_cost unchanged
 *  - stock_split / bonus_issue:    multiply quantity × adjustment_ratio; divide avg_cost ÷ adjustment_ratio
 *  - rights_issue:                 new shares issued at subscription_price; blended avg_cost recalc
 *  - spin_off:                     allocate portion of cost basis to new_security_id; both positions adjusted
 */
export interface PriceAdjustment {
  id: string;
  security_id: string;
  ex_date: string;                   // price goes ex on this date
  record_date?: string;
  pay_date?: string;
  type: "dividend" | "stock_split" | "bonus_issue" | "rights_issue" | "spin_off" | "return_of_capital";
  amount_per_share?: number;         // cash dividend or return of capital (local ccy)
  adjustment_ratio?: number;         // split/bonus ratio (e.g. 2.0 = 2-for-1 split)
  new_security_id?: string;          // spin-off target security
  currency?: string;
  franking_pct?: number;             // AU franking credits 0–1
  notes?: string;
}

// CashFlowType and CashFlowForecast are defined further below with mock data.

export interface Trade {
  id: string;
  fund_id: string;
  security_id: string;
  security: Security;
  trade_type: "buy" | "sell";
  quantity: number;
  price: number;
  fx_rate: number;
  commission: number;
  trade_value_nzd: number;
  trade_date: string;
  settlement_date: string;
  status: "settled" | "pending" | "failed";
  broker: string;
}

export interface DashboardOrder {
  id: string;
  fund_id: string;
  security_id: string;
  security: Security;
  order_type: "buy" | "sell";
  quantity: number;
  limit_price?: number;
  status: "pending" | "submitted" | "partial" | "filled" | "cancelled" | "rejected";
  broker: string;
  created_at: string;
}

export interface FundSummary {
  fund_id: string;
  fund_name: string;
  fund_code: string;
  num_holdings: number;
  total_aum_nzd: number;
  daily_pnl: number;
  daily_pnl_pct: number;
  cash_balance: number;
  mtd_return: number;
  ytd_return: number;
  last_updated: string;
}

export interface AumDataPoint {
  date: string;
  aum: number;
  label: string;
}

// ---------------------------------------------------------------------------
// Asset Types — derived from canonical finance.ts config
// ---------------------------------------------------------------------------

export const ASSET_TYPES: AssetType[] = Object.values(ASSET_TYPE_CONFIG).map((c) => ({
  id: c.id,
  name: c.name,
  sort_order: c.sort_order,
}));

const AT = {
  stocks: ASSET_TYPES.find((a) => a.id === ASSET_TYPE_IDS.STOCKS)!,
  fi:     ASSET_TYPES.find((a) => a.id === ASSET_TYPE_IDS.FIXED_INCOME)!,
  hedges: ASSET_TYPES.find((a) => a.id === ASSET_TYPE_IDS.HEDGES)!,
  cash:   ASSET_TYPES.find((a) => a.id === ASSET_TYPE_IDS.CASH)!,
};

// ---------------------------------------------------------------------------
// Securities
// ---------------------------------------------------------------------------

export const SECURITIES: Security[] = [
  // NZX Equities
  { id: "s-fph", ticker: "FPH", name: "Fisher & Paykel Healthcare", asset_type_id: "at-1", asset_type: AT.stocks, exchange: "NZX", currency: "NZD", isin: "NZFPHE0001S2" },
  { id: "s-spk", ticker: "SPK", name: "Spark New Zealand", asset_type_id: "at-1", asset_type: AT.stocks, exchange: "NZX", currency: "NZD", isin: "NZSPKE0001S4" },
  { id: "s-mft", ticker: "MFT", name: "Mainfreight", asset_type_id: "at-1", asset_type: AT.stocks, exchange: "NZX", currency: "NZD", isin: "NZMFTE0001S9" },
  { id: "s-atm", ticker: "ATM", name: "The a2 Milk Company", asset_type_id: "at-1", asset_type: AT.stocks, exchange: "NZX", currency: "NZD", isin: "NZATME0002S5" },
  { id: "s-mel", ticker: "MEL", name: "Meridian Energy", asset_type_id: "at-1", asset_type: AT.stocks, exchange: "NZX", currency: "NZD", isin: "NZMELE0002S4" },
  { id: "s-aia", ticker: "AIA", name: "Auckland International Airport", asset_type_id: "at-1", asset_type: AT.stocks, exchange: "NZX", currency: "NZD", isin: "NZAIAE0002S6" },
  { id: "s-fbu", ticker: "FBU", name: "Fletcher Building", asset_type_id: "at-1", asset_type: AT.stocks, exchange: "NZX", currency: "NZD", isin: "NZFBUE0001S4" },
  { id: "s-pct", ticker: "PCT", name: "Precinct Properties NZ", asset_type_id: "at-1", asset_type: AT.stocks, exchange: "NZX", currency: "NZD", isin: "NZPCTE0001S0" },
  // ASX Equities
  { id: "s-csl", ticker: "CSL", name: "CSL Limited", asset_type_id: "at-1", asset_type: AT.stocks, exchange: "ASX", currency: "AUD", isin: "AU000000CSL8" },
  { id: "s-bhp", ticker: "BHP", name: "BHP Group", asset_type_id: "at-1", asset_type: AT.stocks, exchange: "ASX", currency: "AUD", isin: "AU000000BHP4" },
  // US Equities
  { id: "s-aapl", ticker: "AAPL", name: "Apple Inc.", asset_type_id: "at-1", asset_type: AT.stocks, exchange: "NASDAQ", currency: "USD", isin: "US0378331005" },
  { id: "s-msft", ticker: "MSFT", name: "Microsoft Corporation", asset_type_id: "at-1", asset_type: AT.stocks, exchange: "NASDAQ", currency: "USD", isin: "US5949181045" },
  // Fixed Income
  { id: "s-nzgb28", ticker: "NZGB28", name: "NZ Govt Bond 4.50% 2028", asset_type_id: "at-2", asset_type: AT.fi, exchange: "NZDX", currency: "NZD" },
  { id: "s-nzgb31", ticker: "NZGB31", name: "NZ Govt Bond 5.00% 2031", asset_type_id: "at-2", asset_type: AT.fi, exchange: "NZDX", currency: "NZD" },
  { id: "s-anzb", ticker: "ANZB", name: "ANZ NZ Fixed Rate Bond", asset_type_id: "at-2", asset_type: AT.fi, exchange: "NZDX", currency: "NZD" },
  { id: "s-wcdb", ticker: "WCDB", name: "Westpac NZ Senior Bond", asset_type_id: "at-2", asset_type: AT.fi, exchange: "NZDX", currency: "NZD" },
  // Hedges
  { id: "s-nzdfwd", ticker: "NZD/USD FWD", name: "NZD/USD 3M Forward Hedge", asset_type_id: "at-3", asset_type: AT.hedges, exchange: "OTC", currency: "NZD" },
  { id: "s-sp500p", ticker: "SPX PUT", name: "S&P 500 Dec 2025 Put 4800", asset_type_id: "at-3", asset_type: AT.hedges, exchange: "OTC", currency: "USD" },
  { id: "s-vixc", ticker: "VIX CALL", name: "VIX Jun 2025 Call 20", asset_type_id: "at-3", asset_type: AT.hedges, exchange: "CBOE", currency: "USD" },
  // Cash
  { id: "s-nzdcash", ticker: "NZD CASH", name: "NZD Cash & Equivalents", asset_type_id: "at-4", asset_type: AT.cash, exchange: "CASH", currency: "NZD" },
  { id: "s-audcash", ticker: "AUD CASH", name: "AUD Cash & Equivalents", asset_type_id: "at-4", asset_type: AT.cash, exchange: "CASH", currency: "AUD" },
  { id: "s-usdcash", ticker: "USD CASH", name: "USD Cash & Equivalents", asset_type_id: "at-4", asset_type: AT.cash, exchange: "CASH", currency: "USD" },
];

const SEC = Object.fromEntries(SECURITIES.map((s) => [s.id, s])) as Record<string, Security>;

// ---------------------------------------------------------------------------
// Funds
// ---------------------------------------------------------------------------

export const FUNDS: MockFund[] = [
  {
    id: "f-nzg",
    name: "NZ Growth Fund",
    code: "NZG",
    strategy: "Long/Short Equity",
    description: "High-conviction portfolio of NZ and AU growth equities with selective global exposure.",
    inception_date: "2018-07-01",
    currency: "NZD",
    aum: 145_280_000,
    nav: 1.4812,
    nav_date: "2026-03-31",
    status: "active",
    manager_id: "mgr-1",
    created_at: "2018-07-01T00:00:00Z",
    updated_at: "2026-03-31T16:00:00Z",
  },
  {
    id: "f-pif",
    name: "Pacific Income Fund",
    code: "PIF",
    strategy: "Fixed Income",
    description: "Conservative fixed income strategy targeting NZ and Pacific region bonds with minimal equity.",
    inception_date: "2019-03-15",
    currency: "NZD",
    aum: 87_450_000,
    nav: 1.1923,
    nav_date: "2026-03-31",
    status: "active",
    manager_id: "mgr-2",
    created_at: "2019-03-15T00:00:00Z",
    updated_at: "2026-03-31T16:00:00Z",
  },
  {
    id: "f-ghf",
    name: "Global Hedge Fund",
    code: "GHF",
    strategy: "Global Macro",
    description: "Absolute return strategy using global macro and derivatives to generate uncorrelated returns.",
    inception_date: "2021-01-10",
    currency: "NZD",
    aum: 62_100_000,
    nav: 1.0841,
    nav_date: "2026-03-31",
    status: "active",
    manager_id: "mgr-1",
    created_at: "2021-01-10T00:00:00Z",
    updated_at: "2026-03-31T16:00:00Z",
  },
];

// ---------------------------------------------------------------------------
// Holdings
// FX Rates: NZD/AUD = 0.9140 (1 AUD = 1.0941 NZD), NZD/USD = 0.6150 (1 USD = 1.6260 NZD)
// ---------------------------------------------------------------------------

function mkHolding(
  id: string,
  fund_id: string,
  security_id: string,
  quantity: number,
  avg_cost_local: number,
  last_price: number,        // current live / intraday price
  last_close: number,        // previous session's official close (intraday baseline)
  fx_rate: number,           // local to NZD (how many NZD per 1 local unit)
  total_aum_nzd: number,
): Holding {
  const market_value_local = quantity * last_price;
  const market_value_nzd = market_value_local * fx_rate;
  const avg_cost_nzd = avg_cost_local * fx_rate;
  const pnl_local = (last_price - avg_cost_local) * quantity;
  const pnl_pct = ((last_price - avg_cost_local) / avg_cost_local) * 100;
  const daily_pnl_local = (last_price - last_close) * quantity;
  const daily_pnl_pct = last_close > 0 ? ((last_price - last_close) / last_close) * 100 : 0;
  const weight_pct = (market_value_nzd / total_aum_nzd) * 100;

  return {
    id,
    fund_id,
    security_id,
    security: SEC[security_id],
    quantity,
    avg_cost_local,
    avg_cost_nzd,
    last_price,
    last_close,
    prior_close: last_close,  // kept for backward compat
    market_value_local,
    market_value_nzd,
    weight_pct,
    fx_rate,
    pnl_local,
    pnl_pct,
    daily_pnl_local,
    daily_pnl_pct,
    as_of_date: "2026-03-31",
  };
}

const NZG_AUM = 145_280_000;
const PIF_AUM = 87_450_000;
const GHF_AUM = 62_100_000;
const NZD = 1.0;
const AUD_NZD = 1.0941; // 1 AUD = 1.0941 NZD
const USD_NZD = 1.6260; // 1 USD = 1.6260 NZD

// --- NZ Growth Fund Holdings ---
// prior_close values simulate realistic overnight moves
export const NZG_HOLDINGS: Holding[] = [
  mkHolding("h-nzg-fph",    "f-nzg", "s-fph",     1_200_000, 18.50, 22.45, 22.20, NZD,     NZG_AUM),
  mkHolding("h-nzg-spk",    "f-nzg", "s-spk",     3_000_000, 3.45,  3.28,  3.31,  NZD,     NZG_AUM),
  mkHolding("h-nzg-mft",    "f-nzg", "s-mft",     200_000,   60.00, 65.20, 64.60, NZD,     NZG_AUM),
  mkHolding("h-nzg-atm",    "f-nzg", "s-atm",     1_500_000, 9.20,  8.75,  8.62,  NZD,     NZG_AUM),
  mkHolding("h-nzg-mel",    "f-nzg", "s-mel",     1_000_000, 5.80,  6.15,  6.10,  NZD,     NZG_AUM),
  mkHolding("h-nzg-aia",    "f-nzg", "s-aia",     800_000,   7.20,  7.90,  7.82,  NZD,     NZG_AUM),
  mkHolding("h-nzg-csl",    "f-nzg", "s-csl",     50_000,    255.00, 291.40, 289.20, AUD_NZD, NZG_AUM),
  mkHolding("h-nzg-aapl",   "f-nzg", "s-aapl",    32_000,    185.00, 229.50, 231.00, USD_NZD, NZG_AUM),
  mkHolding("h-nzg-nzgb28", "f-nzg", "s-nzgb28",  200_000,   100.00, 102.50, 102.40, NZD,  NZG_AUM),
  mkHolding("h-nzg-nzgb31", "f-nzg", "s-nzgb31",  100_000,   99.50,  101.20, 101.10, NZD,  NZG_AUM),
  mkHolding("h-nzg-sp500p", "f-nzg", "s-sp500p",  500,       18.00,  24.60, 23.50, USD_NZD, NZG_AUM),
  mkHolding("h-nzg-cash",   "f-nzg", "s-nzdcash", 7_250_000, 1.0,    1.0,   1.0,  NZD,     NZG_AUM),
];

// --- Pacific Income Fund Holdings ---
export const PIF_HOLDINGS: Holding[] = [
  mkHolding("h-pif-nzgb28",  "f-pif", "s-nzgb28",  300_000,    99.80,  102.50, 102.40, NZD,     PIF_AUM),
  mkHolding("h-pif-nzgb31",  "f-pif", "s-nzgb31",  200_000,    98.50,  101.20, 101.10, NZD,     PIF_AUM),
  mkHolding("h-pif-anzb",    "f-pif", "s-anzb",    150_000,    100.20, 100.50, 100.45, NZD,     PIF_AUM),
  mkHolding("h-pif-wcdb",    "f-pif", "s-wcdb",    200_000,    100.10, 99.80,  99.95,  NZD,     PIF_AUM),
  mkHolding("h-pif-fbu",     "f-pif", "s-fbu",     2_000_000,  3.55,   3.20,   3.18,   NZD,     PIF_AUM),
  mkHolding("h-pif-pct",     "f-pif", "s-pct",     5_000_000,  1.20,   1.18,   1.17,   NZD,     PIF_AUM),
  mkHolding("h-pif-nzdfwd",  "f-pif", "s-nzdfwd",  10_000_000, 0.05,   0.048,  0.046,  NZD,     PIF_AUM),
  mkHolding("h-pif-cash",    "f-pif", "s-nzdcash", 8_700_000,  1.0,    1.0,    1.0,    NZD,     PIF_AUM),
  mkHolding("h-pif-audcash", "f-pif", "s-audcash", 2_000_000,  1.0,    1.0,    1.0,    AUD_NZD, PIF_AUM),
];

// --- Global Hedge Fund Holdings ---
export const GHF_HOLDINGS: Holding[] = [
  mkHolding("h-ghf-fph",     "f-ghf", "s-fph",     400_000,    20.10,  22.45, 22.20, NZD,     GHF_AUM),
  mkHolding("h-ghf-msft",    "f-ghf", "s-msft",    12_000,     385.00, 421.50, 419.20, USD_NZD, GHF_AUM),
  mkHolding("h-ghf-bhp",     "f-ghf", "s-bhp",     200_000,    40.50,  44.20, 43.80, AUD_NZD, GHF_AUM),
  mkHolding("h-ghf-aapl",    "f-ghf", "s-aapl",    8_000,      195.00, 229.50, 231.00, USD_NZD, GHF_AUM),
  mkHolding("h-ghf-nzgb31",  "f-ghf", "s-nzgb31",  50_000,     100.00, 101.20, 101.10, NZD,    GHF_AUM),
  mkHolding("h-ghf-nzdfwd",  "f-ghf", "s-nzdfwd",  20_000_000, 0.04,   0.048, 0.046, NZD,     GHF_AUM),
  mkHolding("h-ghf-sp500p",  "f-ghf", "s-sp500p",  1_000,      14.00,  24.60, 23.50, USD_NZD, GHF_AUM),
  mkHolding("h-ghf-vixc",    "f-ghf", "s-vixc",    500,        3.50,   4.80,  4.50,  USD_NZD, GHF_AUM),
  mkHolding("h-ghf-cash",    "f-ghf", "s-nzdcash", 6_200_000,  1.0,    1.0,   1.0,   NZD,     GHF_AUM),
  mkHolding("h-ghf-usdcash", "f-ghf", "s-usdcash", 1_500_000,  1.0,    1.0,   1.0,   USD_NZD, GHF_AUM),
];

export const ALL_HOLDINGS: Holding[] = [...NZG_HOLDINGS, ...PIF_HOLDINGS, ...GHF_HOLDINGS];

export function getHoldingsByFund(fundId: string): Holding[] {
  return ALL_HOLDINGS.filter((h) => h.fund_id === fundId);
}

// ---------------------------------------------------------------------------
// Trades
// ---------------------------------------------------------------------------

export const TRADES: Trade[] = [
  {
    id: "t-001", fund_id: "f-nzg", security_id: "s-fph", security: SEC["s-fph"],
    trade_type: "buy", quantity: 200_000, price: 22.10, fx_rate: 1.0, commission: 1_650,
    trade_value_nzd: 200_000 * 22.10, trade_date: "2026-03-28", settlement_date: "2026-04-01",
    status: "pending", broker: "Forsyth Barr",
  },
  {
    id: "t-002", fund_id: "f-nzg", security_id: "s-atm", security: SEC["s-atm"],
    trade_type: "sell", quantity: 300_000, price: 8.82, fx_rate: 1.0, commission: 1_323,
    trade_value_nzd: 300_000 * 8.82, trade_date: "2026-03-27", settlement_date: "2026-03-31",
    status: "settled", broker: "Craigs Investment Partners",
  },
  {
    id: "t-003", fund_id: "f-nzg", security_id: "s-csl", security: SEC["s-csl"],
    trade_type: "buy", quantity: 5_000, price: 288.50, fx_rate: AUD_NZD, commission: 2_500,
    trade_value_nzd: 5_000 * 288.50 * AUD_NZD, trade_date: "2026-03-26", settlement_date: "2026-03-28",
    status: "settled", broker: "Macquarie Securities",
  },
  {
    id: "t-004", fund_id: "f-pif", security_id: "s-nzgb28", security: SEC["s-nzgb28"],
    trade_type: "buy", quantity: 50_000, price: 102.20, fx_rate: 1.0, commission: 750,
    trade_value_nzd: 50_000 * 102.20, trade_date: "2026-03-28", settlement_date: "2026-04-01",
    status: "pending", broker: "ANZ Markets",
  },
  {
    id: "t-005", fund_id: "f-pif", security_id: "s-fbu", security: SEC["s-fbu"],
    trade_type: "sell", quantity: 500_000, price: 3.22, fx_rate: 1.0, commission: 805,
    trade_value_nzd: 500_000 * 3.22, trade_date: "2026-03-25", settlement_date: "2026-03-27",
    status: "settled", broker: "Forsyth Barr",
  },
  {
    id: "t-006", fund_id: "f-ghf", security_id: "s-msft", security: SEC["s-msft"],
    trade_type: "buy", quantity: 2_000, price: 418.20, fx_rate: USD_NZD, commission: 1_200,
    trade_value_nzd: 2_000 * 418.20 * USD_NZD, trade_date: "2026-03-27", settlement_date: "2026-04-01",
    status: "pending", broker: "Interactive Brokers",
  },
  {
    id: "t-007", fund_id: "f-ghf", security_id: "s-sp500p", security: SEC["s-sp500p"],
    trade_type: "buy", quantity: 200, price: 22.50, fx_rate: USD_NZD, commission: 600,
    trade_value_nzd: 200 * 22.50 * USD_NZD, trade_date: "2026-03-24", settlement_date: "2026-03-26",
    status: "settled", broker: "Goldman Sachs",
  },
  {
    id: "t-008", fund_id: "f-nzg", security_id: "s-mel", security: SEC["s-mel"],
    trade_type: "buy", quantity: 250_000, price: 6.05, fx_rate: 1.0, commission: 756,
    trade_value_nzd: 250_000 * 6.05, trade_date: "2026-03-21", settlement_date: "2026-03-25",
    status: "settled", broker: "Jarden",
  },
  {
    id: "t-009", fund_id: "f-pif", security_id: "s-wcdb", security: SEC["s-wcdb"],
    trade_type: "buy", quantity: 100_000, price: 99.75, fx_rate: 1.0, commission: 500,
    trade_value_nzd: 100_000 * 99.75, trade_date: "2026-03-20", settlement_date: "2026-03-24",
    status: "settled", broker: "Westpac Institutional",
  },
  {
    id: "t-010", fund_id: "f-nzg", security_id: "s-aapl", security: SEC["s-aapl"],
    trade_type: "buy", quantity: 5_000, price: 224.00, fx_rate: USD_NZD, commission: 2_000,
    trade_value_nzd: 5_000 * 224.00 * USD_NZD, trade_date: "2026-03-18", settlement_date: "2026-03-20",
    status: "settled", broker: "Interactive Brokers",
  },
];

export function getTradesByFund(fundId: string): Trade[] {
  return TRADES.filter((t) => t.fund_id === fundId);
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

export const DASHBOARD_ORDERS: DashboardOrder[] = [
  {
    id: "o-001", fund_id: "f-nzg", security_id: "s-fph", security: SEC["s-fph"],
    order_type: "buy", quantity: 100_000, limit_price: 22.60,
    status: "pending", broker: "Forsyth Barr", created_at: "2026-03-31T09:15:00Z",
  },
  {
    id: "o-002", fund_id: "f-nzg", security_id: "s-spk", security: SEC["s-spk"],
    order_type: "sell", quantity: 500_000, limit_price: 3.35,
    status: "submitted", broker: "Craigs Investment Partners", created_at: "2026-03-31T10:30:00Z",
  },
  {
    id: "o-003", fund_id: "f-pif", security_id: "s-nzgb31", security: SEC["s-nzgb31"],
    order_type: "buy", quantity: 75_000,
    status: "pending", broker: "ANZ Markets", created_at: "2026-03-31T08:45:00Z",
  },
  {
    id: "o-004", fund_id: "f-ghf", security_id: "s-msft", security: SEC["s-msft"],
    order_type: "buy", quantity: 1_500, limit_price: 415.00,
    status: "partial", broker: "Interactive Brokers", created_at: "2026-03-31T11:00:00Z",
  },
  {
    id: "o-005", fund_id: "f-nzg", security_id: "s-aia", security: SEC["s-aia"],
    order_type: "buy", quantity: 200_000, limit_price: 7.85,
    status: "pending", broker: "Jarden", created_at: "2026-03-31T11:20:00Z",
  },
  {
    id: "o-006", fund_id: "f-ghf", security_id: "s-bhp", security: SEC["s-bhp"],
    order_type: "sell", quantity: 50_000, limit_price: 44.50,
    status: "submitted", broker: "Macquarie Securities", created_at: "2026-03-31T09:50:00Z",
  },
  {
    id: "o-007", fund_id: "f-pif", security_id: "s-anzb", security: SEC["s-anzb"],
    order_type: "buy", quantity: 50_000,
    status: "pending", broker: "ANZ Markets", created_at: "2026-03-31T12:10:00Z",
  },
];

export function getOrdersByFund(fundId: string): DashboardOrder[] {
  return DASHBOARD_ORDERS.filter((o) => o.fund_id === fundId);
}

// ---------------------------------------------------------------------------
// Fund Summaries (aggregated metrics)
// ---------------------------------------------------------------------------

export const FUND_SUMMARIES: FundSummary[] = [
  {
    fund_id: "f-nzg",
    fund_name: "NZ Growth Fund",
    fund_code: "NZG",
    num_holdings: NZG_HOLDINGS.length,
    total_aum_nzd: NZG_AUM,
    daily_pnl: 824_500,
    daily_pnl_pct: 0.57,
    cash_balance: 7_250_000,
    mtd_return: 2.84,
    ytd_return: 6.12,
    last_updated: "2026-03-31T16:00:00Z",
  },
  {
    fund_id: "f-pif",
    fund_name: "Pacific Income Fund",
    fund_code: "PIF",
    num_holdings: PIF_HOLDINGS.length,
    total_aum_nzd: PIF_AUM,
    daily_pnl: -124_300,
    daily_pnl_pct: -0.14,
    cash_balance: 8_700_000 + 2_000_000 * AUD_NZD,
    mtd_return: 0.42,
    ytd_return: 1.98,
    last_updated: "2026-03-31T16:00:00Z",
  },
  {
    fund_id: "f-ghf",
    fund_name: "Global Hedge Fund",
    fund_code: "GHF",
    num_holdings: GHF_HOLDINGS.length,
    total_aum_nzd: GHF_AUM,
    daily_pnl: 392_100,
    daily_pnl_pct: 0.63,
    cash_balance: 6_200_000 + 1_500_000 * USD_NZD,
    mtd_return: 1.71,
    ytd_return: 3.45,
    last_updated: "2026-03-31T16:00:00Z",
  },
];

export function getFundSummary(fundId: string): FundSummary | undefined {
  return FUND_SUMMARIES.find((s) => s.fund_id === fundId);
}

// ---------------------------------------------------------------------------
// AUM History (30 days, for dashboard area chart)
// ---------------------------------------------------------------------------

function generateAumHistory(): AumDataPoint[] {
  const data: AumDataPoint[] = [];
  const startDate = new Date("2026-03-01");
  let totalAum = 285_000_000;

  for (let i = 0; i < 31; i++) {
    const date = new Date(startDate);
    date.setDate(startDate.getDate() + i);
    const dayOfWeek = date.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) continue; // skip weekends

    // Simulate daily fluctuation with slight upward drift
    const change = (Math.random() - 0.42) * 0.012 * totalAum;
    totalAum = Math.max(totalAum + change, 270_000_000);

    data.push({
      date: date.toISOString().split("T")[0],
      aum: Math.round(totalAum),
      label: date.toLocaleDateString("en-NZ", { month: "short", day: "numeric" }),
    });
  }

  // Ensure last point matches current total
  if (data.length > 0) {
    data[data.length - 1].aum = NZG_AUM + PIF_AUM + GHF_AUM;
  }

  return data;
}

export const AUM_HISTORY: AumDataPoint[] = generateAumHistory();

// ---------------------------------------------------------------------------
// Aggregate Dashboard Metrics
// ---------------------------------------------------------------------------

export const DASHBOARD_METRICS = {
  total_aum_nzd: NZG_AUM + PIF_AUM + GHF_AUM,
  num_funds: FUNDS.length,
  total_holdings: ALL_HOLDINGS.length,
  daily_pnl: FUND_SUMMARIES.reduce((sum, f) => sum + f.daily_pnl, 0),
  daily_pnl_pct:
    FUND_SUMMARIES.reduce((sum, f) => sum + f.daily_pnl, 0) /
    (NZG_AUM + PIF_AUM + GHF_AUM) * 100,
  open_orders: DASHBOARD_ORDERS.filter((o) => ["pending", "submitted", "partial"].includes(o.status)).length,
};

// =============================================================================
// User-Views Mock Data
// Used by Buyside, Operations, and Compliance pages.
// =============================================================================

export const MOCK_FUNDS = FUNDS.map((f) => ({
  id: f.id,
  name: f.name,
  ticker: f.code,
  aum: f.aum,
  nav: f.nav,
  navDate: f.nav_date,
  cashBalance: FUND_SUMMARIES.find((s) => s.fund_id === f.id)?.cash_balance ?? 0,
  currency: f.currency,
}));

// ─── Cash Projections (5-day forward) ───────────────────────────────────────

export interface CashProjection {
  date: string;
  openingCash: number;
  inflows: number;
  outflows: number;
  settlements: number;
  projectedBalance: number;
}

export const MOCK_CASH_PROJECTIONS: Record<string, CashProjection[]> = {
  "f-nzg": [
    { date: "2026-04-01", openingCash: 7_250_000, inflows: 2_500_000, outflows: 1_200_000, settlements: -3_800_000, projectedBalance: 4_750_000 },
    { date: "2026-04-02", openingCash: 4_750_000, inflows: 1_800_000, outflows: 4_200_000, settlements: 2_100_000, projectedBalance: 4_450_000 },
    { date: "2026-04-03", openingCash: 4_450_000, inflows: 5_000_000, outflows: 800_000, settlements: -1_500_000, projectedBalance: 7_150_000 },
    { date: "2026-04-04", openingCash: 7_150_000, inflows: 0, outflows: 3_100_000, settlements: 800_000, projectedBalance: 4_850_000 },
    { date: "2026-04-07", openingCash: 4_850_000, inflows: 3_200_000, outflows: 1_600_000, settlements: -2_400_000, projectedBalance: 4_050_000 },
  ],
  "f-pif": [
    { date: "2026-04-01", openingCash: 8_700_000, inflows: 8_000_000, outflows: 2_500_000, settlements: -5_200_000, projectedBalance: 9_000_000 },
    { date: "2026-04-02", openingCash: 9_000_000, inflows: 1_200_000, outflows: 6_800_000, settlements: 3_100_000, projectedBalance: 6_500_000 },
    { date: "2026-04-03", openingCash: 6_500_000, inflows: 4_500_000, outflows: 1_200_000, settlements: -800_000, projectedBalance: 9_000_000 },
    { date: "2026-04-04", openingCash: 9_000_000, inflows: 0, outflows: 4_200_000, settlements: 2_200_000, projectedBalance: 7_000_000 },
    { date: "2026-04-07", openingCash: 7_000_000, inflows: 6_000_000, outflows: 2_100_000, settlements: -3_600_000, projectedBalance: 7_300_000 },
  ],
  "f-ghf": [
    { date: "2026-04-01", openingCash: 6_200_000, inflows: 1_200_000, outflows: 600_000, settlements: -1_800_000, projectedBalance: 5_000_000 },
    { date: "2026-04-02", openingCash: 5_000_000, inflows: 800_000, outflows: 2_100_000, settlements: 1_400_000, projectedBalance: 5_100_000 },
    { date: "2026-04-03", openingCash: 5_100_000, inflows: 2_000_000, outflows: 400_000, settlements: -600_000, projectedBalance: 6_100_000 },
    { date: "2026-04-04", openingCash: 6_100_000, inflows: 0, outflows: 1_300_000, settlements: 700_000, projectedBalance: 5_500_000 },
    { date: "2026-04-07", openingCash: 5_500_000, inflows: 1_500_000, outflows: 800_000, settlements: -900_000, projectedBalance: 5_300_000 },
  ],
};

// ─── Model Portfolio ─────────────────────────────────────────────────────────

export interface ModelHolding {
  id: string;
  security: string;
  assetClass: string;
  targetPct: number;
  actualPct: number;
  driftPct: number;
  marketValue: number;
}

export const MOCK_MODEL_PORTFOLIO: Record<string, ModelHolding[]> = {
  "f-nzg": [
    { id: "1", security: "Fisher & Paykel Healthcare (FPH.NZ)", assetClass: "Equity", targetPct: 12.0, actualPct: 13.4, driftPct: 1.4, marketValue: 26_940_000 },
    { id: "2", security: "Auckland Airport (AIA.NZ)", assetClass: "Equity", targetPct: 8.0, actualPct: 7.2, driftPct: -0.8, marketValue: 6_320_000 },
    { id: "3", security: "Meridian Energy (MEL.NZ)", assetClass: "Equity", targetPct: 7.0, actualPct: 6.8, driftPct: -0.2, marketValue: 6_150_000 },
    { id: "4", security: "Spark New Zealand (SPK.NZ)", assetClass: "Equity", targetPct: 6.0, actualPct: 5.4, driftPct: -0.6, marketValue: 9_840_000 },
    { id: "5", security: "Mainfreight (MFT.NZ)", assetClass: "Equity", targetPct: 5.0, actualPct: 5.8, driftPct: 0.8, marketValue: 13_040_000 },
    { id: "6", security: "NZ Govt Bond 2028", assetClass: "Fixed Income", targetPct: 15.0, actualPct: 14.2, driftPct: -0.8, marketValue: 20_500_000 },
    { id: "7", security: "NZ Govt Bond 2031", assetClass: "Fixed Income", targetPct: 10.0, actualPct: 9.6, driftPct: -0.4, marketValue: 10_120_000 },
    { id: "8", security: "Cash & Equivalents", assetClass: "Cash", targetPct: 5.0, actualPct: 5.0, driftPct: 0.0, marketValue: 7_250_000 },
  ],
  "f-pif": [
    { id: "1", security: "NZ Govt Bond 2028", assetClass: "Fixed Income", targetPct: 20.0, actualPct: 21.4, driftPct: 1.4, marketValue: 30_750_000 },
    { id: "2", security: "NZ Govt Bond 2031", assetClass: "Fixed Income", targetPct: 15.0, actualPct: 14.8, driftPct: -0.2, marketValue: 20_240_000 },
    { id: "3", security: "Westpac NZ Bond", assetClass: "Fixed Income", targetPct: 10.0, actualPct: 9.6, driftPct: -0.4, marketValue: 19_960_000 },
    { id: "4", security: "ANZ NZ Bond", assetClass: "Fixed Income", targetPct: 10.0, actualPct: 10.2, driftPct: 0.2, marketValue: 15_075_000 },
    { id: "5", security: "Cash & Equivalents", assetClass: "Cash", targetPct: 8.0, actualPct: 12.2, driftPct: 4.2, marketValue: 10_888_200 },
  ],
  "f-ghf": [
    { id: "1", security: "Fisher & Paykel Healthcare (FPH.NZ)", assetClass: "Equity", targetPct: 10.0, actualPct: 11.2, driftPct: 1.2, marketValue: 8_980_000 },
    { id: "2", security: "Microsoft (MSFT)", assetClass: "Equity", targetPct: 8.0, actualPct: 8.6, driftPct: 0.6, marketValue: 8_224_920 },
    { id: "3", security: "BHP Group (BHP)", assetClass: "Equity", targetPct: 8.0, actualPct: 7.8, driftPct: -0.2, marketValue: 9_671_160 },
    { id: "4", security: "S&P 500 Put", assetClass: "Derivatives", targetPct: 3.0, actualPct: 3.2, driftPct: 0.2, marketValue: 20_013_000 },
    { id: "5", security: "VIX Call", assetClass: "Derivatives", targetPct: 2.0, actualPct: 1.8, driftPct: -0.2, marketValue: 3_902_400 },
    { id: "6", security: "Cash & Equivalents", assetClass: "Cash", targetPct: 10.0, actualPct: 13.4, driftPct: 3.4, marketValue: 8_639_000 },
  ],
};

// ─── User-Views Orders (Buyside Blotter) ────────────────────────────────────

// OrderStatus and OrderSide are re-exported from @/types/finance — do not redefine here.

export interface Order {
  id: string;
  date: string;
  fundId: string;
  security: string;
  side: OrderSide;
  quantity: number;
  limitPrice: number | null;
  status: OrderStatus;
  broker: string;
  filledQty: number;
  notes?: string;
}

export const MOCK_ORDERS: Order[] = [
  { id: "ORD-001", date: "2026-04-01", fundId: "f-nzg", security: "FPH.NZ", side: "sell", quantity: 50_000, limitPrice: 22.60, status: "sent", broker: "Forsyth Barr", filledQty: 0 },
  { id: "ORD-002", date: "2026-04-01", fundId: "f-nzg", security: "SPK.NZ", side: "buy", quantity: 120_000, limitPrice: 3.30, status: "partial", broker: "Craigs Investment Partners", filledQty: 45_000, notes: "Partial fill at open" },
  { id: "ORD-003", date: "2026-04-01", fundId: "f-pif", security: "NZGB31", side: "buy", quantity: 75_000, limitPrice: null, status: "filled", broker: "ANZ Markets", filledQty: 75_000 },
  { id: "ORD-004", date: "2026-03-31", fundId: "f-nzg", security: "MEL.NZ", side: "buy", quantity: 80_000, limitPrice: 6.10, status: "pending", broker: "Forsyth Barr", filledQty: 0 },
  { id: "ORD-005", date: "2026-03-31", fundId: "f-ghf", security: "MSFT", side: "sell", quantity: 2_000, limitPrice: 420.00, status: "filled", broker: "Interactive Brokers", filledQty: 2_000 },
  { id: "ORD-006", date: "2026-03-31", fundId: "f-pif", security: "SPK.NZ", side: "buy", quantity: 300_000, limitPrice: 3.42, status: "cancelled", broker: "Jarden", filledQty: 0, notes: "Cancelled — price target not reached" },
  { id: "ORD-007", date: "2026-03-28", fundId: "f-ghf", security: "BHP", side: "sell", quantity: 15_000, limitPrice: 44.50, status: "filled", broker: "Macquarie Securities", filledQty: 15_000 },
  { id: "ORD-008", date: "2026-04-01", fundId: "f-nzg", security: "MFT.NZ", side: "buy", quantity: 6_000, limitPrice: 65.50, status: "draft", broker: "Forsyth Barr", filledQty: 0 },
];

// ─── Pending Settlements ─────────────────────────────────────────────────────

export interface Settlement {
  id: string;
  tradeId: string;
  fundId: string;
  security: string;
  tradeDate: string;
  settlementDate: string;
  amount: number;
  currency: string;
  status: "pending" | "settled" | "failed" | "overdue";
  counterparty: string;
}

export const MOCK_SETTLEMENTS: Settlement[] = [
  { id: "SET-001", tradeId: "ORD-003", fundId: "f-pif", security: "NZGB31", tradeDate: "2026-04-01", settlementDate: "2026-04-03", amount: 7_590_000, currency: "NZD", status: "pending", counterparty: "ANZ Markets" },
  { id: "SET-002", tradeId: "ORD-005", fundId: "f-ghf", security: "MSFT", tradeDate: "2026-03-31", settlementDate: "2026-04-02", amount: 1_368_120, currency: "USD", status: "pending", counterparty: "Interactive Brokers" },
  { id: "SET-003", tradeId: "ORD-007", fundId: "f-ghf", security: "BHP", tradeDate: "2026-03-28", settlementDate: "2026-04-01", amount: 729_750, currency: "AUD", status: "overdue", counterparty: "Macquarie Securities" },
  { id: "SET-004", tradeId: "TRD-085", fundId: "f-nzg", security: "FPH.NZ", tradeDate: "2026-03-27", settlementDate: "2026-03-31", amount: 1_248_000, currency: "NZD", status: "settled", counterparty: "Forsyth Barr" },
  { id: "SET-005", tradeId: "TRD-088", fundId: "f-nzg", security: "AIA.NZ", tradeDate: "2026-03-25", settlementDate: "2026-03-27", amount: 2_340_000, currency: "NZD", status: "settled", counterparty: "Jarden" },
  { id: "SET-006", tradeId: "TRD-091", fundId: "f-pif", security: "NZGB28", tradeDate: "2026-03-29", settlementDate: "2026-04-01", amount: 5_110_000, currency: "NZD", status: "failed", counterparty: "NZDMO" },
];

// ─── Cash Movements ──────────────────────────────────────────────────────────

export type CashMovementType = "investment" | "redemption" | "dividend" | "interest" | "fee" | "settlement";

export interface CashMovement {
  id: string;
  date: string;
  fundId: string;
  type: CashMovementType;
  amount: number;
  currency: string;
  counterparty: string;
  status: "pending" | "processed" | "failed";
  notes?: string;
}

export const MOCK_CASH_MOVEMENTS: CashMovement[] = [
  { id: "CM-001", date: "2026-04-01", fundId: "f-nzg", type: "investment", amount: 2_500_000, currency: "NZD", counterparty: "Wellington Super Fund", status: "processed" },
  { id: "CM-002", date: "2026-04-01", fundId: "f-pif", type: "redemption", amount: -1_800_000, currency: "NZD", counterparty: "NZ Retirement Trust", status: "pending" },
  { id: "CM-003", date: "2026-04-01", fundId: "f-pif", type: "investment", amount: 8_000_000, currency: "NZD", counterparty: "ACC", status: "processed" },
  { id: "CM-004", date: "2026-03-31", fundId: "f-ghf", type: "dividend", amount: 125_400, currency: "NZD", counterparty: "FPH.NZ", status: "processed" },
  { id: "CM-005", date: "2026-03-31", fundId: "f-nzg", type: "interest", amount: 48_200, currency: "NZD", counterparty: "ANZ Bank NZ", status: "processed" },
  { id: "CM-006", date: "2026-03-31", fundId: "f-pif", type: "fee", amount: -420_000, currency: "NZD", counterparty: "Altura Capital (Mgmt Fee)", status: "processed" },
  { id: "CM-007", date: "2026-03-28", fundId: "f-nzg", type: "redemption", amount: -5_200_000, currency: "NZD", counterparty: "Kiwisaver Provider A", status: "processed" },
  { id: "CM-008", date: "2026-03-28", fundId: "f-ghf", type: "settlement", amount: -413_000, currency: "NZD", counterparty: "Macquarie Securities", status: "pending" },
];

// ─── Cash Flow Forecasts ──────────────────────────────────────────────────────
// Structured forward cash flow entries — single source of truth for the PM cash section.
// Each entry has both an accrual_date (when recognised) and settlement_date (when cash moves).
// Fixed income / FX hedges also carry a maturity_date for cash flow modelling.

export interface CashFlowForecast {
  id: string;
  fund_id: string;
  type: CashFlowType;
  security_id?: string;
  security_name?: string;
  amount_nzd: number;         // positive = inflow, negative = outflow
  currency: string;
  amount_local: number;
  fx_rate: number;
  accrual_date: string;
  settlement_date: string;
  maturity_date?: string;     // Fixed Income / FX Hedges only
  notes?: string;
  status: "forecast" | "confirmed" | "settled" | "cancelled";
}

export const MOCK_CASH_FLOW_FORECASTS: CashFlowForecast[] = [
  // ── NZ Growth Fund ──────────────────────────────────────────────────────────
  // Trade settlements (T+2)
  { id: "CF-001", fund_id: "f-nzg", type: "order_sell", security_id: "s-fph", security_name: "FPH — Sell 50k", amount_nzd: 1_130_000, currency: "NZD", amount_local: 1_130_000, fx_rate: 1.0, accrual_date: "2026-04-01", settlement_date: "2026-04-03", status: "confirmed" },
  { id: "CF-002", fund_id: "f-nzg", type: "order_buy",  security_id: "s-mel", security_name: "MEL — Buy 80k",  amount_nzd: -488_000, currency: "NZD", amount_local: -488_000, fx_rate: 1.0, accrual_date: "2026-03-31", settlement_date: "2026-04-02", status: "confirmed" },
  // Dividends
  { id: "CF-003", fund_id: "f-nzg", type: "dividend", security_id: "s-mel", security_name: "MEL Dividend", amount_nzd: 120_000, currency: "NZD", amount_local: 120_000, fx_rate: 1.0, accrual_date: "2026-04-05", settlement_date: "2026-04-07", notes: "2H 2026 interim — $0.12/share", status: "forecast" },
  { id: "CF-004", fund_id: "f-nzg", type: "dividend", security_id: "s-aapl", security_name: "AAPL Dividend", amount_nzd: 39_024, currency: "USD", amount_local: 24_000, fx_rate: USD_NZD, accrual_date: "2026-04-10", settlement_date: "2026-04-15", notes: "Q2 2026 — $0.25/share", status: "forecast" },
  // Fixed income coupons
  { id: "CF-005", fund_id: "f-nzg", type: "coupon", security_id: "s-nzgb28", security_name: "NZGB28 Coupon", amount_nzd: 450_000, currency: "NZD", amount_local: 450_000, fx_rate: 1.0, accrual_date: "2026-04-15", settlement_date: "2026-04-15", maturity_date: "2028-04-15", notes: "4.50% semi-annual coupon", status: "forecast" },
  { id: "CF-006", fund_id: "f-nzg", type: "coupon", security_id: "s-nzgb31", security_name: "NZGB31 Coupon", amount_nzd: 250_000, currency: "NZD", amount_local: 250_000, fx_rate: 1.0, accrual_date: "2026-05-15", settlement_date: "2026-05-15", maturity_date: "2031-05-15", notes: "5.00% semi-annual coupon", status: "forecast" },
  // Investor subscription
  { id: "CF-007", fund_id: "f-nzg", type: "subscription", security_name: "Wellington Super Fund", amount_nzd: 2_500_000, currency: "NZD", amount_local: 2_500_000, fx_rate: 1.0, accrual_date: "2026-04-01", settlement_date: "2026-04-01", status: "confirmed" },
  // Management fee
  { id: "CF-008", fund_id: "f-nzg", type: "management_fee", security_name: "Q1 2026 Mgmt Fee", amount_nzd: -362_000, currency: "NZD", amount_local: -362_000, fx_rate: 1.0, accrual_date: "2026-04-07", settlement_date: "2026-04-07", notes: "1.0% p.a. pro-rated Q1", status: "forecast" },

  // ── Pacific Income Fund ──────────────────────────────────────────────────────
  { id: "CF-009", fund_id: "f-pif", type: "order_buy",  security_id: "s-nzgb31", security_name: "NZGB31 — Buy 75k", amount_nzd: -7_590_000, currency: "NZD", amount_local: -7_590_000, fx_rate: 1.0, accrual_date: "2026-04-01", settlement_date: "2026-04-03", status: "confirmed" },
  { id: "CF-010", fund_id: "f-pif", type: "coupon", security_id: "s-nzgb28", security_name: "NZGB28 Coupon", amount_nzd: 675_000, currency: "NZD", amount_local: 675_000, fx_rate: 1.0, accrual_date: "2026-04-15", settlement_date: "2026-04-15", maturity_date: "2028-04-15", notes: "4.50% semi-annual coupon", status: "forecast" },
  { id: "CF-011", fund_id: "f-pif", type: "coupon", security_id: "s-anzb", security_name: "ANZB Coupon", amount_nzd: 281_250, currency: "NZD", amount_local: 281_250, fx_rate: 1.0, accrual_date: "2026-04-20", settlement_date: "2026-04-22", maturity_date: "2027-04-20", notes: "Floating rate approx 5.25% p.a.", status: "forecast" },
  { id: "CF-012", fund_id: "f-pif", type: "fi_maturity", security_id: "s-wcdb", security_name: "WCDB Maturity", amount_nzd: 19_960_000, currency: "NZD", amount_local: 19_960_000, fx_rate: 1.0, accrual_date: "2026-06-30", settlement_date: "2026-06-30", maturity_date: "2026-06-30", notes: "Full principal repayment", status: "forecast" },
  { id: "CF-013", fund_id: "f-pif", type: "redemption", security_name: "NZ Retirement Trust", amount_nzd: -1_800_000, currency: "NZD", amount_local: -1_800_000, fx_rate: 1.0, accrual_date: "2026-04-01", settlement_date: "2026-04-03", status: "confirmed" },
  { id: "CF-014", fund_id: "f-pif", type: "subscription", security_name: "ACC", amount_nzd: 8_000_000, currency: "NZD", amount_local: 8_000_000, fx_rate: 1.0, accrual_date: "2026-04-01", settlement_date: "2026-04-01", status: "confirmed" },
  { id: "CF-015", fund_id: "f-pif", type: "management_fee", security_name: "Q1 2026 Mgmt Fee", amount_nzd: -218_625, currency: "NZD", amount_local: -218_625, fx_rate: 1.0, accrual_date: "2026-04-07", settlement_date: "2026-04-07", notes: "0.75% p.a. pro-rated Q1", status: "forecast" },

  // ── Global Hedge Fund ────────────────────────────────────────────────────────
  { id: "CF-016", fund_id: "f-ghf", type: "order_sell", security_id: "s-msft", security_name: "MSFT — Sell 2k", amount_nzd: 1_368_120, currency: "USD", amount_local: 841_400, fx_rate: USD_NZD, accrual_date: "2026-03-31", settlement_date: "2026-04-02", status: "confirmed" },
  { id: "CF-017", fund_id: "f-ghf", type: "fx_hedge_settlement", security_id: "s-nzdfwd", security_name: "NZD/USD 3M Fwd", amount_nzd: 960_000, currency: "NZD", amount_local: 960_000, fx_rate: 1.0, accrual_date: "2026-06-30", settlement_date: "2026-06-30", maturity_date: "2026-06-30", notes: "Gain on 3M forward at 0.618 vs 0.615 spot", status: "forecast" },
  { id: "CF-018", fund_id: "f-ghf", type: "coupon", security_id: "s-nzgb31", security_name: "NZGB31 Coupon", amount_nzd: 125_000, currency: "NZD", amount_local: 125_000, fx_rate: 1.0, accrual_date: "2026-05-15", settlement_date: "2026-05-15", maturity_date: "2031-05-15", notes: "5.00% semi-annual coupon", status: "forecast" },
  { id: "CF-019", fund_id: "f-ghf", type: "dividend", security_id: "s-fph", security_name: "FPH Dividend", amount_nzd: 40_000, currency: "NZD", amount_local: 40_000, fx_rate: 1.0, accrual_date: "2026-04-05", settlement_date: "2026-04-07", notes: "Interim dividend $0.10/share", status: "forecast" },
  { id: "CF-020", fund_id: "f-ghf", type: "management_fee", security_name: "Q1 2026 Mgmt Fee", amount_nzd: -155_250, currency: "NZD", amount_local: -155_250, fx_rate: 1.0, accrual_date: "2026-04-07", settlement_date: "2026-04-07", notes: "1.0% p.a. + 15% perf. fee pro-rated Q1", status: "forecast" },
];

export function getCashFlowsByFund(fundId: string): CashFlowForecast[] {
  return MOCK_CASH_FLOW_FORECASTS.filter((cf) => cf.fund_id === fundId);
}

// ─── Data Imports ─────────────────────────────────────────────────────────────

export type ImportStatus = "success" | "failed" | "processing" | "partial";

export interface ImportBatch {
  id: string;
  date: string;
  source: string;
  fileName: string;
  status: ImportStatus;
  rowsTotal: number;
  rowsProcessed: number;
  errors: number;
  errorLog?: string[];
}

export const MOCK_IMPORT_BATCHES: ImportBatch[] = [
  { id: "IMP-012", date: "2026-04-01 08:15", source: "NZX Market Data", fileName: "nzx_prices_20260401.csv", status: "success", rowsTotal: 184, rowsProcessed: 184, errors: 0 },
  { id: "IMP-011", date: "2026-03-31 08:12", source: "NZX Market Data", fileName: "nzx_prices_20260331.csv", status: "success", rowsTotal: 184, rowsProcessed: 184, errors: 0 },
  { id: "IMP-010", date: "2026-03-31 07:45", source: "Custodian — BNP Paribas", fileName: "bnp_holdings_20260331.csv", status: "partial", rowsTotal: 342, rowsProcessed: 338, errors: 4, errorLog: ["Row 87: Unknown security ISIN NZ12345678", "Row 122: FX rate missing for USD/NZD", "Row 201: Negative quantity not allowed", "Row 289: Fund code 'GHFX' not recognised"] },
  { id: "IMP-009", date: "2026-03-28 08:30", source: "NZX Market Data", fileName: "nzx_prices_20260328.csv", status: "success", rowsTotal: 184, rowsProcessed: 184, errors: 0 },
  { id: "IMP-008", date: "2026-03-27 16:00", source: "Bloomberg", fileName: "bloomberg_rates_20260327.csv", status: "failed", rowsTotal: 52, rowsProcessed: 0, errors: 52, errorLog: ["Authentication error: Bloomberg API key expired", "All 52 rows skipped due to connection failure"] },
  { id: "IMP-007", date: "2026-03-27 08:20", source: "Custodian — BNP Paribas", fileName: "bnp_holdings_20260327.csv", status: "success", rowsTotal: 338, rowsProcessed: 338, errors: 0 },
];

// ─── Daily Tasks ─────────────────────────────────────────────────────────────

export interface DailyTask {
  id: string;
  label: string;
  done: boolean;
  priority: "high" | "medium" | "low";
  dueTime?: string;
}

export const MOCK_DAILY_TASKS: DailyTask[] = [
  { id: "t1", label: "Review overnight price imports", done: true, priority: "high", dueTime: "08:30" },
  { id: "t2", label: "Reconcile T+2 settlements due today", done: false, priority: "high", dueTime: "10:00" },
  { id: "t3", label: "Process pending redemptions (2)", done: false, priority: "high", dueTime: "11:00" },
  { id: "t4", label: "Upload NAV to Disclose Register", done: false, priority: "medium", dueTime: "12:00" },
  { id: "t5", label: "Review overdue SET-003 with Macquarie", done: false, priority: "high" },
  { id: "t6", label: "Check Bloomberg API key renewal", done: false, priority: "medium" },
  { id: "t7", label: "Month-end fee accruals", done: true, priority: "medium" },
  { id: "t8", label: "Investor reporting — NZG Q1 factsheet draft", done: false, priority: "low" },
];

// ─── Compliance Rules ─────────────────────────────────────────────────────────

export type ComplianceRuleType = "concentration" | "asset_class" | "liquidity" | "custom";
export type ComplianceStatus = "pass" | "warning" | "breach";

export interface ComplianceRule {
  id: string;
  name: string;
  description: string;
  type: ComplianceRuleType;
  fundId: string | "all";
  severity: "high" | "medium" | "low";
  status: ComplianceStatus;
  lastChecked: string;
  threshold: string;
  currentValue: string;
}

export const MOCK_COMPLIANCE_RULES: ComplianceRule[] = [
  { id: "CR-001", name: "Single Issuer Concentration", description: "No single equity issuer to exceed 15% of fund NAV", type: "concentration", fundId: "f-nzg", severity: "high", status: "warning", lastChecked: "2026-04-01 09:00", threshold: "15%", currentValue: "13.4%" },
  { id: "CR-002", name: "Fixed Income Minimum", description: "Minimum 25% of NAV in investment-grade fixed income", type: "asset_class", fundId: "f-pif", severity: "high", status: "pass", lastChecked: "2026-04-01 09:00", threshold: "25%", currentValue: "46.8%" },
  { id: "CR-003", name: "Cash Minimum Buffer", description: "Minimum 5% cash balance at all times", type: "liquidity", fundId: "all", severity: "high", status: "breach", lastChecked: "2026-04-01 09:00", threshold: "5%", currentValue: "5.0% (NZG), 12.2% (PIF)" },
  { id: "CR-004", name: "Derivatives Limit", description: "Derivatives exposure not to exceed 5% of NAV", type: "concentration", fundId: "f-nzg", severity: "medium", status: "pass", lastChecked: "2026-04-01 09:00", threshold: "5%", currentValue: "1.8%" },
  { id: "CR-005", name: "Unlisted Securities Limit", description: "Maximum 10% in unlisted or illiquid securities", type: "liquidity", fundId: "all", severity: "high", status: "pass", lastChecked: "2026-04-01 09:00", threshold: "10%", currentValue: "0%" },
  { id: "CR-006", name: "Related Party Transactions", description: "All related-party transactions require compliance pre-approval", type: "custom", fundId: "all", severity: "high", status: "pass", lastChecked: "2026-04-01 09:00", threshold: "Pre-approved", currentValue: "Compliant" },
  { id: "CR-007", name: "FX Hedging Ratio", description: "Non-NZD exposure to be minimum 80% hedged", type: "custom", fundId: "f-pif", severity: "medium", status: "warning", lastChecked: "2026-04-01 09:00", threshold: "80%", currentValue: "74%" },
  { id: "CR-008", name: "Single Broker Concentration", description: "No single broker to receive more than 40% of commission", type: "custom", fundId: "all", severity: "low", status: "pass", lastChecked: "2026-04-01 09:00", threshold: "40%", currentValue: "32%" },
];

// ─── Compliance Check History ─────────────────────────────────────────────────

export interface ComplianceCheck {
  id: string;
  ruleId: string;
  date: string;
  status: ComplianceStatus;
  triggeredBy: string;
  notes?: string;
}

export const MOCK_COMPLIANCE_CHECKS: ComplianceCheck[] = [
  { id: "CC-024", ruleId: "CR-003", date: "2026-04-01 09:00", status: "breach", triggeredBy: "Automated daily check", notes: "NZG cash at boundary following large redemption" },
  { id: "CC-023", ruleId: "CR-001", date: "2026-04-01 09:00", status: "warning", triggeredBy: "Automated daily check", notes: "FPH.NZ at 13.4%, approaching 15% limit" },
  { id: "CC-022", ruleId: "CR-007", date: "2026-04-01 09:00", status: "warning", triggeredBy: "Automated daily check" },
  { id: "CC-021", ruleId: "CR-003", date: "2026-03-31 09:00", status: "pass", triggeredBy: "Automated daily check" },
  { id: "CC-020", ruleId: "CR-001", date: "2026-03-31 09:00", status: "pass", triggeredBy: "Automated daily check" },
];

// ─── Audit Log ────────────────────────────────────────────────────────────────

export type AuditAction = "create" | "update" | "delete" | "approve" | "reject" | "login" | "export" | "run_check";

export interface AuditEntry {
  id: string;
  timestamp: string;
  user: string;
  userRole: string;
  action: AuditAction;
  entity: string;
  entityId: string;
  details: string;
  oldValue?: string;
  newValue?: string;
}

export const MOCK_AUDIT_LOG: AuditEntry[] = [
  { id: "AL-098", timestamp: "2026-04-01 09:15", user: "Sarah Chen", userRole: "Compliance Officer", action: "run_check", entity: "compliance_rule", entityId: "CR-003", details: "Manual compliance check triggered for Cash Minimum Buffer" },
  { id: "AL-097", timestamp: "2026-04-01 09:00", user: "System", userRole: "system", action: "run_check", entity: "compliance_rule", entityId: "all", details: "Automated daily compliance check run" },
  { id: "AL-096", timestamp: "2026-04-01 08:45", user: "James Tait", userRole: "Portfolio Manager", action: "create", entity: "order", entityId: "ORD-008", details: "New buy order created for MFT.NZ — 6,000 shares", newValue: '{"security":"MFT.NZ","side":"buy","qty":6000,"limit":65.50}' },
  { id: "AL-095", timestamp: "2026-04-01 08:30", user: "System", userRole: "system", action: "create", entity: "import_batch", entityId: "IMP-012", details: "NZX price import completed — 184 rows processed" },
  { id: "AL-094", timestamp: "2026-04-01 08:15", user: "Lisa Park", userRole: "Operations", action: "update", entity: "settlement", entityId: "SET-003", details: "Settlement status updated", oldValue: "pending", newValue: "overdue" },
  { id: "AL-093", timestamp: "2026-03-31 16:42", user: "James Tait", userRole: "Portfolio Manager", action: "update", entity: "order", entityId: "ORD-002", details: "Order SPK.NZ partial fill updated", oldValue: '{"filledQty":0}', newValue: '{"filledQty":45000}' },
  { id: "AL-092", timestamp: "2026-03-31 15:10", user: "Sarah Chen", userRole: "Compliance Officer", action: "approve", entity: "order", entityId: "ORD-001", details: "Sell order FPH.NZ approved for execution" },
  { id: "AL-091", timestamp: "2026-03-31 14:30", user: "Tom Walker", userRole: "Operations", action: "create", entity: "cash_movement", entityId: "CM-006", details: "Q1 management fee processed — PIF" },
  { id: "AL-090", timestamp: "2026-03-31 12:00", user: "Lisa Park", userRole: "Operations", action: "export", entity: "settlement", entityId: "all", details: "Settlement report exported to CSV" },
  { id: "AL-089", timestamp: "2026-03-31 09:05", user: "Sarah Chen", userRole: "Compliance Officer", action: "login", entity: "session", entityId: "session-sc-442", details: "User login from 192.168.1.45" },
  { id: "AL-088", timestamp: "2026-03-28 14:22", user: "James Tait", userRole: "Portfolio Manager", action: "delete", entity: "order", entityId: "ORD-006", details: "Cancelled order removed from active blotter" },
  { id: "AL-087", timestamp: "2026-03-28 11:15", user: "Tom Walker", userRole: "Operations", action: "create", entity: "cash_movement", entityId: "CM-007", details: "Redemption processed for Kiwisaver Provider A — NZG $5.2M" },
];

// ─── Formatting Helpers ─────────────────────────────────────────────────────

export function formatNZD(amount: number, compact = false): string {
  if (compact) {
    if (Math.abs(amount) >= 1_000_000_000) return `$${(amount / 1_000_000_000).toFixed(2)}B`;
    if (Math.abs(amount) >= 1_000_000) return `$${(amount / 1_000_000).toFixed(1)}M`;
    if (Math.abs(amount) >= 1_000) return `$${(amount / 1_000).toFixed(0)}K`;
    return `$${amount.toFixed(0)}`;
  }
  return new Intl.NumberFormat("en-NZ", { style: "currency", currency: "NZD", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount);
}

export function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-NZ", { day: "2-digit", month: "short", year: "numeric" });
}
