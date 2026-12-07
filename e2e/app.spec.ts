import AxeBuilder from "@axe-core/playwright";
import { expect, test as base, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { strFromU8, unzipSync } from "fflate";

// Every test fails on a console error, a page error, or any request that leaves the site.
const test = base.extend<{ watch: void }>({
  watch: [async ({ page }, use) => {
    const bad: string[] = [];
    page.on("console", (m) => m.type() === "error" && bad.push(m.text()));
    page.on("pageerror", (e) => bad.push(String(e)));
    page.on("request", (r) => { if (!/^(http:\/\/localhost:3171|data:|blob:)/.test(r.url())) bad.push(r.url()); });
    await use();
    expect(bad).toEqual([]);
  }, { auto: true }],
});

const axe = async (page: Page) => expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
const noOverflow = async (page: Page) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  expect(await page.evaluate(() => { const s = document.querySelector(".slip"); return s ? s.scrollWidth - s.clientWidth : 0; })).toBeLessThanOrEqual(0);
};
const slip = (page: Page) => page.getByRole("complementary", { name: "Your answer" });

test("demo: answer, accessibility, no overflow", async ({ page }) => {
  await page.goto("/");
  await expect(slip(page)).toContainText("Worth verifying");
  await expect(slip(page)).toContainText("Not verified, and not for a CBAM declaration");
  await expect(page.getByText("Made-up demo plant")).toBeVisible();
  await page.locator(".chart svg").waitFor();
  await noOverflow(page);
  await axe(page);
});

test("method page", async ({ page }) => {
  await page.goto("/method");
  await noOverflow(page);
  await axe(page);
});

test("enter a plant from nothing; it survives a reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Check my plant" }).click();
  await expect(slip(page)).toContainText("Not enough data");
  await axe(page);
  await page.getByRole("spinbutton", { name: "Tonnes made" }).fill("1000");
  await page.getByRole("spinbutton", { name: "Tonnes to EU" }).fill("500");
  await page.getByRole("spinbutton", { name: "Tonnes used" }).fill("1080");
  await expect(slip(page).locator(".verdict")).not.toHaveText("Not enough data");
  const answer = await slip(page).locator(".verdict").innerText();
  await page.reload();
  await expect(page.getByRole("spinbutton", { name: "Tonnes used" })).toHaveValue("1080");
  await expect(slip(page).locator(".verdict")).toHaveText(answer, { ignoreCase: true });
});

test("a losing plant is told not to verify", async ({ page }) => {
  await page.goto("/");
  for (const x of await page.getByRole("spinbutton", { name: "Tonnes used" }).all()) await x.fill("5000");
  await expect(slip(page)).toContainText("Don't verify yet");
});

test("paste from Excel", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Paste fuel from Excel").click();
  await page.getByLabel(/Columns: fuel/).fill("Fuel\tQty\tUnit\nPNG\t5,000\tMMBtu\nrubbish\t1\tt");
  await page.locator(".paste[open]").getByRole("button", { name: "Use these rows" }).click();
  await expect(page.getByRole("spinbutton", { name: "Quantity" })).toHaveCount(1);
  await expect(page.getByRole("spinbutton", { name: "Quantity" })).toHaveValue("5000");
  await expect(page.locator(".paste[open] [role=status]")).toContainText("Skipped");
});

test("pack, save and reopen", async ({ page }) => {
  await page.goto("/");
  let [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Get the verifier pack" }).click()]);
  expect(d.suggestedFilename()).toBe("carbonslip-pack-DEMO.xlsx");
  const z = unzipSync(readFileSync(await d.path()));
  expect(strFromU8(z["xl/worksheets/sheet1.xml"])).toContain("DEMO DATA");
  [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save to a file" }).click()]);
  const saved = await d.path();
  await page.getByLabel("Plant name").fill("Changed");
  page.on("dialog", (x) => void x.accept());
  await page.getByLabel("Open a file").setInputFiles({ name: "a.json", mimeType: "application/json", buffer: readFileSync(saved) });
  await expect(page.getByLabel("Plant name")).toHaveValue("Demo Fasteners (made-up plant)");
  await page.getByLabel("Open a file").setInputFiles({ name: "b.json", mimeType: "application/json", buffer: Buffer.from("{bad") });
  await expect(page.getByText("That isn't a Carbonslip file.")).toBeVisible();
});

test("worst-case data doesn't break the layout or run as code", async ({ page }) => {
  const nasty = '<img src=x onerror="throw 1">' + "W".repeat(90);
  const family = (n: number) => ({ id: `P${n}`, name: nasty.slice(0, 60), goods: [{ cn: ["73181588", "73181692", "73181100", "73261990"][n - 1], made: 999999999, eu: 999999999 }], steel: [{ cn: "72139149", origin: "Unknown", tonnes: 1e9, source: "verified", see: 1e9, sefa: 0, supplier: nasty }] });
  await page.addInitScript((p) => localStorage.setItem("carbonslip.v1", p), JSON.stringify({ name: nasty, demo: false, year: 2028, families: [1, 2, 3, 4].map(family), fuels: Array.from({ length: 12 }, () => ({ fuel: "other", qty: 1e9, unit: "t", use: "process", family: "all", ncv: 1e9, ef: 1e9 })), price: 1e9, inrPerEur: 0.0001, verifyInr: 1e9, subsidyPct: 0, evidence: {} }));
  await page.goto("/");
  await expect(page.getByLabel("Plant name")).toHaveValue(/img src/);
  await page.locator(".chart svg").waitFor();
  await noOverflow(page);
});

test("corrupt saved data falls back to the demo", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("carbonslip.v1", "{{{"));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Demo plant" })).toBeVisible();
});

test("keyboard: skip link, then the form changes the answer", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.getByRole("spinbutton", { name: "Tonnes used" }).first().focus();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("9000");
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Made in").first()).toBeFocused();
  await expect(slip(page)).toContainText("of steel per tonne made is high");
});

test("reduced motion and print", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.locator(".bolt canvas").waitFor();
  await page.emulateMedia({ media: "print" });
  await expect(slip(page)).toBeVisible();
  await expect(page.locator(".form")).toBeHidden();
});
