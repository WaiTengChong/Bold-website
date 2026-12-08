import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const base = process.env.BASE_URL ?? "http://localhost:4321/Bold-website";
const out = "/opt/cursor/artifacts";
await mkdir(out, { recursive: true });

const authSrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../src/lib/sg-admin-demo-auth.ts"), "utf8");
const password = authSrc.match(/SG_ADMIN_DEMO_PASSWORD = "([^"]+)"/)?.[1] ?? "";

const browser = await chromium.launch();

async function login(page) {
  const loginUrl = `${base}/social-games-admin-demo/login/`;
  await page.goto(loginUrl, { waitUntil: "networkidle" });
  await page.fill("#sg-demo-user", "sgadmin");
  await page.fill("#sg-demo-pass", password);
  await page.click('button[type="submit"]');
  await page.waitForURL(/social-games-admin-demo\/?$/);
}

async function shot(page, name) {
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
}

for (const [tag, vp] of [
  ["mobile", { width: 390, height: 844 }],
  ["desktop", { width: 1280, height: 900 }],
]) {
  const page = await browser.newPage({ viewport: vp });
  await login(page);

  await page.goto(`${base}/social-games-admin-demo/`, { waitUntil: "networkidle" });
  await shot(page, `sg-admin-${tag}-dashboard-next-sessions`);

  await page.goto(`${base}/social-games-admin-demo/bookings/`, { waitUntil: "networkidle" });
  await shot(page, `sg-admin-${tag}-bookings-approve-tab`);

  await page.getByRole("tab", { name: "Paid" }).click();
  await page.waitForTimeout(200);
  await shot(page, `sg-admin-${tag}-bookings-paid-tab`);

  await page.getByRole("tab", { name: "Approve" }).click();
  await page.waitForTimeout(200);
  await shot(page, `sg-admin-${tag}-bookings-search-collapsed`);

  await page.getByRole("button", { name: "Want to search?" }).click();
  await page.waitForTimeout(200);
  await shot(page, `sg-admin-${tag}-bookings-search-open`);

  await page.close();
}

await browser.close();
console.log("Tony-request screenshots saved to", out);