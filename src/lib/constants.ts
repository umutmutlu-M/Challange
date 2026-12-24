import type {
  AttendanceStatus,
  DraftChannel,
  DraftTone,
  EventType,
  FollowUpStatus,
  GoalKey,
  PersonStatus,
} from "./types";

export const PLAN = {
  name: "Pro",
  priceUsd: 59,
  interval: "ay",
  trialDays: 14,
} as const;

export const GOALS: { key: GoalKey; label: string; short: string }[] = [
  { key: "customers", label: "Müşteri bulmak", short: "müşteri" },
  { key: "fundraising", label: "Yatırımcı veya fon bulmak", short: "yatırımcı" },
  { key: "investing", label: "Yatırım yapılabilecek girişimleri keşfetmek", short: "girişim keşfi" },
  { key: "partnerships", label: "İş veya ortaklık fırsatı bulmak", short: "ortaklık" },
  { key: "mentorship", label: "Mentor veya danışmanla tanışmak", short: "mentor" },
  { key: "hiring", label: "İşe alım ve kariyer bağlantıları", short: "işe alım" },
  { key: "visibility", label: "Sektörde görünürlük ve topluluk", short: "görünürlük" },
  { key: "custom", label: "Özel hedef", short: "özel hedef" },
];

export const goalLabel = (k: GoalKey) => GOALS.find((g) => g.key === k)?.label ?? k;
export const goalShort = (k: GoalKey) => GOALS.find((g) => g.key === k)?.short ?? k;

/** Keywords that tie a goal to event topics and speaker roles. Lower-case, Turkish + English. */
export const GOAL_KEYWORDS: Record<GoalKey, string[]> = {
  customers: ["satış", "b2b", "kurumsal", "müşteri", "pazarlama", "growth", "sales", "e-ticaret"],
  fundraising: ["yatırım", "yatırımcı", "fon", "vc", "melek", "demo day", "girişim sermayesi", "partner"],
  investing: ["girişim", "startup", "demo day", "kurucu", "pitch", "erken aşama"],
  partnerships: ["ortaklık", "iş geliştirme", "ekosistem", "kurumsal inovasyon", "partner"],
  mentorship: ["mentor", "danışman", "liderlik", "kariyer"],
  hiring: ["işe alım", "kariyer", "yetenek", "ik", "insan kaynakları", "mühendislik"],
  visibility: ["topluluk", "konuşmacı", "panel", "meetup", "marka"],
  custom: [],
};

export const INDUSTRIES = [
  "Yazılım / SaaS",
  "Fintech",
  "E-ticaret",
  "Sağlık teknolojisi",
  "Yapay zekâ",
  "Enerji / İklim",
  "Üretim / Sanayi",
  "Medya / Pazarlama",
  "Danışmanlık",
  "Yatırım / Finans",
  "Eğitim",
  "Diğer",
];

export const CITIES = ["İstanbul", "Ankara", "İzmir", "Bursa", "Antalya", "Eskişehir"];

export const EVENT_TYPES: { key: EventType; label: string }[] = [
  { key: "conference", label: "Konferans" },
  { key: "meetup", label: "Meetup" },
  { key: "founder_meetup", label: "Girişimci buluşması" },
  { key: "webinar", label: "Webinar" },
  { key: "workshop", label: "Atölye" },
];
export const eventTypeLabel = (t: EventType) => EVENT_TYPES.find((e) => e.key === t)?.label ?? t;

export const ATTENDANCE: Record<AttendanceStatus, string> = {
  interested: "İlgileniyorum",
  going: "Gideceğim",
  attended: "Katıldım",
  skipped: "Katılmadım",
};

export const PERSON_STATUS: Record<PersonStatus, string> = {
  new: "Yeni tanıştım",
  contacted: "İletişime geçtim",
  follow_up: "Takip bekliyor",
  connected: "Bağlantı kuruldu",
};

export const FOLLOW_UP_STATUS: Record<FollowUpStatus, string> = {
  pending: "Bekliyor",
  done: "Tamamlandı",
  skipped: "Atlandı",
};

export const CHANNELS: { key: DraftChannel; label: string }[] = [
  { key: "email", label: "E-posta" },
  { key: "linkedin", label: "LinkedIn" },
  { key: "other", label: "Diğer" },
];

export const TONES: { key: DraftTone; label: string; hint: string }[] = [
  { key: "warm", label: "Sıcak-profesyonel", hint: "Nazik, kişisel, resmiyeti dengeli" },
  { key: "direct", label: "Kısa ve doğrudan", hint: "Amacı ilk cümlede söyler" },
  { key: "curious", label: "Merak odaklı", hint: "Karşı tarafın işine dair bir soruyla açar" },
];

export const PREP_CHECKLIST = [
  { key: "goal", label: "Bu etkinlik için 1–3 amacımı yazdım" },
  { key: "people", label: "Tanışmak istediğim kişileri seçtim" },
  { key: "intro", label: "30 saniyelik kendimi tanıtma cümlemi hazırladım" },
  { key: "questions", label: "Konuşmacılara sormak istediğim soruları not ettim" },
  { key: "logistics", label: "Kayıt, ulaşım ve saat bilgisini kontrol ettim" },
];

export const TIMEZONES = [
  "Europe/Istanbul",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Los_Angeles",
  "Asia/Dubai",
  "UTC",
];
