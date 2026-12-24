import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { getAdminSupabase } from "@/lib/server/supabase";
import { getStripe, syncSubscription } from "@/lib/server/stripe";

const SUBSCRIPTION_EVENTS = new Set([
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
]);

export async function POST(req: Request) {
  const stripe = getStripe();
  const admin = getAdminSupabase();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !admin || !secret) return NextResponse.json({ error: "not configured" }, { status: 501 });

  // Signature is verified against the exact raw body.
  const body = await req.text();
  const signature = req.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "missing signature" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, secret);
  } catch {
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }

  // Replay protection: skip events we already processed.
  const { data: seen } = await admin.from("billing_events").select("id").eq("id", event.id).maybeSingle();
  if (seen) return NextResponse.json({ received: true, duplicate: true });

  try {
    let subscriptionId: string | null = null;
    if (event.type === "checkout.session.completed") {
      const s = event.data.object;
      if (s.mode === "subscription" && s.subscription) subscriptionId = typeof s.subscription === "string" ? s.subscription : s.subscription.id;
    } else if (SUBSCRIPTION_EVENTS.has(event.type)) {
      subscriptionId = (event.data.object as Stripe.Subscription).id;
    }
    if (subscriptionId) {
      // Fetch the current state instead of trusting event order.
      const sub = await stripe.subscriptions.retrieve(subscriptionId);
      await syncSubscription(admin, sub);
    }
    await admin.from("billing_events").insert({ id: event.id, type: event.type });
  } catch (err) {
    console.error("[stripe webhook] processing failed", event.type, err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "processing failed" }, { status: 500 }); // Stripe retries
  }
  return NextResponse.json({ received: true });
}
