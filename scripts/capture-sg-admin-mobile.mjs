import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const base = process.env.BASE_URL ?? "http://localhost:4321/Bold-website";
const out = "/opt/cursor/artifacts";
await mkdir(out, { recursive: true });

const authSrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../src/lib/sg-admin-demo-auth.ts"), "utf8");
const password = authSrc.match(/SG_ADMIN_DEMO_PASSWORD = "([^"]+)"/)?.[1] ?? "";

const vp = { width: 390, height: 844 };
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 2 });

async function shot(name, fn) {
  if (fn) await fn();
  await page.screenshot({ path: `${out}/${name}.png` });
}

await page.goto(`${base}/social-games-admin-demo/login/`, { waitUntil: "networkidle" });
await page.fill("#sg-demo-user", "sgadmin");
await page.fill("#sg-demo-pass", password);
await page.click('button[type="submit"]');
await page.waitForURL(/social-games-admin-demo(\/|$)/, { timeout: 60000 });
await page.waitForTimeout(500);

await shot("sg-mobile-demo-dashboard");
await page.click('button[aria-label="Open menu"]');
await page.waitForTimeout(400);
await shot("sg-mobile-demo-nav-drawer");
await page.click('[role="dialog"] a:has-text("Audit")');
await page.waitForURL(/audit/);
await shot("sg-mobile-demo-audit");

const routes = [
  ["sg-mobile-demo-bookings", "/social-games-admin-demo/bookings/"],
  ["sg-mobile-demo-sessions", "/social-games-admin-demo/slots/"],
  ["sg-mobile-demo-guests", "/social-games-admin-demo/members/"],
  ["sg-mobile-demo-content", "/social-games-admin-demo/content/"],
];

for (const [name, path] of routes) {
  await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  await shot(name);
}

await page.goto(`${base}/social-games-admin/login/`);
await page.evaluate(() => localStorage.setItem("bold_sg_admin_api_token", "demo-token"));
await page.goto(`${base}/social-games-admin/`, { waitUntil: "networkidle" });
await shot("sg-mobile-live-dashboard");
await page.click('button[aria-label="Open menu"]');
await page.waitForTimeout(400);
await shot("sg-mobile-live-nav-drawer");

await browser.close();
console.log("Mobile screenshots saved to", out);