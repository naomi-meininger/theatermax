// Every show page, checked in a real browser against today's data files.
// For each show: the page renders without script errors, and if it has performances to pick,
// it has both seller groups, at least one listing, and the price box; and if at least 5 of its
// dates show a price, the price box has the price graph by date.
import { test, expect } from "@playwright/test";
import { createRequire } from "node:module";
import { readdirSync } from "node:fs";

const require = createRequire(import.meta.url);
globalThis.window = {};
const dataDir = new URL("../data/", import.meta.url).pathname;
for (const f of readdirSync(dataDir).filter((f) => f.endsWith(".js"))) { try { require(dataDir + f); } catch {} }
const seen = new Set();
const SHOWS = [...(window.TM_LIVE?.shows || []), ...(window.TM_EXTRA_SHOWS || [])]
  .filter((s) => s.slug && !/^(find-by-date|tickets|calendar|gift-cards?)$/.test(s.slug) && !seen.has(s.slug) && seen.add(s.slug));
delete globalThis.window;

test("there are shows to check", () => expect(SHOWS.length).toBeGreaterThan(50));

for (const show of SHOWS) {
  test(`show page: ${show.title} (${show.slug})`, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`/index.html#show-${show.slug}`);
    const h1 = page.locator("main h1, #app h1").first();
    await expect(h1).toBeVisible();
    await expect(h1).not.toHaveText(/not found/i);

    const bookable = page.locator(".date-strip button[data-date]");
    if (await bookable.count()) {
      await expect(page.locator(".seller-split h3", { hasText: "Official sellers" })).toHaveCount(1);
      await expect(page.locator(".seller-split h3", { hasText: "Third party" })).toHaveCount(1);
      expect(await page.locator("article").count(), "at least one seller listing").toBeGreaterThan(0);
      await expect(page.locator("#price-insight")).toHaveCount(1);
      const priced = await bookable.evaluateAll((els) => els.filter((b) => /\$\d/.test(b.querySelector(".lo")?.textContent || "")).length);
      if (priced >= 5) await expect(page.locator("#price-insight .pg svg"), `${priced} dates show a price, so the price graph should be there`).toHaveCount(1);
    }
    expect(errors, "no script errors").toEqual([]);
  });
}

test("calendar page lists dates by month", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/index.html#calendar");
  await expect(page.locator(".cal-month").first()).toBeVisible();
  expect(await page.locator(".cal-ev").count()).toBeGreaterThan(10);
  expect(errors).toEqual([]);
});
