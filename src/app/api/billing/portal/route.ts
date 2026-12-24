import { NextResponse } from "next/server";
import { getAdminSupabase, getRequestUser } from "@/lib/server/supabase";
import { getStripe } from "@/lib/server/stripe";

// Stripe Customer Portal: payment method, invoices and cancellation.
export async function POST(req: Request) {
  const stripe = getStripe();
  const admin = getAdminSupabase();
  if (!stripe || !admin) return NextResponse.json({ error: "Ödeme altyapısı henüz yapılandırılmadı." }, { status: 501 });
  const { user } = await getRequestUser();
  if (!user) return NextResponse.json({ error: "Oturum açman gerekiyor." }, { status: 401 });

  const { data } = await admin.from("subscriptions").select("stripe_customer_id").eq("user_id", user.id).maybeSingle();
  if (!data?.stripe_customer_id) return NextResponse.json({ error: "Henüz bir ödeme hesabın yok." }, { status: 404 });

  const session = await stripe.billingPortal.sessions.create({
    customer: data.stripe_customer_id,
    return_url: `${new URL(req.url).origin}/settings/billing`,
  });
  return NextResponse.json({ url: session.url });
}
