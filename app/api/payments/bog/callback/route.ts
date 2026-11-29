import { createVerify } from "node:crypto";
import { NextResponse } from "next/server";
import { bogCallbackPublicKey, getBogAccessToken, getBogPaymentDetails } from "@/lib/payments/bog";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

interface BogCallback {
  event?: string;
  body?: { order_id?: string };
}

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
      .select("id,amount_gel,status,seller_id,listing_id,provider_order_id")
      .eq("provider_order_id", providerOrderId)
      .maybeSingle();
    if (lookupError) throw new Error(`Order lookup failed (${lookupError.code})`);
    if (!order) return new NextResponse("Order not found", { status: 404 });

    const details = await getBogPaymentDetails(await getBogAccessToken(), providerOrderId);
    if (details.order_id !== providerOrderId || details.external_order_id !== order.id) {
      return new NextResponse("Payment reference mismatch", { status: 400 });
    }
    const requestedAmount = Number(details.purchase_units?.request_amount);
    if (details.purchase_units?.currency_code !== "GEL" || requestedAmount !== Number(order.amount_gel)) {
      return new NextResponse("Payment amount mismatch", { status: 400 });
    }

    const orderStatus = details.order_status?.key;
    const splitStatus = details.split?.split_status;
    const eventKey = `${providerOrderId}:${orderStatus ?? "unknown"}:${splitStatus ?? "none"}`;
    await admin.from("payment_events").upsert({
      order_id: order.id,
      provider: "bog",
      provider_event_id: eventKey,
      event_type: `${orderStatus ?? "unknown"}:${splitStatus ?? "none"}`,
    }, { onConflict: "provider_event_id", ignoreDuplicates: true });

    if (orderStatus === "completed") {
      const isSplitDone = splitStatus === "completed";
      const { error } = await admin.from("market_orders").update({
        status: "paid",
        paid_at: order.status === "pending_payment" ? new Date().toISOString() : undefined,
        seller_payout_status: isSplitDone ? "completed" : splitStatus === "rejected" ? "failed" : "pending",
        seller_received_gel: isSplitDone ? requestedAmount : 0,
      }).eq("id", order.id);
      if (error) throw new Error(`Could not update paid order (${error.code})`);
      const { data: listing } = await admin.from("listings").select("category_slug").eq("id", order.listing_id).maybeSingle();
      if (listing?.category_slug !== "services") {
        await admin.from("listings").update({ status: "sold" }).eq("id", order.listing_id).eq("status", "reserved");
      }
    } else if (orderStatus === "rejected") {
      const { error } = await admin.from("market_orders")
        .update({ status: "payment_failed" }).eq("id", order.id).eq("status", "pending_payment");
      if (error) throw new Error(`Could not update failed order (${error.code})`);
      await admin.from("listings").update({ status: "active" }).eq("id", order.listing_id).eq("status", "reserved");
    } else if (orderStatus === "refunded") {
      const { error } = await admin.from("market_orders").update({ status: "refunded", refunded_gel: requestedAmount }).eq("id", order.id);
      if (error) throw new Error(`Could not update refunded order (${error.code})`);
      await admin.from("listings").update({ status: "active" }).eq("id", order.listing_id).eq("status", "sold");
    }
    return new NextResponse(null, { status: 200 });
  } catch (error) {
    console.error("BOG callback processing failed:", error instanceof Error ? error.message : "unknown error");
    return new NextResponse("Callback processing failed", { status: 500 });
  }
}
