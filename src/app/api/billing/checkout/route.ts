import { NextResponse } from "next/server";
import { PLAN } from "@/lib/constants";
import { getAdminSupabase, getRequestUser } from "@/lib/server/supabase";
import { getStripe, stripePriceId } from "@/lib/server/stripe";

// Starts a Stripe Checkout session for the monthly plan. The browser never decides
// the subscription state: that comes only from verified webhooks.
export async function POST(req: Request) {
  const stripe = getStripe();
  const admin = getAdminSupabase();
  if (!stripe || !admin || !stripePriceId()) {
    return NextResponse.json({ error: "Ödeme altyapısı henüz yapılandırılmadı." }, { status: 501 });
  }
  const { user } = await getRequestUser();
  if (!user) return NextResponse.json({ error: "Oturum açman gerekiyor." }, { status: 401 });

  const { data: sub } = await admin.from("subscriptions").select("*").eq("user_id", user.id).maybeSingle();
  if (sub?.stripe_subscription_id && ["active", "trialing", "past_due"].includes(sub.status)) {
    return NextResponse.json({ error: "Zaten aktif bir aboneliğin var. Yönetmek için “Aboneliği yönet”i kullan." }, { status: 409 });
  }

  let customerId: string | null = sub?.stripe_customer_id ?? null;
  if (!customerId) {
    const customer = await stripe.customers.create({ email: user.email ?? undefined, metadata: { user_id: user.id } });
    customerId = customer.id;
    await admin.from("subscriptions").upsert({ user_id: user.id, stripe_customer_id: customerId }, { onConflict: "user_id" });
  }

  // Keep the remaining no-card trial: first charge happens when the app trial ends.
  // Stripe requires trial_end to be at least 48 hours in the future.
  const trialEnd = sub?.trial_end ? Math.floor(new Date(sub.trial_end).getTime() / 1000) : 0;
  const keepTrial = trialEnd > Math.floor(Date.now() / 1000) + 48 * 3600;

  const origin = new URL(req.url).origin;
  const automaticTax = process.env.STRIPE_AUTOMATIC_TAX === "true";
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    client_reference_id: user.id,
    line_items: [{ price: stripePriceId(), quantity: 1 }],
    subscription_data: { metadata: { user_id: user.id, plan: PLAN.name }, ...(keepTrial ? { trial_end: trialEnd } : {}) },
    ...(automaticTax ? { automatic_tax: { enabled: true }, customer_update: { address: "auto" as const } } : {}),
    success_url: `${origin}/settings/billing?checkout=success`,
    cancel_url: `${origin}/settings/billing?checkout=cancel`,
  });
  return NextResponse.json({ url: session.url });
}
