import "server-only";

import Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SubscriptionStatus } from "@/lib/types";

/** Null when STRIPE_SECRET_KEY is not set. Use a test-mode key (sk_test_…) until launch is approved. */
export function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  return key ? new Stripe(key) : null;
}

export const stripePriceId = () => process.env.STRIPE_PRICE_ID ?? "";

function mapStatus(s: Stripe.Subscription.Status): SubscriptionStatus {
  switch (s) {
    case "trialing":
      return "trialing";
    case "active":
      return "active";
    case "past_due":
      return "past_due";
    case "canceled":
      return "canceled";
    case "incomplete":
      return "incomplete";
    case "unpaid":
      return "past_due";
    default:
      return "expired"; // incomplete_expired, paused
  }
}

const iso = (sec: number | null | undefined) => (sec ? new Date(sec * 1000).toISOString() : null);

/**
 * Mirrors a Stripe subscription into public.subscriptions (service role only).
 * Always called with a subscription freshly retrieved from Stripe, so replayed or
 * out-of-order webhooks converge on the latest state.
 */
export async function syncSubscription(admin: SupabaseClient, sub: Stripe.Subscription) {
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  let userId = sub.metadata?.user_id ?? null;
  if (!userId) {
    const { data } = await admin.from("subscriptions").select("user_id").eq("stripe_customer_id", customerId).maybeSingle();
    userId = data?.user_id ?? null;
  }
  if (!userId) throw new Error(`No user for Stripe customer ${customerId}`);

  const item = sub.items.data[0];
  const row = {
    user_id: userId,
    stripe_customer_id: customerId,
    stripe_subscription_id: sub.id,
    status: mapStatus(sub.status),
    trial_start: iso(sub.trial_start),
    trial_end: iso(sub.trial_end),
    current_period_end: iso(item?.current_period_end),
    cancel_at_period_end: sub.cancel_at_period_end,
    price_id: item?.price.id ?? null,
    has_payment_method: Boolean(sub.default_payment_method),
  };
  const { error } = await admin.from("subscriptions").upsert(row, { onConflict: "user_id" });
  if (error) throw new Error(error.message);
}
