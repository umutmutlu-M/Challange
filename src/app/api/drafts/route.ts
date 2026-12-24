import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/config";
import {
  DRAFT_SYSTEM_PROMPT,
  buildDraftUserPrompt,
  clip,
  draftBasis,
  sanitizeDraft,
  templateDraft,
  type DraftRequest,
  type DraftResult,
} from "@/lib/drafts";
import { getRequestUser, hasActiveAccess } from "@/lib/server/supabase";

const MODEL = "claude-opus-5-5";
const TONES = new Set(["warm", "direct", "curious"]);
const CHANNELS = new Set(["email", "linkedin", "other"]);

// Small per-instance rate limit; use a shared store (e.g. Upstash/Postgres) when scaling out.
const hits = new Map<string, number[]>();
function rateLimited(key: string, limit = 20, windowMs = 60_000) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(key, recent);
  return recent.length > limit;
}

function parse(body: unknown): DraftRequest | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const r = b.recipient as Record<string, unknown> | undefined;
  const s = b.sender as Record<string, unknown> | undefined;
  const e = b.event as Record<string, unknown> | null | undefined;
  if (!r || typeof r.name !== "string" || !r.name.trim()) return null;
  if (!s || typeof s.display_name !== "string") return null;
  if (typeof b.goal !== "string" || !TONES.has(String(b.tone)) || !CHANNELS.has(String(b.channel))) return null;
  const str = (v: unknown, n = 200) => (typeof v === "string" ? clip(v, n) : null);
  return {
    relation: b.relation === "after_meeting" ? "after_meeting" : "before_event",
    recipient: { name: clip(r.name, 80), job_title: str(r.job_title), company: str(r.company) },
    event: e && typeof e.title === "string" ? { title: clip(e.title, 160), starts_at: String(e.starts_at ?? ""), timezone: String(e.timezone ?? "") } : null,
    sender: { display_name: clip(s.display_name, 80), job_title: str(s.job_title), company: str(s.company) },
    goal: clip(b.goal, 200),
    tone: b.tone as DraftRequest["tone"],
    channel: b.channel as DraftRequest["channel"],
    context: str(b.context, 600),
    variant: typeof b.variant === "number" ? Math.min(Math.max(0, Math.floor(b.variant)), 20) : 0,
  };
}

export async function POST(req: Request) {
  const input = parse(await req.json().catch(() => null));
  if (!input) return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });

  let rateKey = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anon";

  if (isSupabaseConfigured) {
    const { supabase, user } = await getRequestUser();
    if (!supabase || !user) return NextResponse.json({ error: "Oturum açman gerekiyor." }, { status: 401 });
    if (!(await hasActiveAccess(supabase, user.id))) {
      return NextResponse.json({ error: "Deneme süren sona erdi. Taslak üretmeye devam etmek için bir plan seç." }, { status: 402 });
    }
    rateKey = user.id;
    // Private notes go to the model only with the user's stored consent.
    if (input.context) {
      const { data } = await supabase.from("profiles").select("ai_notes_consent").eq("id", user.id).single();
      if (!data?.ai_notes_consent) input.context = null;
    }
  }

  if (rateLimited(rateKey)) {
    return NextResponse.json({ error: "Kısa sürede çok fazla taslak istendi. Bir dakika sonra tekrar dene." }, { status: 429 });
  }

  const hasCredentials = Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
  // Without Supabase there is no auth, so an AI endpoint would be open to anyone: off unless explicitly allowed.
  const aiEnabled = hasCredentials && (isSupabaseConfigured || process.env.ALLOW_DEMO_AI === "true");
  if (!aiEnabled) {
    return NextResponse.json<DraftResult>({ ...templateDraft(input), notice: "Yapay zekâ bağlantısı yapılandırılmadığı için şablon taslak üretildi." });
  }

  try {
    const client = new Anthropic({ timeout: 45_000, maxRetries: 1 });
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: DRAFT_SYSTEM_PROMPT,
      messages: [{ role: "user", content: buildDraftUserPrompt(input) }],
    });

    if (response.stop_reason === "refusal") {
      return NextResponse.json<DraftResult>({ ...templateDraft(input), notice: "Yapay zekâ bu taslağı üretmedi; şablon taslak gösteriliyor." });
    }
    const text = response.content
      .map((b) => (b.type === "text" ? b.text : ""))
      .join("")
      .trim();
    const content = sanitizeDraft(text);
    if (!content) {
      return NextResponse.json<DraftResult>({ ...templateDraft(input), notice: "Yapay zekâ yanıtı kullanılamadı; şablon taslak gösteriliyor." });
    }
    return NextResponse.json<DraftResult>({ content, basis: draftBasis(input), source: "ai" });
  } catch (err) {
    // Log the class/status only: never the prompt, which can contain private notes.
    if (err instanceof Anthropic.RateLimitError) console.warn("[drafts] rate limited by provider");
    else if (err instanceof Anthropic.APIConnectionError) console.warn("[drafts] provider connection error");
    else if (err instanceof Anthropic.APIError) console.warn("[drafts] provider error", err.status);
    else console.warn("[drafts] unexpected error");
    return NextResponse.json<DraftResult>({ ...templateDraft(input), notice: "Yapay zekâ şu anda yanıt vermiyor; şablon taslak gösteriliyor." });
  }
}
