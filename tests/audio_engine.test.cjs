const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const AudioEngine = require("../scripts/audio_engine.js");

const EXPECTED_RARITIES = ["gold", "common", "rare", "epic", "legendary", "unique", "rune"];
const WEAPON_EVENTS = ["sword", "bow", "daggers", "warhammer", "staff"];
const SPELL_CAST_EVENTS = [
  "fire",
  "electric",
  "splash",
  "freeze_crystallize",
  "blades",
  "meteor",
  "blood",
  "arcane",
  "poison",
  "light_beam",
  "heal"
];
const V050_EVENTS = [
  "portal_open",
  "portal_enter",
  "anvil_ping",
  "stash_open",
  "vendor_buy",
  "contract_complete",
  "goblin_laugh",
  "obelisk_zap",
  "ritual_complete",
  "barrel_boom",
  "combo_reaction"
];
const EXPECTED_EVENTS = [
  "sword",
  "bow",
  "daggers",
  "warhammer",
  "staff",
  "fire",
  "electric",
  "splash",
  "freeze_crystallize",
  "shatter",
  "blades",
  "meteor",
  "blood",
  "arcane",
  "poison",
  "light_beam",
  "heal",
  "spell_proc_epic",
  "block",
  "hit",
  "death_boom",
  "monster",
  "totem_spawn",
  "crit",
  "shock_burst",
  "potion",
  "levelup",
  "coins",
  "equip",
  "sell",
  "gem_discover",
  "socket_snap",
  "socket_remove",
  "legendary_boom",
  "weapon_select",
  "gameover",
  ...V050_EVENTS
];

const EXPECTED_BIOMES = [
  "hideout",
  "tron_kosci",
  "krater_ognia",
  "katedra_cienia",
  "kuznia_dusz",
  "orbita_lichwaly",
  "amber_plague_mire",
  "eternal_frost_bastion",
  "golden_chancery_of_time"
];

const FORBIDDEN_LEGACY_PATTERNS = [
  /\.ogg\b/i,
  /\.mp3\b/i,
  /kenney/i,
  /doorClose/i,
  /metalPot/i,
  /waterspell/i,
  /Monster1/i,
  /Firebolt/i,
  /zap\.mp3/i,
  /img\/zap/i,
  /BloodSound/i,
  /\bwasted\b/i,
  /knifeSlice/i,
  /drawKnife/i,
  /dropLeather/i,
  /handleSmallLeather/i,
  /handleCoins/i,
  /metalClick/i,
  /metalLatch/i,
  /shield_block/i,
  /potion_drink/i,
  /cloth[12]/i,
  /\bchop\b/i
];

function makeFakeClock(start = 10000) {
  let t = start;
  return {
    now: () => t,
    advance: (ms) => {
      t += ms;
      return t;
    }
  };
}

function makeMockAudioContext() {
  const stats = {
    oscillators: 0,
    gains: 0,
    filters: 0,
    bufferSources: 0,
    compressors: 0,
    convolvers: 0,
    resumes: 0
  };

  function makeParam(initial = 0) {
    return {
      value: initial,
      setValueAtTime() {},
      linearRampToValueAtTime() {},
      exponentialRampToValueAtTime() {},
      setTargetAtTime() {},
      cancelScheduledValues() {}
    };
  }

  class MockAudioContext {
    constructor() {
      this.state = "suspended";
      this.currentTime = 0.5;
      this.sampleRate = 44100;
      this.destination = { connected: true };
    }
    resume() {
      stats.resumes++;
      this.state = "running";
      return Promise.resolve();
    }
    createGain() {
      stats.gains++;
      return { gain: makeParam(1), connect() {} };
    }
    createOscillator() {
      stats.oscillators++;
      return {
        type: "sine",
        frequency: makeParam(440),
        detune: makeParam(0),
        connect() {},
        start() {},
        stop() {}
      };
    }
    createBiquadFilter() {
      stats.filters++;
      return {
        type: "lowpass",
        frequency: makeParam(1000),
        Q: makeParam(1),
        connect() {}
      };
    }
    createDynamicsCompressor() {
      stats.compressors++;
      return {
        threshold: makeParam(-14),
        knee: makeParam(18),
        ratio: makeParam(8),
        attack: makeParam(0.003),
        release: makeParam(0.15),
        connect() {}
      };
    }
    createConvolver() {
      stats.convolvers++;
      return { buffer: null, connect() {} };
    }
    createBuffer(channels, length) {
      const chData = Array.from({ length: channels }, () => new Float32Array(length));
      return {
        numberOfChannels: channels,
        length,
        getChannelData(i) {
          return chData[i];
        }
      };
    }
    createBufferSource() {
      stats.bufferSources++;
      return {
        buffer: null,
        loop: false,
        playbackRate: makeParam(1),
        connect() {},
        start() {},
        stop() {}
      };
    }
  }

  return { MockAudioContext, stats };
}

function assertValidWavFile(fullPath, expectedSampleRate) {
  assert.ok(fs.existsSync(fullPath), `Missing WAV file on disk: ${fullPath}`);
  const buf = fs.readFileSync(fullPath);
  assert.ok(buf.length >= 44, `WAV file too small: ${fullPath}`);
  assert.equal(buf.subarray(0, 4).toString("ascii"), "RIFF", `${fullPath} must start with RIFF`);
  assert.equal(buf.subarray(8, 12).toString("ascii"), "WAVE", `${fullPath} must contain WAVE format`);
  assert.equal(buf.subarray(12, 16).toString("ascii"), "fmt ", `${fullPath} must have fmt chunk`);
  const audioFormat = buf.readUInt16LE(20);
  const sampleRate = buf.readUInt32LE(24);
  const bitsPerSample = buf.readUInt16LE(34);
  assert.equal(audioFormat, 1, `${fullPath} must be uncompressed PCM (format=1)`);
  assert.equal(bitsPerSample, 16, `${fullPath} must be 16-bit PCM`);
  if (expectedSampleRate) {
    assert.equal(sampleRate, expectedSampleRate, `${fullPath} must have sampleRate=${expectedSampleRate}`);
  }
  return { size: buf.length, sampleRate, bitsPerSample };
}

test("public API exposes all required SFX, rarity, mixer, and 5-biome BGM methods cleanly in Node.js", () => {
  const requiredFns = [
    "play",
    "playLootDrop",
    "playLootPickup",
    "setMuted",
    "toggleMute",
    "isMuted",
    "setVolume",
    "getVolume",
    "setSfxVolume",
    "getSfxVolume",
    "setMusicVolume",
    "getMusicVolume",
    "setMusicMuted",
    "toggleMusicMute",
    "isMusicMuted",
    "setBiomeMusic",
    "playMusic",
    "stopMusic",
    "getCurrentBiomeMusic",
    "getCurrentMusicTrack",
    "getBiomeMusicTrack",
    "setSpellCastAudioEnabled",
    "isSpellCastAudioEnabled",
    "getRarityProfile",
    "getEventProfile",
    "unlock",
    "createAudioEngine"
  ];
  for (const fn of requiredFns) {
    assert.equal(typeof AudioEngine[fn], "function", `AudioEngine.${fn} must be a function`);
  }
  assert.equal(typeof AudioEngine.RARITY_PROFILES, "object");
  assert.equal(typeof AudioEngine.EVENT_PROFILES, "object");
  assert.equal(typeof AudioEngine.BIOME_MUSIC_TRACKS, "object");
  assert.equal(AudioEngine.DEFAULT_SFX_VOLUME, 0.78);
  assert.equal(AudioEngine.DEFAULT_MUSIC_VOLUME, 0.32);
  assert.equal(AudioEngine.spellCastAudioEnabled, true, "v0.4.0 throttled spell audio must be enabled by default");
  assert.equal(AudioEngine.isSpellCastAudioEnabled(), true);
  assert.deepEqual([...AudioEngine.ROUTINE_SPELL_EVENTS].sort(), [...SPELL_CAST_EVENTS].sort());
});

test("STRICT v0.4.0 RULE: ZERO legacy .ogg/.mp3/Kenney/old asset references anywhere in AudioEngine", () => {
  const engineSource = fs.readFileSync(path.resolve(__dirname, "../scripts/audio_engine.js"), "utf8");
  for (const pat of FORBIDDEN_LEGACY_PATTERNS) {
    assert.equal(pat.test(engineSource), false, `audio_engine.js must NOT contain legacy pattern ${pat}`);
  }

  // Verify every rarity profile uses ONLY img/audio/custom/*.wav and NO legacy DOM fallback
  for (const [rarityKey, profile] of Object.entries(AudioEngine.RARITY_PROFILES)) {
    for (const mode of ["drop", "pickup"]) {
      const cue = profile[mode];
      assert.equal(cue.fallbackDomId, null, `Rarity ${rarityKey}.${mode} must not use legacy DOM fallback`);
      assert.ok(
        typeof cue.sample === "string" && /^img\/audio\/custom\/[a-z0-9_]+\.wav$/.test(cue.sample),
        `Rarity ${rarityKey}.${mode} sample must be img/audio/custom/*.wav, got: ${cue.sample}`
      );
    }
  }

  // Verify every event profile uses ONLY img/audio/custom/*.wav and NO legacy DOM fallback
  for (const [evtKey, profile] of Object.entries(AudioEngine.EVENT_PROFILES)) {
    assert.equal(profile.fallbackDomId, null, `Event ${evtKey} must not use legacy DOM fallback`);
    assert.ok(Array.isArray(profile.samples) && profile.samples.length > 0, `Event ${evtKey} must reference custom WAV samples`);
    for (const sample of profile.samples) {
      assert.ok(
        /^img\/audio\/custom\/[a-z0-9_]+\.wav$/.test(sample),
        `Event ${evtKey} sample must be img/audio/custom/*.wav, got: ${sample}`
      );
    }
  }

  // Verify every biome/hideout BGM uses ONLY img/audio/bgm/bgm_*.wav
  for (const [biomeKey, track] of Object.entries(AudioEngine.BIOME_MUSIC_TRACKS)) {
    assert.ok(
      /^img\/audio\/bgm\/bgm_[a-z0-9_]+\.wav$/.test(track.src),
      `Biome ${biomeKey} music must be img/audio/bgm/bgm_*.wav, got: ${track.src}`
    );
  }
});

test("100% of referenced custom SFX .wav and 6 BGM .wav files (hideout + 5 biomes) exist on disk with valid RIFF/WAVE PCM headers", () => {
  const root = path.resolve(__dirname, "..");
  const checkedSfx = new Set();
  const checkedBgm = new Set();

  for (const key of EXPECTED_RARITIES) {
    const profile = AudioEngine.RARITY_PROFILES[key];
    for (const mode of ["drop", "pickup"]) {
      const sample = profile[mode].sample;
      assertValidWavFile(path.join(root, sample), 44100);
      checkedSfx.add(sample);
    }
  }

  for (const evt of EXPECTED_EVENTS) {
    const profile = AudioEngine.EVENT_PROFILES[evt];
    assert.ok(profile, `Missing event profile: ${evt}`);
    for (const sample of profile.samples) {
      assertValidWavFile(path.join(root, sample), 44100);
      checkedSfx.add(sample);
    }
  }

  // Check all 9 BGM tracks: hideout + 5 Act I biomes + 3 Act II full tracks
  assert.deepEqual(Object.keys(AudioEngine.BIOME_MUSIC_TRACKS).sort(), [...EXPECTED_BIOMES].sort());
  assert.equal(Object.keys(AudioEngine.BIOME_MUSIC_TRACKS).length, 9, "Exactly 9 BGM tracks (hideout + 5 Act I + 3 Act II biomes) must exist");
  const ACT2_BGM_KEYS = new Set(["amber_plague_mire", "eternal_frost_bastion", "golden_chancery_of_time"]);
  for (const biomeKey of EXPECTED_BIOMES) {
    const track = AudioEngine.BIOME_MUSIC_TRACKS[biomeKey];
    const expectedSr = biomeKey === "hideout" ? 44100 : 22050;
    const fullPath = path.join(root, track.src);
    const info = assertValidWavFile(fullPath, expectedSr);
    const channels = info.channels || 1;
    const durSec = (info.size - 44) / (expectedSr * 2 * channels);
    if (biomeKey === "hideout") {
      assert.ok(durSec >= 18.0 && durSec <= 24.5, `${track.src} hideout loop duration must be 18–24s, got ${durSec.toFixed(2)}s`);
      const buf = fs.readFileSync(fullPath);
      const firstSample = buf.readInt16LE(44);
      const lastSample = buf.readInt16LE(buf.length - 2);
      assert.ok(
        Math.abs(firstSample - lastSample) <= 64,
        `${track.src} must loop seamlessly without boundary click (|first-last|=${Math.abs(firstSample - lastSample)})`
      );
    } else if (ACT2_BGM_KEYS.has(biomeKey)) {
      assert.ok(durSec >= 30.0 && durSec <= 240.0, `${track.src} Act II full track duration must be 30–240s, got ${durSec.toFixed(2)}s`);
    } else {
      assert.ok(durSec >= 16.0 && durSec <= 24.5, `${track.src} loop duration must be 16–24s, got ${durSec.toFixed(2)}s`);
    }
    checkedBgm.add(track.src);
  }
  for (const act2Sfx of ["clock_gong", "mire_bulb_pop", "frost_prism_shatter"]) {
    const prof = AudioEngine.EVENT_PROFILES[act2Sfx];
    assert.ok(prof && prof.samples && prof.samples.length > 0, `Missing Act II SFX profile ${act2Sfx}`);
    for (const sample of prof.samples) assertValidWavFile(path.join(root, sample), 44100);
  }

  // Ensure every single requested custom SFX file (v0.4.0 + v0.5.0) is present and validated
  const requiredCustomFiles = [
    "weapon_sword.wav",
    "weapon_bow.wav",
    "weapon_daggers.wav",
    "weapon_warhammer.wav",
    "weapon_staff.wav",
    "spell_fire.wav",
    "spell_lightning.wav",
    "spell_ice_freeze.wav",
    "spell_ice_shatter.wav",
    "spell_blades.wav",
    "spell_meteor.wav",
    "spell_blood.wav",
    "spell_arcane.wav",
    "spell_poison.wav",
    "spell_light_beam.wav",
    "spell_heal.wav",
    "guard_shield.wav",
    "mob_hit.wav",
    "mob_death.wav",
    "boss_roar.wav",
    "totem_plant.wav",
    "crit_strike.wav",
    "potion_sip.wav",
    "poe_levelup.wav",
    "loot_coin.wav",
    "loot_common.wav",
    "loot_rare.wav",
    "loot_epic.wav",
    "loot_legendary_ting.wav",
    "loot_unique_ting.wav",
    "loot_gem.wav",
    "ui_equip.wav",
    "ui_socket_snap.wav",
    "ui_socket_remove.wav",
    "ui_sell.wav",
    "ui_weapon_select.wav",
    "gameover_toll.wav",
    // v0.5.0 Hideout & Map Events SFX (11 files)
    "sfx_portal_open.wav",
    "sfx_portal_enter.wav",
    "sfx_anvil_ping.wav",
    "sfx_stash_open.wav",
    "sfx_vendor_buy.wav",
    "sfx_contract_complete.wav",
    "sfx_goblin_laugh.wav",
    "sfx_obelisk_zap.wav",
    "sfx_ritual_complete.wav",
    "sfx_barrel_boom.wav",
    "sfx_combo_reaction.wav"
  ];
  for (const fname of requiredCustomFiles) {
    const rel = `img/audio/custom/${fname}`;
    assertValidWavFile(path.join(root, rel), 44100);
    assert.ok(checkedSfx.has(rel), `Custom SFX ${rel} must be actively wired in AudioEngine`);
  }

  assert.equal(checkedBgm.size, 9, "Exactly 9 BGM .wav tracks (hideout + 5 Act I + 3 Act II biomes) must be validated");
  assert.ok(checkedSfx.size >= 48, `Expected >= 48 custom SFX validated, got ${checkedSfx.size}`);
});

test("all 7 rarity profiles exist, match PoE sound-design specs, and return clean clones", () => {
  assert.deepEqual(Object.keys(AudioEngine.RARITY_PROFILES).sort(), [...EXPECTED_RARITIES].sort());

  for (const key of EXPECTED_RARITIES) {
    const profile = AudioEngine.getRarityProfile(key);
    assert.ok(profile, `Missing rarity profile for ${key}`);
    assert.equal(profile.key, key);
    assert.ok(profile.drop && Array.isArray(profile.drop.notes) && profile.drop.notes.length >= 1);
    assert.ok(profile.pickup && Array.isArray(profile.pickup.notes) && profile.pickup.notes.length >= 1);

    profile.drop.notes.push({ freq: 9999 });
    assert.notEqual(
      AudioEngine.getRarityProfile(key).drop.notes.length,
      profile.drop.notes.length,
      "getRarityProfile must return a deep clone"
    );
  }

  assert.equal(AudioEngine.getRarityProfile("LEGENDARY").key, "legendary");
  assert.equal(AudioEngine.getRarityProfile("Legendarny").key, "legendary");
  assert.equal(AudioEngine.getRarityProfile("UNIQUE").key, "unique");
  assert.equal(AudioEngine.getRarityProfile("Unikat").key, "unique");
  assert.equal(AudioEngine.getRarityProfile("Złoto").key, "gold");
  assert.equal(AudioEngine.getRarityProfile("Runa").key, "rune");
  assert.equal(AudioEngine.getRarityProfile("nonexistent_tier"), null);

  const gold = AudioEngine.getRarityProfile("gold");
  assert.equal(gold.drop.sample, "img/audio/custom/loot_coin.wav");

  const common = AudioEngine.getRarityProfile("common");
  assert.equal(common.drop.sample, "img/audio/custom/loot_common.wav");
  assert.ok(common.drop.durationMs <= 150);

  const rare = AudioEngine.getRarityProfile("rare");
  assert.equal(rare.drop.sample, "img/audio/custom/loot_rare.wav");
  assert.ok(rare.drop.notes[0].freq >= 1000);

  const epic = AudioEngine.getRarityProfile("epic");
  assert.equal(epic.drop.sample, "img/audio/custom/loot_epic.wav");
  assert.ok(epic.drop.reverb >= 0.4);

  const legendary = AudioEngine.getRarityProfile("legendary");
  assert.equal(legendary.priority, 10);
  assert.equal(legendary.drop.sample, "img/audio/custom/loot_legendary_ting.wav");
  assert.equal(legendary.drop.hasSubBass, true);
  assert.equal(legendary.drop.hasLightningStrike, true);
  assert.ok(legendary.drop.reverb >= 0.85);
  assert.ok(legendary.drop.durationMs >= 1500);

  const unique = AudioEngine.getRarityProfile("unique");
  assert.equal(unique.priority, 10);
  assert.equal(unique.tier, 5);
  assert.equal(unique.drop.sample, "img/audio/custom/loot_unique_ting.wav");
  assert.ok(unique.drop.durationMs >= 1800);

  const rune = AudioEngine.getRarityProfile("rune");
  assert.equal(rune.drop.sample, "img/audio/custom/loot_gem.wav");
  assert.equal(rune.drop.notes.length, 3);
  assert.ok(rune.drop.notes[0].freq < rune.drop.notes[1].freq && rune.drop.notes[1].freq < rune.drop.notes[2].freq);
});

test("drop vs pickup cues are strictly distinct for every rarity and across rarities", () => {
  const dropSignatures = new Set();
  for (const key of EXPECTED_RARITIES) {
    const profile = AudioEngine.getRarityProfile(key);
    assert.notEqual(profile.drop.id, profile.pickup.id);
    const dropSig = profile.drop.notes.map((n) => `${n.freq}:${n.delay}`).join("|");
    const pickupSig = profile.pickup.notes.map((n) => `${n.freq}:${n.delay}`).join("|");
    assert.notEqual(dropSig, pickupSig);
    assert.equal(dropSignatures.has(dropSig), false);
    dropSignatures.add(dropSig);
  }

  const clock = makeFakeClock();
  const eng = AudioEngine.createAudioEngine({ now: clock.now, rng: () => 0.5, persist: false });
  for (const key of EXPECTED_RARITIES) {
    clock.advance(500);
    assert.equal(eng.playLootDrop(key), true);
    const dropRec = eng.getLastPlayback();
    clock.advance(500);
    assert.equal(eng.playLootPickup(key), true);
    const pickupRec = eng.getLastPlayback();
    assert.equal(dropRec.kind, "drop");
    assert.equal(pickupRec.kind, "pickup");
    assert.notEqual(dropRec.id, pickupRec.id);
  }

  clock.advance(1000);
  assert.equal(eng.playLootDrop("legendary", { isUnique: true }), true);
  assert.equal(eng.getLastPlayback().rarityKey, "unique");
});

test("all 10 spell events play cleanly by default with strict 380–550ms anti-spam throttling and optional mute toggle", () => {
  const clock = makeFakeClock();
  const eng = AudioEngine.createAudioEngine({ now: clock.now, rng: () => 0.5, persist: false });

  assert.equal(eng.isSpellCastAudioEnabled(), true);

  for (const evt of SPELL_CAST_EVENTS) {
    const prof = eng.getEventProfile(evt);
    assert.ok(prof, `Missing spell profile: ${evt}`);
    assert.ok(
      prof.throttleMs >= 380 && prof.throttleMs <= 550,
      `Spell "${evt}" must have anti-spam throttle 380–550ms, got ${prof.throttleMs}ms`
    );

    clock.advance(1000);
    assert.equal(eng.play(evt), true, `Spell "${evt}" should play cleanly by default`);

    // Rapid second cast within 200ms MUST be throttled!
    clock.advance(200);
    assert.equal(eng.play(evt), false, `Spell "${evt}" must be throttled at 200ms`);
    assert.equal(eng.getLastPlayback().reason, "throttle");

    // After throttle window it plays again
    clock.advance(400);
    assert.equal(eng.play(evt), true, `Spell "${evt}" should play again after throttle window`);
  }

  // Disabling spellCastAudioEnabled mutes routine spells unless { force: true }
  eng.setSpellCastAudioEnabled(false);
  assert.equal(eng.isSpellCastAudioEnabled(), false);
  clock.advance(1000);
  assert.equal(eng.play("fire"), false);
  assert.equal(eng.getLastPlayback().reason, "routine_spell_muted");
  assert.equal(eng.play("fire", { force: true }), true);
});

test("all 36 events, 5 weapons (±8% jitter), crystalline water-free frost, PoE levelup, and aliases work cleanly", () => {
  const clock = makeFakeClock();
  let rngVal = 0.5;
  const { MockAudioContext, stats } = makeMockAudioContext();
  const eng = AudioEngine.createAudioEngine({
    now: clock.now,
    rng: () => rngVal,
    AudioContext: MockAudioContext,
    persist: false
  });

  for (const evt of EXPECTED_EVENTS) {
    clock.advance(1000);
    assert.equal(eng.play(evt), true, `Event "${evt}" must play cleanly`);
    assert.equal(eng.getLastPlayback().event, evt);
  }
  assert.equal(eng.play("nonexistent_sfx"), false);

  // 5 weapon profiles have ±8% pitch jitter
  for (const weapon of WEAPON_EVENTS) {
    const wp = eng.getEventProfile(weapon);
    assert.equal(wp.pitchJitter, 0.08);
    rngVal = 0.0;
    clock.advance(500);
    assert.equal(eng.play(weapon), true);
    assert.ok(Math.abs(eng.getLastPlayback().pitchFactor - 0.92) < 1e-6);

    rngVal = 1.0;
    clock.advance(500);
    assert.equal(eng.play(weapon), true);
    assert.ok(Math.abs(eng.getLastPlayback().pitchFactor - 1.08) < 1e-6);
  }
  rngVal = 0.5;

  // Crystalline frost & shatter have ZERO low-freq watery mud
  const freeze = eng.getEventProfile("freeze_crystallize");
  assert.ok(freeze.samples.includes("img/audio/custom/spell_ice_freeze.wav"));
  assert.ok(freeze.notes.every((n) => n.freq >= 1400));

  const shatter = eng.getEventProfile("shatter");
  assert.ok(shatter.samples.includes("img/audio/custom/spell_ice_shatter.wav"));
  assert.ok(shatter.notes.every((n) => n.freq >= 2600 && n.freq <= 6200));

  // Epic PoE Level-Up uses poe_levelup.wav with priority 10 and cathedral reverb
  const levelup = eng.getEventProfile("levelup");
  assert.equal(levelup.priority, 10);
  assert.ok(levelup.samples.includes("img/audio/custom/poe_levelup.wav"));
  assert.ok(levelup.reverb >= 0.7);
  assert.ok(levelup.durationMs >= 1500);

  // Key aliases
  const aliasPairs = [
    ["sword_slash", "sword"],
    ["bow_twang", "bow"],
    ["dagger_flurry", "daggers"],
    ["hammer_slam", "warhammer"],
    ["staff_cast", "staff"],
    ["freeze", "freeze_crystallize"],
    ["boss_roar", "monster"],
    ["mob_hit", "hit"],
    ["guard", "block"],
    ["poe_levelup", "levelup"],
    ["lightning_strike", "legendary_boom"],
    ["starter_select", "weapon_select"]
  ];
  for (const [alias, canonical] of aliasPairs) {
    clock.advance(1000);
    assert.equal(eng.play(alias), true, `Alias "${alias}" should play`);
    assert.equal(eng.getLastPlayback().event, canonical);
  }

  assert.ok(stats.oscillators > 40, "Rich Web Audio synthesis should schedule oscillators across events");
});

test("5-biome BGM API: setBiomeMusic, playMusic, stopMusic, volume/mute controls, and unlock", () => {
  const clock = makeFakeClock();
  const { MockAudioContext, stats } = makeMockAudioContext();
  const eng = AudioEngine.createAudioEngine({
    now: clock.now,
    rng: () => 0.5,
    AudioContext: MockAudioContext,
    persist: false
  });

  assert.equal(eng.getCurrentBiomeMusic(), null);
  assert.equal(eng.getCurrentMusicTrack(), null);
  assert.equal(eng.getMusicVolume(), 0.32);
  assert.equal(eng.getSfxVolume(), 0.78);
  assert.equal(eng.isMusicMuted(), false);

  // Numeric IDs 1..5 resolve cleanly to all 5 biomes
  const numericExpected = [
    [1, "tron_kosci", "img/audio/bgm/bgm_1_tron_kosci.wav"],
    [2, "krater_ognia", "img/audio/bgm/bgm_2_krater_ognia.wav"],
    [3, "katedra_cienia", "img/audio/bgm/bgm_3_katedra_cienia.wav"],
    [4, "kuznia_dusz", "img/audio/bgm/bgm_4_kuznia_dusz.wav"],
    [5, "orbita_lichwaly", "img/audio/bgm/bgm_5_orbita_lichwaly.wav"]
  ];
  for (const [num, expectedId, expectedSrc] of numericExpected) {
    assert.equal(eng.setBiomeMusic(num), true, `setBiomeMusic(${num}) must succeed`);
    assert.equal(eng.getCurrentBiomeMusic(), expectedId);
    const track = eng.getCurrentMusicTrack();
    assert.equal(track.id, expectedId);
    assert.equal(track.src, expectedSrc);
  }
  assert.equal(eng.getMusicTransitionCount(), 5);

  // Calling setBiomeMusic with the already-active biome does not restart unless { force: true }
  assert.equal(eng.setBiomeMusic("orbita_lichwaly"), true);
  assert.equal(eng.getMusicTransitionCount(), 5);
  assert.equal(eng.setBiomeMusic("Orbita Lichwały", { force: true }), true);
  assert.equal(eng.getMusicTransitionCount(), 6);

  // Polish biome names and playMusic alias work
  assert.equal(eng.playMusic("Kuźnia Dusz"), true);
  assert.equal(eng.getCurrentBiomeMusic(), "kuznia_dusz");
  assert.equal(eng.playMusic("Tron Kości"), true);
  assert.equal(eng.getCurrentBiomeMusic(), "tron_kosci");

  // Unknown biome fails safely
  assert.equal(eng.setBiomeMusic("nieznany_biom"), false);
  assert.equal(eng.getCurrentBiomeMusic(), "tron_kosci");

  // Music volume clamping & toggleMusicMute
  eng.setMusicVolume(1.9);
  assert.equal(eng.getMusicVolume(), 1);
  eng.setMusicVolume(-0.3);
  assert.equal(eng.getMusicVolume(), 0);
  eng.setMusicVolume(0.45);
  assert.equal(eng.getMusicVolume(), 0.45);

  assert.equal(eng.toggleMusicMute(), true);
  assert.equal(eng.isMusicMuted(), true);
  assert.equal(eng.toggleMusicMute(), false);
  assert.equal(eng.isMusicMuted(), false);
  assert.equal(eng.setMusicMuted(true), true);
  assert.equal(eng.isMusicMuted(), true);

  // unlock() resumes suspended AudioContext cleanly
  assert.equal(eng.unlock(), true);
  assert.ok(stats.resumes >= 1);

  // stopMusic clears active biome
  assert.equal(eng.stopMusic(), true);
  assert.equal(eng.getCurrentBiomeMusic(), null);
  assert.equal(eng.getCurrentMusicTrack(), null);
});

test("polyphony limiter and priority voice stealing protect Legendary drops, Level-Up, and Gem Discovery in 3x horde", () => {
  const clock = makeFakeClock();
  const eng = AudioEngine.createAudioEngine({
    now: clock.now,
    rng: () => 0.5,
    maxPolyphony: 6,
    persist: false
  });

  // Per-event throttle blocks spam
  assert.equal(eng.play("sword"), true);
  clock.advance(10);
  assert.equal(eng.play("sword"), false);
  assert.equal(eng.getLastPlayback().reason, "throttle");
  clock.advance(60);
  assert.equal(eng.play("sword"), true);

  // Saturate all 6 global slots with low-priority combat events
  eng.resetState();
  for (const evt of ["sword", "bow", "daggers", "warhammer", "staff", "coins"]) {
    assert.equal(eng.play(evt), true);
  }
  assert.equal(eng.getActiveVoiceCount(), 6);

  // Low-priority common drop (priority 2) rejected
  assert.equal(eng.playLootDrop("common"), false);
  assert.equal(eng.getLastPlayback().reason, "global_polyphony");

  // High-priority Legendary drop (10), Level-Up (10), and Gem Discovery (10) steal low-priority voices!
  assert.equal(eng.playLootDrop("legendary"), true);
  assert.equal(eng.getActiveVoiceCount(), 6);
  assert.equal(eng.play("levelup"), true);
  assert.equal(eng.getActiveVoiceCount(), 6);
  assert.equal(eng.play("gem_discover"), true);
  assert.equal(eng.getActiveVoiceCount(), 6);

  clock.advance(2500);
  assert.equal(eng.getActiveVoiceCount(), 0);
  assert.equal(eng.playLootDrop("common"), true);
});

test("global mute, toggleMute, and sfxVolume/volume clamping work cleanly", () => {
  const clock = makeFakeClock();
  const eng = AudioEngine.createAudioEngine({ now: clock.now, rng: () => 0.5, persist: false });

  assert.equal(eng.isMuted(), false);
  assert.equal(eng.getVolume(), 0.78);
  assert.equal(eng.getSfxVolume(), 0.78);

  eng.setVolume(2.5);
  assert.equal(eng.getVolume(), 1);
  assert.equal(eng.getSfxVolume(), 1);
  eng.setSfxVolume(-0.4);
  assert.equal(eng.getSfxVolume(), 0);
  assert.equal(eng.play("sword"), false);
  assert.equal(eng.getLastPlayback().reason, "muted");

  eng.setSfxVolume(0.8);
  assert.equal(eng.getVolume(), 0.8);
  assert.equal(eng.toggleMute(), true);
  assert.equal(eng.isMuted(), true);
  assert.equal(eng.play("fire"), false);
  assert.equal(eng.playLootDrop("legendary"), false);

  assert.equal(eng.toggleMute(), false);
  assert.equal(eng.isMuted(), false);
  clock.advance(200);
  assert.equal(eng.playLootDrop("legendary"), true);
});

test("Web Audio API mixer chain builds master/sfx/music gains, compressor, reverb, and filters cleanly", () => {
  const clock = makeFakeClock();
  const { MockAudioContext, stats } = makeMockAudioContext();
  const eng = AudioEngine.createAudioEngine({
    now: clock.now,
    rng: () => 0.5,
    AudioContext: MockAudioContext,
    persist: false
  });

  assert.equal(eng.unlock(), true);
  assert.equal(stats.compressors, 1, "Master DynamicsCompressorNode should be created");
  assert.equal(stats.convolvers, 1, "Cathedral reverb ConvolverNode should be created");
  assert.ok(stats.gains >= 4, "Master, SFX, Music, and ReverbReturn GainNodes should be created");

  assert.equal(eng.playLootDrop("legendary"), true);
  assert.ok(stats.oscillators >= 7);
  assert.ok(stats.bufferSources >= 1);

  clock.advance(500);
  assert.equal(eng.play("shatter"), true);
  assert.ok(stats.filters >= 2);
});

test("v0.4.1 English biome IDs from HordeGame.BIOMES all resolve to 5 distinct BGM tracks", () => {
  const H = require("../scripts/horde_game.js");
  const clock = makeFakeClock();
  const eng = AudioEngine.createAudioEngine({ now: clock.now, rng: () => 0.5, persist: false });

  const resolvedTracks = new Set();
  for (const biome of H.BIOMES) {
    const ok = eng.setBiomeMusic(biome.id);
    assert.equal(ok, true, `AudioEngine.setBiomeMusic("${biome.id}") must succeed`);
    const cur = eng.getCurrentMusicTrack();
    assert.ok(cur && cur.src, `Biome ${biome.id} must resolve to a valid BGM track`);
    resolvedTracks.add(cur.src);
  }
  assert.equal(resolvedTracks.size, 5, `All 5 biomes must map to 5 distinct BGM tracks, got ${resolvedTracks.size}`);
});

test("v0.5.0 Hideout BGM aliases (hideout/kryjowka/kryjówka/lobby/sanctuary) and http:// + file:// playback work cleanly", () => {
  const clock = makeFakeClock();
  const { MockAudioContext } = makeMockAudioContext();
  const eng = AudioEngine.createAudioEngine({
    now: clock.now,
    rng: () => 0.5,
    AudioContext: MockAudioContext,
    persist: false
  });

  const hideoutAliases = [0, "0", "hideout", "HIDEOUT", "kryjowka", "kryjówka", "Kryjówka", "lobby", "sanctuary", "sanktuarium"];
  for (const alias of hideoutAliases) {
    const track = eng.getBiomeMusicTrack(alias);
    assert.ok(track, `getBiomeMusicTrack(${JSON.stringify(alias)}) must resolve to hideout`);
    assert.equal(track.id, "hideout");
    assert.equal(track.biomeIndex, 0);
    assert.equal(track.src, "img/audio/bgm/bgm_0_hideout.wav");

    assert.equal(eng.setBiomeMusic(alias, { force: true }), true, `setBiomeMusic(${JSON.stringify(alias)}) must succeed`);
    assert.equal(eng.getCurrentBiomeMusic(), "hideout");
    assert.equal(eng.getCurrentMusicTrack().src, "img/audio/bgm/bgm_0_hideout.wav");
  }

  // Test file:// protocol playback (synchronous HTMLAudioElement fallback without CORS-blocked fetch)
  const prevLocation = globalThis.location;
  const prevAudio = globalThis.Audio;
  const htmlAudioCalls = [];
  try {
    globalThis.location = { protocol: "file:" };
    globalThis.Audio = class MockHtmlAudio {
      constructor(src) {
        this.src = src;
        this.loop = false;
        this.volume = 0;
        this.paused = true;
        htmlAudioCalls.push(this);
      }
      play() {
        this.paused = false;
        return Promise.resolve();
      }
      pause() {
        this.paused = true;
      }
    };

    const fileEng = AudioEngine.createAudioEngine({
      now: clock.now,
      rng: () => 0.5,
      AudioContext: MockAudioContext,
      persist: false
    });
    assert.equal(fileEng.setBiomeMusic("hideout"), true);
    assert.equal(fileEng.getCurrentBiomeMusic(), "hideout");
    assert.equal(htmlAudioCalls.length, 1, "file:// mode must start HTMLAudioElement for hideout BGM");
    assert.equal(htmlAudioCalls[0].src, "img/audio/bgm/bgm_0_hideout.wav");
    assert.equal(htmlAudioCalls[0].loop, true);
    assert.equal(htmlAudioCalls[0].paused, false);
    fileEng.stopMusic(0.05);
  } finally {
    if (prevLocation === undefined) delete globalThis.location;
    else globalThis.location = prevLocation;
    if (prevAudio === undefined) delete globalThis.Audio;
    else globalThis.Audio = prevAudio;
  }
});

test("v0.5.0 11 new Hideout & Map Event SFX profiles play with Web Audio synthesis, throttling, and aliases", () => {
  const clock = makeFakeClock();
  const { MockAudioContext, stats } = makeMockAudioContext();
  const eng = AudioEngine.createAudioEngine({
    now: clock.now,
    rng: () => 0.5,
    AudioContext: MockAudioContext,
    persist: false
  });

  for (const evt of V050_EVENTS) {
    const prof = eng.getEventProfile(evt);
    assert.ok(prof, `Missing v0.5.0 event profile: ${evt}`);
    assert.equal(prof.samples[0], `img/audio/custom/sfx_${evt}.wav`);
    assert.equal(prof.fallbackDomId, null);
    assert.ok(prof.throttleMs >= 100 && prof.throttleMs <= 400, `${evt} should have sensible throttleMs, got ${prof.throttleMs}`);
    assert.ok(Array.isArray(prof.notes) && prof.notes.length >= 2, `${evt} must include Web Audio synth layer`);

    const oscBefore = stats.oscillators;
    clock.advance(1000);
    assert.equal(eng.play(evt), true, `v0.5.0 event "${evt}" must play cleanly`);
    assert.equal(eng.getLastPlayback().event, evt);
    assert.equal(eng.getLastPlayback().sample, `img/audio/custom/sfx_${evt}.wav`);
    assert.ok(stats.oscillators > oscBefore, `${evt} should schedule Web Audio supporting synthesis`);

    // Immediate re-trigger within throttle window must be throttled
    clock.advance(20);
    assert.equal(eng.play(evt), false, `v0.5.0 event "${evt}" must throttle immediate spam`);
    assert.equal(eng.getLastPlayback().reason, "throttle");
  }

  // Verify v0.5.0 aliases
  const v050Aliases = [
    ["map_portal_open", "portal_open"],
    ["portal_warp", "portal_enter"],
    ["forge_craft", "anvil_ping"],
    ["chest_open", "stash_open"],
    ["merchant_buy", "vendor_buy"],
    ["bounty_complete", "contract_complete"],
    ["treasure_goblin", "goblin_laugh"],
    ["pylon_zap", "obelisk_zap"],
    ["blood_ritual", "ritual_complete"],
    ["barrel_explode", "barrel_boom"],
    ["elemental_combo", "combo_reaction"],
    ["pinball_stun", "shatter"],
    ["cage_warn", "totem_spawn"],
    ["cage_shatter", "shatter"],
    ["morale_break", "combo_reaction"],
    ["epic_chime", "empowered_drop"]
  ];
  for (const [alias, canonical] of v050Aliases) {
    clock.advance(1000);
    assert.equal(eng.play(alias), true, `Alias "${alias}" must resolve and play`);
    assert.equal(eng.getLastPlayback().event, canonical);
  }
});

test("v0.8.0 bespoke Kuźnia Ignisa Web Audio profiles exist and trigger cleanly", () => {
  const forgeEvents = ["ember_drop", "essence_drop", "forge_temper", "forge_reforge", "forge_empower", "forge_salvage"];
  for (const ev of forgeEvents) {
    assert.ok(AudioEngine.EVENT_PROFILES && AudioEngine.EVENT_PROFILES[ev], `Missing v0.8.0 audio profile: ${ev}`);
    assert.doesNotThrow(() => AudioEngine.play(ev, { force: true }));
  }
});

test("v0.9.5 Partia 6 bespoke Skill Tree Web Audio profiles (skill_allocate, keystone_unlock, skill_respec)", () => {
  const rootDir = path.join(__dirname, "..");
  const clock = makeFakeClock();
  const { MockAudioContext } = makeMockAudioContext();
  const eng = AudioEngine.createAudioEngine({
    now: clock.now,
    rng: () => 0.5,
    AudioContext: MockAudioContext,
    persist: false
  });
  const treeEvents = ["skill_allocate", "keystone_unlock", "skill_respec"];
  for (const ev of treeEvents) {
    const prof = AudioEngine.EVENT_PROFILES && AudioEngine.EVENT_PROFILES[ev];
    assert.ok(prof, `Missing v0.9.5 skill tree audio profile: ${ev}`);
    assert.ok(Array.isArray(prof.samples) && prof.samples.length >= 1, `${ev} must reference bespoke custom .wav sample`);
    for (const s of prof.samples) {
      assert.ok(s.startsWith("img/audio/custom/"), `${ev} sample must be in img/audio/custom/, got ${s}`);
      assert.ok(fs.existsSync(path.join(rootDir, s)), `${ev} sample must exist on disk: ${s}`);
    }
    clock.advance(500);
    assert.equal(eng.play(ev, { force: true }), true, `${ev} must play cleanly`);
    assert.equal(eng.getLastPlayback().event, ev);
  }
  assert.ok(AudioEngine.EVENT_PROFILES.keystone_unlock.priority >= 9, "keystone_unlock must have high priority");
});

test("v0.9.7 Act II audio aliases (clock_gong, ui_click, Act II biome BGM fallbacks) resolve cleanly", () => {
  assert.ok(AudioEngine.getEventProfile("clock_gong"), "clock_gong alias must resolve to a valid audio profile");
  assert.ok(AudioEngine.getEventProfile("ui_click"), "ui_click alias must resolve to a valid audio profile");
  for (const act2Key of ["amber_plague_mire", "eternal_frost_bastion", "golden_chancery_of_time", "6", "7", "8"]) {
    const tr = AudioEngine.getBiomeMusicTrack(act2Key);
    assert.ok(tr && tr.src && tr.src.endsWith(".wav"), `Act II biome music alias "${act2Key}" must resolve to a bespoke .wav track`);
  }
});

test("v0.9.8+ 26 bespoke custom .wav SFX (4th Weapon Styles, v0.9.6 Styles, Act II Bosses & Act I Boss Lasers) exist on disk and play cleanly", () => {
  const rootDir = path.join(__dirname, "..");
  const clock = makeFakeClock();
  const { MockAudioContext } = makeMockAudioContext();
  const eng = AudioEngine.createAudioEngine({
    now: clock.now,
    rng: () => 0.5,
    AudioContext: MockAudioContext,
    persist: false
  });
  const newEvents = [
    "sword_flicker_dash", "sword_flicker_cross",
    "ballista_deploy", "ballista_shot",
    "tether_embed", "tether_rip",
    "hammer_orbital_throw", "hammer_orbital_whoosh", "hammer_catch_lava",
    "black_hole_cast", "black_hole_pull_loop", "black_hole_collapse",
    "arrow_rain_descent", "arrow_rain_impact",
    "shadow_clone_spawn",
    "supernova_beam_loop", "supernova_boom",
    "hammer_anvil_wave",
    "boruta_tongue_lash", "boruta_bubble_burst",
    "marzanna_blizzard_loop", "marzanna_ice_glide",
    "kronos_clockblade", "kronos_time_stop",
    "forge_furnace_jet_loop", "ufo_laser_grid_loop"
  ];
  assert.equal(newEvents.length, 26);
  for (const ev of newEvents) {
    const prof = AudioEngine.EVENT_PROFILES && AudioEngine.EVENT_PROFILES[ev];
    assert.ok(prof, `Missing bespoke v0.9.8+ audio profile: ${ev}`);
    assert.ok(Array.isArray(prof.samples) && prof.samples.length === 1, `${ev} must define 1 custom .wav sample`);
    const samplePath = prof.samples[0];
    assert.ok(samplePath.startsWith("img/audio/custom/sfx_") && samplePath.endsWith(".wav"), `${ev} sample must be in img/audio/custom/sfx_*.wav: ${samplePath}`);
    assert.ok(fs.existsSync(path.join(rootDir, samplePath)), `Missing custom .wav file on disk for ${ev}: ${samplePath}`);
    clock.advance(2500);
    assert.equal(eng.play(ev, { force: true }), true, `${ev} must play cleanly`);
    assert.equal(eng.getLastPlayback().event, ev);
  }
});
