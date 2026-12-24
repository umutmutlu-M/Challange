import { expect, test, type Page } from "@playwright/test";

// End-to-end in demo mode (no Supabase): sign-up → onboarding → discover → plan → people → follow-up.

async function signUp(page: Page, name: string, email: string) {
  await page.goto("/auth/sign-up");
  await page.getByLabel("Görünen ad").fill(name);
  await page.getByLabel("E-posta").fill(email);
  await page.getByLabel("Parola").fill("demo-parola-123");
  await page.getByText("Deneme ve plan koşullarını okudum").click();
  await page.getByRole("button", { name: "Hesap oluştur" }).click();
  await expect(page).toHaveURL(/\/onboarding/);
}

async function onboard(page: Page) {
  await page.getByLabel("Rol / ünvan").fill("Kurucu");
  await page.getByLabel("Sektör").selectOption("Yazılım / SaaS");
  await page.getByRole("button", { name: "Devam" }).click();
  await page.getByLabel("Şehir").fill("İstanbul");
  await page.getByRole("button", { name: "Devam" }).click();
  // goals are required
  await page.getByRole("button", { name: "Devam" }).click();
  await expect(page.getByText("En az bir hedef seç.")).toBeVisible();
  await page.getByText("Müşteri bulmak").click();
  await page.getByText("Yatırımcı veya fon bulmak").click();
  await page.getByRole("button", { name: "Devam" }).click();
  await page.getByRole("button", { name: "SaaS", exact: true }).click();
  await page.getByRole("button", { name: "Kurulumu bitir" }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 10_000 });
}

test("ilk kullanımdan ilk değere ve etkinlik sonrası akış", async ({ page }, info) => {
  const shots = `test-results/screens/${info.project.name}`;
  const email = `deniz+${Date.now()}@ornek.dev`;
  await signUp(page, "Deniz Yılmaz", email);
  await onboard(page);

  // Dashboard: greeting badge, recommendations with reasons
  await expect(page.getByRole("heading", { name: "Deniz" })).toBeVisible();
  await expect(page.getByText("Sana uygun etkinlikler")).toBeVisible();
  const card = page.getByRole("article").filter({ hasText: "İstanbul SaaS Satış Buluşması" });
  await expect(card).toBeVisible();
  await expect(card.getByText("Neden uygun?")).toBeVisible();
  await page.screenshot({ path: `${shots}/01-dashboard.png`, fullPage: true });

  // Event detail: save, speakers, composer
  await card.getByRole("link", { name: "İstanbul SaaS Satış Buluşması" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "İstanbul SaaS Satış Buluşması" })).toBeVisible();
  await page.getByRole("button", { name: "Kaydet", exact: true }).click();
  await expect(page.getByRole("button", { name: "Kaydedildi" })).toBeVisible();
  await page.screenshot({ path: `${shots}/02-event.png`, fullPage: true });

  await page.getByRole("tab", { name: /Tanışılabilecek Kişiler/ }).click();
  await expect(page.getByText("katılımcı listesi kamuya açık değil")).toBeVisible();
  // unknown info is not invented
  await expect(page.getByText("Rol ve şirket bilgisi kaynakta yok")).toBeVisible();

  const speaker = page.getByRole("listitem").filter({ hasText: "Deniz Arıkan" });
  await speaker.getByRole("button", { name: "Mesaj taslağı oluştur" }).click();
  const dialog = page.getByRole("dialog", { name: "Mesaj taslağı" });
  await expect(dialog.getByLabel("Taslak", { exact: true })).toHaveValue(/Deniz/, { timeout: 15_000 });
  await expect(dialog.getByText("Kişiselleştirme dayanağı")).toBeVisible();
  await page.screenshot({ path: `${shots}/03-composer.png` });
  await dialog.getByRole("button", { name: "Taslak olarak kaydet" }).click();
  await expect(page.getByText("Taslak kaydedildi.").first()).toBeVisible();
  await dialog.getByRole("button", { name: "Kapat" }).click();

  await speaker.getByRole("button", { name: "Kişilerime ekle" }).click();
  await expect(speaker.getByRole("link", { name: "Kişilerinde" })).toBeVisible();

  // Prep plan checklist
  await page.getByRole("tab", { name: "Hazırlık Planı" }).click();
  await page.getByText("30 saniyelik kendimi tanıtma").click();
  await expect(page.getByText("1/5")).toBeVisible();

  // Post-event flow on a past event
  await page.goto("/events");
  await page.getByRole("tab", { name: "Yaklaşan" }).click();
  await expect(page.getByText("Bursa Sanayi 4.0 Buluşması")).toHaveCount(0); // past events are not listed as upcoming
  await page.goto(`/events/00000000-0000-4000-8000-000000000e0b`);
  await page.getByRole("button", { name: /Katıldım, tanıştıklarımı ekle/ }).click();
  const met = page.getByRole("dialog", { name: "Tanıştıklarını ekle" });
  await met.getByText("Pelin Eren").click();
  await met.getByRole("button", { name: "Kişi ekle" }).click();
  await met.getByLabel("Ad soyad").fill("Mert Kılınç");
  await met.getByLabel("Kısa not").fill("Sensör pilotu için ay sonunda görüşmek istiyor.");
  await met.getByRole("button", { name: "Kişileri ve takibi kaydet" }).click();
  await expect(page.getByText("2 kişi eklendi ve takip planlandı.")).toBeVisible();

  // People CRM
  await page.goto("/people");
  await expect(page.getByText("Pelin Eren")).toBeVisible();
  await expect(page.getByText("Mert Kılınç")).toBeVisible();
  await expect(page.getByText("Deniz Arıkan")).toBeVisible();
  await page.getByRole("tab", { name: /Takip bekleyenler/ }).click();
  await expect(page.getByText("Deniz Arıkan")).toHaveCount(0);
  await page.screenshot({ path: `${shots}/04-people.png`, fullPage: true });

  // Person detail: private note is listed
  await page.getByText("Mert Kılınç").click();
  await expect(page.getByText("Sensör pilotu için ay sonunda görüşmek istiyor.")).toBeVisible();

  // Follow-ups: upcoming, complete one
  await page.goto("/follow-ups");
  await page.getByRole("tab", { name: /Yaklaşan/ }).click();
  const row = page.getByRole("listitem").filter({ hasText: "Mert Kılınç" });
  await row.getByRole("button", { name: "Tamamlandı" }).click();
  await page.getByRole("tab", { name: /Tamamlanan/ }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Mert Kılınç" })).toBeVisible();
  await page.screenshot({ path: `${shots}/05-followups.png`, fullPage: true });

  // Billing shows trial + price terms
  await page.goto("/settings/billing");
  await expect(page.getByText("59 USD", { exact: true })).toBeVisible();
  await expect(page.getByText(/otomatik yenilenir/)).toBeVisible();

  // Profile page; username optional + validation
  await page.goto("/settings/profile");
  await page.getByLabel("Kullanıcı adı").fill("A!");
  await page.getByRole("button", { name: "Profili kaydet" }).click();
  await expect(page.getByText(/küçük harf, rakam ve alt çizgi/)).toBeVisible();
  await page.screenshot({ path: `${shots}/06-profile.png`, fullPage: true });
});

test("etkinlik eklerken Google konum önerisi seçilir ve harita gösterilir", async ({ page }, info) => {
  // Google is mocked at the app's own proxy routes: no key, billing or network needed.
  const autocompleteBodies: unknown[] = [];
  await page.route("**/api/places/autocomplete", async (route) => {
    autocompleteBodies.push(route.request().postDataJSON());
    await route.fulfill({
      json: {
        suggestions: [
          { placeId: "ChIJ_test_place_kadikoy_01", main: "Kadıköy Etkinlik Salonu", secondary: "Caferağa, Kadıköy/İstanbul, Türkiye" },
          { placeId: "ChIJ_test_place_besiktas_2", main: "Beşiktaş Kültür Merkezi", secondary: "Beşiktaş/İstanbul, Türkiye" },
        ],
      },
    });
  });
  const mapRequests: string[] = [];
  await page.route("**/api/maps/static**", async (route) => {
    mapRequests.push(route.request().url());
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");
    await route.fulfill({ contentType: "image/png", body: png });
  });

  await signUp(page, "Ece Demir", `ece+${Date.now()}@ornek.dev`);
  await onboard(page);
  await page.goto("/events");
  await expect(page.getByRole("article").first()).toBeVisible(); // hydrated and data loaded
  await page.getByRole("button", { name: "Etkinlik ekle" }).click();
  const dialog = page.getByRole("dialog", { name: "Etkinlik ekle" });
  await dialog.getByLabel("Etkinlik adı").fill("Kadıköy Kurucular Kahvaltısı");
  await dialog.getByLabel("Başlangıç").fill("2027-01-20T09:30");

  const venue = dialog.getByRole("combobox", { name: /Mekan/ });
  await venue.fill("Kadıköy etk");
  await expect(dialog.getByRole("listbox", { name: "Konum önerileri" })).toBeVisible();
  await expect(dialog.getByText("Google Maps", { exact: true })).toBeVisible();
  // keyboard selection
  await venue.press("ArrowDown");
  await venue.press("Enter");
  await expect(venue).toHaveValue("Kadıköy Etkinlik Salonu");
  await expect(dialog.getByText("Konum seçildi")).toBeVisible();
  expect(autocompleteBodies.at(-1)).toMatchObject({ input: "Kadıköy etk" });
  expect(typeof (autocompleteBodies.at(-1) as { sessionToken?: unknown }).sessionToken).toBe("string");
  await page.screenshot({ path: `test-results/screens/${info.project.name}/06-add-event-venue.png` });

  await dialog.getByRole("button", { name: "Etkinliği ekle" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Kadıköy Kurucular Kahvaltısı" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Kadıköy Etkinlik Salonu haritası" })).toBeVisible();
  expect(mapRequests.at(-1)).toContain("place=ChIJ_test_place_kadikoy_01");
  const link = page.getByRole("link", { name: /Google Maps'te aç/ });
  await expect(link).toHaveAttribute("href", /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&.*query_place_id=ChIJ_test_place_kadikoy_01/);
  await page.screenshot({ path: `test-results/screens/${info.project.name}/07-event-map.png`, fullPage: true });

  // editing the text after picking drops the place: no map for free text
  await page.goto("/events");
  await expect(page.getByRole("article").first()).toBeVisible(); // hydrated and data loaded
  await page.getByRole("button", { name: "Etkinlik ekle" }).click();
  await dialog.getByLabel("Etkinlik adı").fill("Serbest Mekanlı Buluşma");
  await dialog.getByLabel("Başlangıç").fill("2027-01-21T18:00");
  await venue.fill("Kadıköy etk");
  await expect(dialog.getByRole("listbox", { name: "Konum önerileri" }).getByRole("option").first()).toBeVisible();
  await venue.press("ArrowDown");
  await venue.press("Enter");
  await venue.press("End");
  await venue.pressSequentially(" 2. kat");
  await expect(dialog.getByText("Konum seçildi")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Etkinliği ekle" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Serbest Mekanlı Buluşma" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Google Maps'te aç/ })).toHaveCount(0);
});

test("başka bir hesap ilk hesabın kişilerini göremez", async ({ page }) => {
  await signUp(page, "Ayla Ak", `ayla+${Date.now()}@ornek.dev`);
  await onboard(page);
  await page.goto("/people");
  await expect(page.getByText("Henüz kişi eklemedin")).toBeVisible();
});

test("oturum açmamış kullanıcı giriş sayfasına yönlendirilir", async ({ page }) => {
  await page.goto("/people");
  await expect(page).toHaveURL(/\/auth\/sign-in\?next=%2Fpeople/);
});
