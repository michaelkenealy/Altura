/**
 * POST /api/compliance/evaluate
 *
 * Stub for the orders-compliance-evaluate Edge Function.
 * Production: re-evaluates a pending order against active rules,
 * updates compliance_results, notifies reviewer.
 *
 * Supabase Edge Function intention:
 *   - Validate caller has 'compliance_officer' or 'admin' role
 *   - Fetch order + current active ComplianceEngineRules from DB
 *   - Run evaluateOrderCompliance()
 *   - Update compliance_results row
 *   - If requires_approval → notify compliance team via pg_notify / Realtime
 *   - Insert audit_log entry
 *
 * POST /api/compliance/review  (reviewer approve/reject)
 *   - Separate action handled by the orders-compliance-review function
 *   - Updates order status: 'approved' | 'rejected'
 *   - Records reviewer_id + reviewed_at in compliance_results
 */

import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body?.order_id) {
    return NextResponse.json({ error: "order_id required" }, { status: 400 });
  }

  // TODO: replace with Supabase Edge Function invocation
  return NextResponse.json(
    {
      message: "orders-compliance-evaluate stub — not yet connected to Supabase Edge Function",
      order_id: body.order_id,
    },
    { status: 501 }
  );
}
