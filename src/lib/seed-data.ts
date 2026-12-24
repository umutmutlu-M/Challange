// Demo event catalog. Every event, speaker and company here is FICTIONAL sample data,
// labelled as such in the UI. Dates are relative to "today" so the demo always has
// upcoming events. The same data is turned into supabase/seed.sql by scripts/generate-seed.ts.
// No path aliases here: this file must also run under plain Node (type stripping).

import type { EventItem, EventSpeaker, EventType } from "./types";

export const DEMO_SOURCE_NAME = "Demo kataloğu (örnek veri)";

interface SeedSpeaker {
  name: string;
  job_title: string | null;
  company: string | null;
  bio: string | null;
}

interface SeedEvent {
  n: number;
  slug: string;
  title: string;
  description: string;
  event_type: EventType;
  dayOffset: number;
  startHour: number; // Europe/Istanbul local hour
  durationHours: number;
  city: string | null;
  venue: string | null;
  is_online: boolean;
  price_label: string | null;
  is_free: boolean | null;
  audience: string | null;
  verifiedDaysAgo: number;
  topics: string[];
  speakers: SeedSpeaker[];
}

export const SEED_EVENTS: SeedEvent[] = [
  {
    n: 1,
    slug: "istanbul-saas-satis",
    title: "İstanbul SaaS Satış Buluşması",
    description:
      "B2B SaaS şirketlerinde ilk 100 kurumsal müşteriye nasıl ulaşıldığını konuşan, kısa sunumlar ve uzun bir networking bölümünden oluşan akşam buluşması.",
    event_type: "meetup",
    dayOffset: 3,
    startHour: 18.5,
    durationHours: 3,
    city: "İstanbul",
    venue: "Karaköy Ortak Çalışma Alanı (örnek mekan)",
    is_online: false,
    price_label: "Ücretsiz",
    is_free: true,
    audience: "SaaS kurucuları, satış ve iş geliştirme ekipleri",
    verifiedDaysAgo: 2,
    topics: ["SaaS", "B2B satış", "Growth", "Kurumsal satış"],
    speakers: [
      { name: "Deniz Arıkan", job_title: "Satış Direktörü", company: "Lale Analytics", bio: "Kurumsal SaaS satış ekipleri kurmak üzerine konuşuyor." },
      { name: "Kerem Yalın", job_title: "Kurucu", company: "Formbu", bio: null },
      { name: "Selin Ova", job_title: null, company: null, bio: "Etkinlik sayfasında yalnızca ad ve konuşma başlığı yayımlanmış." },
    ],
  },
  {
    n: 2,
    slug: "erken-asama-yatirim-gunu",
    title: "Erken Aşama Yatırım Günü",
    description:
      "Seçilmiş 8 girişimin yatırımcılara sunum yaptığı demo day. Sunumların ardından yatırımcılarla birebir tanışma saati var.",
    event_type: "founder_meetup",
    dayOffset: 6,
    startHour: 14,
    durationHours: 4,
    city: "İstanbul",
    venue: "Levent Konferans Salonu (örnek mekan)",
    is_online: false,
    price_label: "250 TL",
    is_free: false,
    audience: "Kurucular, melek yatırımcılar, girişim sermayesi fonları",
    verifiedDaysAgo: 1,
    topics: ["Yatırım", "Demo Day", "Erken aşama", "Fintech", "Startup"],
    speakers: [
      { name: "Ayşe Korkmaz", job_title: "Yönetici Ortak (Partner)", company: "Boğaz Ventures", bio: "Erken aşama B2B yazılım ve fintech girişimlerine yatırım yapıyor." },
      { name: "Murat Demirci", job_title: "Melek yatırımcı", company: null, bio: "Sağlık ve e-ticaret alanlarında melek yatırımları var." },
      { name: "Ece Tuna", job_title: "Kurucu ve CEO", company: "Paylaş Finans", bio: null },
    ],
  },
  {
    n: 3,
    slug: "yz-fiyatlandirma-webinar",
    title: "Yapay Zekâ Ürünlerinde Fiyatlandırma",
    description:
      "Kullanıma dayalı ve koltuk başı fiyatlandırma modellerinin yapay zekâ ürünlerinde nasıl çalıştığını anlatan çevrim içi oturum. Sonunda soru-cevap var.",
    event_type: "webinar",
    dayOffset: 2,
    startHour: 12,
    durationHours: 1,
    city: null,
    venue: null,
    is_online: true,
    price_label: "Ücretsiz",
    is_free: true,
    audience: "Ürün yöneticileri ve kurucular",
    verifiedDaysAgo: 3,
    topics: ["Yapay zekâ", "SaaS", "Fiyatlandırma", "Ürün"],
    speakers: [
      { name: "Berk Saydam", job_title: "Ürün Lideri", company: "Kuzey Yazılım", bio: "Yapay zekâ özelliklerinin paketlenmesi üzerine çalışıyor." },
    ],
  },
  {
    n: 4,
    slug: "fintech-ankara-paneli",
    title: "Fintech Ankara Paneli",
    description:
      "Bankalar ve fintech girişimleri arasındaki ortaklık modellerinin ve regülasyon gündeminin konuşulduğu yarım günlük panel.",
    event_type: "conference",
    dayOffset: 10,
    startHour: 10,
    durationHours: 5,
    city: "Ankara",
    venue: "Çankaya Kongre Merkezi (örnek mekan)",
    is_online: false,
    price_label: null,
    is_free: null,
    audience: "Banka, fintech ve regülasyon profesyonelleri",
    verifiedDaysAgo: 6,
    topics: ["Fintech", "Regülasyon", "Kurumsal inovasyon", "Ortaklık"],
    speakers: [
      { name: "Hakan Erol", job_title: "Dijital Bankacılık Direktörü", company: "Anadolu Katılım (örnek)", bio: null },
      { name: "Zeynep Aral", job_title: "İş Geliştirme Müdürü", company: "Ödemeyol", bio: "Banka-fintech ortaklıklarından sorumlu." },
    ],
  },
  {
    n: 5,
    slug: "izmir-girisimci-kahvaltisi",
    title: "İzmir Girişimci Kahvaltısı",
    description:
      "Ayda bir yapılan, kurucuların ve mentorların masa masa dolaştığı sohbet ağırlıklı sabah buluşması.",
    event_type: "founder_meetup",
    dayOffset: 8,
    startHour: 9,
    durationHours: 2,
    city: "İzmir",
    venue: "Alsancak (mekan duyurulacak)",
    is_online: false,
    price_label: "Ücretsiz",
    is_free: true,
    audience: "Kurucular ve mentorlar",
    verifiedDaysAgo: 4,
    topics: ["Topluluk", "Kurucu", "Mentor", "Startup"],
    speakers: [
      { name: "Okan Tekin", job_title: "Mentor", company: "Ege Girişim Ağı", bio: "Seri girişimci, üç şirket kurdu." },
    ],
  },
  {
    n: 6,
    slug: "muhendislik-liderligi-ise-alim",
    title: "Mühendislik Liderliği ve İşe Alım",
    description:
      "Büyüyen yazılım ekiplerinde işe alım süreçleri ve mühendislik yöneticiliği üzerine kısa konuşmalar.",
    event_type: "meetup",
    dayOffset: 12,
    startHour: 19,
    durationHours: 2.5,
    city: "İstanbul",
    venue: "Maslak (örnek mekan)",
    is_online: false,
    price_label: "Ücretsiz",
    is_free: true,
    audience: "Mühendislik yöneticileri, işe alım uzmanları",
    verifiedDaysAgo: 2,
    topics: ["İşe alım", "Liderlik", "Mühendislik", "Kariyer"],
    speakers: [
      { name: "Can Özdil", job_title: "VP Engineering", company: "Tarla Teknoloji", bio: null },
      { name: "Nil Akın", job_title: "Yetenek Kazanımı Lideri", company: "Kuzey Yazılım", bio: "Teknik işe alım süreçlerini yönetiyor." },
    ],
  },
  {
    n: 7,
    slug: "mentor-saati-online",
    title: "Kurucular için Mentor Saati",
    description:
      "Kurucuların önceden seçtikleri mentorlarla 15 dakikalık birebir görüşmeler yaptığı çevrim içi oturum.",
    event_type: "webinar",
    dayOffset: 14,
    startHour: 17,
    durationHours: 2,
    city: null,
    venue: null,
    is_online: true,
    price_label: "Ücretsiz",
    is_free: true,
    audience: "Erken aşama kurucular",
    verifiedDaysAgo: 5,
    topics: ["Mentor", "Kurucu", "Liderlik"],
    speakers: [
      { name: "Gül Sarp", job_title: "Danışman", company: null, bio: "Satış ve operasyon alanında danışmanlık veriyor." },
    ],
  },
  {
    n: 8,
    slug: "saglik-teknolojileri-zirvesi",
    title: "Sağlık Teknolojileri Zirvesi",
    description:
      "Hastaneler, sigorta şirketleri ve sağlık girişimlerini bir araya getiren tam günlük zirve.",
    event_type: "conference",
    dayOffset: 17,
    startHour: 9,
    durationHours: 8,
    city: "İstanbul",
    venue: "Haliç (örnek mekan)",
    is_online: false,
    price_label: "1.200 TL",
    is_free: false,
    audience: "Sağlık kurumları, sağlık girişimleri, yatırımcılar",
    verifiedDaysAgo: 40,
    topics: ["Sağlık teknolojisi", "Kurumsal satış", "Yatırım"],
    speakers: [
      { name: "Elif Başaran", job_title: "İnovasyon Direktörü", company: "Şifa Grubu (örnek)", bio: null },
      { name: "Tolga Yurt", job_title: "Partner", company: "Kuzey Kapital", bio: "Sağlık teknolojisi yatırımlarına odaklanıyor." },
    ],
  },
  {
    n: 9,
    slug: "e-ticaret-buyume-atolyesi",
    title: "E-ticaret Büyüme Atölyesi",
    description:
      "Performans pazarlaması ve sepet dönüşümü üzerine uygulamalı atölye. Kontenjan 40 kişi.",
    event_type: "workshop",
    dayOffset: 21,
    startHour: 13,
    durationHours: 4,
    city: "İstanbul",
    venue: "Kadıköy (örnek mekan)",
    is_online: false,
    price_label: "600 TL",
    is_free: false,
    audience: "E-ticaret ve pazarlama ekipleri",
    verifiedDaysAgo: 3,
    topics: ["E-ticaret", "Pazarlama", "Growth"],
    speakers: [
      { name: "İrem Koç", job_title: "Büyüme Müdürü", company: "Sepetçi", bio: null },
    ],
  },
  {
    n: 10,
    slug: "iklim-teknolojileri-ortaklik",
    title: "İklim Teknolojileri Ortaklık Günü",
    description:
      "Sanayi şirketleriyle enerji ve iklim girişimlerini pilot projeler için eşleştiren buluşma.",
    event_type: "conference",
    dayOffset: 27,
    startHour: 10,
    durationHours: 6,
    city: "Ankara",
    venue: null,
    is_online: false,
    price_label: null,
    is_free: null,
    audience: "Sanayi şirketleri ve iklim girişimleri",
    verifiedDaysAgo: 8,
    topics: ["Enerji / İklim", "Ortaklık", "Kurumsal inovasyon", "Üretim / Sanayi"],
    speakers: [
      { name: "Barış Kaya", job_title: "Sürdürülebilirlik Direktörü", company: "Demirsan (örnek)", bio: null },
    ],
  },
  {
    n: 11,
    slug: "bursa-sanayi-buluşması",
    title: "Bursa Sanayi 4.0 Buluşması",
    description:
      "Üretim şirketlerinin dijital dönüşüm deneyimlerini paylaştığı akşam buluşması.",
    event_type: "meetup",
    dayOffset: -5,
    startHour: 18,
    durationHours: 3,
    city: "Bursa",
    venue: "Nilüfer (örnek mekan)",
    is_online: false,
    price_label: "Ücretsiz",
    is_free: true,
    audience: "Üretim ve operasyon yöneticileri",
    verifiedDaysAgo: 12,
    topics: ["Üretim / Sanayi", "Kurumsal satış", "Ortaklık"],
    speakers: [
      { name: "Sinan Ateş", job_title: "Fabrika Müdürü", company: "Uludağ Metal (örnek)", bio: null },
      { name: "Pelin Eren", job_title: "Kurucu", company: "Sensörlü", bio: "Endüstriyel IoT girişimi kurucusu." },
    ],
  },
];

const hex = (n: number, width = 12) => n.toString(16).padStart(width, "0");
export const eventId = (n: number) => `00000000-0000-4000-8000-${hex(0xe00 + n)}`;
export const speakerId = (eventN: number, i: number) =>
  `00000000-0000-4000-9000-${hex(eventN * 16 + i)}`;

const ISTANBUL_UTC_OFFSET_HOURS = 3;

/** ISO timestamp for `dayOffset` days from today at a local Istanbul hour. */
export function relativeIso(base: Date, dayOffset: number, localHour: number): string {
  const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + dayOffset);
  const minutes = Math.round((localHour - ISTANBUL_UTC_OFFSET_HOURS) * 60);
  d.setUTCMinutes(minutes);
  return d.toISOString();
}

export function buildDemoEvents(now = new Date()): EventItem[] {
  return SEED_EVENTS.map((e) => {
    const id = eventId(e.n);
    const sourceUrl = `https://example.org/demo-etkinlik/${e.slug}`;
    const speakers: EventSpeaker[] = e.speakers.map((s, i) => ({
      id: speakerId(e.n, i),
      event_id: id,
      name: s.name,
      job_title: s.job_title,
      company: s.company,
      bio: s.bio,
      public_profile_url: null,
      source_url: sourceUrl,
      photo_url: null,
    }));
    const verified = new Date(now);
    verified.setUTCDate(verified.getUTCDate() - e.verifiedDaysAgo);
    return {
      id,
      title: e.title,
      description: e.description,
      event_type: e.event_type,
      starts_at: relativeIso(now, e.dayOffset, e.startHour),
      ends_at: relativeIso(now, e.dayOffset, e.startHour + e.durationHours),
      timezone: "Europe/Istanbul",
      city: e.city,
      country: e.is_online ? null : "Türkiye",
      venue: e.venue,
      place_id: null,
      is_online: e.is_online,
      registration_url: sourceUrl,
      price_label: e.price_label,
      is_free: e.is_free,
      currency: e.is_free === false ? "TRY" : null,
      audience: e.audience,
      source_name: DEMO_SOURCE_NAME,
      source_url: sourceUrl,
      last_verified_at: verified.toISOString(),
      status: "published",
      created_by: null,
      topics: e.topics,
      speakers,
    };
  });
}
