import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const base = process.env.BASE_URL ?? "http://localhost:4321/Bold-website";
const out = "/opt/cursor/artifacts";
await mkdir(out, { recursive: true });

const authSrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../src/lib/sg-admin-demo-auth.ts"), "utf8");
const password = authSrc.match(/SG_ADMIN_DEMO_PASSWORD = "([^"]+)"/)?.[1] ?? "";

const apiRequests = [];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.on("request", (req) => {
  const u = req.url();
  if (/\/api\/v1\b/.test(u) || u.includes("localhost:3000")) apiRequests.push(u);
});

async function shot(name, url, fn) {
  await page.goto(url, { waitUntil: "networkidle" });
  if (fn) await fn(page);
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
}

const loginUrl = `${base}/social-games-admin-demo/login/`;

await shot("sg-demo-login", loginUrl);

await page.goto(loginUrl);
await page.fill("#sg-demo-user", "sgadmin");
await page.fill("#sg-demo-pass", "wrong-password");
await page.click('button[type="submit"]');
await page.waitForSelector('[role="alert"]');
await page.screenshot({ path: `${out}/sg-demo-login-bad-password.png`, fullPage: true });

await page.fill("#sg-demo-pass", password);
await page.click('button[type="submit"]');
await page.waitForURL(/social-games-admin-demo\/?$/);

await shot("sg-demo-dashboard", `${base}/social-games-admin-demo/`);
await shot("sg-demo-bookings", `${base}/social-games-admin-demo/bookings/`);
await shot("sg-demo-sessions", `${base}/social-games-admin-demo/slots/`);
await shot("sg-demo-guests", `${base}/social-games-admin-demo/members/`);
await shot("sg-demo-content", `${base}/social-games-admin-demo/content/`);
await shot("sg-demo-audit", `${base}/social-games-admin-demo/audit/`);

await writeFile(
  `${out}/sg-demo-network-check.json`,
  JSON.stringify({ apiRequests, ok: apiRequests.length === 0 }, null, 2),
);

await browser.close();
console.log("Screenshots + network check saved to", out, "apiRequests:", apiRequests.length);