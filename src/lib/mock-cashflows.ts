// =============================================================================
// Altura Mock Cash Flow Data
// Used by Buyside portfolio view for cash flow forecasting.
// =============================================================================

import type { CashFlowItem, CashProjectionDay } from "@/types/finance";

// ─── Individual Cash Flow Items ─────────────────────────────────────────────

export const MOCK_CASHFLOW_ITEMS: CashFlowItem[] = [
  // Order settlements
  { id: "cf-001", fund_id: "f-nzg", type: "order_settlement", accrual_date: "2026-03-28", settlement_date: "2026-04-01", amount: -4_420_000, currency: "NZD", amount_nzd: -4_420_000, counterparty: "Forsyth Barr", reference_id: "t-001", reference_type: "transaction", status: "confirmed" },
  { id: "cf-002", fund_id: "f-pif", type: "order_settlement", accrual_date: "2026-03-28", settlement_date: "2026-04-01", amount: -5_110_000, currency: "NZD", amount_nzd: -5_110_000, counterparty: "ANZ Markets", reference_id: "t-004", reference_type: "transaction", status: "confirmed" },
  { id: "cf-003", fund_id: "f-ghf", type: "order_settlement", accrual_date: "2026-03-27", settlement_date: "2026-04-01", amount: -1_360_276, currency: "USD", amount_nzd: -2_211_809, counterparty: "Interactive Brokers", reference_id: "t-006", reference_type: "transaction", status: "confirmed" },

  // Stock settlements (T+2)
  { id: "cf-004", fund_id: "f-nzg", type: "stock_settlement", accrual_date: "2026-03-31", settlement_date: "2026-04-02", amount: 2_646_000, currency: "NZD", amount_nzd: 2_646_000, counterparty: "Craigs Investment Partners", reference_id: "t-002", reference_type: "transaction", status: "confirmed", notes: "ATM sell settlement" },
  { id: "cf-005", fund_id: "f-pif", type: "stock_settlement", accrual_date: "2026-03-31", settlement_date: "2026-04-02", amount: -1_610_000, currency: "NZD", amount_nzd: -1_610_000, counterparty: "Forsyth Barr", reference_id: "o-003", reference_type: "order", status: "projected" },

  // Dividends
  { id: "cf-006", fund_id: "f-nzg", type: "dividend", accrual_date: "2026-03-28", settlement_date: "2026-04-03", amount: 420_000, currency: "NZD", amount_nzd: 420_000, counterparty: "FPH.NZ", reference_type: "dividend", status: "confirmed", notes: "FPH interim dividend — $0.35 × 1.2M shares" },
  { id: "cf-007", fund_id: "f-ghf", type: "dividend", accrual_date: "2026-03-28", settlement_date: "2026-04-03", amount: 140_000, currency: "NZD", amount_nzd: 140_000, counterparty: "FPH.NZ", reference_type: "dividend", status: "confirmed", notes: "FPH interim dividend — $0.35 × 400K shares" },
  { id: "cf-008", fund_id: "f-nzg", type: "dividend", accrual_date: "2026-04-01", settlement_date: "2026-04-07", amount: 240_000, currency: "NZD", amount_nzd: 240_000, counterparty: "MEL.NZ", reference_type: "dividend", status: "projected", notes: "MEL quarterly dividend — estimated" },

  // Coupon (fixed income)
  { id: "cf-009", fund_id: "f-pif", type: "coupon", accrual_date: "2026-04-01", settlement_date: "2026-04-04", amount: 684_375, currency: "NZD", amount_nzd: 684_375, counterparty: "NZDMO", reference_type: "coupon", status: "confirmed", notes: "NZGB28 semi-annual coupon — 4.50% × $30.4M face" },
  { id: "cf-010", fund_id: "f-nzg", type: "coupon", accrual_date: "2026-04-01", settlement_date: "2026-04-04", amount: 450_000, currency: "NZD", amount_nzd: 450_000, counterparty: "NZDMO", reference_type: "coupon", status: "confirmed", notes: "NZGB28 semi-annual coupon — 4.50% × $20M face" },

  // Capital calls / outflows
  { id: "cf-011", fund_id: "f-nzg", type: "investment", accrual_date: "2026-04-01", settlement_date: "2026-04-01", amount: 2_500_000, currency: "NZD", amount_nzd: 2_500_000, counterparty: "Wellington Super Fund", reference_type: "manual", status: "confirmed" },
  { id: "cf-012", fund_id: "f-pif", type: "redemption", accrual_date: "2026-04-01", settlement_date: "2026-04-03", amount: -1_800_000, currency: "NZD", amount_nzd: -1_800_000, counterparty: "NZ Retirement Trust", reference_type: "manual", status: "confirmed" },
  { id: "cf-013", fund_id: "f-pif", type: "investment", accrual_date: "2026-04-01", settlement_date: "2026-04-01", amount: 8_000_000, currency: "NZD", amount_nzd: 8_000_000, counterparty: "ACC", reference_type: "manual", status: "confirmed" },
  { id: "cf-014", fund_id: "f-nzg", type: "capital_outflow", accrual_date: "2026-03-31", settlement_date: "2026-04-02", amount: -5_200_000, currency: "NZD", amount_nzd: -5_200_000, counterparty: "Kiwisaver Provider A", reference_type: "manual", status: "settled" },

  // Fees
  { id: "cf-015", fund_id: "f-pif", type: "fee", accrual_date: "2026-03-31", settlement_date: "2026-04-01", amount: -420_000, currency: "NZD", amount_nzd: -420_000, counterparty: "Altura Capital (Mgmt Fee)", reference_type: "manual", status: "confirmed" },

  // FX settlement
  { id: "cf-016", fund_id: "f-ghf", type: "fx_settlement", accrual_date: "2026-03-28", settlement_date: "2026-04-02", amount: -960_000, currency: "NZD", amount_nzd: -960_000, counterparty: "ANZ FX Desk", reference_type: "manual", status: "confirmed", notes: "NZD/USD forward rollover" },

  // Interest
  { id: "cf-017", fund_id: "f-nzg", type: "interest", accrual_date: "2026-03-31", settlement_date: "2026-04-01", amount: 48_200, currency: "NZD", amount_nzd: 48_200, counterparty: "ANZ Bank NZ", reference_type: "manual", status: "settled" },
];

// ─── Build Projections ──────────────────────────────────────────────────────

function buildProjections(fundId: string, openingBalance: number): CashProjectionDay[] {
  const dates = ["2026-04-01", "2026-04-02", "2026-04-03", "2026-04-04", "2026-04-07"];
  const items = MOCK_CASHFLOW_ITEMS.filter((i) => i.fund_id === fundId);

  let balance = openingBalance;
  return dates.map((date) => {
    const dayItems = items.filter((i) => i.settlement_date === date);
    const inflows = dayItems.filter((i) => i.amount_nzd > 0).reduce((s, i) => s + i.amount_nzd, 0);
    const outflows = dayItems.filter((i) => i.amount_nzd < 0).reduce((s, i) => s + i.amount_nzd, 0);
    const opening = balance;
    balance = opening + inflows + outflows;

    return {
      date,
      opening_balance: opening,
      inflows,
      outflows: Math.abs(outflows),
      net_settlements: inflows + outflows,
      projected_balance: balance,
      items: dayItems,
    };
  });
}

export const MOCK_PROJECTIONS: Record<string, CashProjectionDay[]> = {
  "f-nzg": buildProjections("f-nzg", 7_250_000),
  "f-pif": buildProjections("f-pif", 8_700_000),
  "f-ghf": buildProjections("f-ghf", 6_200_000),
};
