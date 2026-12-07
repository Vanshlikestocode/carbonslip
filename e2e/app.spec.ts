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

// axe can't see the canvas behind the story's words; their colours were checked by hand.
const axe = async (page: Page) => expect((await new AxeBuilder({ page }).exclude(".sc:not(.s0):not(.s5)").exclude(":root:not([data-scene='0']):has(.story) .top").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
const noOverflow = async (page: Page) => {
  expect(await page.evaluate(() => (document.documentElement.scrollWidth <= innerWidth ? [] : [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).map((e) => `${e.tagName}.${e.className}`)))).toEqual([]);
  expect(await page.evaluate(() => { const s = document.querySelector(".slip"); return s ? s.scrollWidth - s.clientWidth : 0; })).toBeLessThanOrEqual(0);
};
const slip = (page: Page) => page.getByRole("complementary", { name: "Your answer" });

const step = (page: Page, name: string) => page.locator(".steps").getByRole("button", { name, exact: true }).click();
const edit = async (page: Page) => { const shut = page.locator("details.entry:not([open]) > summary"); while (await shut.count()) await shut.first().click(); };

test("landing: accessible, example labelled, no overflow", async ({ page }) => {
  await page.goto("/");
  await page.locator(".stage canvas").waitFor();
  await expect(page.locator(".try")).toContainText("Made-up example");
  const before = await page.locator(".gap b").innerText();
  await page.getByRole("slider", { name: /Steel lost as scrap/ }).fill("30");
  await expect(page.locator(".gap b")).not.toHaveText(before);
  await noOverflow(page);
  await axe(page);
});

test("the form: every step is accessible and fits", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("heading", { name: "What steel went into it?" })).toBeFocused();
  await expect(slip(page)).toContainText("made-up example");
  for (const s of ["Make", "Steel", "Fuel", "Cost"]) {
    await step(page, s);
    await edit(page);
    await page.waitForTimeout(600); // the step slides in
    await noOverflow(page);
    await axe(page);
  }
});

test("the answer: verdict, what-if and working", async ({ page }) => {
  await page.goto("/");
  await step(page, "Answer");
  await expect(slip(page).locator(".verdict")).toHaveText("Worth verifying");
  await expect(slip(page)).toContainText("Not verified, and not for a CBAM declaration");
  await expect(slip(page)).toContainText("made-up");
  await expect(page.locator("caption")).toBeHidden();
  await page.getByRole("button", { name: /Show the working/ }).click();
  await expect(page.locator("caption")).toBeVisible();
  await page.waitForTimeout(600);
  await noOverflow(page);
  await axe(page);
  const tonnes = page.getByRole("slider", { name: /Tonnes to the EU/ });
  await tonnes.fill("0");
  await expect(slip(page).locator(".verdict")).toHaveText("Don't verify yet");
  await page.getByRole("button", { name: /Back to your/ }).click();
  await expect(slip(page).locator(".verdict")).toHaveText("Worth verifying");
  const saving = page.locator(".pans dd").nth(1), before = await saving.innerText();
  await page.getByRole("checkbox", { name: /bad case/ }).check();
  await expect(saving).not.toHaveText(before);
});

test("method page", async ({ page }) => {
  await page.goto("/method");
  await noOverflow(page);
  await axe(page);
});

test("enter a plant from nothing; it keeps the part and survives a reload", async ({ page }) => {
  await page.goto("/");
  await page.locator(".try label", { hasText: "Nut" }).locator("input").check({ force: true });
  await page.getByRole("button", { name: "Check my plant" }).first().click();
  await expect(slip(page)).toContainText("Not enough data");
  await expect(page.getByRole("combobox", { name: "CN code" })).toHaveValue("73181692");
  await page.getByRole("spinbutton", { name: "Tonnes made" }).fill("1000");
  await page.getByRole("spinbutton", { name: "Tonnes to EU" }).fill("500");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("spinbutton", { name: "Tonnes used" }).fill("1080");
  await expect(slip(page).locator(".verdict")).not.toHaveText("Not enough data");
  const answer = await slip(page).locator(".verdict").innerText();
  await page.reload();
  await step(page, "Answer");
  await expect(slip(page).locator(".verdict")).toHaveText(answer, { ignoreCase: true });
});

test("a losing plant is told not to verify", async ({ page }) => {
  await page.goto("/");
  await step(page, "Steel");
  await edit(page);
  await page.getByRole("spinbutton", { name: "Tonnes used" }).fill("5000");
  await page.locator(".chips label", { hasText: "Forged brackets" }).locator("input").check({ force: true });
  await edit(page);
  await page.getByRole("spinbutton", { name: "Tonnes used" }).fill("5000");
  await step(page, "Answer");
  await expect(slip(page)).toContainText("Don't verify yet");
});

test("removing a row moves the focus on", async ({ page }) => {
  await page.goto("/");
  await edit(page);
  await page.getByRole("button", { name: /^Remove product 1/ }).click();
  await expect(page.getByRole("button", { name: "Add a product" })).toBeFocused();
});

test("paste from Excel", async ({ page }) => {
  await page.goto("/");
  await step(page, "Fuel");
  await page.getByText("Paste fuel from Excel").click();
  await page.getByLabel(/Columns: fuel/).fill("Fuel\tQty\tUnit\nPNG\t5,000\tMMBtu\nrubbish\t1\tt");
  await page.locator(".paste[open]").getByRole("button", { name: "Use these rows" }).click();
  await expect(page.locator("details.entry")).toHaveCount(1);
  await edit(page);
  await expect(page.getByRole("spinbutton", { name: "Quantity" })).toHaveValue("5000");
  await expect(page.locator(".paste[open] [role=status]")).toContainText("Skipped");
});

test("pack, save and reopen", async ({ page }) => {
  await page.goto("/");
  await step(page, "Answer");
  let [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Get the verifier pack" }).click()]);
  expect(d.suggestedFilename()).toBe("carbonslip-pack-DEMO.xlsx");
  const z = unzipSync(readFileSync(await d.path()));
  expect(strFromU8(z["xl/worksheets/sheet1.xml"])).toContain("DEMO DATA");
  await page.getByText("Save, open or start again").click();
  [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save to a file" }).click()]);
  const saved = await d.path();
  await step(page, "Cost");
  await page.getByRole("spinbutton", { name: /Verification cost/ }).fill("2500000");
  page.on("dialog", (x) => void x.accept());
  await page.getByLabel("Open a file").setInputFiles({ name: "a.json", mimeType: "application/json", buffer: readFileSync(saved) });
  await step(page, "Cost");
  await expect(page.getByRole("spinbutton", { name: /Verification cost/ })).toHaveValue("1000000");
  await page.getByLabel("Open a file").setInputFiles({ name: "b.json", mimeType: "application/json", buffer: Buffer.from("{bad") });
  await expect(page.getByText("That isn't a Carbonslip file.")).toBeVisible();
});

test("worst-case data doesn't break the layout or run as code", async ({ page }) => {
  const nasty = '<img src=x onerror="throw 1">' + "W".repeat(90);
  const family = (n: number) => ({ id: `P${n}`, name: nasty.slice(0, 60), goods: [{ cn: ["73181588", "73181692", "73181100", "73261990"][n - 1], made: 999999999, eu: 999999999 }], steel: [{ cn: "72139149", origin: "Unknown", tonnes: 1e9, source: "verified", see: 1e9, sefa: 0, supplier: nasty }] });
  await page.addInitScript((p) => localStorage.setItem("carbonslip.v1", p), JSON.stringify({ name: nasty, demo: false, year: 2028, families: [1, 2, 3, 4].map(family), fuels: Array.from({ length: 12 }, () => ({ fuel: "other", qty: 1e9, unit: "t", use: "process", family: "all", ncv: 1e9, ef: 1e9 })), price: 1e9, inrPerEur: 0.0001, verifyInr: 1e9, subsidyPct: 0, evidence: {} }));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /img src/ })).toBeVisible();
  for (const s of ["Make", "Steel", "Fuel", "Cost", "Answer"]) { await step(page, s); await noOverflow(page); }
  await page.getByRole("button", { name: /Show the working/ }).click();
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
  await page.locator(".steps").getByRole("button", { name: "Steel" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "What steel went into it?" })).toBeFocused();
  await page.locator("details.entry > summary").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("spinbutton", { name: "Tonnes used" })).toBeFocused();
  const before = await slip(page).locator(".figure b").innerText();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("9000");
  await expect(slip(page).locator(".figure b")).not.toHaveText(before);
});

test("reduced motion and print", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.locator(".stage canvas").waitFor();
  await step(page, "Answer");
  await page.emulateMedia({ media: "print" });
  await expect(slip(page)).toBeVisible();
  await expect(page.locator("caption")).toBeVisible(); // the working prints even when folded
  await expect(page.locator(".pans")).toBeVisible();
  await expect(page.locator(".stage")).toBeHidden();
  await expect(page.locator(".whatif")).toBeHidden();
});
