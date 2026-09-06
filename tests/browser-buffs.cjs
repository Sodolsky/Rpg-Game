// Isolated browser smoke. No live user profile/save or network is used.
// Run with PLAYWRIGHT_MODULE pointing to an installed Playwright package.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..');
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.hostname !== 'rpg.test') return route.abort();
      const file = path.resolve(root, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
      if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return route.fulfill({status:404,body:''});
      let body = fs.readFileSync(file);
      if (file.endsWith('index.html')) body = Buffer.from(body.toString().replace(/<script\b[^>]*src=["']https?:[^>]*>[\s\S]*?<\/script>/g, ''));
      const type = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg'}[path.extname(file)] || 'application/octet-stream';
      return route.fulfill({body,contentType:type});
    });
    await page.addInitScript(() => {
      window.tippy = el => { const instance = {destroy(){},setContent(){},hide(){}}; if (el) el._tippy = instance; return instance; };
      window.$ = () => ({modal(){}});
      HTMLMediaElement.prototype.play = () => Promise.resolve();
      HTMLMediaElement.prototype.pause = () => {};
    });
    // Supply the actual locally installed serializer, not a JSON substitute.
    await page.addInitScript({ path: path.join(root, 'node_modules/flatted/min.js') });
    await page.goto('http://rpg.test/');
    await page.waitForTimeout(250);
    assert.deepEqual(errors, [], 'startup errors');
    const result = await page.evaluate(() => {
      gracz.astrologia = 1000;
      astrologyTree.nodes.lunarWard.rank = 25;
      astrologyTree.nodes.starstrike.rank = 12;
      const blade = new OstrzeZgladzonedoKrola();
      wearingarray[0].item = blade; wearingarray[0].hasitem = true;
      medytacja.AddBuff();
      medytacja.ownbuff = mods.buffmoddmg = 1.25;
      leczenie.AddBuff();
      leczenie.currentBuff.turnsleft = 1;
      medytacja.currentBuff.turnsleft = 3;
      updateBuffsUI();
      const ids = [...document.querySelectorAll('.buff-badge')].map(b => b.dataset.buffId);
      [...Buff.BuffsArray].forEach(b => b.TickBuff());
      const independent = {multiplier:mods.buffmoddmg,meditation:medytacja.iscasted,heal:leczenie.iscasted};
      currentMonster.bossExist = true; currentMonster.bosstype = 'Normal'; currentMonster.bossVariant = 'SkeletonKing';
      currentMonster.hp = 200; currentMonster.maxhp = 500; nroffight = 6;
      currentMonster.burn = {damage:9,turns:2};
      currentMonster.poison = {stacks:2,damagePerStack:3,turns:2};
      currentMonster.affixChill = true;
      combatStatus.playerBurn = {stacks:1,damagePerTurn:4,turns:2};
      save();
      updatefightstats(gracz,currentMonster);
      return {ids,independent,bossHeight:obrazki.getBoundingClientRect().height};
    });
    for (const id of ['astro-lunarWard','astro-starstrike','spell-meditation','spell-heal','item-undead_cleave','enchant-soul_harvest']) assert.ok(result.ids.includes(id), id);
    assert.deepEqual(result.independent,{multiplier:1.25,meditation:true,heal:false});
    assert.ok(result.bossHeight >= 260, 'boss layout height');
    await page.reload();
    await page.waitForTimeout(200);
    const restored = await page.evaluate(() => ({
      boss:currentMonster.bossVariant,hp:currentMonster.hp,burn:currentMonster.burn,poison:currentMonster.poison,
      chill:currentMonster.affixChill,playerBurn:combatStatus.playerBurn,
      buffs:Buff.serialize(),multiplier:mods.buffmoddmg,
      ids:[...document.querySelectorAll('.buff-badge')].map(b=>b.dataset.buffId)
    }));
    assert.equal(restored.boss,'SkeletonKing'); assert.equal(restored.hp,200);
    assert.equal(restored.burn.damage,9); assert.equal(restored.poison.stacks,2); assert.equal(restored.chill,true);
    assert.equal(restored.playerBurn.turns,2); assert.deepEqual(restored.buffs,[{id:'meditation',turns:2}]);
    assert.equal(restored.multiplier,1.25); assert.ok(restored.ids.includes('astro-lunarWard'));
    const expired = await page.evaluate(() => { [...Buff.BuffsArray].forEach(b=>b.TickBuff()); [...Buff.BuffsArray].forEach(b=>b.TickBuff()); return {n:Buff.BuffsArray.length,m:mods.buffmoddmg}; });
    assert.deepEqual(expired,{n:0,m:1});
    assert.deepEqual(errors, [], 'browser errors');
    console.log(JSON.stringify({passed:true,result,restored},null,2));
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode=1; });
