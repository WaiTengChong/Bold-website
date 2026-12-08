import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const base = process.env.BASE_URL ?? "http://localhost:4321/Bold-website";
const out = "/opt/cursor/artifacts";
await mkdir(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

async function shot(name, url, fn) {
  await page.goto(url, { waitUntil: "networkidle" });
  if (fn) await fn(page);
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
}

await shot("ac1-bold-login", `${base}/console/login/`);
await shot("ac1-sg-login", `${base}/social-games-admin/login/`);

await page.goto(`${base}/console/login/`);
await page.selectOption("#staff-dial-code", "852");
await page.fill("#staff-phone", "88888888");
await page.fill("#staff-password", "admin1234");
await page.click('button[type="submit"]');
await page.waitForURL(/\/console\/?/);
await page.screenshot({ path: `${out}/ac2-bold-dashboard.png`, fullPage: true });

await page.goto(`${base}/console/bookings/`);
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/ac3-bold-bookings-search-today.png`, fullPage: true });

await page.goto(`${base}/console/slots/`);
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/ac4-bold-slots.png`, fullPage: true });

await page.goto(`${base}/console/members/`);
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/ac6-bold-users.png`, fullPage: true });

await page.goto(`${base}/social-games-admin/login/`);
await page.fill("#sg-user", "sgadmin");
await page.fill("#sg-pass", "admin1234");
await page.click('button[type="submit"]');
await page.waitForURL(/social-games-admin\/?/);
await page.screenshot({ path: `${out}/ac2-sg-dashboard.png`, fullPage: true });

await page.goto(`${base}/social-games-admin/bookings/`);
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/ac3-sg-bookings.png`, fullPage: true });

await page.goto(`${base}/social-games-admin/slots/`);
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/ac5-sg-sessions.png`, fullPage: true });

await page.goto(`${base}/social-games-admin/content/`);
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/ac6-sg-content-draft.png`, fullPage: true });

await browser.close();
console.log("Screenshots saved to", out);