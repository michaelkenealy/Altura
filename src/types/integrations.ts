// =============================================================================
// Altura — Data Integration Interfaces
//
// Vendor-agnostic abstractions for pricing feeds, corporate action feeds,
// and order routing. Each client brings their own vendor; Altura ships an
// adapter per vendor so the core OMS never knows which vendor is underneath.
//
// Strategy:
//   • Altura defines the canonical interfaces below.
//   • Each vendor ships as a named adapter implementing those interfaces.
//   • Client config determines which adapters are loaded at runtime.
//   • Adapters live server-side (Edge Functions / Supabase); the frontend
//     never calls vendor APIs directly.
// =============================================================================

// ─── Canonical Pricing Feed ───────────────────────────────────────────────────

/** A single price record, vendor-normalised. */
export interface PricingFeedEntry {
  ticker: string;
  isin?: string;
  exchange: string;
  currency: string;
  price_date: string;    // ISO date "YYYY-MM-DD"
  open?: number;
  high?: number;
  low?: number;
  close: number;
  volume?: number;
  bid?: number;
  ask?: number;
  mid?: number;
  is_realtime: boolean;  // true = intraday quote, false = end-of-day
  source_timestamp: string; // When the vendor produced this quote
}

/** FX rate record (spot). */
export interface FxRateFeedEntry {
  base_currency: string;    // e.g. "USD"
  quote_currency: string;   // e.g. "NZD"
  currency_pair: string;    // e.g. "USD/NZD"
  rate: number;             // Quote per 1 base
  bid?: number;
  ask?: number;
  rate_date: string;
  rate_type: "spot" | "forward";
  tenor?: string;           // For forward rates: "1M", "3M", etc.
  source_timestamp: string;
}

/** Corporate action data from the vendor feed. */
export interface CorporateActionFeedEntry {
  source_id: string;        // Vendor's internal ID for this action
  isin: string;
  ticker: string;
  action_type: string;      // Vendor's raw action type code
  announcement_date: string;
  ex_date?: string;
  record_date?: string;
  effective_date: string;
  description: string;
  details: Record<string, unknown>; // Vendor-specific raw fields
  source_timestamp: string;
}

/** Dividend data from the vendor feed. */
export interface DividendFeedEntry {
  source_id: string;
  isin: string;
  ticker: string;
  dividend_type: string;
  announcement_date?: string;
  ex_date: string;
  record_date: string;
  pay_date: string;
  amount_per_share: number;
  currency: string;
  franking_pct?: number;
  imputation_credit?: number;
  source_timestamp: string;
}

/**
 * Vendor-agnostic pricing feed interface.
 * Every vendor adapter implements this.
 */
export interface PricingFeed {
  vendor_name: string;
  vendor_id: string;

  /** Fetch end-of-day prices for a list of identifiers. */
  fetchEodPrices(
    identifiers: string[],         // Tickers or ISINs
    price_date: string,            // "YYYY-MM-DD"
    exchange?: string
  ): Promise<PricingFeedEntry[]>;

  /** Fetch real-time / intraday quotes (if supported). */
  fetchRealtimeQuotes?(
    identifiers: string[]
  ): Promise<PricingFeedEntry[]>;

  /** Fetch FX rates for a list of currency pairs. */
  fetchFxRates(
    pairs: string[],               // e.g. ["NZD/USD", "NZD/AUD"]
    rate_type?: "spot" | "forward",
    tenors?: string[]
  ): Promise<FxRateFeedEntry[]>;

  /** Fetch corporate actions for a security since a given date. */
  fetchCorporateActions(
    identifiers: string[],
    since_date: string
  ): Promise<CorporateActionFeedEntry[]>;

  /** Fetch dividend data for a security. */
  fetchDividends(
    identifiers: string[],
    since_date: string
  ): Promise<DividendFeedEntry[]>;

  /** Health check — returns true if the feed is reachable. */
  ping(): Promise<boolean>;
}

// ─── Order Routing Interface ──────────────────────────────────────────────────

/** Order instruction sent to a broker or ECN. */
export interface OrderRoutingMessage {
  routing_id: string;         // Internal Altura reference
  fund_id: string;
  security_isin: string;
  security_ticker: string;
  exchange: string;
  currency: string;
  side: "BUY" | "SELL";
  order_type: "MARKET" | "LIMIT" | "STOP" | "STOP_LIMIT";
  quantity: number;
  limit_price?: number;
  stop_price?: number;
  time_in_force: "DAY" | "GTC" | "IOC" | "FOK";
  broker_account?: string;    // Broker's client account number
  trader_id?: string;
  notes?: string;
  submitted_at: string;
}

/** Fill notification received back from the broker / ECN. */
export interface OrderFillNotification {
  broker_execution_id: string; // Broker's own execution reference
  routing_id: string;          // Matches OrderRoutingMessage.routing_id
  fill_quantity: number;
  fill_price: number;
  fill_time: string;
  commission: number;
  currency: string;
  is_final: boolean;           // true = fully filled, false = partial fill
}

/**
 * Broker / ECN order routing abstraction.
 * v1 implementation: internal state change (no real FIX/EMSX connection).
 * Future: EMSX adapter (Bloomberg), FIX 4.4/5.0 adapter, IRESS DMA adapter.
 */
export interface OrderRoutingInterface {
  broker_name: string;
  protocol: "internal" | "fix_4_4" | "fix_5_0" | "emsx" | "iress_dma" | "api_rest";

  /** Submit an order. Returns broker's acknowledgement reference. */
  submitOrder(
    message: OrderRoutingMessage
  ): Promise<{ broker_order_id: string; acknowledged_at: string }>;

  /** Cancel an in-flight order. */
  cancelOrder(
    broker_order_id: string,
    reason?: string
  ): Promise<{ cancelled: boolean; cancelled_at: string }>;

  /** Request current status of an order from the broker. */
  getOrderStatus(
    broker_order_id: string
  ): Promise<{
    broker_order_id: string;
    status: "open" | "partial" | "filled" | "cancelled" | "rejected";
    filled_quantity: number;
    avg_fill_price?: number;
  }>;

  /** Subscribe to fill notifications (streaming). */
  onFill(
    callback: (fill: OrderFillNotification) => void
  ): void;

  ping(): Promise<boolean>;
}

// ─── Vendor Adapter Stubs ─────────────────────────────────────────────────────

/**
 * FactSet Adapter
 *
 * What FactSet provides:
 *   - End-of-day pricing (global coverage including NZX, ASX, NASDAQ, NYSE)
 *   - Reference data (security master, corporate hierarchy)
 *   - Corporate actions feed (splits, mergers, dividends)
 *   - Fundamentals (earnings, financials, estimates)
 *   - Portfolio analytics (risk, attribution)
 *   - Real-time quotes NOT included in standard licence — upgrade required
 *
 * Authentication: API key + OAuth2
 * Rate limits: varies by subscription tier
 *
 * Typical Altura client profile: large institutional managers
 */
export type FactSetAdapter = PricingFeed & {
  vendor_name: "FactSet";
  vendor_id: "factset";
  /** FactSet-specific: fetch risk factor exposures. */
  fetchRiskFactors?(securities: string[], model: "USE4" | "AXNZ"): Promise<unknown>;
  /** FactSet-specific: fetch consensus estimates. */
  fetchEstimates?(securities: string[], period: string): Promise<unknown>;
};

/**
 * Bloomberg Adapter
 *
 * What Bloomberg provides:
 *   - Real-time and end-of-day pricing (best coverage globally)
 *   - FX rates (spot and forwards, all pairs)
 *   - Reference data (security master, ISIN lookup)
 *   - Corporate actions and dividends
 *   - Fixed income analytics (yield curves, duration, convexity)
 *   - News and events
 *   - EMSX — Electronic order management (order routing to brokers)
 *   - Bloomberg API (BLPAPI): desktop, server, B-PIPE
 *
 * Authentication: Bloomberg Anywhere licence + server BLPAPI key
 * Note: High cost — typically only for larger managers ($20K+/year)
 *
 * Order routing: via EMSX (implements OrderRoutingInterface with protocol = "emsx")
 */
export type BloombergAdapter = PricingFeed & {
  vendor_name: "Bloomberg";
  vendor_id: "bloomberg";
  /** Bloomberg EMSX order routing. */
  orderRouting: OrderRoutingInterface & { protocol: "emsx" };
  /** Bloomberg-specific: fetch yield curve. */
  fetchYieldCurve?(curve_id: string, date: string): Promise<unknown>;
  /** Bloomberg-specific: fetch bond analytics. */
  fetchBondAnalytics?(identifiers: string[]): Promise<unknown>;
};

/**
 * Refinitiv (LSEG) Adapter
 *
 * What Refinitiv / LSEG Data & Analytics provides:
 *   - Real-time and end-of-day pricing
 *   - FX rates and forward curves
 *   - Reference data (RIC codes, security master)
 *   - Corporate actions and dividends
 *   - Fixed income and credit data
 *   - News, research, events
 *   - Elektron (streaming data platform)
 *   - Eikon / Workspace (desktop terminal — less relevant for API integration)
 *
 * Authentication: LSEG App Key (OAuth2)
 * Primary identifier: RIC code (e.g. "FPH.NZ", "CSL.AX")
 *
 * NZ relevance: Good NZX/ASX coverage; Refinitiv common among NZ institutions
 */
export type RefinitivAdapter = PricingFeed & {
  vendor_name: "Refinitiv";
  vendor_id: "refinitiv";
  /** Refinitiv-specific: fetch RIC codes by ISIN. */
  lookupRic?(isins: string[]): Promise<Record<string, string>>;
  /** Refinitiv-specific: fetch credit default swap spreads. */
  fetchCdsData?(identifiers: string[]): Promise<unknown>;
};

/**
 * IRESS Adapter
 *
 * What IRESS provides (highly relevant for NZ boutique managers):
 *   - Real-time NZX and ASX market data (Level 1 & 2)
 *   - End-of-day prices for NZ and AU markets
 *   - Corporate actions (NZX and ASX)
 *   - DMA (Direct Market Access) order routing to NZX and ASX
 *   - Portfolio management tools (XPLAN, Viewpoint)
 *   - Fund administration data feeds
 *
 * Authentication: IRESS API credentials (username/password + API key)
 * Order routing: IRESS DMA (implements OrderRoutingInterface with protocol = "iress_dma")
 *
 * IRESS is the most common data and order routing provider for NZ boutiques
 * (Forsyth Barr, Craigs Investment Partners, Jarden all support IRESS DMA)
 */
export type IRESSAdapter = PricingFeed & {
  vendor_name: "IRESS";
  vendor_id: "iress";
  /** IRESS DMA order routing to NZX/ASX. */
  orderRouting: OrderRoutingInterface & { protocol: "iress_dma" };
  /** IRESS-specific: fetch Level 2 market depth. */
  fetchMarketDepth?(ticker: string, exchange: "NZX" | "ASX"): Promise<unknown>;
  /** IRESS-specific: fetch NZX announcements. */
  fetchNzxAnnouncements?(ticker: string, since: string): Promise<unknown>;
};

// ─── Integration Registry ─────────────────────────────────────────────────────

/** Supported vendor IDs (for config and factory lookup). */
export type VendorId = "factset" | "bloomberg" | "refinitiv" | "iress" | "manual";

/**
 * Per-organisation integration configuration.
 * Stored in organizations.settings.integrations in the database.
 */
export interface IntegrationConfig {
  vendor_id: VendorId;
  enabled: boolean;
  /** What this vendor is used for in this organisation. */
  used_for: Array<
    | "pricing_eod"
    | "pricing_realtime"
    | "fx_rates"
    | "corporate_actions"
    | "dividends"
    | "order_routing"
    | "reference_data"
    | "fixed_income_analytics"
  >;
  /** Encrypted credential reference (resolved server-side from Supabase Vault). */
  credential_secret_name: string;
  /** Optional per-vendor settings (exchange lists, subscribed data sets, etc.). */
  settings?: Record<string, unknown>;
}
