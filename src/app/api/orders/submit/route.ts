/**
 * POST /api/orders/submit
 *
 * Stub for the orders-submit Edge Function.
 * Production: validates order, runs investable universe check,
 * kicks off compliance evaluation, persists to Supabase.
 *
 * Supabase Edge Function intention:
 *   - Validate authenticated user has 'trader' or 'portfolio_manager' role
 *   - Run checkInvestableUniverse() — hard reject if failed
 *   - Insert order with status 'draft'
 *   - Call evaluateOrderCompliance() against active ComplianceEngineRules
 *   - If auto_approved → set status 'approved'; else 'pending_compliance'
 *   - Insert compliance_results row
 *   - Insert audit_log entry
 */

import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  // TODO: replace with Supabase Edge Function invocation
  return NextResponse.json(
    {
      message: "orders-submit stub — not yet connected to Supabase Edge Function",
      received: body,
    },
    { status: 501 }
  );
}
