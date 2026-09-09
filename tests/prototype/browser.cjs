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
    assert.match(
      await page.evaluate(() =>
        getComputedStyle(document.body, "::before").backgroundImage,
      ),
      /stage-1-1-throne-of-bones\.png/,
    );
    assert.equal(await page.evaluate(() => document.body.dataset.stage), "1-1");
    await page.locator('button[data-key="furnace"]').click();
    await page.screenshot({
      path: path.join(root, "prototype/map-desktop.png"),
      fullPage: true,
    });
    await page.locator('[data-room="0"]:enabled').click();
    assert.equal(await page.locator(".player-combat-sprite").count(), 1);
    assert.match(
      await page.locator(".player-combat-sprite").evaluate((el) =>
        getComputedStyle(el).backgroundImage,
      ),
      /hero-combat-sheet\.png/,
    );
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
    assert.match(await page.locator(".turn-action-queue").textContent(), /Iskra/);
    const saved = await page.evaluate(() =>
      localStorage.getItem("rpg-prototype-v3"),
    );
    await page.reload();
    assert.equal(
      await page.evaluate(() => localStorage.getItem("rpg-prototype-v3")),
      saved,
    );
    await page.locator("[data-end]").click();
    await page.waitForTimeout(1900);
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
    const hpBeforeQueuedAttack = await page.locator('[data-target="0"]').textContent();
    await page.locator('[data-action="attack"]').click();
    assert.equal(await page.locator('[data-target="0"]').textContent(), hpBeforeQueuedAttack);
    await page.locator('[data-action="defend"]').click();
    await page.locator('[data-action="spark"]').click();
    assert.match(
      (await page.locator(".turn-action-queue").textContent()).replace(/\s+/g, " "),
      /Atak bronią.*Obrona tarczą.*Iskra/,
    );
    await page.waitForTimeout(90);
    assert.match(await page.locator(".turn-resolution-banner").textContent(), /Atak bronią/);
    assert.notEqual(await page.locator('[data-target="0"]').textContent(), hpBeforeQueuedAttack);
    await page.waitForTimeout(640);
    assert.match(await page.locator(".turn-resolution-banner").textContent(), /Obrona tarczą/);
    await page.waitForTimeout(620);
    assert.match(await page.locator(".turn-resolution-banner").textContent(), /Iskra/);
    await page.waitForTimeout(620);
    assert.equal(await page.locator(".player-actor.is-blocking-hit").count(), 1);
    assert.equal(
      await page.locator(".player-combat-sprite").evaluate((el) =>
        getComputedStyle(el).backgroundPositionX,
      ),
      "75%",
    );
    assert.match(await page.locator(".turn-resolution-banner").textContent(), /TURA WROGÓW/);
    await page.screenshot({
      path: path.join(root, "prototype/player-block-desktop.png"),
      fullPage: true,
    });
    await page.waitForTimeout(650);
    await page.screenshot({
      path: path.join(root, "prototype/group-desktop.png"),
      fullPage: true,
    });
    for (let floor = 0; floor < 4; floor += 1) {
      await page.evaluate(async (floorIndex) => {
        const E = await import("/prototype/engine.mjs");
        const state = E.newRun(200 + floorIndex);
        state.floor = floorIndex;
        state.room = 0;
        state.phase = "map";
        localStorage.setItem("rpg-prototype-v3", E.serialize(state));
      }, floor);
      await page.reload();
      await page.waitForFunction(
        (stage) => document.body.dataset.stage === stage,
        `1-${floor + 1}`,
      );
      assert.equal(await page.evaluate(() => document.body.dataset.stage), `1-${floor + 1}`);
      const backgroundState = await page.evaluate(() => ({
        inline: document.body.style.getPropertyValue("--stage-bg"),
        computed: getComputedStyle(document.body, "::before").backgroundImage,
      }));
      assert.match(
        backgroundState.inline,
        new RegExp(`stage-1-${floor + 1}-.*\\.png`),
        JSON.stringify(backgroundState),
      );
    }
    assert.deepEqual(errors, []);
    console.log(
      "PASS: map, combat, spell limit, save/reload, enemy ledger, mobile overflow, group view, four stage backgrounds",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
