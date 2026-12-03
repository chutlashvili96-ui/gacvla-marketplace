import { createVerify } from "node:crypto";
import { NextResponse } from "next/server";
import { bogCallbackPublicKey, getBogAccessToken, getBogPaymentDetails } from "@/lib/payments/bog";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { logError } from "@/lib/log";

interface BogCallback {
  event?: string;
  body?: { order_id?: string };
}

function toAmount(value: string | undefined) {
  if (value === undefined || value === null || value === "") return null;
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : null;
}

/**
 * BOG payment status callback.
 * The signed body only tells us WHICH order changed; the actual status and
 * amounts are always re-read from BOG's receipt API and then applied in one
 * database transaction by public.apply_bog_payment_status (migration 0006).
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("Callback-Signature");
  if (!signature) return new NextResponse("Missing callback signature", { status: 401 });

  try {
    const verifier = createVerify("RSA-SHA256");
    verifier.update(rawBody, "utf8");
    verifier.end();
    if (!verifier.verify(bogCallbackPublicKey, signature, "base64")) {
      return new NextResponse("Invalid callback signature", { status: 401 });
    }
  } catch {
    return new NextResponse("Invalid callback signature", { status: 401 });
  }

  let callback: BogCallback;
  try {
    callback = JSON.parse(rawBody) as BogCallback;
  } catch {
    return new NextResponse("Invalid callback payload", { status: 400 });
  }
  const providerOrderId = callback.body?.order_id;
  if (callback.event !== "order_payment" || !providerOrderId) {
    return new NextResponse("Invalid callback event", { status: 400 });
  }

  try {
    const admin = createSupabaseAdminClient();
    if (!admin) return new NextResponse("Payment service is not configured", { status: 503 });

    const { data: order, error: lookupError } = await admin.from("market_orders")
      .select("id")
      .eq("provider_order_id", providerOrderId)
      .maybeSingle<{ id: string }>();
    if (lookupError) throw new Error(`Order lookup failed (${lookupError.code})`);
    if (!order) return new NextResponse("Order not found", { status: 404 });

    const details = await getBogPaymentDetails(await getBogAccessToken(), providerOrderId);
    if (details.order_id !== providerOrderId || details.external_order_id !== order.id) {
      return new NextResponse("Payment reference mismatch", { status: 400 });
    }
    if (details.purchase_units?.currency_code !== "GEL") {
      return new NextResponse("Payment currency mismatch", { status: 400 });
    }

    const { data: outcome, error: applyError } = await admin.rpc("apply_bog_payment_status", {
      p_provider_order_id: providerOrderId,
      p_order_status: details.order_status?.key ?? null,
      p_split_status: details.split?.split_status ?? null,
      p_request_amount: toAmount(details.purchase_units?.request_amount),
      p_refund_amount: toAmount(details.purchase_units?.refund_amount),
    });
    if (applyError) throw new Error(`Could not apply payment status (${applyError.code})`);
    if (outcome === "amount_mismatch") return new NextResponse("Payment amount mismatch", { status: 400 });
    if (outcome === "not_found") return new NextResponse("Order not found", { status: 404 });
    if (outcome === "needs_review") logError("BOG late payment needs admin review", { orderId: order.id });

    return new NextResponse(null, { status: 200 });
  } catch (error) {
    logError("BOG callback processing failed", error);
    return new NextResponse("Callback processing failed", { status: 500 });
  }
}
