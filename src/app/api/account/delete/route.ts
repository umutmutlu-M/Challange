import { NextResponse } from "next/server";
import { getAdminSupabase, getRequestUser } from "@/lib/server/supabase";
import { getStripe } from "@/lib/server/stripe";

// Deletes the signed-in user's account. All user tables cascade from auth.users.
export async function POST() {
  const admin = getAdminSupabase();
  if (!admin) return NextResponse.json({ error: "Sunucu yapılandırması eksik (SUPABASE_SECRET_KEY)." }, { status: 501 });
  const { user } = await getRequestUser();
  if (!user) return NextResponse.json({ error: "Oturum açman gerekiyor." }, { status: 401 });

  const stripe = getStripe();
  const { data: sub } = await admin.from("subscriptions").select("stripe_subscription_id,status").eq("user_id", user.id).maybeSingle();
  if (stripe && sub?.stripe_subscription_id && sub.status !== "canceled") {
    try {
      await stripe.subscriptions.cancel(sub.stripe_subscription_id);
    } catch (e) {
      console.error("[account delete] stripe cancel failed", e instanceof Error ? e.message : e);
      return NextResponse.json({ error: "Abonelik iptal edilemediği için hesap silinmedi. Lütfen tekrar dene." }, { status: 502 });
    }
  }

  await admin.storage.from("avatars").remove([`${user.id}/avatar.jpg`]);
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return NextResponse.json({ error: "Hesap silinemedi. Lütfen tekrar dene." }, { status: 500 });
  return NextResponse.json({ deleted: true });
}
