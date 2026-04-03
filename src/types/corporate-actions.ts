// =============================================================================
// Altura — Corporate Actions & Dividends
// Data model for mandatory/voluntary corporate actions and dividend capture.
// =============================================================================

// ─── Corporate Actions ────────────────────────────────────────────────────────

/** Mandatory actions — applied automatically without PM election. */
export type MandatoryCorpActionType =
  | "stock_split"
  | "reverse_split"
  | "consolidation"
  | "merger"
  | "acquisition"
  | "spin_off"
  | "name_change"
  | "ticker_change"
  | "capital_reduction"
  | "delisting";

/** Voluntary actions — PM must make an election before the deadline. */
export type VoluntaryCorpActionType =
  | "rights_issue"
  | "takeover_bid"
  | "share_buyback"
  | "dividend_reinvestment_plan"
  | "convertible_bond_conversion";

export type CorporateActionType = MandatoryCorpActionType | VoluntaryCorpActionType;

/**
 * Processing lifecycle:
 *   announced → classified → pending_decision (voluntary) → elected → processing → applied
 *                                                                                 → cancelled
 */
export type CorporateActionStatus =
  | "announced"        // Received from data vendor or custodian
  | "classified"       // Internal team has classified type and impact
  | "pending_decision" // Voluntary action awaiting PM election
  | "elected"          // PM has submitted their election
  | "processing"       // Being applied to holdings in back office
  | "applied"          // Holdings updated, positions reconciled
  | "cancelled";       // Action cancelled by the company

export type CorporateActionSource =
  | "bloomberg"
  | "factset"
  | "refinitiv"
  | "iress"
  | "custodian"  // e.g. BNP Paribas
  | "manual";

export interface CorporateAction {
  id: string;
  security_id: string;
  security_ticker: string;
  security_name: string;
  action_type: CorporateActionType;
  is_mandatory: boolean;

  // Key dates
  announcement_date: string;
  ex_date?: string;          // Security goes ex-entitlement
  record_date?: string;      // Registered shareholders at this date receive the action
  effective_date: string;    // When the action takes effect on exchanges
  election_deadline?: string; // Voluntary actions only

  status: CorporateActionStatus;
  source: CorporateActionSource;

  // Human-readable description
  description: string;

  // Split / consolidation
  ratio_new?: number;              // e.g. 2 in a 2-for-1 split
  ratio_old?: number;              // e.g. 1 in a 2-for-1 split

  // Merger / acquisition / spin-off
  new_security_id?: string;
  new_security_ticker?: string;
  acquirer_name?: string;
  cash_component_per_share?: number;
  cash_currency?: string;
  exchange_ratio?: number;          // New shares per existing share

  // Name / ticker change
  new_name?: string;
  new_ticker?: string;

  // Rights issue
  rights_ratio?: number;            // New shares per existing (e.g. 0.2 for 1-in-5)
  rights_price?: number;            // Subscription price per new share
  rights_currency?: string;
  theoretical_ex_rights_price?: number; // TERP

  // Voluntary election default (if PM doesn't act)
  default_election?: "take_up" | "lapse" | "sell";

  // P&L impact — adjustment factors applied to historical price/quantity series
  price_adjustment_factor?: number;    // Multiply historical prices by this (e.g. 0.5 for 2:1 split)
  quantity_adjustment_factor?: number; // Multiply historical quantities by this (e.g. 2.0 for 2:1 split)

  // Processing trail
  processed_by?: string;
  processed_at?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

/** Per-fund election for a voluntary corporate action. */
export interface CorporateActionElection {
  id: string;
  corporate_action_id: string;
  fund_id: string;
  election: "take_up" | "lapse" | "sell" | "partial";
  quantity_elected?: number;        // For partial elections
  elected_by: string;               // User ID
  elected_at: string;
  compliance_approved: boolean;
  compliance_approved_by?: string;
  compliance_approved_at?: string;
  notes?: string;
}

// ─── Price Adjustments ────────────────────────────────────────────────────────

/**
 * Back-adjustment record applied to historical price series.
 * Required so that P&L calculations remain consistent across corporate actions.
 * Extends the conceptual PriceAdjustment type (referenced in finance.ts intent).
 */
export interface PriceAdjustment {
  id: string;
  security_id: string;
  corporate_action_id?: string;
  dividend_id?: string;
  adjustment_date: string;
  adjustment_type:
    | "stock_split"
    | "consolidation"
    | "rights_issue"
    | "dividend"    // Dividend-adjusted price series (total return)
    | "spin_off"
    | "other";
  price_factor: number;    // Multiply historical prices by this
  quantity_factor: number; // Multiply historical quantities by this
  notes?: string;
}

// ─── Dividends ────────────────────────────────────────────────────────────────

export type DividendType =
  | "ordinary"
  | "special"
  | "interim"
  | "final"
  | "capital_return"
  | "return_of_capital";

/**
 * Dividend flow:
 *   announced → confirmed → ex_date_passed → record_date_passed → paid
 */
export type DividendStatus =
  | "announced"
  | "confirmed"
  | "ex_date_passed"
  | "record_date_passed"
  | "paid"
  | "cancelled";

export type DividendSource =
  | "bloomberg"
  | "factset"
  | "refinitiv"
  | "iress"
  | "manual";

export interface Dividend {
  id: string;
  security_id: string;
  security_ticker: string;
  security_name: string;
  dividend_type: DividendType;

  // Key dates
  announcement_date?: string;
  ex_date: string;
  record_date: string;
  pay_date: string;

  // Amount
  amount_per_share: number;
  currency: string;

  // Australian franking credits (ASX stocks)
  franking_pct?: number;               // 0–100
  franking_credit_per_share?: number;  // Franking credit per share

  // NZ imputation credits
  imputation_credit_per_share?: number;

  // Withholding tax rates applied by source country
  nz_withholding_tax_pct?: number;
  au_withholding_tax_pct?: number;

  status: DividendStatus;
  source: DividendSource;

  // Link to cash flow forecast for treasury planning
  cash_flow_forecast_id?: string;

  created_at: string;
  updated_at: string;
}

/** Per-fund dividend receipt — the actual cash received. */
export interface DividendReceipt {
  id: string;
  dividend_id: string;
  fund_id: string;

  // Holding snapshot at record date
  quantity_on_record_date: number;

  // Cash amounts
  gross_amount_local: number;
  withholding_tax_local: number;
  net_amount_local: number;
  fx_rate: number;            // Local currency to NZD at pay date
  net_amount_nzd: number;

  // Franking credit value for Australian dividends (NZD equivalent)
  franking_credit_nzd?: number;

  currency: string;
  status: "projected" | "confirmed" | "received" | "reinvested";
  received_date?: string;
  cash_movement_id?: string; // Link to CashMovement when cash is received
}
