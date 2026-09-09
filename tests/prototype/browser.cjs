const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const root = path.resolve(__dirname, "../..");
(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROME_BIN || "/usr/bin/google-chrome",
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage({
        viewport: { width: 1440, height: 1100 },
      }),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", (r) => {
      const u = new URL(r.request().url());
      if (u.hostname !== "rpg.test") return r.abort();
      const f = path.resolve(root, "." + decodeURIComponent(u.pathname));
      if (!f.startsWith(root + path.sep) || !fs.existsSync(f))
        return r.fulfill({ status: 404, body: "" });
      return r.fulfill({
        body: fs.readFileSync(f),
        contentType:
          {
            ".html": "text/html",
            ".mjs": "text/javascript",
            ".css": "text/css",
            ".png": "image/png",
          }[path.extname(f)] || "text/plain",
      });
    });
    await page.goto("http://rpg.test/prototype/index.html");
    await page.locator('button[data-key="furnace"]').click();
    await page.screenshot({
      path: path.join(root, "prototype/map-desktop.png"),
      fullPage: true,
    });
    await page.locator('[data-room="0"]:enabled').click();
    assert.equal(
      (await page.locator(".ap-digits").innerText()).replace(/\s+/g, " "),
      "3 / 3 PA",
    );
    await page.locator('[data-action="spark"]').hover();
    await page.screenshot({
      path: path.join(root, "prototype/combat-desktop.png"),
      fullPage: true,
    });
    await page.locator('[data-action="spark"]').click();
    assert.equal(await page.locator('[data-action="spark"]').evaluate((el) => el.classList.contains("disabled")), true);
    const saved = await page.evaluate(() =>
      localStorage.getItem("rpg-prototype-v3"),
    );
    await page.reload();
    assert.equal(
      await page.evaluate(() => localStorage.getItem("rpg-prototype-v3")),
      saved,
    );
    await page.locator("[data-end]").click();
    await page.waitForTimeout(1200);
    assert.match(await page.locator(".combat-ledger-list").textContent(), /HP −/);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: path.join(root, "prototype/combat-mobile.png"),
      fullPage: true,
    });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    await page.setViewportSize({ width: 1440, height: 1100 });
    await page.evaluate(async () => {
      const E = await import("/prototype/engine.mjs");
      const s = E.newRun(92);
      s.room = 2;
      s.reachable = [0];
      s.phase = "map";
      E.enter(s, 0);
      s.equipment.weapon.gem = "ignite";
      s.equipment.defense.gem = "riposte";
      s.combat.enemies[0].burn = { damage: 5, turns: 2 };
      s.combat.enemies[1].chill = true;
      localStorage.setItem("rpg-prototype-v3", E.serialize(s));
    });
    await page.reload();
    assert.equal(await page.locator("[data-target]").count(), 2);
    await page.screenshot({
      path: path.join(root, "prototype/group-desktop.png"),
      fullPage: true,
    });
    assert.deepEqual(errors, []);
    console.log(
      "PASS: map, combat, spell limit, save/reload, enemy ledger, mobile overflow, group view",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
