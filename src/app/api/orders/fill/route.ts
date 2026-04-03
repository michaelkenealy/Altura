/**
 * POST /api/orders/fill
 *
 * Stub for the orders-fill Edge Function.
 * Production: records a partial or full fill notification from the broker,
 * updates order status and position/cash.
 *
 * Supabase Edge Function intention:
 *   - Validate caller has 'trader' or 'operations' role (or is a service account)
 *   - Validate order is in status 'sent_to_broker' or 'partially_filled'
 *   - Insert order_fills row
 *   - Recompute filled_quantity vs original_quantity
 *     - partially_filled → 'partially_filled'
 *     - fully filled → 'filled'
 *   - Update holdings table (increase/decrease quantity + book cost)
 *   - Insert cash_flows row for settlement obligation
 *   - If filled → schedule settlement at T+2 (NZ/AU) or T+1 (US)
 *   - Insert audit_log entry
 */

import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body?.order_id || !body?.fill_qty || !body?.fill_price) {
    return NextResponse.json(
      { error: "order_id, fill_qty, and fill_price are required" },
      { status: 400 }
    );
  }

  // TODO: replace with Supabase Edge Function invocation
  return NextResponse.json(
    {
      message: "orders-fill stub — not yet connected to Supabase Edge Function",
      order_id: body.order_id,
      fill_qty: body.fill_qty,
      fill_price: body.fill_price,
    },
    { status: 501 }
  );
}
