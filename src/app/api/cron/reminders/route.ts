import { NextResponse } from "next/server";
import { getAdminSupabase } from "@/lib/server/supabase";

// Call every 15 minutes from a scheduler (Vercel Cron, Supabase pg_cron + pg_net, GitHub Actions…)
// with header: Authorization: Bearer $CRON_SECRET
// 1) turns due follow-ups / tomorrow's events into in-app notifications
// 2) e-mails them to users who explicitly opted in (Resend), retrying up to 3 times.
const MAX_ATTEMPTS = 3;

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const admin = getAdminSupabase();
  if (!admin) return NextResponse.json({ error: "not configured" }, { status: 501 });

  const { data: enqueued, error: enqueueError } = await admin.rpc("enqueue_due_notifications");
  if (enqueueError) return NextResponse.json({ error: enqueueError.message }, { status: 500 });

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) return NextResponse.json({ enqueued, emailed: 0, note: "e-mail provider not configured" });

  const { data: pending } = await admin
    .from("notifications")
    .select("id,user_id,title,body,link,email_attempts")
    .eq("email_status", "pending")
    .lt("email_attempts", MAX_ATTEMPTS)
    .order("created_at")
    .limit(50);

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? new URL(req.url).origin;
  let sent = 0;
  let failed = 0;
  for (const n of pending ?? []) {
    const { data: u } = await admin.auth.admin.getUserById(n.user_id);
    const to = u.user?.email;
    let ok = false;
    if (to) {
      const link = `${appUrl}${n.link ?? "/dashboard"}`;
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "Idempotency-Key": `notification-${n.id}` },
        body: JSON.stringify({
          from,
          to: [to],
          subject: n.title,
          text: `${n.body ?? ""}\n\n${link}\n\nBu e-postaları almak istemiyorsan: ${appUrl}/settings/preferences`,
          html: `<p>${escapeHtml(n.body ?? "")}</p><p><a href="${link}">Uygulamada aç</a></p><p style="color:#6b7280;font-size:12px">E-posta hatırlatmalarını <a href="${appUrl}/settings/preferences">Tercihler</a> sayfasından kapatabilirsin.</p>`,
        }),
      }).catch(() => null);
      ok = !!res?.ok;
    }
    const attempts = n.email_attempts + 1;
    await admin
      .from("notifications")
      .update(ok ? { email_status: "sent", emailed_at: new Date().toISOString(), email_attempts: attempts } : { email_status: attempts >= MAX_ATTEMPTS ? "failed" : "pending", email_attempts: attempts })
      .eq("id", n.id);
    if (ok) sent++;
    else failed++;
  }
  return NextResponse.json({ enqueued, emailed: sent, failed });
}
