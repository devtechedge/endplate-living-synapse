import { expect, test } from "@playwright/test";
import type { Page, Response } from "@playwright/test";
import { pngStats } from "./png";

interface Hooks {
  errors: string[];
  external: string[];
  failed: string[];
}

/** Screenshots are prefixed when the suite runs against the live deployment. */
function shot(name: string): string {
  return `docs/qa/${process.env.QA_SHOT_PREFIX ?? ""}${name}`;
}

async function openApp(page: Page): Promise<Hooks> {
  const errors: string[] = [];
  const external: string[] = [];
  const failed: string[] = [];
  let appHost = "";
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("response", (res: Response) => {
    if (res.status() >= 400) failed.push(`${res.status()} ${res.url()}`);
  });
  page.on("requestfailed", (req) => {
    failed.push(`FAILED ${req.url()} ${req.failure()?.errorText ?? ""}`);
  });
  page.on("request", (req) => {
    const url = req.url();
    if (url.startsWith("data:") || url.startsWith("blob:")) return;
    const host = new URL(url).hostname;
    if (!appHost && req.isNavigationRequest() && req.frame() === page.mainFrame()) {
      appHost = host; // the deployment under test is always same-origin with itself
      return;
    }
    if (["127.0.0.1", "localhost"].includes(host) || host === appHost) return;
    external.push(url);
  });
  await page.goto(process.env.E2E_LOW_QUALITY === "1" ? "/?quality=low" : "/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector('.app[data-ready="true"]', { timeout: 45_000 });
  await page.waitForFunction(
    () => document.querySelector('[data-testid="loading-overlay"]')?.getAttribute("data-visible") === "false",
    null,
    { timeout: 15_000 },
  );
  await page.waitForTimeout(900);
  return { errors, external, failed };
}

async function scrubTime(page: Page): Promise<number> {
  return parseFloat(await page.locator("#timeline-scrubber").inputValue());
}

async function expectReleaseAssets(page: Page): Promise<void> {
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute("href", "/favicon.svg");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://endplate-living-synapse.vercel.app/",
  );
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    "https://endplate-living-synapse.vercel.app/social-preview.png",
  );
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
  expect(await page.evaluate(() => document.querySelector("script")?.getAttribute("src"))).toBe("/theme-boot.js");

  for (const [path, type] of [
    ["/favicon.svg", "image/svg+xml"],
    ["/theme-boot.js", "javascript"],
    ["/social-preview.png", "image/png"],
    ["/robots.txt", "text/plain"],
    ["/sitemap.xml", "xml"],
  ]) {
    const res = await page.request.get(path);
    expect(res.status(), path).toBe(200);
    expect(res.headers()["content-type"] ?? "", path).toContain(type);
  }
}

test.describe("desktop specimen", () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "desktop project only");
  });

  test("loads cleanly with painted WebGL, no errors, failed or external requests", async ({ page }) => {
    const { errors, external, failed } = await openApp(page);
    await expect(page).toHaveTitle(/ENDPLATE/);
    await expect(page.locator(".brand__mark")).toHaveText("ENDPLATE");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.getByTestId("theme-toggle")).toHaveAttribute("aria-label", "Switch to light mode");
    await expectReleaseAssets(page);
    const canvas = page.locator(".canvas-host canvas");
    await expect(canvas).toBeVisible();
    const box = await canvas.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThan(1000);
    expect(box?.height ?? 0).toBeGreaterThan(600);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await expect(page.locator(".scene-label__text").first()).toBeVisible();

    // Prove the GLB is actually on screen: the canvas region must contain
    // real tonal variation, not a flat clear colour or a blank frame.
    expect(box).not.toBeNull();
    const clipShot = await page.screenshot({
      clip: {
        x: box!.x + 40,
        y: box!.y + 60,
        width: Math.min(720, box!.width - 80),
        height: Math.min(420, box!.height - 120),
      },
    });
    const stats = pngStats(clipShot);
    expect(stats.width).toBeGreaterThan(400);
    expect(stats.stdDev).toBeGreaterThan(8);
    expect(stats.buckets).toBeGreaterThanOrEqual(8);
    expect(stats.max - stats.min).toBeGreaterThan(60);

    expect(errors).toEqual([]);
    expect(external).toEqual([]);
    expect(failed).toEqual([]);
    await page.screenshot({ path: shot("desktop-overview.png") });
  });

  test("theme toggle switches, persists across reload and keeps the paper tokens in sync", async ({ page }) => {
    const { errors, external, failed } = await openApp(page);
    const toggle = page.getByTestId("theme-toggle");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const darkPaper = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--paper").trim());
    expect(darkPaper).toBe("#f3e9d7");

    await toggle.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(toggle).toHaveAttribute("aria-label", "Switch to dark mode");
    const lightPaper = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--paper").trim());
    expect(lightPaper).toBe("#e3e8ee");
    expect(await page.evaluate(() => localStorage.getItem("endplate-theme"))).toBe("light");
    await page.waitForTimeout(600);
    await page.screenshot({ path: shot("desktop-light.png") });

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator(".app")).toHaveAttribute("data-ready", "true");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(toggle).toHaveAttribute("aria-label", "Switch to dark mode");

    await toggle.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(await page.evaluate(() => localStorage.getItem("endplate-theme"))).toBe("dark");
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("fires, pauses, scrubs, changes speed and jumps between stages", async ({ page }) => {
    await openApp(page);
    await page.getByRole("button", { name: "Pause the loop" }).click();
    await page.getByRole("button", { name: "Fire an action potential" }).click();
    await page.waitForTimeout(450);
    const t1 = await scrubTime(page);
    expect(t1).toBeGreaterThan(0.1);
    expect(t1).toBeLessThan(6);

    await page.getByRole("button", { name: "Pause the loop" }).click();
    const paused = await scrubTime(page);
    await page.waitForTimeout(350);
    const stillPaused = await scrubTime(page);
    expect(Math.abs(stillPaused - paused)).toBeLessThan(0.04);

    await page.getByRole("button", { name: "Play the loop" }).click();
    await page.waitForTimeout(350);
    expect(await scrubTime(page)).toBeGreaterThan(stillPaused + 0.08);

    await page.getByRole("button", { name: "0.25×", exact: true }).click();
    await expect(page.locator(".dock__state")).toContainText("0.25×");

    // Pause before jumping so a slow software-WebGL runner cannot advance the clock
    // between the stage click and the readback (it once measured 3.2 s instead of 3.0 s).
    await page.getByRole("button", { name: "Pause the loop" }).click();

    await page.getByRole("button", { name: /Ca²⁺ Influx/ }).click();
    await expect(page.locator(".strip__title")).toHaveText("Ca²⁺ Influx");
    expect(await scrubTime(page)).toBeCloseTo(3.0, 1);

    await page.getByRole("button", { name: /Contraction & Clearance/ }).click();
    await expect(page.locator(".strip__title")).toHaveText("Contraction & Clearance");
    expect(await scrubTime(page)).toBeCloseTo(7.0, 1);

    await page.getByRole("button", { name: "Restart from rest" }).click();
    expect(await scrubTime(page)).toBeLessThan(0.6);
    await page.getByRole("button", { name: "1×", exact: true }).click();
  });

  test("camera presets, cutaway, labels, stimulus rate and condition all work", async ({ page }) => {
    await openApp(page);
    await page.getByRole("button", { name: /Pause the loop/ }).click();

    await page.getByRole("button", { name: /Axon/ }).first().click();
    await expect(page.locator(".camera-chip[data-active='true']")).toContainText("Axon");
    await expect(page.locator(".scene-label").filter({ hasText: "Myelin sheath" })).toHaveCount(1);
    await page.waitForTimeout(500);

    await page.getByRole("button", { name: /Overview/ }).first().click();
    await expect(page.locator(".camera-chip[data-active='true']")).toContainText("Overview");

    const cutaway = page.getByTestId("cutaway-toggle");
    await expect(cutaway).toHaveAttribute("aria-pressed", "true");
    await cutaway.click();
    await expect(cutaway).toHaveAttribute("aria-pressed", "false");
    await expect(cutaway).toContainText("Intact");
    await page.waitForTimeout(700);
    await page.screenshot({ path: shot("desktop-intact.png") });
    await cutaway.click();
    await expect(cutaway).toContainText("Cutaway");

    const labelsBtn = page.getByTestId("labels-toggle");
    await labelsBtn.click();
    await expect(page.locator(".scene-label")).toHaveCount(0);
    await labelsBtn.click();
    await expect(page.locator(".scene-label").first()).toBeAttached();

    await page.getByRole("button", { name: "Myasthenia gravis" }).click();
    await expect(page.locator(".strip__status")).toContainText("Myasthenia gravis");
    await page.getByRole("button", { name: /Contraction & Clearance/ }).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: shot("desktop-myasthenia.png") });
    await page.getByRole("button", { name: "Healthy" }).click();

    const stim = page.locator("#stim-rate");
    await stim.focus();
    await page.keyboard.press("End");
    await expect(page.locator(".pill").filter({ hasText: "Fused tetanus" })).toHaveCount(1);
    await page.waitForTimeout(250);
    await page.screenshot({ path: shot("desktop-tetanus.png") });
    await page.keyboard.press("Home");
    await expect(page.locator(".pill").filter({ hasText: "Single twitch" })).toHaveCount(1);

    await page.getByRole("button", { name: /Cleft/ }).first().click();
    await page.waitForTimeout(900);
    await page.screenshot({ path: shot("desktop-cleft.png") });
    await page.getByRole("button", { name: /Sarcomere/ }).first().click();
    await page.waitForTimeout(900);
    await page.screenshot({ path: shot("desktop-sarcomere.png") });
  });

  test("keyboard shortcuts and guided tour respond", async ({ page }) => {
    await openApp(page);
    await page.locator(".brand__mark").click();
    await page.keyboard.press("Space");
    await page.waitForTimeout(300);
    expect(await scrubTime(page)).toBeLessThan(3);

    await page.keyboard.press("2");
    await expect(page.locator(".camera-chip[data-active='true']")).toContainText("Axon");
    await page.keyboard.press("0");
    await expect(page.locator(".camera-chip[data-active='true']")).toContainText("Overview");
    await page.keyboard.press("c");
    await expect(page.getByTestId("cutaway-toggle")).toContainText("Intact");
    await page.keyboard.press("c");
    await page.keyboard.press("l");
    await expect(page.locator(".scene-label")).toHaveCount(0);
    await page.keyboard.press("l");
    await page.waitForTimeout(500);
    await page.screenshot({ path: shot("desktop-labels.png") });

    await page.getByRole("button", { name: "Guided tour" }).click();
    await expect(page.locator(".tour-badge")).toBeVisible();
    await page.getByRole("button", { name: "Take control" }).click();
    await expect(page.locator(".tour-badge")).toHaveCount(0);
  });

  test("Atlas opens, decodes six plates and the film, and closes with Escape", async ({ page }) => {
    const { errors, external, failed } = await openApp(page);
    await page.getByRole("button", { name: /Open Atlas/ }).click();
    const dialog = page.getByRole("dialog", { name: /The Living Synapse/ });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator(".atlas-plate")).toHaveCount(6);
    await expect(dialog.locator(".atlas__facts li")).toHaveCount(14);
    await expect(dialog.locator(".atlas__refs li")).toHaveCount(9);
    await expect(dialog).toContainText("not medical advice");

    // Overlay scrollbars: transparent at rest, tinted while the pane is hovered.
    const atlasBody = dialog.locator(".atlas__body");
    const restScrollbar = await atlasBody.evaluate((el) => getComputedStyle(el).scrollbarColor);
    await atlasBody.hover({ position: { x: 24, y: 24 } });
    await page.waitForTimeout(150);
    const hoverScrollbar = await atlasBody.evaluate((el) => getComputedStyle(el).scrollbarColor);
    expect(restScrollbar).toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
    expect(hoverScrollbar).not.toBe(restScrollbar);
    expect(hoverScrollbar).toContain("143, 160, 176");

    // Every plate must actually decode (no 404s, no broken-image icons).
    await expect
      .poll(
        () =>
          dialog.locator(".atlas-plate img").evaluateAll((imgs) =>
            imgs.map((img) => {
              const el = img as HTMLImageElement;
              return el.complete && el.naturalWidth > 0 && el.naturalHeight > 0;
            }),
          ),
        { timeout: 15_000 },
      )
      .toEqual([true, true, true, true, true, true]);
    const dimensions = await dialog.locator(".atlas-plate img").evaluateAll((imgs) =>
      imgs.map((img) => {
        const el = img as HTMLImageElement;
        return [el.naturalWidth, el.naturalHeight];
      }),
    );
    expect(dimensions[0]).toEqual([1920, 1080]);
    for (const [w, h] of dimensions.slice(1)) expect([w, h]).toEqual([1600, 1200]);

    // Motion study: native video with poster + MP4 source, surfaced only when present.
    const film = page.getByTestId("atlas-film");
    await expect(film).toBeVisible();
    await expect(film).toHaveAttribute("poster", /\/specimen\/film\/poster\.webp$/);
    await expect(film.locator("source")).toHaveAttribute("src", /\/specimen\/film\/endplate-loop\.mp4$/);
    await expect(dialog.locator(".atlas-film__download")).toHaveAttribute("href", /endplate-loop\.mp4$/);

    // Direct asset checks: film and plates are served with real payloads.
    const filmRes = await page.request.get("/specimen/film/endplate-loop.mp4", { headers: { Range: "bytes=0-1023" } });
    expect([200, 206]).toContain(filmRes.status());
    expect(filmRes.headers()["content-type"]).toContain("video/mp4");
    expect((await filmRes.body()).length).toBeGreaterThan(500);
    const posterRes = await page.request.get("/specimen/film/poster.webp");
    expect(posterRes.status()).toBe(200);
    expect(posterRes.headers()["content-type"]).toContain("image/webp");
    for (const plate of ["hero", "axon", "bouton", "cleft", "folds", "sarcomere"]) {
      const res = await page.request.get(`/specimen/plates/${plate}.webp`);
      expect(res.status(), `plate ${plate}`).toBe(200);
      expect((await res.body()).length).toBeGreaterThan(10_000);
    }

    await page.waitForTimeout(600);
    await page.screenshot({ path: shot("desktop-atlas.png") });
    await dialog.locator(".atlas-film").scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.screenshot({ path: shot("desktop-atlas-film.png") });
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("reduced motion keeps the specimen interactive", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const { errors, external, failed } = await openApp(page);
    await page.getByRole("button", { name: "Fire an action potential" }).click();
    await page.waitForTimeout(450);
    const t = await scrubTime(page);
    expect(t).toBeGreaterThan(0.05);
    expect(t).toBeLessThan(6);
    await page.getByRole("button", { name: /Open Atlas/ }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
    expect(failed).toEqual([]);
  });

  test("shows a graceful plate fallback when WebGL is unavailable", async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      // @ts-expect-error deliberately degrade context creation for this test
      HTMLCanvasElement.prototype.getContext = function (type: string, ...args: unknown[]) {
        if (typeof type === "string" && type.toLowerCase().includes("webgl")) return null;
        return original.call(this, type, ...args);
      };
    });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const fallback = page.locator(".scene-fallback");
    await expect(fallback).toBeVisible({ timeout: 20_000 });
    await expect(fallback).toContainText("The live 3D specimen could not start");
    await expect(fallback).toContainText("six Cycles plates");
    const hero = fallback.locator("img");
    await expect
      .poll(() => hero.evaluate((img) => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0))
      .toBe(true);
    await page.waitForTimeout(400);
    await page.screenshot({ path: shot("desktop-webgl-fallback.png") });
  });
});

test.describe("mobile specimen", () => {
  test.beforeEach(async ({}, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chromium", "mobile project only");
  });

  test("loads, fits 390px, expands controls, shows traces and runs stage tabs", async ({ page }) => {
    const { errors, external, failed } = await openApp(page);
    await expect(page.locator(".brand__mark")).toHaveText("ENDPLATE");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await page.screenshot({ path: shot("mobile-collapsed.png") });

    const themeToggle = page.getByTestId("theme-toggle");
    await expect(themeToggle).toHaveAttribute("aria-label", "Switch to light mode");
    await themeToggle.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    const lightOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(lightOverflow).toBeLessThanOrEqual(1);
    await page.waitForTimeout(300);
    await page.screenshot({ path: shot("mobile-light.png") });
    await themeToggle.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    const fire = page.getByRole("button", { name: "Fire an action potential" }).first();
    const fireBox = await fire.boundingBox();
    expect(fireBox?.height ?? 0).toBeGreaterThanOrEqual(44);

    const toggle = page.getByTestId("mobile-controls-toggle");
    await toggle.click();
    await expect(page.locator("#stim-rate")).toBeVisible();
    await expect(page.getByRole("button", { name: "Myasthenia gravis" })).toBeVisible();
    await page.getByRole("button", { name: "Show traces" }).click();
    await expect(page.getByTestId("trace-membrane")).toBeVisible();
    await page.screenshot({ path: shot("mobile-expanded.png") });

    await page.getByRole("tab", { name: /Contraction/ }).click();
    await expect(page.locator(".strip__title")).toHaveText("Contraction & Clearance");
    await fire.click();
    await page.waitForTimeout(300);
    expect(await scrubTime(page)).toBeLessThan(4);

    await page.getByRole("button", { name: /Open Atlas/ }).click();
    const dialog = page.getByRole("dialog", { name: /The Living Synapse/ });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator(".atlas-plate")).toHaveCount(6);
    await expect
      .poll(() =>
        dialog.locator(".atlas-plate img").evaluateAll((imgs) =>
          imgs.every((img) => {
            const el = img as HTMLImageElement;
            return el.complete && el.naturalWidth > 0;
          }),
        ),
      )
      .toBe(true);
    await expect(page.getByTestId("atlas-film")).toBeVisible();
    await page.screenshot({ path: shot("mobile-atlas.png") });
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);

    expect(errors).toEqual([]);
    expect(external).toEqual([]);
    expect(failed).toEqual([]);
  });
});
