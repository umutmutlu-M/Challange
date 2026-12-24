// Explainable, rule-based matching. No hidden model: every point comes with a reason the
// user can read. We deliberately return a coarse level instead of a percentage so the UI
// does not imply false precision.

import { GOAL_KEYWORDS, goalShort } from "./constants";
import type { EventItem, EventSpeaker, GoalKey, Profile } from "./types";

export type MatchLevel = "strong" | "possible" | "weak";

export interface MatchReason {
  kind: "goal" | "industry" | "interest" | "location" | "date" | "type";
  text: string;
}

export interface EventMatch {
  score: number;
  level: MatchLevel;
  reasons: MatchReason[];
  /** One short line for cards. */
  summary: string;
}

const norm = (s: string) => s.toLocaleLowerCase("tr-TR").trim();

function overlap(a: string[], b: string[]): string[] {
  const nb = b.map(norm);
  return a.filter((x) => {
    const nx = norm(x);
    return nb.some((y) => y.includes(nx) || nx.includes(y));
  });
}

export function goalsForTopics(goals: GoalKey[], topics: string[]): GoalKey[] {
  return goals.filter((g) => overlap(GOAL_KEYWORDS[g], topics).length > 0);
}

export function matchEvent(event: EventItem, profile: Profile | null, now = new Date()): EventMatch {
  const reasons: MatchReason[] = [];
  let score = 0;
  if (!profile) return { score: 0, level: "weak", reasons, summary: "Profilini tamamlayınca öneri gerekçesi görünür." };

  const topicText = [...event.topics, event.audience ?? "", event.title];

  const matchedGoals = goalsForTopics(profile.networking_goals, topicText);
  if (matchedGoals.length) {
    score += 3;
    reasons.push({ kind: "goal", text: `Hedefinle ilgili: ${matchedGoals.map(goalShort).join(", ")}` });
  }

  if (profile.industry && overlap([profile.industry.split(" / ")[0]], topicText).length) {
    score += 2;
    reasons.push({ kind: "industry", text: `Sektörün konuşuluyor: ${profile.industry}` });
  }

  const interests = overlap(profile.interests, topicText);
  if (interests.length) {
    score += Math.min(2, interests.length);
    reasons.push({ kind: "interest", text: `İlgi alanların: ${interests.slice(0, 3).join(", ")}` });
  }

  if (event.is_online) {
    if (profile.include_online) {
      score += 1;
      reasons.push({ kind: "location", text: "Çevrim içi, yerinden katılabilirsin" });
    }
  } else if (profile.city && event.city && norm(profile.city) === norm(event.city)) {
    score += 2;
    reasons.push({ kind: "location", text: `Şehrinde: ${event.city}` });
  }

  if (profile.event_types.includes(event.event_type)) {
    score += 1;
    reasons.push({ kind: "type", text: "Tercih ettiğin etkinlik türü" });
  }

  const days = (new Date(event.starts_at).getTime() - now.getTime()) / 86_400_000;
  if (days >= 0 && days <= 14) {
    score += 1;
    reasons.push({ kind: "date", text: days < 1 ? "Bugün" : `${Math.ceil(days)} gün sonra` });
  }

  const level: MatchLevel = score >= 6 ? "strong" : score >= 3 ? "possible" : "weak";
  const summary = reasons.length
    ? reasons
        .filter((r) => r.kind !== "date")
        .slice(0, 2)
        .map((r) => r.text)
        .join(". ") || reasons[0].text
    : "Profilindeki hedef ve ilgi alanlarıyla belirgin bir eşleşme yok.";

  return { score, level, reasons, summary };
}

export const MATCH_LEVEL_LABEL: Record<MatchLevel, string> = {
  strong: "Güçlü öneri",
  possible: "Olası uygun",
  weak: "Zayıf eşleşme",
};

const ROLE_HINTS: { goal: GoalKey; words: string[]; text: string }[] = [
  { goal: "fundraising", words: ["partner", "yatırımcı", "ventures", "kapital", "fon"], text: "Yatırım tarafında yer alıyor; yatırımcı arama hedefinle örtüşüyor." },
  { goal: "investing", words: ["kurucu", "ceo", "founder"], text: "Bir girişimin kurucusu; girişim keşfetme hedefinle örtüşüyor." },
  { goal: "customers", words: ["direktör", "müdür", "lider", "vp", "head"], text: "Karar verici bir rolde; müşteri bulma hedefin için uygun bir temas." },
  { goal: "partnerships", words: ["iş geliştirme", "inovasyon", "ortaklık", "partner"], text: "İş geliştirme / ortaklık tarafında çalışıyor." },
  { goal: "mentorship", words: ["mentor", "danışman", "seri girişimci"], text: "Mentorluk veya danışmanlık yapıyor." },
  { goal: "hiring", words: ["yetenek", "işe alım", "engineering", "mühendislik"], text: "Ekip kurma ve işe alım tarafında; kariyer hedefinle ilgili." },
];

/** Why meet this speaker — built only from the speaker's published fields and the user's goals. */
export function speakerReasons(speaker: EventSpeaker, event: EventItem, profile: Profile | null): string[] {
  const out: string[] = [];
  const text = norm([speaker.job_title, speaker.company, speaker.bio].filter(Boolean).join(" "));
  if (profile) {
    for (const hint of ROLE_HINTS) {
      if (profile.networking_goals.includes(hint.goal) && hint.words.some((w) => text.includes(w))) {
        out.push(hint.text);
      }
    }
    const interests = overlap(profile.interests, [text, ...event.topics]);
    if (interests.length && text) out.push(`Konuştuğu alan ilgi alanlarına yakın: ${interests.slice(0, 2).join(", ")}.`);
  }
  if (!out.length) {
    out.push(
      text
        ? `“${event.title}” etkinliğinde konuşmacı; etkinlik konularıyla ilgili soru sormak için doğal bir fırsat.`
        : `“${event.title}” etkinliğinde konuşmacı. Kaynakta rol bilgisi yok; tanışmadan önce kaynağı kontrol et.`,
    );
  }
  return out.slice(0, 2);
}

/** Suggested aims for the prep plan. */
export function prepAims(event: EventItem, profile: Profile | null): string[] {
  if (!profile) return [];
  const aims: string[] = [];
  const goals = goalsForTopics(profile.networking_goals, [...event.topics, event.audience ?? ""]);
  const g = goals[0] ?? profile.networking_goals[0];
  const map: Partial<Record<GoalKey, string>> = {
    customers: "Hedef sektörden en az 2 karar vericiyle tanış ve birinden takip görüşmesi sözü al.",
    fundraising: "Aşamana uygun yatırım yapan 1–2 yatırımcıyla konuş; kısa bir sonraki adım (e-posta veya görüşme) iste.",
    investing: "Sunum yapan girişimlerden 2'sinin kurucusuyla konuş ve metriklerini sonra paylaşmalarını iste.",
    partnerships: "Ortaklık potansiyeli olan 2 şirketin iş geliştirme sorumlusunu bul.",
    mentorship: "Deneyimini paylaşabilecek bir kişiye tek ve net bir soru sor.",
    hiring: "Ekibinle ilgili 2 aday veya yönlendirebilecek bir kişiyle tanış.",
    visibility: "Bir oturumda soru sor ve sonrasında konuşmacıyla kısa bir sohbet aç.",
  };
  if (g && map[g]) aims.push(map[g]!);
  if (event.speakers.length) aims.push(`Konuşmacılardan ${event.speakers[0].name} ile konuşmak için oturuma dair bir soru hazırla.`);
  aims.push("Etkinlikten sonraki 48 saat içinde tanıştığın kişilere takip mesajı gönder.");
  return aims.slice(0, 3);
}
