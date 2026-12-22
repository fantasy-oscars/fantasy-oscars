import { readFileSync } from "node:fs";
import path from "node:path";
import { test, expect, type Page } from "@playwright/test";
import { BRAND_CATALOG } from "../../packages/shared/src/brands";
import { E2E_API_ORIGIN, E2E_WEB_ORIGIN } from "./support/stack";

/**
 * Loads the app under the exact Content-Security-Policy that infra/Caddyfile serves
 * (read from the file, not copied) and fails on any violation. The preview server
 * sends no CSP, so it is put on the document responses here. Caddy itself is not run.
 */

const TEST_APPEARANCE_KEY = "fo:test-appearance";
const WEB_HOST = new URL(E2E_WEB_ORIGIN).host;

function caddyPolicy(): string {
  const caddyfile = readFileSync(path.resolve("infra/Caddyfile"), "utf8");
  const match = /header @web Content-Security-Policy "([^"]+)"/.exec(caddyfile);
  if (!match) throw new Error("infra/Caddyfile has no web Content-Security-Policy");
  return match[1]!.replaceAll("{$SITE_HOST}", WEB_HOST);
}

/**
 * In production the API is same-origin (`/api`), covered by 'self' and wss://SITE_HOST.
 * The e2e stack serves it from another port, so only connect-src gains that origin.
 */
function policyForStack(): string {
  const apiWs = E2E_API_ORIGIN.replace(/^http/, "ws");
  return caddyPolicy()
    .split(";")
    .map((d) => d.trim())
    .map((d) => (d.startsWith("connect-src ") ? `${d} ${E2E_API_ORIGIN} ${apiWs}` : d))
    .join("; ");
}

async function enforcePolicy(page: Page, policy: string) {
  await page.route(
    (url) => url.origin === E2E_WEB_ORIGIN,
    async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        headers: { ...response.headers(), "content-security-policy": policy }
      });
    }
  );
  const problems: string[] = [];
  await page.exposeFunction("__reportCsp", (text: string) => problems.push(text));
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => {
      void (window as unknown as { __reportCsp: (t: string) => void }).__reportCsp(
        `${e.violatedDirective} blocked ${e.blockedURI}`
      );
    });
  });
  page.on("console", (msg) => {
    if (/content security policy/i.test(msg.text())) problems.push(msg.text());
  });
  return problems;
}

test("the Caddyfile policy has the required directives", () => {
  const policy = caddyPolicy();
  expect(policy).toContain("script-src 'self';");
  expect(policy).not.toMatch(/script-src[^;]*unsafe-/);
  expect(policy).toContain(`connect-src 'self' wss://${WEB_HOST}`);
  for (const d of [
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'"
  ]) {
    expect(policy).toContain(d);
  }
});

for (const entry of BRAND_CATALOG) {
  for (const mode of entry.modes) {
    test(`${entry.id} (${mode.id}) loads without CSP violations`, async ({ page }) => {
      const problems = await enforcePolicy(page, policyForStack());
      await page.addInitScript(
        ([key, value]) => window.localStorage.setItem(key!, value!),
        [TEST_APPEARANCE_KEY, JSON.stringify({ brand: entry.id, mode: mode.base })]
      );
      const response = await page.goto("/");
      expect(response?.headers()["content-security-policy"]).toBeTruthy();
      await expect(
        page.getByRole("heading", { level: 1, name: /Fantasy Oscars/i })
      ).toHaveCount(1);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForLoadState("networkidle");
      expect(problems).toEqual([]);
    });
  }
}

test("a TMDB poster loads under the policy and a foreign host is blocked", async ({
  page
}) => {
  const problems = await enforcePolicy(page, policyForStack());
  // A poster from TMDB: the request itself is stubbed (no network), but the CSP is
  // checked by the browser before the request, so a blocked host still reports.
  await page.route("https://image.tmdb.org/**", (route) =>
    route.fulfill({
      contentType: "image/gif",
      body: Buffer.from("R0lGODlhAQABAAAAACw=", "base64")
    })
  );
  await page.goto("/");
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = img.onerror = () => resolve();
        img.src = "https://image.tmdb.org/t/p/w342/poster.jpg";
        document.body.append(img);
      })
  );
  await page.waitForLoadState("networkidle");
  expect(problems).toEqual([]);

  // A blocked host must be reported, proving the check can fail.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = img.onerror = () => resolve();
        img.src = "https://example.com/blocked.png";
        document.body.append(img);
      })
  );
  await expect.poll(() => problems.length).toBeGreaterThan(0);
});
