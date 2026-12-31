/* Moduł Kontrolera UI, HUD i Modali DOM (Horda Podziemi — Warstwa Prezentacji ROLI B).
 * Odpowiada za: obsługę klawiatury/myszy, aktualizację HUD, dymki PoE oraz wszystkie modale (Ekwipunek, Zaklęcia, Mapy, Kupiec, Kuźnia, Zlecenia, Raport DPS).
 * Przyjmuje: odczyty ze stanu HordeEngine (window.Game.Engine) i instancji HordeRenderer; deleguje wszystkie mutacje stanu do metod silnika.
 * Eksportuje: window.Game.App ({ HordeApp }) oraz module.exports w Node/CommonJS.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.Game = root.Game || {};
    root.Game.App = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const Config = (root && root.Game && root.Game.Config)
    || (typeof require === "function" ? require("./horde_config.js") : null);
  const Data = (root && root.Game && root.Game.Data)
    || (typeof require === "function" ? require("./horde_data.js") : null);
  const MathUtil = (root && root.Game && root.Game.Math)
    || (typeof require === "function" ? require("./horde_math.js") : null);
  const Items = (root && root.Game && root.Game.Items)
    || (typeof require === "function" ? require("./horde_items.js") : null);
  const HordeAim = (root && root.Game && root.Game.Aim)
    || (typeof require === "function" ? require("./horde_aim.js") : null);
  const HordeMana = (root && root.Game && root.Game.Mana)
    || (typeof require === "function" ? require("./horde_mana.js") : null);
  const HordeSpellMath = (root && root.Game && root.Game.SpellMath)
    || (typeof require === "function" ? require("./horde_spell_math.js") : null);
  const HordeSkillTreeUI = (root && root.Game && root.Game.SkillTreeUI)
    || (typeof require === "function" ? require("./horde_skill_tree_ui.js") : null);
  const HordeAct2Biomes = (root && root.Game && root.Game.Act2Biomes)
    || (typeof require === "function" ? require("./horde_act2_biomes.js") : null);
  const HordeSaveSlots = (root && root.Game && root.Game.SaveSlots)
    || (typeof require === "function" ? require("./horde_save_slots.js") : null);
  const HordeStory = (root && root.Game && root.Game.Story)
    || (typeof require === "function" ? require("./horde_story.js") : null);
  const HordeStoryUI = (root && root.Game && root.Game.StoryUI)
    || (typeof require === "function" ? require("./horde_story_ui.js") : null);
  const RendererMod = (root && root.Game && root.Game.Renderer)
    || (typeof require === "function" ? require("./horde_renderer.js") : null);

  const {
    GAME_VERSION, MAX_PLAYER_LEVEL, MAX_GEM_TIER, getItemSellValue,
    CANVAS_W, CANVAS_H, CAMERA_ZOOM, FEATURES, ContentCatalog,
    SKILL_TIER_PERKS, WEAPON_CLASS_IDS, GEAR_SLOT_KEYS, getMapMonsterLevel
  } = Config;

  const {
    DIFFICULTIES, BIOMES, WAVE_PLAN, SPELLS, RUNES
  } = Data;

  const {
    clamp, pick, formatTime
  } = MathUtil;

  const {
    getWeaponClassDef, getEffectiveItemStats
  } = Items;

  const {
    HordeRenderer, getIconLib
  } = RendererMod;

  // =========================================================================
  // FULLSCREEN UI CONTROLLER (ROLA B — UX, Icons, Comparison & Juice)
  // =========================================================================
  class HordeApp {
    constructor() {
      const HordeEngine = (root && root.Game && root.Game.Engine) || (root && root.HordeGame && root.HordeGame.HordeEngine);
      const useSlotMenu = Boolean(HordeSaveSlots && HordeStoryUI);
      if (HordeSaveSlots) HordeSaveSlots.migrateLegacySaveIfNeeded();
      this.engine = new HordeEngine({ startInHideout: true, skipInitialLoad: useSlotMenu });
      this.canvas = document.querySelector("#game-canvas");
      this.renderer = new HordeRenderer(this.canvas, this.engine);
      this.openModal = null; // "gear" | "spells" | "maps" | "stash" | "ignis" | "vendor" | "contracts" | "weapons" | null
      this._stashTab = "gear"; // "gear" | "gems" | "uniques"
      this._ignisQuote = null;
      this._lastGambledItem = null;

      // UX / Juice tracking state (purely UI, zero engine logic changes)
      this._lastGold = this.engine.gold;
      this._prevGuardReady = true;
      this._prevLifeReady = true;
      this._prevSpeedReady = true;
      this._seenBackpackIds = new Set(this.engine.backpack.map((it) => it.id));
      this._seenRuneSnap = this._snapshotRunes();
      this._seenSpellUnlockCount = this.engine.spellSlots.filter((s) => s.unlocked).length;
      this._newGearCount = 0;
      this._newSpellNotif = false;
      this._lastForgedSlot = null;
      this._gearFeedback = null;
      this._confirmReset = false;
      this._confirmNewAdventure = false;
      this._openPickerKey = null;

      // v0.3.5 UI state for PoE Gem Link-Chains & Equipment 2.5 Visual Grid
      this._gemFilter = "all"; // "all" | "skill" | "trigger" | "delivery" | "effect"
      this._draggingGem = null; // { uid, kind, gemId }
      this._selectedGem = null; // { uid, kind, gemId } (click fallback)
      this._justSocketed = null; // { chainIdx, socketKind }
      this._suppressStateModalRender = false;
      if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
        window.addEventListener("dragend", () => {
          this._draggingGem = null;
          this._draggingItem = null;
        });
      }
      this._bagFilterTab = "all"; // "all" | "weapon" | "armor_group" | "jewelry_group" | "rare_plus"
      this._bagSort = "power"; // "power" | "rarity" | "newest"
      this._draggingItem = null; // item object during drag
      this._justEquippedSlot = null;

      // Floating PoE-style hover tooltip element
      this._tooltipEl = document.querySelector("#arpg-tooltip");
      if (!this._tooltipEl && typeof document !== "undefined") {
        this._tooltipEl = document.createElement("div");
        this._tooltipEl.id = "arpg-tooltip";
        this._tooltipEl.className = "arpg-tooltip hidden";
        this._tooltipEl.setAttribute("role", "tooltip");
        (document.querySelector(".game-viewport") || document.body).appendChild(this._tooltipEl);
      }

      if (typeof window !== "undefined" && window.AudioEngine?.isMuted) {
        this.engine.muted = Boolean(window.AudioEngine.isMuted());
      }
      this.hydrateStaticIcons();
      this.bindEvents();
      if (this.engine._treeMigrationRefunded > 0) {
        const refPts = this.engine._treeMigrationRefunded;
        this.engine._treeMigrationRefunded = 0;
        this.showToast(`🌳 Drzewko 2.0: zwrócono za darmo +${refPts} pkt umiejętności!`, "xp", "#4ade80");
      }
      this.updateHud();

      if (useSlotMenu) {
        // Główne Menu Gry z 3 Slotami Zapisu Kampanii (gra wstrzymana do wyboru slotu!)
        HordeStoryUI.openMainMenu(this, { allowResume: false });
      } else if (!this.engine.hasChosenStarter) {
        // Fallback: First-time / fresh adventure — show 1-of-5 Starter Weapon Picker & pause until chosen!
        this.engine.state = "paused";
        this.showStarterWeaponOverlay();
      }
      this.startLoop();
    }

    syncAfterSlotSwitch() {
      this._lastGold = this.engine.gold;
      this._seenBackpackIds = new Set((this.engine.backpack || []).map((it) => it.id));
      this._seenRuneSnap = this._snapshotRunes();
      this._seenSpellUnlockCount = (this.engine.spellSlots || []).filter((s) => s.unlocked).length;
      this._newGearCount = 0;
      this._newSpellNotif = false;
      if (this.engine._treeMigrationRefunded > 0) {
        const refPts = this.engine._treeMigrationRefunded;
        this.engine._treeMigrationRefunded = 0;
        this.showToast(`🌳 Drzewko 2.0: zwrócono za darmo +${refPts} pkt umiejętności!`, "xp", "#4ade80");
      }
      this.updateHud();
    }

    openMainMenu(opts = {}) {
      if (!HordeStoryUI) return false;
      HordeStoryUI.openMainMenu(this, { allowResume: true, ...opts });
      return true;
    }

    playCutscene(cutsceneId, onComplete = null) {
      if (!HordeStoryUI) {
        if (typeof onComplete === "function") onComplete();
        return false;
      }
      return HordeStoryUI.playCutscene(this, cutsceneId, onComplete);
    }

    playDialog(dialogId, onComplete = null) {
      if (!HordeStoryUI) {
        if (typeof onComplete === "function") onComplete();
        return false;
      }
      return HordeStoryUI.playDialog(this, dialogId, onComplete);
    }

    ico(name, opts = {}) {
      const lib = getIconLib();
      return lib ? lib.render(name, opts) : "";
    }

    _snapshotRunes() {
      return (this.engine.gemStash || [])
        .map((g) => `${g.uid}:${g.gemId}:${g.tier}`)
        .join("|");
    }

    hydrateStaticIcons() {
      document.querySelectorAll("[data-ico]").forEach((el) => {
        el.innerHTML = this.ico(el.dataset.ico, { size: 16 });
      });
      this.syncMuteButton();
    }

    syncMuteButton() {
      const btn = document.querySelector("#btn-mute");
      if (!btn) return;
      const ae = typeof window !== "undefined" ? window.AudioEngine : null;
      const allMuted = Boolean(this.engine.muted) && (!ae || ae.isMusicMuted?.());
      const anyMuted = Boolean(this.engine.muted);
      btn.classList.toggle("is-muted", anyMuted);
      btn.innerHTML = this.ico(allMuted || anyMuted ? "sound_off" : "sound_on", {
        size: 16,
        color: anyMuted ? "#f87171" : "#e2e8f0"
      });
      btn.title = "Mikser Dźwięku i Muzyki (Klik: Mikser • Prawoklik: Szybkie Wyciszenie)";
    }

    toggleAudioMixer(forceState = null) {
      let pop = document.querySelector("#audio-mixer-popover");
      if (!pop) {
        pop = document.createElement("div");
        pop.id = "audio-mixer-popover";
        pop.className = "audio-mixer-popover hidden";
        document.body.appendChild(pop);
      }
      const nextOpen = forceState !== null ? forceState : pop.classList.contains("hidden");
      if (!nextOpen) {
        pop.classList.add("hidden");
        return;
      }
      this.toggleCursorPopover(false);
      this.renderAudioMixer(pop);
      pop.classList.remove("hidden");
    }

    toggleCursorPopover(forceState = null) {
      let pop = document.querySelector("#cursor-config-popover");
      if (!pop) {
        pop = document.createElement("div");
        pop.id = "cursor-config-popover";
        pop.className = "audio-mixer-popover cursor-config-popover hidden";
        document.body.appendChild(pop);
      }
      const nextOpen = forceState !== null ? forceState : pop.classList.contains("hidden");
      if (!nextOpen) {
        pop.classList.add("hidden");
        return;
      }
      this.toggleAudioMixer(false);
      this.renderCursorPopover(pop);
      pop.classList.remove("hidden");
    }

    renderCursorPopover(pop) {
      const cfg = (HordeAim && HordeAim.getCursorVisualConfig)
        ? HordeAim.getCursorVisualConfig(this.engine)
        : { colorKey: "lime", sizeKey: "normal" };
      const colors = [
        { k: "lime", label: "Limonka", hex: "#bef264" },
        { k: "gold", label: "Złoto", hex: "#fde047" },
        { k: "cyan", label: "Cyjan", hex: "#22d3ee" },
        { k: "magenta", label: "Magenta", hex: "#f472b6" }
      ];
      const sizes = [
        { k: "normal", label: "Normalny" },
        { k: "large", label: "Duży" },
        { k: "xl", label: "XL" }
      ];
      pop.innerHTML = `
        <div class="mixer-head">
          <strong>${this.ico("target", { size: 14, color: "#bef264" })} Celownik High-Vis [C]</strong>
          <button type="button" class="mixer-close" id="cursor-pop-close">${this.ico("close", { size: 13 })}</button>
        </div>
        <div class="cursor-pop-section">
          <div class="cursor-pop-lbl">Kolor (wysoki kontrast)</div>
          <div class="cursor-pop-grid">
            ${colors.map((c) => `
              <button type="button" class="cursor-opt-btn ${cfg.colorKey === c.k ? "active" : ""}" data-cur-color="${c.k}">
                <span class="cursor-swatch" style="background:${c.hex}"></span>${c.label}
              </button>
            `).join("")}
          </div>
        </div>
        <div class="cursor-pop-section">
          <div class="cursor-pop-lbl">Rozmiar celownika</div>
          <div class="cursor-pop-grid cursor-pop-sizes">
            ${sizes.map((s) => `
              <button type="button" class="cursor-opt-btn ${cfg.sizeKey === s.k ? "active" : ""}" data-cur-size="${s.k}">${s.label}</button>
            `).join("")}
          </div>
        </div>
        <div class="cursor-pop-hint">LPM na przycisku [C] przełącza Auto / Kursor.</div>
      `;
      pop.querySelector("#cursor-pop-close")?.addEventListener("click", () => this.toggleCursorPopover(false));
      pop.querySelectorAll("[data-cur-color]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.engine.setCursorSettings({ color: btn.dataset.curColor });
          this.renderCursorPopover(pop);
          this.updateHud();
        });
      });
      pop.querySelectorAll("[data-cur-size]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.engine.setCursorSettings({ size: btn.dataset.curSize });
          this.renderCursorPopover(pop);
          this.updateHud();
        });
      });
    }

    renderAudioMixer(pop) {
      const ae = typeof window !== "undefined" ? window.AudioEngine : null;
      const sfxVol = Math.round(((ae?.getSfxVolume?.() ?? 0.65)) * 100);
      const musVol = Math.round(((ae?.getMusicVolume?.() ?? 0.32)) * 100);
      const sfxMuted = Boolean(ae?.isMuted?.() ?? this.engine.muted);
      const musMuted = Boolean(ae?.isMusicMuted?.() ?? false);
      const spellAudio = Boolean(ae?.isSpellCastAudioEnabled?.() ?? true);
      const curBiome = this.engine.getBiome();

      pop.innerHTML = `
        <div class="mixer-head">
          <strong>${this.ico("sound_on", { size: 14, color: "#fef08a" })} Mikser Audio</strong>
          <button type="button" class="mixer-close" id="mixer-close-btn">${this.ico("close", { size: 13 })}</button>
        </div>
        <div class="mixer-track-pill">
          ${this.ico("sparkle", { size: 12, color: "#c084fc" })}
          <span>Muzyka Biomu: <strong>${curBiome.name}</strong></span>
        </div>
        <div class="mixer-row">
          <div class="mixer-row-top">
            <span>Efekty (SFX)</span>
            <div class="mixer-row-right">
              <strong id="mixer-sfx-val">${sfxVol}%</strong>
              <button type="button" class="mixer-mute-chip ${sfxMuted ? "muted" : ""}" id="mixer-sfx-mute">${sfxMuted ? "Wyciszono" : "Wł."}</button>
            </div>
          </div>
          <input type="range" id="mixer-sfx-slider" min="0" max="100" value="${sfxVol}" />
        </div>
        <div class="mixer-row">
          <div class="mixer-row-top">
            <span>Muzyka (BGM)</span>
            <div class="mixer-row-right">
              <strong id="mixer-mus-val">${musVol}%</strong>
              <button type="button" class="mixer-mute-chip ${musMuted ? "muted" : ""}" id="mixer-mus-mute">${musMuted ? "Wyciszono" : "Wł."}</button>
            </div>
          </div>
          <input type="range" id="mixer-mus-slider" min="0" max="100" value="${musVol}" />
        </div>
        <label class="mixer-check">
          <input type="checkbox" id="mixer-spell-audio" ${spellAudio ? "checked" : ""} />
          <span>Dźwięki rzucania zaklęć</span>
        </label>
      `;

      pop.querySelector("#mixer-close-btn")?.addEventListener("click", () => this.toggleAudioMixer(false));
      pop.querySelector("#mixer-sfx-slider")?.addEventListener("input", (e) => {
        const v = Number(e.target.value);
        const lbl = pop.querySelector("#mixer-sfx-val");
        if (lbl) lbl.textContent = `${v}%`;
        if (ae?.setSfxVolume) ae.setSfxVolume(v / 100);
        if (v > 0 && this.engine.muted) {
          this.engine.muted = false;
          ae?.setMuted?.(false);
          this.syncMuteButton();
        }
      });
      pop.querySelector("#mixer-mus-slider")?.addEventListener("input", (e) => {
        const v = Number(e.target.value);
        const lbl = pop.querySelector("#mixer-mus-val");
        if (lbl) lbl.textContent = `${v}%`;
        if (ae?.setMusicVolume) ae.setMusicVolume(v / 100);
        if (v > 0 && ae?.isMusicMuted?.()) {
          ae.setMusicMuted(false);
          this.renderAudioMixer(pop);
        }
      });
      pop.querySelector("#mixer-sfx-mute")?.addEventListener("click", () => {
        this.engine.muted = !this.engine.muted;
        ae?.setMuted?.(this.engine.muted);
        this.syncMuteButton();
        this.renderAudioMixer(pop);
      });
      pop.querySelector("#mixer-mus-mute")?.addEventListener("click", () => {
        if (ae?.toggleMusicMute) ae.toggleMusicMute();
        this.syncMuteButton();
        this.renderAudioMixer(pop);
      });
      pop.querySelector("#mixer-spell-audio")?.addEventListener("change", (e) => {
        ae?.setSpellCastAudioEnabled?.(e.target.checked);
      });
    }

    pulseEl(el, cls, ms = 420) {
      if (!el) return;
      el.classList.remove(cls);
      void el.offsetWidth;
      el.classList.add(cls);
      window.setTimeout(() => el.classList.remove(cls), ms);
    }

    showToast(text, iconName = "sparkle", color = "#facc15") {
      const layer = document.querySelector("#hud-toast-layer");
      if (!layer) return;
      const div = document.createElement("div");
      div.className = "hud-toast";
      div.style.setProperty("--toast-col", color);
      div.innerHTML = `${this.ico(iconName, { size: 16, color })}<span>${text}</span>`;
      layer.appendChild(div);
      window.setTimeout(() => div.remove(), 2550);
    }

    // =========================================================================
    // FLOATING PoE-STYLE HOVER TOOLTIP (#arpg-tooltip)
    // =========================================================================
    showTooltip(html, evt) {
      const el = this._tooltipEl;
      if (!el || !html) return;
      el.innerHTML = html;
      el.classList.remove("hidden");
      el.setAttribute("aria-hidden", "false");
      if (evt) this.positionTooltip(evt);
    }

    positionTooltip(evt) {
      const el = this._tooltipEl;
      if (!el || el.classList.contains("hidden") || !evt) return;
      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 720;
      const pad = 14;
      const offset = 16;
      const rect = el.getBoundingClientRect();
      const tw = rect.width || 300;
      const th = rect.height || 180;

      let x = evt.clientX + offset;
      let y = evt.clientY + offset;
      if (x + tw + pad > vw) x = Math.max(pad, evt.clientX - tw - offset);
      if (y + th + pad > vh) y = Math.max(pad, vh - th - pad);
      if (y < pad) y = pad;

      el.style.left = `${Math.round(x)}px`;
      el.style.top = `${Math.round(y)}px`;
    }

    hideTooltip() {
      const el = this._tooltipEl;
      if (!el) return;
      el.classList.add("hidden");
      el.setAttribute("aria-hidden", "true");
    }

    _getSlotDisplayName(it, slotOverride = null) {
      const sl = slotOverride || it?.slot;
      if (sl === "shield") {
        if (it?.offhandSubtype === "quiver") return "Kołczan (Druga Ręka)";
        if (it?.offhandSubtype === "focus") return "Fokus (Druga Ręka)";
        return "Tarcza (Druga Ręka)";
      }
      const map = {
        helmet: "Hełm",
        amulet: "Amulet",
        weapon: "Broń",
        armor: "Zbroja",
        boots: "Buty",
        ring: "Pierścień",
        ring2: "Pierścień II"
      };
      return map[sl] || "Przedmiot";
    }

    buildItemTooltipHtml(it, opts = {}) {
      if (!it) return "";
      const isEquipped = Boolean(opts.isEquipped);
      const cmp = isEquipped ? null : this.compareToEquipped(it, opts.compareSlot || null);
      const s = this.getEffectiveStats(it);
      const diffMap = {};
      if (cmp) {
        for (const d of cmp.diffs) diffMap[d.key] = d;
      }

      const rarityCol = it.color || "#cbd5e1";
      const slotLabel = this._getSlotDisplayName(it);
      const sellVal = getItemSellValue(it);
      const iLvl = Number.isFinite(it.itemLevel) ? it.itemLevel : 1;
      const reqLvl = Number.isFinite(it.reqLevel) ? it.reqLevel : 1;
      const tooHighLvl = reqLvl > (this.engine?.level || 1);
      const isEmp = Boolean(it.isEmpowered);

      let classPassiveHtml = "";
      if (tooHighLvl && !isEquipped) {
        classPassiveHtml += `
          <div class="tt-passive-box tt-warn-box" style="--pcol:#f87171">
            <div class="tt-box-hdr">
              ${this.ico("lock", { size: 13, color: "#f87171" })}
              <strong>Wymagany Poziom ${reqLvl}</strong>
            </div>
            <p>Masz obecnie Poziom ${this.engine?.level || 1}. Zdobądź wyższy poziom, aby założyć ten przedmiot.</p>
          </div>
        `;
      }
      if (isEmp) {
        const rerollUsed = it.powerRerolls || 0;
        const rerollLabel = it.uniqueId ? "" : (rerollUsed >= 2 ? " • Zahartowany na Stałe" : ` • Przekucia Mocy: ${rerollUsed}/2`);
        classPassiveHtml += `
          <div class="tt-empowered-banner">
            <span>✦ PRZEDMIOT Z POŚWIATĄ</span>
            <small>Kuźnia Ignisa: +${it.forgeTier || 0}/${it.maxForgeTier || 5}${rerollLabel}</small>
          </div>
        `;
      } else if ((it.forgeTier || 0) > 0) {
        const maxFT = it.maxForgeTier || (it.uniqueId ? 5 : 3);
        classPassiveHtml += `
          <div class="tt-empowered-banner" style="border-color:rgba(251,146,60,0.45);background:rgba(124,45,18,0.28);">
            <span>🔨 HARTOWANIE KUŹNI IGNISA</span>
            <small>Poziom +${it.forgeTier}/${maxFT} (+${it.forgeTier * 7}% statystyk)</small>
          </div>
        `;
      }
      if (it.slot === "weapon") {
        const wc = getWeaponClassDef(it.weaponClass || (it.isStaff ? "staff" : "sword"));
        if (wc && wc.classPassive) {
          const detailsHtml = Array.isArray(wc.classPassive.details) && wc.classPassive.details.length > 0
            ? `<ul class="tt-passive-list">${wc.classPassive.details.map((d) => `<li>${d}</li>`).join("")}</ul>`
            : `<p>${wc.classPassive.desc || wc.classPassive.shortDesc || ""}</p>`;
          const ohRule = ContentCatalog?.getOffhandRuleLabel ? ContentCatalog.getOffhandRuleLabel(wc.id) : "";
          classPassiveHtml += `
            <div class="tt-passive-box" style="--pcol:${wc.accentColor || "#fb923c"}">
              <div class="tt-box-hdr">
                ${this.ico(wc.classPassive.svgIcon || wc.svgIcon || "sword", { size: 13, color: wc.accentColor || "#fb923c" })}
                <strong>Pasywka Klasy: ${wc.classPassive.name}</strong>
              </div>
              ${detailsHtml}
              ${ohRule ? `<div class="tt-offhand-rule">${ohRule}</div>` : ""}
            </div>
          `;
        }
      } else if (it.slot === "shield" && !isEquipped) {
        const chk = this.engine.canEquipOffhand(it);
        if (!chk.ok) {
          classPassiveHtml += `
            <div class="tt-passive-box tt-warn-box" style="--pcol:#f87171">
              <div class="tt-box-hdr">
                ${this.ico("warning", { size: 13, color: "#f87171" })}
                <strong>Niezgodne z obecną bronią</strong>
              </div>
              <p>${chk.reason}</p>
            </div>
          `;
        }
      }

      const statDefs = [
        { key: "atk", label: "Atak", ico: "sword", suffix: "" },
        { key: "spell", label: "Moc Zaklęć", ico: "sparkle", suffix: "" },
        { key: "hp", label: "Życie", ico: "heart", suffix: "" },
        { key: "armor", label: "Pancerz", ico: "shield", suffix: "" },
        { key: "crit", label: "Szansa Krytyka", ico: "target", suffix: "%" },
        { key: "leech", label: "Kradzież Życia", ico: "leech", suffix: "%" },
        { key: "movePct", label: "Prędkość Biegu", ico: "speed", suffix: "%" },
        { key: "cdrPct", label: "Skrócenie Odnowienia", ico: "clock", suffix: "%" },
        { key: "manaFlat", label: "Maks. Mana", ico: "mana", suffix: "" },
        { key: "manaRegen", label: "Regeneracja Many", ico: "mana", suffix: "/s", dec: 1 },
        { key: "manaLeechPct", label: "Kradzież Many", ico: "mana", suffix: "%", dec: 1 },
        { key: "manaOnKill", label: "Mana za Zabicie", ico: "mana", suffix: "", dec: 1 }
      ];

      const fmtStatNum = (n, dec = 0) => {
        if (!Number.isFinite(n)) return "0";
        if (dec > 0 && !Number.isInteger(n)) return Number(n.toFixed(dec)).toString();
        return String(Math.round(n));
      };

      const statRows = [];
      for (const def of statDefs) {
        const val = s[def.key] || 0;
        const diff = diffMap[def.key];
        if (val === 0 && !diff) continue;
        let deltaHtml = "";
        if (diff && Math.abs(diff.delta) > 0.001) {
          const pos = diff.delta > 0;
          deltaHtml = `<span class="tt-delta ${pos ? "pos" : "neg"}">${pos ? "+" : ""}${fmtStatNum(diff.delta, def.dec || 0)}${def.suffix} ${pos ? "▲" : "▼"}</span>`;
        }
        statRows.push(`
          <div class="tt-stat-row">
            <span class="tt-stat-lbl">${this.ico(def.ico, { size: 13 })} ${def.label}</span>
            <span class="tt-stat-val">+${fmtStatNum(val, def.dec || 0)}${def.suffix} ${deltaHtml}</span>
          </div>
        `);
      }

      const renderTraitBox = (tr, badgeLabel = null) => {
        if (!tr) return "";
        const col = tr.color || "#c084fc";
        return `
          <div class="tt-trait-box" style="--tcol:${col}">
            <div class="tt-box-hdr">
              ${this.ico(tr.svgIcon || "sparkle", { size: 13, color: col })}
              <strong>${tr.name}</strong>
              ${badgeLabel ? `<span class="tt-trait-tag">${badgeLabel}</span>` : ""}
            </div>
            <p>${tr.shortDesc || tr.desc || ""}</p>
          </div>
        `;
      };

      const uniqueHtml = it.isUnique && it.uniquePassive ? `
        <div class="tt-unique-box">
          <div class="tt-box-hdr">
            ${this.ico("fire", { size: 13, color: "#fb923c" })}
            <strong>Moc Unikatu: ${it.uniquePassive.name}</strong>
          </div>
          <p>${it.uniquePassive.desc}</p>
        </div>
      ` : "";

      const flavorHtml = it.isUnique && it.flavor
        ? `<div class="tt-flavor">„${it.flavor}”</div>`
        : "";

      const cmpBadge = !isEquipped && cmp
        ? (cmp.isEmptySlot
          ? `<span class="tt-cmp-badge empty">Pusty slot</span>`
          : cmp.isUpgrade
            ? `<span class="tt-cmp-badge up">▲ Lepsze od założonego</span>`
            : `<span class="tt-cmp-badge down">▼ Słabsze od założonego</span>`)
        : `<span class="tt-cmp-badge eq">Założony przedmiot</span>`;

      return `
        <div class="tt-card ${it.isUnique ? "is-unique" : ""} ${isEmp ? "is-empowered" : ""}" style="--rcol:${rarityCol}">
          <div class="tt-head">
            <div class="tt-ico-frame ${isEmp ? "is-empowered" : ""}"><img src="${it.icon}" alt="" /></div>
            <div class="tt-head-meta">
              <div class="tt-kicker">
                <span>${it.isUnique ? "UNIKAT" : it.rarity}</span>
                <span>•</span>
                <span>${slotLabel}</span>
                <span class="item-lvl-pill">iLvl ${iLvl}</span>
                <span class="item-lvl-pill ${tooHighLvl ? "req-fail" : ""}">Wym. Poz. ${reqLvl}</span>
                ${this._weaponClassPill(it)}
              </div>
              <strong class="tt-name" style="color:${rarityCol}">${isEmp && !it.isUnique ? "✦ " : ""}${it.name}${it.upgrade ? ` +${it.upgrade}` : ""}</strong>
              ${cmpBadge}
            </div>
          </div>
          ${classPassiveHtml}
          <div class="tt-stats">
            ${statRows.length > 0 ? statRows.join("") : `<div class="tt-stat-empty">Brak bazowych statystyk</div>`}
          </div>
          ${this._renderItemPowerCard(it.power, false)}
          ${renderTraitBox(it.trait, it.secondTrait ? "Cecha I" : null)}
          ${renderTraitBox(it.secondTrait, "Cecha II")}
          ${uniqueHtml}
          ${flavorHtml}
          <div class="tt-foot">
            <span class="tt-price">${this.ico("gold", { size: 12, color: "#facc15" })} Sprzedaż: +${sellVal} Złota</span>
            <span class="tt-hint">${isEquipped ? (it.slot === "weapon" ? "Założona broń (podmień z plecaka)" : "LPM / PPM: Zdejmij do plecaka") : "LPM: Załóż • PPM: Sprzedaj • Przeciągnij"}</span>
          </div>
        </div>
      `;
    }

    buildGemTooltipHtml(gem) {
      if (!gem) return "";
      const isSkill = gem.kind === "skill";
      const def = isSkill ? SPELLS[gem.gemId] : RUNES[gem.gemId];
      if (!def) return "";
      const tier = gem.tier || 1;
      const catMeta = isSkill
        ? { label: "Klejnot Zaklęcia", col: "#c084fc", ico: "spells" }
        : gem.kind === "trigger"
          ? { label: "Rytm / Odnowienie", col: "#fbbf24", ico: "clock" }
          : gem.kind === "delivery"
            ? { label: "Kształt Zaklęcia", col: "#38bdf8", ico: "sparkle" }
            : { label: "Efekt Dodatkowy", col: "#2dd4bf", ico: "fire" };
      const col = def.color || catMeta.col;
      const qMul = HordeSpellMath && typeof HordeSpellMath.getGemQualityMul === "function"
        ? HordeSpellMath.getGemQualityMul(gem)
        : 1;
      const desc = isSkill ? (def.shortDesc || "") : (typeof def.desc === "function" ? def.desc(tier, qMul) : (def.shortDesc || ""));
      const shortStat = !isSkill && typeof def.shortStat === "function" ? def.shortStat(tier, qMul) : null;
      const hasDup = !gem._isVendorPreview && tier < MAX_GEM_TIER && this.engine.gemStash.some(
        (g) => g.uid !== gem.uid && g.kind === gem.kind && g.gemId === gem.gemId && g.tier === tier && g.equippedChain === null
      );
      const eqLabel = gem._isVendorPreview
        ? "Towar u Kupca Zdzisława"
        : (gem.equippedChain !== null && gem.equippedChain !== undefined
          ? `Osadzony w Łańcuchu #${gem.equippedChain + 1}`
          : "Wolny w Skrytce");

      // v0.6.1 Skill Gem T2 -> T5 Evolution Ladder
      const tierPerks = isSkill && Array.isArray(SKILL_TIER_PERKS[gem.gemId]) ? SKILL_TIER_PERKS[gem.gemId] : [];
      const tierLadderHtml = tierPerks.length > 0 ? `
        <div class="tt-tier-ladder">
          <div class="tt-tier-ladder-hdr">✦ EWOLUCJA ZAKLĘCIA (FUZJA T1 → T${MAX_GEM_TIER})</div>
          ${tierPerks.map((p) => {
            const unlocked = tier >= p.tier;
            const isNext = tier + 1 === p.tier;
            const cls = unlocked ? "is-unlocked" : isNext ? "is-next" : "is-locked";
            const mark = unlocked ? "✦" : isNext ? "▸" : "○";
            return `
              <div class="tt-tier-row ${cls}">
                <span class="tt-tier-tag t${p.tier}">${mark} T${p.tier}</span>
                <div class="tt-tier-txt">
                  <strong>${p.title}:</strong> <span>${p.desc}</span>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      ` : "";

      // Live Exact Gem Damage, Mana & Cross-Bonus Calculator (v0.9.5 Jedno Źródło Prawdy!)
      const preview = this.engine.computeGemDamagePreview(gem);
      const activeSkillMath = isSkill && preview?.standalone
        ? (preview.isEquipped && preview.linked ? preview.linked : preview.standalone)
        : null;
      const supManaMul = !isSkill
        ? (preview?.manaMul ?? (HordeMana?.getSupportManaMul ? HordeMana.getSupportManaMul(gem.gemId) : 1))
        : 1;
      let calcBlockHtml = "";
      if (isSkill && activeSkillMath) {
        const m = activeSkillMath;
        const statusNames = { burn: "🔥 Podpalenie", chill: "❄️ Mróz", poison: "☣️ Trucizna", shock: "⚡ Porażenie", bleed: "🩸 Krwawienie", sunder: "🛡️ Rozbicie" };
        const statusChips = (m.statuses || []).map((k) => `<span class="tt-dmg-chip">${statusNames[k] || k}</span>`).join("");
        const manaBreakdownHtml = m.isBloodSacrifice
          ? `<div class="tt-mana-breakdown is-blood">🩸 Krwawa Ofiara: <strong>0 Many</strong> (koszt: 6% Maks. HP)</div>`
          : (m.manaBreakdown && m.manaBreakdown.length > 0
            ? `<div class="tt-mana-breakdown">💧 Koszt Many: <strong>${m.manaCost}</strong> <small>(baz. ${m.baseManaCost} × ${m.manaBreakdown.map((b) => `${b.name} ${b.mul.toFixed(2)}×`).join(" × ")})</small></div>`
            : `<div class="tt-mana-breakdown">💧 Koszt Many: <strong>${m.manaCost}</strong> <small>(${m.manaPerSec}/s)</small></div>`);
        const crossBonusesHtml = Array.isArray(m.crossBonuses) && m.crossBonuses.length > 0
          ? `<div class="tt-cross-bonuses">
              <div class="tt-cross-hdr">✦ BONUSY Z EKWIPUNKU I POSTACI</div>
              ${m.crossBonuses.map((cb) => {
                const txt = typeof cb === "string" ? cb : (cb && cb.label ? cb.label : "");
                const cCol = (cb && cb.color) ? ` style="color:${cb.color}"` : "";
                return `<div class="tt-cross-row"${cCol}>• ${txt}</div>`;
              }).join("")}
            </div>`
          : "";

        if (m.isSupportUtility) {
          const hasHolyDps = Boolean(m.healIsOffensive || m.dpsSingle > 0 || m.dpsAoe > 0);
          calcBlockHtml = `
            <div class="tt-dmg-calc">
              <div class="tt-dmg-calc-hdr">
                <span>💚 KALKULATOR LECZENIA (TWOJE STATYSTYKI)</span>
                ${hasHolyDps ? `<span class="tt-dmg-boost pos">✨ Ofensywne</span>` : ""}
              </div>
              <div class="tt-dmg-grid">
                <div class="tt-dmg-cell"><span>Leczenie / użycie</span><strong style="color:#4ade80">+${m.healAmt} HP</strong></div>
                <div class="tt-dmg-cell"><span>Bariera / użycie</span><strong style="color:#38bdf8">+${m.barrierAmt}</strong></div>
                <div class="tt-dmg-cell"><span>Efektywne odnowienie</span><strong>${m.realCdSingle.toFixed(2)}s</strong></div>
                <div class="tt-dmg-cell"><span>Śr. Leczenie / s</span><strong style="color:#86efac">+${m.hps} HP/s</strong></div>
              </div>
              ${hasHolyDps ? `
                <div class="tt-dmg-calc-hdr" style="margin-top:6px;"><span>✨ ŚWIĘTY ROZBŁYSK / AEGIS (OBRAŻENIA)</span></div>
                <div class="tt-dmg-grid">
                  <div class="tt-dmg-cell"><span>Zwykły cios</span><strong>${this._formatBigNum(m.rawHit)}</strong></div>
                  <div class="tt-dmg-cell"><span>Cios Krytyczny</span><strong style="color:#facc15">${this._formatBigNum(m.critHit)}!</strong></div>
                  <div class="tt-dmg-cell"><span>Boss (1 cel)</span><strong style="color:#fb923c">${this._formatBigNum(m.dpsSingle)}/s</strong></div>
                  <div class="tt-dmg-cell"><span>Horda (AoE)</span><strong style="color:#c084fc">${this._formatBigNum(m.dpsAoe)}/s</strong></div>
                </div>
              ` : ""}
              ${manaBreakdownHtml}
              ${statusChips ? `<div class="tt-dmg-chips">${statusChips}</div>` : ""}
              ${crossBonusesHtml}
            </div>
          `;
        } else {
          const boostNote = preview.isEquipped && preview.linked && preview.linked.supportCount > 0
            ? `<span class="tt-dmg-boost ${preview.linked.supportGainPct >= 0 ? "pos" : "neg"}">Wsparcia (${preview.linked.supportCount}): ${preview.linked.supportGainPct >= 0 ? "+" : ""}${preview.linked.supportGainPct}% DPS</span>`
            : `<span class="tt-dmg-boost">Bazowo (bez wsparć)</span>`;
          calcBlockHtml = `
            <div class="tt-dmg-calc">
              <div class="tt-dmg-calc-hdr">
                <span>⚔️ KALKULATOR OBRAŻEŃ</span>
                ${boostNote}
              </div>
              <div class="tt-dmg-grid">
                <div class="tt-dmg-cell"><span>Zwykły cios</span><strong>${this._formatBigNum(m.rawHit)}</strong></div>
                <div class="tt-dmg-cell"><span>Cios Krytyczny</span><strong style="color:#facc15">${this._formatBigNum(m.critHit)}!</strong></div>
                <div class="tt-dmg-cell"><span>DPS w Bossa (1 cel)</span><strong style="color:#fb923c">${this._formatBigNum(m.dpsSingle)}/s</strong></div>
                <div class="tt-dmg-cell"><span>DPS w Hordę (AoE)</span><strong style="color:#c084fc">${this._formatBigNum(m.dpsAoe)}/s</strong></div>
              </div>
              <div class="tt-dmg-meta-row">
                <span>${m.deliverySummary}</span>
                <span>CD: <strong>${m.realCdSingle.toFixed(2)}s</strong> • Mana: <strong>${m.manaPerSec}/s</strong></span>
              </div>
              ${manaBreakdownHtml}
              ${statusChips ? `<div class="tt-dmg-chips">${statusChips}</div>` : ""}
              ${crossBonusesHtml}
            </div>
          `;
        }
      } else if (!isSkill && preview) {
        const impacts = (preview.chainImpacts || []).slice(0, 4);
        calcBlockHtml = `
          <div class="tt-dmg-calc">
            <div class="tt-dmg-calc-hdr"><span>🔗 WPŁYW NA TWOJE ŁAŃCUCHY ZAKLĘĆ</span></div>
            ${impacts.length === 0
              ? `<div class="tt-dmg-empty">Osadź Klejnot Zaklęcia w Łańcuchu, aby zobaczyć dokładny przyrost DPS tego wsparcia!</div>`
              : `<div class="tt-impact-list">
                  ${impacts.map((imp) => {
                    const sSign = imp.deltaSingle >= 0 ? "+" : "";
                    const aSign = imp.deltaAoe >= 0 ? "+" : "";
                    const mDelta = imp.deltaManaCost || 0;
                    const manaTag = mDelta !== 0
                      ? `<span class="tt-imp-mana ${mDelta < 0 ? "pos" : "neg"}">${mDelta > 0 ? "+" : ""}${mDelta} Many</span>`
                      : "";
                    if (imp.isSupportUtility) {
                      const hSign = (imp.deltaHeal || 0) >= 0 ? "+" : "";
                      const bSign = (imp.deltaBarrier || 0) >= 0 ? "+" : "";
                      const healPart = imp.deltaHeal ? `<strong class="${imp.deltaHeal >= 0 ? "pos" : "neg"}">💚 ${hSign}${imp.deltaHeal} HP</strong>` : "";
                      const barPart = imp.deltaBarrier ? `<span class="tt-imp-aoe">🛡️ ${bSign}${imp.deltaBarrier} Bariery</span>` : "";
                      const dpsPart = (imp.deltaSingle !== 0 || imp.deltaAoe !== 0)
                        ? `<span class="tt-imp-aoe">✨ DPS: ${sSign}${this._formatBigNum(imp.deltaSingle)}/s (${aSign}${this._formatBigNum(imp.deltaAoe)}/s AoE)</span>`
                        : "";
                      return `
                        <div class="tt-impact-row ${imp.alreadyInside ? "is-active" : ""}">
                          <span class="tt-imp-name" style="color:${imp.spellColor}">#${imp.chainIdx + 1} ${imp.spellName}${imp.alreadyInside ? " (wsadzone)" : ""}</span>
                          <span class="tt-imp-vals">
                            ${healPart || dpsPart || `<strong class="pos">Wsparcie użytkowe</strong>`}
                            ${barPart}
                            ${healPart && dpsPart ? dpsPart : ""}
                            ${manaTag}
                          </span>
                        </div>
                      `;
                    }
                    return `
                      <div class="tt-impact-row ${imp.alreadyInside ? "is-active" : ""}">
                        <span class="tt-imp-name" style="color:${imp.spellColor}">#${imp.chainIdx + 1} ${imp.spellName}${imp.alreadyInside ? " (wsadzone)" : ""}</span>
                        <span class="tt-imp-vals">
                          <strong class="${imp.deltaSingle >= 0 ? "pos" : "neg"}">Boss: ${sSign}${this._formatBigNum(imp.deltaSingle)}/s (${sSign}${imp.pctSingle}%)</strong>
                          <span class="tt-imp-aoe">Horda: ${aSign}${this._formatBigNum(imp.deltaAoe)}/s</span>
                          ${manaTag}
                        </span>
                      </div>
                    `;
                  }).join("")}
                </div>`}
          </div>
        `;
      }

      const gemQual = gem.quality || 0;
      const qualSteps = Math.floor(gemQual / 5);
      const qualPillHtml = gemQual > 0
        ? (gem.awakened
          ? `<span class="tt-pill pos" style="border-color:#facc15;color:#fef08a;background:rgba(120,53,15,0.45);">✦ PRZEBUDZONY +${gemQual}% (+${isSkill ? (qualSteps * 3) : (qualSteps * 2.5)}% mocy)</span>`
          : `<span class="tt-pill pos" style="border-color:#38bdf8;color:#bae6fd;">💎 Jakość +${gemQual}% (+${isSkill ? (qualSteps * 3) : (qualSteps * 2.5)}% mocy)</span>`)
        : "";
      const supManaPillHtml = !isSkill
        ? (gem.gemId === "trig_blood_sacrifice"
          ? `<span class="tt-pill" style="border-color:#fb7185;color:#fda4af;">🩸 0 Many (Krwawa Ofiara)</span>`
          : supManaMul < 0.999
            ? `<span class="tt-pill pos" style="border-color:#22d3ee;color:#67e8f9;">💧 Mnożnik Many: ×${supManaMul.toFixed(2)} (-${Math.round((1 - supManaMul) * 100)}%)</span>`
            : supManaMul > 1.001
              ? `<span class="tt-pill" style="border-color:#38bdf8;color:#bae6fd;">💧 Mnożnik Many: ×${supManaMul.toFixed(2)}</span>`
              : "")
        : "";
      const skillManaCostLabel = activeSkillMath
        ? (activeSkillMath.isBloodSacrifice
          ? "0 Many (Krwawa Ofiara)"
          : activeSkillMath.manaMul > 1.01
            ? `${activeSkillMath.manaCost} Many (baz. ${activeSkillMath.baseManaCost})`
            : `${activeSkillMath.manaCost} Many`)
        : `${def.manaCost} Many`;

      return `
        <div class="tt-card tt-gem-card ${gem.awakened ? "is-awakened" : ""}" style="--rcol:${col}">
          <div class="tt-head">
            <div class="tt-ico-frame"><img src="${def.icon}" alt="" /></div>
            <div class="tt-head-meta">
              <div class="tt-kicker">
                <span style="color:${catMeta.col}">${catMeta.label}</span>
                ${isSkill && def.tag ? `<span>• ${def.tag}</span>` : ""}
              </div>
              <strong class="tt-name" style="color:${col}">${gem.awakened ? "✦ " : ""}${def.name} <span class="tt-tier-badge">[T${tier}]</span></strong>
              <span class="tt-cmp-badge ${gem.equippedChain !== null && gem.equippedChain !== undefined ? "eq" : "empty"}">${eqLabel}</span>
            </div>
          </div>
          ${isSkill ? `
            <div class="tt-gem-pills">
              <span class="tt-pill">${this.ico("clock", { size: 12, color: "#fef08a" })} Bazowe CD: <strong>${(def.baseCd || 3).toFixed(1)}s</strong></span>
              <span class="tt-pill">${this.ico("mana", { size: 12, color: "#38bdf8" })} Koszt: <strong>${skillManaCostLabel}</strong></span>
              ${tier > 1 ? `<span class="tt-pill pos">+${(tier - 1) * 16}% Bazowej Mocy (T${tier})</span>` : ""}
              ${qualPillHtml}
            </div>
          ` : (shortStat || qualPillHtml || supManaPillHtml) ? `
            <div class="tt-gem-pills">
              ${shortStat ? `<span class="tt-pill" style="border-color:${col};color:${col}">${shortStat}</span>` : ""}
              ${supManaPillHtml}
              ${qualPillHtml}
            </div>
          ` : ""}
          ${calcBlockHtml}
          <p class="tt-gem-desc">${desc}</p>
          ${tierLadderHtml}
          ${hasDup ? `<div class="tt-fuse-note">${this.ico("sparkle", { size: 13, color: "#fef08a" })} Masz duplikat! Możesz połączyć 2× [T${tier}] → [T${tier + 1}]!</div>` : ""}
          <div class="tt-foot">
            <span class="tt-hint">${gem._isVendorPreview ? "Kup, aby dodać do Skrytki Klejnotów i łączyć do T5" : "Przeciągnij do pasującego gniazda lub kliknij"}</span>
          </div>
        </div>
      `;
    }

    attachTooltipEvents(el, getHtmlFn) {
      if (!el) return;
      el.addEventListener("mouseenter", (e) => {
        if (this._draggingItem || this._draggingGem) return;
        const html = getHtmlFn();
        if (html) this.showTooltip(html, e);
      });
      el.addEventListener("mousemove", (e) => {
        if (this._draggingItem || this._draggingGem) { this.hideTooltip(); return; }
        this.positionTooltip(e);
      });
      el.addEventListener("mouseleave", () => this.hideTooltip());
    }

    showGemDiscoveryBanner(ev) {
      const layer = document.querySelector("#hud-toast-layer");
      if (!layer || !ev || !ev.rune) return;
      const rune = ev.rune;
      const tier = ev.tier || 1;
      const isSkill = Boolean(ev.isSkill || ev.kind === "skill");
      const slotMeta = isSkill
        ? { label: "Zaklęcie • Fioletowe Gniazdo", col: "#c084fc" }
        : rune.slot === "trigger"
          ? { label: "Rytm / Odnowienie • Złote Gniazdo", col: "#fbbf24" }
          : rune.slot === "delivery"
            ? { label: "Kształt • Błękitne Gniazdo", col: "#38bdf8" }
            : { label: "Efekt • Szmaragdowe Gniazdo", col: "#2dd4bf" };
      const titleText = isSkill
        ? (ev.isNew ? "NOWY KLEJNOT ZAKLĘCIA!" : "ZDOBYTO KLEJNOT ZAKLĘCIA!")
        : (ev.isNew ? "ODKRYTO NOWY KLEJNOT WSPARCIA!" : "ZDOBYTO KLEJNOT WSPARCIA!");
      const descText = isSkill
        ? `${rune.shortDesc || ""} (Bazowe odnowienie: ${(rune.baseCd || 3).toFixed(1)}s)`
        : (typeof rune.desc === "function" ? rune.desc(tier) : (rune.shortDesc || ""));

      layer.querySelectorAll(".gem-discovery-banner").forEach((el) => el.remove());

      const banner = document.createElement("div");
      banner.className = `gem-discovery-banner ${isSkill ? "is-skill" : ""} ${ev.isNew ? "is-new" : "is-upgrade"}`;
      banner.style.setProperty("--gem-col", rune.color || slotMeta.col);
      banner.innerHTML = `
        <div class="gem-banner-sheen" aria-hidden="true"></div>
        <div class="gem-banner-ico-wrap">
          <img src="${rune.icon}" alt="${rune.name}" />
          <span class="gem-banner-tier">T${tier}</span>
        </div>
        <div class="gem-banner-body">
          <div class="gem-banner-kicker">
            ${this.ico(isSkill ? "spells" : "rune", { size: 14, color: "#fef08a" })}
            <span>${titleText}</span>
            <span class="gem-banner-slot-tag" style="--sc:${slotMeta.col}">${slotMeta.label}</span>
          </div>
          <div class="gem-banner-name" style="color:${rune.color || slotMeta.col}">${rune.name} <span class="gem-tier-inline">[T${tier}]</span></div>
          <div class="gem-banner-desc">${descText}</div>
          <div class="gem-banner-hint">${this.ico("spells", { size: 13, color: "#fef08a" })} Otwórz <kbd>L</kbd> i wepnij w łańcuch zaklęć!</div>
        </div>
      `;
      layer.appendChild(banner);
      window.setTimeout(() => banner.remove(), 4850);
    }

    showLegendaryDropBanner(ev) {
      const layer = document.querySelector("#hud-toast-layer");
      if (!layer || !ev || !ev.item) return;
      const it = ev.item;
      const isUnique = Boolean(it.isUnique);
      const col = it.color || (isUnique ? "#f97316" : "#facc15");
      const kicker = isUnique ? "UNIKATOWY ŁUP BOSSA!" : "LEGENDARNY ŁUP!";
      const slotName = this._getSlotDisplayName(it);
      const traitsLine = [it.trait?.name, it.secondTrait?.name, it.uniquePassive?.name].filter(Boolean).join(" • ");

      layer.querySelectorAll(".legendary-drop-banner").forEach((el) => el.remove());

      const banner = document.createElement("div");
      banner.className = `legendary-drop-banner ${isUnique ? "is-unique" : ""}`;
      banner.style.setProperty("--leg-col", col);
      banner.innerHTML = `
        <div class="leg-banner-sheen" aria-hidden="true"></div>
        <div class="leg-banner-ico-wrap">
          <img src="${it.icon}" alt="${it.name}" />
        </div>
        <div class="leg-banner-body">
          <div class="leg-banner-kicker">
            ${this.ico(isUnique ? "fire" : "crown", { size: 15, color: "#fef08a" })}
            <span>${kicker}</span>
            <span class="leg-banner-slot">${slotName}</span>
          </div>
          <div class="leg-banner-name" style="color:${col}">${it.name}</div>
          ${traitsLine ? `<div class="leg-banner-traits">${this.ico("sparkle", { size: 13, color: "#fef08a" })} ${traitsLine}</div>` : ""}
          <div class="leg-banner-hint">Podejdź lub kliknij łup na arenie, aby podnieść!</div>
        </div>
      `;
      layer.appendChild(banner);
      window.setTimeout(() => banner.remove(), 5200);
    }

    showLevelUpBanner(ev) {
      const layer = document.querySelector("#hud-toast-layer");
      if (!layer || !ev) return;
      const lvl = ev.level || this.engine.level || 1;
      const isMax = Boolean(ev.isMaxLevel || lvl >= MAX_PLAYER_LEVEL);
      const subTxt = isMax ? "MAKSYMALNY POZIOM!" : "+1 Punkt Drzewka";
      layer.querySelectorAll(".levelup-hud-banner").forEach((el) => el.remove());

      const banner = document.createElement("div");
      banner.className = "levelup-hud-banner";
      banner.innerHTML = `
        <div class="levelup-banner-sheen" aria-hidden="true"></div>
        <span class="levelup-banner-ico">${this.ico("xp", { size: 17, color: "#fef08a" })}</span>
        <strong class="levelup-banner-title">POZIOM ${lvl}!</strong>
        <span class="levelup-banner-sep" aria-hidden="true">•</span>
        <span class="levelup-banner-sub">${subTxt}</span>
      `;
      layer.appendChild(banner);
      window.setTimeout(() => banner.remove(), 2650);
    }

    // Effective item stats helper (mirrors HordeEngine.getHeroStats scaling for accurate visual comparison!)
    getEffectiveStats(it) {
      return getEffectiveItemStats(it);
    }

    compareToEquipped(it, targetSlotOverride = null) {
      let slotToCompare = targetSlotOverride || it.slot;
      if (it.slot === "ring" && !targetSlotOverride) {
        const r1 = this.engine.equipment.ring;
        const r2 = this.engine.equipment.ring2;
        if (!r1) slotToCompare = "ring";
        else if (!r2) slotToCompare = "ring2";
        else slotToCompare = this.getEffectiveStats(r1).power <= this.getEffectiveStats(r2).power ? "ring" : "ring2";
      }
      const eq = this.engine.equipment[slotToCompare];
      const next = this.getEffectiveStats(it);
      const curr = this.getEffectiveStats(eq);
      const defs = [
        { key: "atk", label: "Ataku", suffix: "" },
        { key: "spell", label: "Magii", suffix: "" },
        { key: "hp", label: "Życia", suffix: "" },
        { key: "armor", label: "Pancerza", suffix: "" },
        { key: "crit", label: "Krytyka", suffix: "%" },
        { key: "leech", label: "Kradzieży", suffix: "%" },
        { key: "movePct", label: "Biegu", suffix: "%" },
        { key: "cdrPct", label: "Szybsze Czary", suffix: "%" },
        { key: "manaFlat", label: "Maks. Many", suffix: "" },
        { key: "manaRegen", label: "Regen. Many", suffix: "/s" },
        { key: "manaLeechPct", label: "Kradzieży Many", suffix: "%" },
        { key: "manaOnKill", label: "Many za Zabicie", suffix: "" }
      ];
      const diffs = [];
      for (const d of defs) {
        const delta = Number(((next[d.key] || 0) - (curr[d.key] || 0)).toFixed(2));
        if (Math.abs(delta) > 0.001) diffs.push({ key: d.key, label: d.label, delta, suffix: d.suffix });
      }
      // v0.5.0 Build Synergy check (matches hero's weapon class strengths!)
      const wClass = this.engine.getHeroStats().weaponClass || "sword";
      const hasSynergy = Boolean(
        (wClass === "staff" && (next.spell > 0 || next.cdrPct > 0)) ||
        (wClass === "bow" && (next.crit > 0 || next.movePct > 0 || it.weaponClass === "bow")) ||
        (wClass === "daggers" && (next.crit > 0 || next.leech > 0 || it.weaponClass === "daggers")) ||
        (wClass === "warhammer" && (next.hp > 0 || next.atk > 0 || it.weaponClass === "warhammer")) ||
        (wClass === "sword" && (next.armor > 0 || next.atk > 0 || it.weaponClass === "sword")) ||
        it.isUnique
      );
      return {
        isEmptySlot: !eq,
        isUpgrade: !eq || next.power > curr.power + 0.5,
        offDelta: next.offense - curr.offense,
        defDelta: next.defense - curr.defense,
        tempoDelta: next.tempo - curr.tempo,
        hasSynergy,
        diffs
      };
    }

    bindEvents() {
      // WASD + Arrow keys + Quick choice hotkeys
      window.addEventListener("keydown", (e) => {
        if (["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;

        // Menu Główne, Cutscenka i Górny Dialog Fabularny przejmują sterowanie i freezują grę!
        if (HordeStoryUI && HordeStoryUI.handleKeyDown(this, e)) return;

        // Starter weapon hotkeys 1-5 while choosing initial weapon (+ ESC back to Main Menu)
        if (!this.engine.hasChosenStarter) {
          if (e.code === "Escape" && HordeStoryUI) {
            e.preventDefault();
            this.hideOverlay();
            this.openMainMenu({ allowResume: false });
            return;
          }
          if (["Digit1", "Digit2", "Digit3", "Digit4", "Digit5"].includes(e.code)) {
            const starterOrder = ["sword", "bow", "daggers", "warhammer", "staff"];
            const cls = starterOrder[Number(e.code.slice(-1)) - 1];
            if (cls) {
              if (typeof window !== "undefined") window.AudioEngine?.unlock?.();
              this.engine.selectStarterWeapon(cls);
            }
          }
          return;
        }

        if (!this.openModal) {
          this.engine.keys[e.code] = true;
        }

        if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab"].includes(e.code)) {
          e.preventDefault();
        }
        if (e.code === "Tab" && !this.openModal) {
          this.engine.toggleTacticalMap();
        } else if (e.code === "Space" && !this.openModal) {
          if (this.engine.state === "portal_pause") {
            this.engine.reenterThroughPortal();
          } else {
            const ok = this.engine.triggerGuard();
            this.pulseEl(document.querySelector("#btn-guard"), ok ? "just-used" : "btn-denied", 340);
          }
        } else if (((e.code === "KeyF" && this.engine.state !== "hideout") || e.code === "KeyH") && !this.openModal) {
          const ok = this.engine.useLifeFlask();
          this.pulseEl(document.querySelector("#btn-life"), ok ? "just-used" : "btn-denied", 340);
          this.pulseEl(document.querySelector("#vital-hp-wrap"), ok ? "just-used" : "btn-denied", 340);
        } else if (e.code === "KeyQ" && !this.openModal) {
          const ok = this.engine.useSpeedFlask();
          this.pulseEl(document.querySelector("#btn-speed"), ok ? "just-used" : "btn-denied", 340);
        } else if (e.code === "KeyE") {
          if (this.engine.state === "hideout" && !this.openModal && this.engine.hideout?.nearStation) {
            e.preventDefault();
            this.engine.interactHideoutStation();
          } else if (this.engine.state === "running" && !this.openModal && this.engine.isNearExitPortal(130)) {
            e.preventDefault();
            this.engine.triggerExitPortalPrompt();
          } else {
            this.toggleModal("gear");
          }
        } else if (e.code === "KeyL") {
          this.toggleModal("spells");
        } else if (e.code === "KeyT") {
          this.toggleModal("talents");
        } else if (e.code === "KeyM") {
          this.toggleModal("maps");
        } else if (e.code === "KeyP") {
          this.togglePause();
        } else if (e.code === "Escape") {
          this.hideTooltip();
          if (this._exitPortalConfirmOpen) {
            this._exitPortalConfirmOpen = false;
            this.hideOverlay();
            this.engine.cancelExitPortal();
          } else if (this._openPickerKey) {
            this._openPickerKey = null;
            this.renderActiveModal();
          } else if (this._selectedGem) {
            this._selectedGem = null;
            this.renderActiveModal();
          } else if (this.openModal) {
            this.closeModals();
          } else if (this.engine.state === "hideout" && HordeStoryUI) {
            this.openMainMenu({ allowResume: true });
          } else if (this.engine.state === "running" || this.engine.state === "paused") {
            this.togglePause();
          }
        } else if (e.code === "KeyR" && this.openModal === "vendor") {
          e.preventDefault();
          const res = this.engine.refreshVendorStock(true);
          if (res.ok) {
            this.showToast(`Odświeżono towar Zdzisława (-${res.cost} Złota)!`, "dice", "#facc15");
          } else {
            this.showToast(res.msg || "Za mało Złota na odświeżenie!", "warning", "#fb7185");
          }
          this.renderActiveModal();
        } else if (e.code === "KeyR" && !this.openModal) {
          const ok = this.engine.useManaFlask();
          this.pulseEl(document.querySelector("#vital-mp-wrap"), ok ? "just-used" : "btn-denied", 340);
          this.updateHud();
        } else if (e.code === "KeyC" && !this.openModal) {
          const mode = this.engine.toggleAimMode();
          this.showToast(
            mode === "cursor"
              ? "Tryb celowania: KURSOR [C] (magnes 48px)"
              : "Tryb celowania: AUTO [C]",
            "target",
            mode === "cursor" ? "#38bdf8" : "#facc15"
          );
          this.updateHud();
        } else if (e.code === "KeyV" && this.engine.state === "hideout") {
          this.toggleModal("vendor");
        } else if (e.code === "KeyB" && this.engine.state === "hideout") {
          this.toggleModal("contracts");
        } else if (e.code === "KeyF" && this.engine.state === "hideout") {
          this.toggleModal("ignis");
        } else if (["Digit1", "Digit2", "Digit3"].includes(e.code)) {
          const idx = Number(e.code.slice(-1)) - 1;
          if (this.engine.state === "levelup" && this.engine.pendingLevelUp?.cards[idx]) {
            this.engine.chooseLevelUp(this.engine.pendingLevelUp.cards[idx].id);
          } else if (this.engine.state === "altar" && this.engine.activeAltar?.choices[idx]) {
            this.engine.chooseAltar(this.engine.activeAltar.choices[idx].id);
          } else if (this.engine.activeMapEvent?.id === "blood_ritual" && this.engine.activeMapEvent.decisionPending) {
            if (idx === 0) this.engine.chooseBloodRitualDecision(false);
            else if (idx === 1) this.engine.chooseBloodRitualDecision(true);
          }
        }
      });

      window.addEventListener("keyup", (e) => {
        this.engine.keys[e.code] = false;
      });
      window.addEventListener("blur", () => {
        this.engine.keys = {};
        if (this.engine.aimState) this.engine.aimState.overUi = true;
        if (this.canvas) this.canvas.style.cursor = "";
        this.hideTooltip();
      });

      // Live Cursor Aim [C] pointer tracking (tracks canvas coords & hides native cursor over combat floor)
      window.addEventListener("pointermove", (e) => {
        if (!HordeAim || !this.canvas) return;
        const targetEl = e.target;
        const overUi = Boolean(
          this.openModal
          || (HordeStoryUI && HordeStoryUI.isBlockingInput())
          || !this.engine.hasChosenStarter
          || (targetEl && typeof targetEl.closest === "function" && targetEl.closest(".hud-top, .hud-bottom, .hideout-dock, .modal-card, .center-card, #audio-mixer-popover, #cursor-config-popover, #main-menu-overlay, #cutscene-overlay, #story-dialog-overlay"))
        );
        HordeAim.updatePointerFromClient(this.engine, this.canvas, e.clientX, e.clientY, overUi);
        const hideNative = Boolean(this.engine.isCursorAimActive() && !overUi);
        this.canvas.style.cursor = hideNative ? "none" : "";
        this.canvas.classList.toggle("is-cursor-aim-canvas", hideNative);
      });
      document.addEventListener("pointerleave", () => {
        if (this.engine.aimState) this.engine.aimState.overUi = true;
        if (this.canvas) {
          this.canvas.style.cursor = "";
          this.canvas.classList.remove("is-cursor-aim-canvas");
        }
      });

      this.canvas.addEventListener("click", (e) => {
        if (!this.engine.hasChosenStarter) return;
        if (this.openModal || (HordeStoryUI && HordeStoryUI.isBlockingInput())) return;
        if (typeof window !== "undefined") window.AudioEngine?.unlock?.();
        this.toggleAudioMixer(false);
        this.toggleCursorPopover(false);
        const rect = this.canvas.getBoundingClientRect();
        const sx = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
        const sy = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
        if (this.engine.state === "hideout") {
          this.engine.handleHideoutClick(sx, sy);
          return;
        }
        const wx = (sx / CAMERA_ZOOM) + (this.renderer ? this.renderer.camX : 0);
        const wy = (sy / CAMERA_ZOOM) + (this.renderer ? this.renderer.camY : 0);
        this.engine.handleArenaClick(wx, wy);
      });

      document.addEventListener("click", (e) => {
        const pop = document.querySelector("#audio-mixer-popover");
        if (pop && !pop.classList.contains("hidden") && !pop.contains(e.target) && !e.target.closest("#btn-mute")) {
          this.toggleAudioMixer(false);
        }
        const cpop = document.querySelector("#cursor-config-popover");
        if (cpop && !cpop.classList.contains("hidden") && !cpop.contains(e.target) && !e.target.closest("#btn-aim-mode")) {
          this.toggleCursorPopover(false);
        }
      });

      document.querySelector("#btn-guard")?.addEventListener("click", () => {
        if (HordeStoryUI && HordeStoryUI.isBlockingInput()) return;
        const ok = this.engine.triggerGuard();
        this.pulseEl(document.querySelector("#btn-guard"), ok ? "just-used" : "btn-denied", 340);
      });
      document.querySelector("#btn-life")?.addEventListener("click", () => {
        if (HordeStoryUI && HordeStoryUI.isBlockingInput()) return;
        const ok = this.engine.useLifeFlask();
        this.pulseEl(document.querySelector("#btn-life"), ok ? "just-used" : "btn-denied", 340);
        this.pulseEl(document.querySelector("#vital-hp-wrap"), ok ? "just-used" : "btn-denied", 340);
      });
      document.querySelector("#vital-hp-wrap")?.addEventListener("click", () => {
        if (HordeStoryUI && HordeStoryUI.isBlockingInput()) return;
        const ok = this.engine.useLifeFlask();
        this.pulseEl(document.querySelector("#btn-life"), ok ? "just-used" : "btn-denied", 340);
        this.pulseEl(document.querySelector("#vital-hp-wrap"), ok ? "just-used" : "btn-denied", 340);
        this.updateHud();
      });
      document.querySelector("#vital-hp-wrap")?.addEventListener("keydown", (e) => {
        if (HordeStoryUI && HordeStoryUI.isBlockingInput()) return;
        if (e.code === "Enter" || e.code === "Space") {
          e.preventDefault();
          const ok = this.engine.useLifeFlask();
          this.pulseEl(document.querySelector("#btn-life"), ok ? "just-used" : "btn-denied", 340);
          this.pulseEl(document.querySelector("#vital-hp-wrap"), ok ? "just-used" : "btn-denied", 340);
          this.updateHud();
        }
      });
      document.querySelector("#btn-speed")?.addEventListener("click", () => {
        if (HordeStoryUI && HordeStoryUI.isBlockingInput()) return;
        const ok = this.engine.useSpeedFlask();
        this.pulseEl(document.querySelector("#btn-speed"), ok ? "just-used" : "btn-denied", 340);
      });
      document.querySelector("#vital-mp-wrap")?.addEventListener("click", () => {
        if (HordeStoryUI && HordeStoryUI.isBlockingInput()) return;
        const ok = this.engine.useManaFlask();
        this.pulseEl(document.querySelector("#vital-mp-wrap"), ok ? "just-used" : "btn-denied", 340);
        this.updateHud();
      });
      document.querySelector("#vital-mp-wrap")?.addEventListener("keydown", (e) => {
        if (HordeStoryUI && HordeStoryUI.isBlockingInput()) return;
        if (e.code === "Enter" || e.code === "Space") {
          e.preventDefault();
          const ok = this.engine.useManaFlask();
          this.pulseEl(document.querySelector("#vital-mp-wrap"), ok ? "just-used" : "btn-denied", 340);
          this.updateHud();
        }
      });
      document.querySelector("#btn-aim-mode")?.addEventListener("click", () => {
        if (HordeStoryUI && HordeStoryUI.isBlockingInput()) return;
        const mode = this.engine.toggleAimMode();
        this.showToast(
          mode === "cursor"
            ? "Tryb celowania: KURSOR High-Vis [C] (PPM na [C] = kolor/rozmiar)"
            : "Tryb celowania: AUTO [C]",
          "target",
          mode === "cursor" ? "#bef264" : "#facc15"
        );
        this.updateHud();
      });
      document.querySelector("#btn-aim-mode")?.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.toggleCursorPopover();
      });
      document.querySelector("#btn-gear")?.addEventListener("click", () => this.toggleModal("gear"));
      document.querySelector("#btn-spells")?.addEventListener("click", () => this.toggleModal("spells"));
      document.querySelector("#btn-talents")?.addEventListener("click", () => this.toggleModal("talents"));
      document.querySelector("#hud-level")?.addEventListener("click", () => this.toggleModal("talents"));
      document.querySelector("#hud-level")?.addEventListener("keydown", (e) => {
        if (e.code === "Enter" || e.code === "Space") { e.preventDefault(); this.toggleModal("talents"); }
      });
      document.querySelector("#btn-maps")?.addEventListener("click", () => this.toggleModal("maps"));
      document.querySelector("#btn-pause")?.addEventListener("click", () => this.togglePause());
      document.querySelector("#btn-gamespeed")?.addEventListener("click", () => {
        if (HordeStoryUI && HordeStoryUI.isBlockingInput()) return;
        this.engine.speed = this.engine.speed === 1 ? 1.5 : 1;
        this.updateHud();
      });
      document.querySelector("#btn-mute")?.addEventListener("click", (e) => {
        if (HordeStoryUI && HordeStoryUI.isBlockingInput()) return;
        e.stopPropagation();
        this.toggleAudioMixer();
      });
      document.querySelector("#btn-main-menu")?.addEventListener("click", () => {
        if (HordeStoryUI && (HordeStoryUI.state.activeCutscene || HordeStoryUI.state.activeDialog)) return;
        this.openMainMenu({ allowResume: true });
      });
      document.querySelector("#btn-mute")?.addEventListener("contextmenu", (e) => {
        if (HordeStoryUI && HordeStoryUI.isBlockingInput()) return;
        e.preventDefault();
        this.engine.muted = !this.engine.muted;
        if (typeof window !== "undefined" && window.AudioEngine) {
          window.AudioEngine.setMuted?.(this.engine.muted);
          window.AudioEngine.setMusicMuted?.(this.engine.muted);
        }
        this.syncMuteButton();
      });
      // Event delegation: clicking ANY of the 4 bottom HUD spell slots opens Spells & Gems modal [L]
      document.querySelector("#hud-spell-slots")?.addEventListener("click", (e) => {
        if (HordeStoryUI && HordeStoryUI.isBlockingInput()) return;
        if (e.target.closest(".hud-spell")) {
          this.toggleModal("spells");
        }
      });
      // v0.5.0 Hideout Quick-Action Dock delegation
      document.querySelector("#hideout-dock")?.addEventListener("click", (e) => {
        if (HordeStoryUI && HordeStoryUI.isBlockingInput()) return;
        const modalBtn = e.target.closest("[data-hd-modal]");
        if (modalBtn) {
          const target = modalBtn.dataset.hdModal;
          if (target === "ignis") {
            const t = this.engine.getIgnisTeaser();
            this.showToast(t.line, "fire", "#fb923c");
          }
          this.toggleModal(target);
          return;
        }
        const dummyBtn = e.target.closest("[data-dummy-mode]");
        if (dummyBtn) {
          this.engine.setDummyMode(dummyBtn.dataset.dummyMode);
          this.updateHud();
          return;
        }
        if (e.target.closest("[data-dummy-reset]")) {
          this.engine.resetDummyDps();
          this.updateHud();
        }
      });
      document.querySelector("#modal-backdrop")?.addEventListener("click", (e) => {
        if (e.target.id === "modal-backdrop" || e.target.closest("[data-close]")) {
          this.closeModals();
        } else if (this._openPickerKey && !e.target.closest(".gothic-picker")) {
          this._openPickerKey = null;
          this.renderActiveModal();
        }
      });

      // Engine Events & Exit Portal Prompt Callback
      this.engine.onExitPortalPrompt = (summary) => this.showExitPortalConfirm(summary);
      this.engine.on("arena_cleanup_started", ({ remaining }) => {
        this.showToast(`⚔️ Boss pokonany! Wybij pozostałych wrogów (${remaining}), aby otworzyć Portal Wyjścia!`, "sword", "#fef08a");
        this.updateHud();
      });
      this.engine.on("exit_portal_opened", () => {
        this.showToast("✦ Portal Wyjścia otwarty u góry areny! Zbierz łupy i wejdź w Portal.", "portal", "#67e8f9");
        this.updateHud();
      });
      this.engine.on("level_up", (ev) => this.showLevelUpBanner(ev));
      this.engine.on("levelup_opened", (info) => this.showLevelUp(info));
      this.engine.on("levelup_closed", () => {
        this.hideOverlay();
        this._syncNotifications();
        this.updateHud();
      });
      this.engine.on("altar_opened", (altar) => this.showAltar(altar));
      this.engine.on("altar_closed", () => this.hideOverlay());
      this.engine.on("portal_lost", (info) => this.showPortalPause(info));
      this.engine.on("portal_reentered", () => this.hideOverlay());
      this.engine.on("map_complete", (info) => this.showMapComplete(info));
      this.engine.on("map_failed", (info) => this.showMapFailed(info));
      this.engine.on("map_started", (ev) => {
        this._manualPause = false;
        if (this.renderer) this.renderer.snapCamera();
        if (this.engine.hasChosenStarter) this.hideOverlay();
        this.updateHud();
        if (HordeStoryUI && ev) {
          const bId = this.engine.getBiome?.()?.id;
          if (ev.tier === 1 && !this.engine.currentBiomeOverrideId) {
            HordeStoryUI.triggerStoryDialogOnce(this, "throne_of_bones_entry");
          } else if (bId === "golden_chancery_of_time") {
            HordeStoryUI.triggerStoryDialogOnce(this, "act2_chancery_entry");
          }
        }
      });
      this.engine.on("boss_spawned", (ev) => {
        if (HordeStoryUI && ev) {
          const bId = this.engine.getBiome?.()?.id;
          if (ev.tier === 1 && !this.engine.currentBiomeOverrideId) {
            HordeStoryUI.triggerStoryDialogOnce(this, "throne_of_bones_boss");
          } else if (bId === "amber_plague_mire") {
            HordeStoryUI.triggerStoryDialogOnce(this, "act2_mire_boss");
          } else if (bId === "eternal_frost_bastion") {
            HordeStoryUI.triggerStoryDialogOnce(this, "act2_frost_boss");
          } else if (bId === "golden_chancery_of_time") {
            HordeStoryUI.triggerStoryDialogOnce(this, "act2_chancery_boss");
          }
        }
      });
      this.engine.on("starter_selected", () => {
        this._manualPause = false;
        this.hideOverlay();
        this._syncNotifications();
        this.updateHud();
        if (HordeStoryUI && this.engine.state === "hideout") {
          HordeStoryUI.triggerStoryDialogOnce(this, "hideout_arrival");
        }
      });
      this.engine.on("reset_run", () => {
        this._manualPause = false;
        this._confirmNewAdventure = false;
        this._confirmRackClass = null;
        this.closeModals();
        this.engine.state = "paused";
        this.showStarterWeaponOverlay();
        this.updateHud();
      });
      this.engine.on("gem_discovered", (ev) => this.showGemDiscoveryBanner(ev));
      this.engine.on("legendary_dropped", (ev) => this.showLegendaryDropBanner(ev));
      this.engine.on("hideout_entered", () => {
        this._manualPause = false;
        this.hideOverlay();
        this.updateHud();
        if (HordeStoryUI && this.engine.hasChosenStarter && !HordeStoryUI.isBlockingInput()) {
          const trophies = this.engine.bossTrophies || {};
          const cleared = this.engine.clearedTiers || {};
          if (trophies.ArchWatchmakerKronos > 0) {
            HordeStoryUI.triggerStoryDialogOnce(this, "act2_epilogue_after_kronos");
          } else if (trophies.MarzannaNorth > 0) {
            HordeStoryUI.triggerStoryDialogOnce(this, "act2_after_marzanna");
          } else if (trophies.PrinceBoruta > 0) {
            HordeStoryUI.triggerStoryDialogOnce(this, "act2_after_boruta");
          } else if (trophies.ufo_lichwaly > 0 || cleared[5]) {
            HordeStoryUI.triggerStoryDialogOnce(this, "act2_intro_after_ufo");
          } else if (cleared[1]) {
            HordeStoryUI.triggerStoryDialogOnce(this, "throne_of_bones_cleared");
          }
        }
      });
      this.engine.on("hideout_station_interact", ({ stationId }) => {
        if (stationId === "map_device") this.toggleModal("maps");
        else if (stationId === "stash") this.toggleModal("stash");
        else if (stationId === "ignis_forge") {
          this._ignisQuote = this.engine.getIgnisTeaser().line;
          this.toggleModal("ignis");
        } else if (stationId === "vendor") this.toggleModal("vendor");
        else if (stationId === "contract_board") this.toggleModal("contracts");
        else if (stationId === "weapon_rack") this.toggleModal("weapons");
      });
      this.engine.on("portal_opened", ({ tier, biome }) => {
        this.showToast(`Portal otwarty: T${tier} ${biome.name}! Wejdź w krąg!`, "portal", biome.boss?.color || "#38bdf8");
      });
      this.engine.on("toast", (ev) => {
        if (ev && ev.text) this.showToast(ev.text, ev.icon || "sparkle", ev.color || "#4ade80");
      });
      this.engine.on("contract_completed", ({ def }) => {
        this.showToast(`Kontrakt ukończony: ${def.name}! Odbierz w Kryjówce!`, "trophy", "#a3e635");
      });
      this.engine.on("forge_recipe_unlocked", ({ tier, recipes }) => {
        const names = (recipes || []).map((r) => r.name).join(" • ");
        if (names) {
          this.showToast(`Kuźnia Ignisa (Mapa ${tier}): Odblokowano ${names}!`, "anvil", "#fb923c");
        }
      });
      this.engine.on("state_changed", () => {
        this._syncNotifications();
        this.updateHud();
        if (this.openModal && !this._suppressStateModalRender) this.renderActiveModal();
      });
    }

    _syncNotifications() {
      const eng = this.engine;
      if (this.openModal === "gear") {
        this._seenBackpackIds = new Set(eng.backpack.map((it) => it.id));
        this._newGearCount = 0;
      } else {
        let unseen = 0;
        for (const it of eng.backpack) {
          if (!this._seenBackpackIds.has(it.id)) unseen++;
        }
        this._newGearCount = unseen;
      }

      const runeSnap = this._snapshotRunes();
      const unlockedCnt = eng.spellSlots.filter((s) => s.unlocked).length;
      if (this.openModal === "spells") {
        this._seenRuneSnap = runeSnap;
        this._seenSpellUnlockCount = unlockedCnt;
        this._newSpellNotif = false;
      } else if (runeSnap !== this._seenRuneSnap || unlockedCnt !== this._seenSpellUnlockCount) {
        this._newSpellNotif = true;
      }
    }

    togglePause() {
      if (!this.engine.hasChosenStarter) return;
      if (HordeStoryUI && HordeStoryUI.isBlockingInput()) return;
      if (this.openModal) {
        this.closeModals();
        return;
      }
      if (this.engine.state === "running") {
        this.engine.state = "paused";
        this._manualPause = true;
        this.showPauseOverlay();
      } else if (this.engine.state === "paused") {
        this.engine.state = "running";
        this._manualPause = false;
        this.hideOverlay();
      }
      this.updateHud();
    }

    showPauseOverlay() {
      const ov = document.querySelector("#center-overlay");
      if (!ov) return;
      const biome = this.engine.getBiome();
      ov.classList.remove("hidden");
      ov.innerHTML = `
        <div class="overlay-card pause-overlay-card">
          <div class="overlay-kicker">${this.ico("pause", { size: 15, color: "#fef08a" })} Gra Wstrzymana • ${biome.name} (Mapa T${this.engine.tier})</div>
          <h2>PAUZA</h2>
          <p class="pause-sub">Odpocznij, przejrzyj ekwipunek lub dostosuj łańcuchy zaklęć.</p>
          <div class="pause-actions">
            <button type="button" class="btn-primary pause-resume-btn" id="ov-pause-resume">${this.ico("play", { size: 15, color: "#0b0812" })} Wznów Walkę [P / ESC]</button>
            <div class="pause-quick-row">
              <button type="button" class="btn-secondary" id="ov-pause-gear">${this.ico("bag", { size: 14, color: "#fef08a" })} Ekwipunek [E]</button>
              <button type="button" class="btn-secondary" id="ov-pause-spells">${this.ico("spellbook", { size: 14, color: "#c084fc" })} Zaklęcia [L]</button>
              <button type="button" class="btn-secondary" id="ov-pause-maps">${this.ico("map", { size: 14, color: "#38bdf8" })} Mapy [M]</button>
            </div>
            <button type="button" class="btn-gold" id="ov-pause-hideout">${this.ico("portal", { size: 15, color: "#fef08a" })} Wróć do Kryjówki</button>
            <button type="button" class="btn-secondary" id="ov-pause-menu">☰ Menu Główne / Sloty Zapisu</button>
          </div>
        </div>
      `;
      ov.querySelector("#ov-pause-resume")?.addEventListener("click", () => this.togglePause());
      ov.querySelector("#ov-pause-gear")?.addEventListener("click", () => this.toggleModal("gear"));
      ov.querySelector("#ov-pause-spells")?.addEventListener("click", () => this.toggleModal("spells"));
      ov.querySelector("#ov-pause-maps")?.addEventListener("click", () => this.toggleModal("maps"));
      ov.querySelector("#ov-pause-hideout")?.addEventListener("click", () => {
        this._manualPause = false;
        this.hideOverlay();
        this.engine.enterHideout(false);
      });
      ov.querySelector("#ov-pause-menu")?.addEventListener("click", () => {
        this._manualPause = false;
        this.hideOverlay();
        this.openMainMenu({ allowResume: true });
      });
    }

    toggleModal(name) {
      if (!this.engine.hasChosenStarter) return;
      if (HordeStoryUI && HordeStoryUI.isBlockingInput()) return;
      if (this.openModal === name) { this.closeModals(); return; }
      if (this.openModal === "talents" && HordeSkillTreeUI) HordeSkillTreeUI.unmount();
      this.hideTooltip();
      if (this._manualPause) {
        this._manualPause = false;
        this.hideOverlay();
        this._resumeAfterModal = true;
      } else if (this.engine.state === "running") {
        this._resumeAfterModal = true;
        this.engine.state = "paused";
      }
      this.openModal = name;
      this._openPickerKey = null;
      this._confirmReset = false;
      this._confirmNewAdventure = false;
      this._confirmRackClass = null;
      this._gearFeedback = null;
      this._selectedGem = null;
      this._draggingGem = null;
      this._draggingItem = null;
      this._syncNotifications();
      document.querySelector("#modal-content")?.classList.toggle("is-skill-tree", name === "talents");
      this.renderActiveModal();
      document.querySelector("#modal-backdrop")?.classList.remove("hidden");
      this.updateHud();
    }

    closeModals() {
      if (HordeSkillTreeUI) HordeSkillTreeUI.unmount();
      if (HordeStoryUI && typeof HordeStoryUI.resetMapTutorialSession === "function") {
        HordeStoryUI.resetMapTutorialSession();
      }
      this.hideTooltip();
      this.openModal = null;
      this._openPickerKey = null;
      this._confirmReset = false;
      this._confirmNewAdventure = false;
      this._confirmRackClass = null;
      this._lastForgedSlot = null;
      this._selectedGem = null;
      this._draggingGem = null;
      this._draggingItem = null;
      this._justSocketed = null;
      this._justEquippedSlot = null;
      document.querySelector("#modal-content")?.classList.remove("is-skill-tree");
      document.querySelector("#modal-backdrop")?.classList.add("hidden");
      if (this._resumeAfterModal && this.engine.state === "paused") {
        this.engine.state = "running";
      }
      this._resumeAfterModal = false;
      this.updateHud();
    }

    hideOverlay() {
      this._exitPortalConfirmOpen = false;
      const ov = document.querySelector("#center-overlay");
      if (ov) { ov.classList.add("hidden"); ov.innerHTML = ""; }
    }

    showExitPortalConfirm(summaryArg = null) {
      const ov = document.querySelector("#center-overlay");
      if (!ov) return;
      const summary = summaryArg || this.engine.getUncollectedValuableLootSummary();
      const hasValuable = summary.rarePlusGear > 0 || summary.gems > 0 || summary.forgeCurrency > 0;
      const parts = [];
      if (summary.rarePlusGear > 0) parts.push(`${summary.rarePlusGear} cennych przedmiotów`);
      if (summary.gems > 0) parts.push(`${summary.gems} klejnotów`);
      if (summary.forgeCurrency > 0) parts.push(`${summary.forgeCurrency} walut Kuźni`);
      const lootBannerHtml = hasValuable
        ? `<div class="portal-loot-banner is-warn">${this.ico("warning", { size: 16, color: "#fbbf24" })}<span>⚠️ Na ziemi wciąż leży: <strong>${parts.join(" • ")}</strong>!</span></div>`
        : `<div class="portal-loot-banner is-clear">${this.ico("check", { size: 16, color: "#4ade80" })}<span>✓ Cały cenny łup został zebrany!</span></div>`;

      this._exitPortalConfirmOpen = true;
      ov.classList.remove("hidden");
      ov.innerHTML = `
        <div class="overlay-card narrow exit-portal-card">
          <div class="overlay-kicker">${this.ico("portal", { size: 15, color: "#67e8f9" })} Arena Oczyszczona • Mapa Poziom ${this.engine.tier}</div>
          <h2>✦ Portal Powrotu do Kryjówki</h2>
          ${lootBannerHtml}
          <p class="overlay-text">Po przejściu przez Portal Mapa zostanie zakończona i wrócisz do podsumowania wyprawy. Niewykorzystane łupy pozostaną na arenie.</p>
          <div class="overlay-actions exit-portal-actions">
            <button type="button" class="btn-primary" id="ov-exit-confirm">${this.ico("portal", { size: 16, color: "#fff" })} ✦ Wróć do Kryjówki (Podsumowanie Mapy)</button>
            <button type="button" class="btn-secondary" id="ov-exit-stay">${this.ico("sword", { size: 16, color: "#fef08a" })} ⚔️ Zostań na Arenie (Zbierz łupy)</button>
          </div>
        </div>
      `;
      ov.querySelector("#ov-exit-confirm")?.addEventListener("click", () => {
        this._exitPortalConfirmOpen = false;
        this.engine.confirmExitPortal();
      });
      ov.querySelector("#ov-exit-stay")?.addEventListener("click", () => {
        this.hideOverlay();
        this.engine.cancelExitPortal();
      });
    }

    showStarterWeaponOverlay() {
      const ov = document.querySelector("#center-overlay");
      if (!ov) return;
      const starters = [
        {
          id: "sword",
          name: "Miecz i Tarcza",
          archetype: "Bastion",
          icon: "img/icons/v2/swords/sword_1.png",
          color: "#fb923c",
          pills: ["Parada co 6.5s", "Bariera 12% HP", "Tarcza"]
        },
        {
          id: "bow",
          name: "Łuk",
          archetype: "Biegacz Wiatru",
          icon: "img/icons/v2/bows/bow_1.png",
          color: "#a3e635",
          pills: ["+10% Biegu", "Co 4. strzał: 5 strzał", "Kołczan"]
        },
        {
          id: "daggers",
          name: "Podwójne Sztylety",
          archetype: "Krok Cienia (2R)",
          icon: "img/icons/v2/daggers/dagger_1.png",
          color: "#f43f5e",
          pills: ["+18% ATK (2R)", "Odrzut: +35% Biegu & Kryt", "Krwawienie"]
        },
        {
          id: "warhammer",
          name: "Młot Dwuręczny",
          archetype: "Kolos (2R)",
          icon: "img/icons/v2/warhammers/hammer_1.png",
          color: "#f59e0b",
          pills: ["+18% ATK (2R)", "+20% Życia", "Bieg 220px → Wstrząs 175%"]
        },
        {
          id: "staff",
          name: "Kostur Żywiołów",
          archetype: "Echo Mocy",
          icon: "img/icons/v2/staves/staff_1.png",
          color: "#a78bfa",
          pills: ["+30% Mocy Zaklęć", "25% Podwójny Czar", "Fokus / Tarcza"]
        }
      ];

      ov.classList.remove("hidden");
      ov.innerHTML = `
        <div class="overlay-card starter-overlay-card">
          <div class="overlay-kicker">${this.ico("sword", { size: 15, color: "#fef08a" })} Nowa Przygoda • Horda Podziemi ${GAME_VERSION}</div>
          <h2>Wybierz Broń Startową</h2>
          <div class="starter-weapon-grid">
            ${starters.map((w, idx) => {
              const wc = getWeaponClassDef(w.id);
              const pDesc = wc?.classPassive?.desc || "";
              return `
                <button type="button" class="starter-card" data-starter-cls="${w.id}" style="--wcol:${w.color};--card-idx:${idx}">
                  <span class="starter-key-badge">[${idx + 1}]</span>
                  <div class="starter-ico-stage">
                    <div class="starter-ico-glow"></div>
                    <img src="${w.icon}" alt="${w.name}" />
                  </div>
                  <strong class="starter-name">${w.name}</strong>
                  <span class="starter-archetype" style="color:${w.color}">${w.archetype}</span>
                  <div class="starter-pills">
                    ${w.pills.map((p) => `<span class="starter-pill">${p}</span>`).join("")}
                  </div>
                  ${pDesc ? `<p class="starter-passive-desc">${pDesc}</p>` : ""}
                  <span class="starter-cta">Wybierz ${this.ico("arrow_right", { size: 13, color: w.color })}</span>
                </button>
              `;
            }).join("")}
          </div>
          <p class="starter-foot-hint">Klejnoty Zaklęć i sprzęt zdobędziesz już z pierwszych wrogów na arenie!</p>
          ${HordeStoryUI ? `
            <div style="margin-top:10px;display:flex;justify-content:center;">
              <button type="button" class="btn-secondary btn-sm" id="starter-back-menu">← Menu Główne (Sloty Zapisu) [ESC]</button>
            </div>
          ` : ""}
        </div>
      `;

      ov.querySelectorAll("[data-starter-cls]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const cls = btn.dataset.starterCls;
          if (typeof window !== "undefined") window.AudioEngine?.unlock?.();
          this.engine.selectStarterWeapon(cls);
        });
      });
      ov.querySelector("#starter-back-menu")?.addEventListener("click", () => {
        this.hideOverlay();
        this.openMainMenu({ allowResume: false });
      });
    }

    showLevelUp(info) {
      const ov = document.querySelector("#center-overlay");
      if (!ov) return;
      const rerollCost = info.rerollCost || 20;
      const canReroll = this.engine.gold >= rerollCost;
      ov.classList.remove("hidden");
      ov.innerHTML = `
        <div class="overlay-card">
          <div class="overlay-kicker">${this.ico("xp", { size: 15, color: "#fef08a" })} Awans na Poziom ${info.level} • Złoto: ${this.engine.gold}</div>
          <h2>Wybierz Kartę Rozwoju</h2>
          <div class="choice-grid">
            ${info.cards.map((c, idx) => `
              <button type="button" class="choice-card ${c.isBreakthrough ? "is-breakthrough" : ""} ${c.isPact ? "is-pact" : ""}" data-lvl-card="${c.id}" style="--accent:${c.color};--card-idx:${idx}">
                <div class="choice-top">
                  <div class="choice-ico-box">${c.icon ? `<img src="${c.icon}" alt="" />` : this.ico(c.svgIcon || "sparkle", { size: 22, color: c.color })}</div>
                  <span>${c.badge}</span>
                </div>
                <strong>${c.title}</strong>
                <p>${c.desc}</p>
                ${c.riskDesc ? `<div class="risk-line">${this.ico("warning", { size: 14, color: "#fca5a5" })}<span>${c.riskDesc}</span></div>` : ""}
                <div class="choice-cta">
                  <span>Wybierz kartę</span>
                  <span>[${idx + 1}] ${this.ico("arrow_right", { size: 13, color: c.color })}</span>
                </div>
              </button>
            `).join("")}
          </div>
          <div class="overlay-actions" style="margin-top:14px">
            <button type="button" class="btn-gold" id="ov-lvl-reroll" ${canReroll ? "" : "disabled"}>
              ${this.ico("dice", { size: 15, color: "#fef08a" })} Przerzuć Karty (${rerollCost} Złota)
            </button>
          </div>
        </div>
      `;
      ov.querySelectorAll("[data-lvl-card]").forEach((btn) => {
        btn.addEventListener("click", () => this.engine.chooseLevelUp(btn.dataset.lvlCard));
      });
      ov.querySelector("#ov-lvl-reroll")?.addEventListener("click", (e) => {
        const res = this.engine.rerollLevelUpCards();
        if (!res.ok) this.pulseEl(e.currentTarget, "btn-denied", 340);
      });
    }

    showAltar(altar) {
      const ov = document.querySelector("#center-overlay");
      if (!ov) return;
      const altarIconMap = { greed: "altar", breach: "portal", shrine: "sparkle" };
      ov.classList.remove("hidden");
      ov.innerHTML = `
        <div class="overlay-card">
          <div class="overlay-kicker">${this.ico("hourglass", { size: 15, color: "#fef08a" })} Zdarzenie na Mapie • Czas Spowolniony</div>
          <h2>Wybierz Swoją Ścieżkę</h2>
          <div class="choice-grid">
            ${altar.choices.map((c, idx) => `
              <button type="button" class="choice-card" data-altar="${c.id}" style="--accent:${c.color};--card-idx:${idx}">
                <div class="choice-top">
                  <div class="choice-ico-box">${this.ico(altarIconMap[c.id] || "sparkle", { size: 22, color: c.color })}</div>
                  <span>${c.badge}</span>
                </div>
                <strong>${c.title}</strong>
                <div class="risk-line">${this.ico("warning", { size: 15, color: "#fca5a5" })}<span>${c.risk}</span></div>
                <div class="reward-line">${this.ico("sparkle", { size: 15, color: "#86efac" })}<span>${c.reward}</span></div>
                <div class="choice-cta">
                  <span>Aktywuj</span>
                  <span>[${idx + 1}] ${this.ico("arrow_right", { size: 13, color: c.color })}</span>
                </div>
              </button>
            `).join("")}
          </div>
        </div>
      `;
      ov.querySelectorAll("[data-altar]").forEach((btn) => {
        btn.addEventListener("click", () => this.engine.chooseAltar(btn.dataset.altar));
      });
    }

    showPortalPause(info) {
      const ov = document.querySelector("#center-overlay");
      if (!ov) return;
      const portalsHtml = [0, 1, 2].map((i) =>
        this.ico("portal", {
          size: 20,
          color: i < info.portalsLeft ? "#67e8f9" : "#475569",
          className: i < info.portalsLeft ? "" : "portal-dot-spent"
        })
      ).join("");
      ov.classList.remove("hidden");
      ov.innerHTML = `
        <div class="overlay-card narrow danger-theme">
          <div class="overlay-kicker danger">${this.ico("skull", { size: 15, color: "#fb7185" })} Poległeś na Mapie Poziom ${info.tier}</div>
          <h2>Otwórz Portal Powrotny</h2>
          <div class="portal-row-large">${portalsHtml}<span>Pozostało Portali: ${info.portalsLeft} / 3</span></div>
          <p class="overlay-text">${FEATURES.forging
            ? "Nie tracisz postaci ani sprzętu! Możesz wzmocnić broń w Ekwipunku lub dopasować Runy w Zaklęciach, a następnie wrócić na arenę z pełnym zdrowiem."
            : "Nie tracisz postaci ani sprzętu! Możesz założyć lepszy łup w Ekwipunku lub dopasować Runy w Zaklęciach, a następnie wrócić na arenę z pełnym zdrowiem."}</p>
          <div class="overlay-actions">
            <button type="button" class="btn-primary" id="ov-reenter">${this.ico("portal", { size: 17, color: "#fff" })} Wróć do Walki [SPACJA]</button>
            <button type="button" class="btn-secondary" id="ov-gear">${this.ico("backpack", { size: 16 })} Ekwipunek</button>
            <button type="button" class="btn-secondary" id="ov-spells">${this.ico("spells", { size: 16 })} Zaklęcia</button>
          </div>
        </div>
      `;
      ov.querySelector("#ov-reenter")?.addEventListener("click", () => this.engine.reenterThroughPortal());
      ov.querySelector("#ov-gear")?.addEventListener("click", () => this.toggleModal("gear"));
      ov.querySelector("#ov-spells")?.addEventListener("click", () => this.toggleModal("spells"));
    }

    _formatBigNum(n) {
      const v = Math.round(n || 0);
      if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M`;
      if (v >= 10_000) return `${(v / 1_000).toFixed(1)}k`;
      return v.toLocaleString("pl-PL");
    }

    _renderDamageLogHtml(info) {
      const log = info?.damageLog || this.engine.getDamageBreakdown();
      const loot = info?.lootStats || this.engine.mapLootStats || {};
      const rows = (log?.rows || []).slice(0, 10);
      const maxRowDmg = rows.length > 0 ? Math.max(1, rows[0].total) : 1;

      const lootPills = [];
      if (loot.gold > 0) lootPills.push(`<span class="dmglog-loot-pill" style="--lcol:#facc15">🪙 +${this._formatBigNum(loot.gold)} Złota</span>`);
      if (loot.embers > 0) lootPills.push(`<span class="dmglog-loot-pill" style="--lcol:#fb923c">🔥 +${loot.embers} Żaru</span>`);
      if (loot.essence > 0) lootPills.push(`<span class="dmglog-loot-pill" style="--lcol:#38bdf8">💎 +${loot.essence} Esencji</span>`);
      if (loot.gems > 0) lootPills.push(`<span class="dmglog-loot-pill" style="--lcol:#2dd4bf">🔮 ${loot.gems} Klejn.</span>`);
      if (loot.rare > 0) lootPills.push(`<span class="dmglog-loot-pill" style="--lcol:#60a5fa">Rzadkie: ${loot.rare}</span>`);
      if (loot.epic > 0) lootPills.push(`<span class="dmglog-loot-pill" style="--lcol:#c084fc">Epickie: ${loot.epic}</span>`);
      if (loot.legendary > 0) lootPills.push(`<span class="dmglog-loot-pill" style="--lcol:#f97316">★ Legend.: ${loot.legendary}</span>`);

      return `
        <div class="dmglog-panel">
          <div class="dmglog-head">
            <div class="dmglog-head-title">
              <strong>${this.ico("crit", { size: 15, color: "#fef08a" })} Szczegółowe Podsumowanie Obrażeń</strong>
              <span class="dmglog-hint">Kliknij dowolny wiersz, aby rozwinąć dokładne źródła</span>
            </div>
            <div class="dmglog-kpis">
              <span>Suma: <strong>${this._formatBigNum(log?.totalDmg || 0)}</strong></span>
              <span>Śr. DPS: <strong>${this._formatBigNum(log?.avgDps || 0)}</strong></span>
              <span>Szczyt: <strong style="color:#facc15">${this._formatBigNum(log?.peakDps || info?.bestDps || 0)}</strong></span>
            </div>
          </div>
          ${rows.length === 0 ? `<div class="dmglog-empty">Brak zarejestrowanych obrażeń na tej mapie.</div>` : `
            <div class="dmglog-bars">
              ${rows.map((r, idx) => {
                const wPct = clamp((r.total / maxRowDmg) * 100, 4, 100);
                const avgTxt = r.hits > 0 ? `${r.hits} traf. • śr. ${this._formatBigNum(r.avgHit || Math.round(r.total / r.hits))}${r.maxHit > 0 ? ` • maks ${this._formatBigNum(r.maxHit)}` : ""}` : "";
                const kids = Array.isArray(r.children) ? r.children : [];
                const multiBadge = kids.length > 1 ? `<span class="dmglog-subcount">${kids.length} źródeł</span>` : "";
                const originBanner = r.origin && kids.length <= 1
                  ? `<div class="dmglog-origin-pill">🔎 ${r.origin}</div>`
                  : "";
                const kidsHtml = kids.length > 0 ? `
                  <div class="dmglog-sublist">
                    ${kids.map((ch) => {
                      const chPct = clamp(ch.pctOfParent || 0, 4, 100);
                      const chMeta = `${ch.hits} traf. • śr. ${this._formatBigNum(ch.avgHit)} • maks ${this._formatBigNum(ch.maxHit)}`;
                      return `
                        <div class="dmglog-subrow" style="--scol:${ch.color || r.color || "#38bdf8"}">
                          <div class="dmglog-subrow-top">
                            <span class="dmglog-subdot"></span>
                            <div class="dmglog-subrow-info">
                              <strong class="dmglog-subrow-name">${ch.label}</strong>
                              <span class="dmglog-subrow-origin">${ch.origin || ""}</span>
                            </div>
                            <div class="dmglog-subrow-vals">
                              <strong>${this._formatBigNum(ch.total)}</strong>
                              <span class="dmglog-subrow-pct">${ch.pctOfParent.toFixed(1)}%</span>
                              <span class="dmglog-subrow-dps">${this._formatBigNum(ch.dps)}/s</span>
                            </div>
                          </div>
                          <div class="dmglog-subrow-bar-row">
                            <div class="dmglog-subrow-track"><div class="dmglog-subrow-fill" style="width:${chPct.toFixed(1)}%"></div></div>
                            <span class="dmglog-subrow-meta">${chMeta}</span>
                          </div>
                        </div>
                      `;
                    }).join("")}
                  </div>
                ` : "";
                return `
                  <details class="dmglog-acc dmglog-row-anim" style="--rcol:${r.color || "#c084fc"};--stagger:${idx * 42}ms"${idx === 0 && kids.length > 1 ? " open" : ""}>
                    <summary class="dmglog-row">
                      <div class="dmglog-row-left">
                        <span class="dmglog-chevron" aria-hidden="true">▸</span>
                        ${r.icon ? `<img class="dmglog-ico" src="${r.icon}" alt="" />` : `<span class="dmglog-dot"></span>`}
                        <div class="dmglog-lbl-col">
                          <span class="dmglog-label">${r.label} ${multiBadge}</span>
                          ${avgTxt ? `<span class="dmglog-sub">${avgTxt}</span>` : ""}
                        </div>
                      </div>
                      <div class="dmglog-bar-track">
                        <div class="dmglog-bar-fill" style="width:${wPct.toFixed(1)}%"></div>
                      </div>
                      <div class="dmglog-row-vals">
                        <strong>${this._formatBigNum(r.total)}</strong>
                        <span class="dmglog-pct">${r.pct.toFixed(1)}%</span>
                        <span class="dmglog-dps">${this._formatBigNum(r.dps)}/s</span>
                      </div>
                    </summary>
                    <div class="dmglog-drawer">
                      ${originBanner}
                      ${kidsHtml}
                    </div>
                  </details>
                `;
              }).join("")}
            </div>
          `}
          ${lootPills.length > 0 ? `<div class="dmglog-loot-strip">${lootPills.join("")}</div>` : ""}
        </div>
      `;
    }

    showMapComplete(info) {
      const ov = document.querySelector("#center-overlay");
      if (!ov) return;
      const nextTier = info.tier + 1;
      const nextBiome = this.engine.getBiome(nextTier);
      ov.classList.remove("hidden");
      ov.innerHTML = `
        <div class="overlay-card dmglog-overlay-card victory-theme">
          <div class="overlay-kicker">${this.ico("trophy", { size: 16, color: "#fef08a" })} Mapa Poziom ${info.tier} Ukończona!</div>
          <h2>Zwycięstwo nad Hordą</h2>
          <div class="victory-stats-strip">
            <span class="victory-stat-pill">${this.ico("clock", { size: 15, color: "#cbd5e1" })} Czas: <strong>${formatTime(info.time)}</strong></span>
            <span class="victory-stat-pill">${this.ico("skull", { size: 15, color: "#fb923c" })} Zabitych: <strong>${info.kills}</strong></span>
            <span class="victory-stat-pill">${this.ico("crit", { size: 15, color: "#facc15" })} Rekord DPS: <strong>${info.bestDps}</strong></span>
          </div>
          ${this._renderDamageLogHtml(info)}
          <p class="overlay-text">Odblokowano kolejną planszę: <strong>Poziom ${nextTier} — ${nextBiome.name}</strong> (${nextBiome.desc}). Wróć do Kryjówki, aby odwiedzić Kupca, ulepszyć build i otworzyć kolejny Portal!</p>
          <div class="overlay-actions">
            <button type="button" class="btn-primary" id="ov-hideout-win">${this.ico("portal", { size: 16, color: "#fff" })} Wróć do Kryjówki (Sanktuarium)</button>
            <button type="button" class="btn-secondary" id="ov-gear2">${this.ico("backpack", { size: 16 })} Sprawdź Łupy</button>
          </div>
        </div>
      `;
      ov.querySelector("#ov-hideout-win")?.addEventListener("click", () => {
        this.engine.activeMapConfig.tier = nextTier;
        this.engine.enterHideout(true);
      });
      ov.querySelector("#ov-gear2")?.addEventListener("click", () => this.toggleModal("gear"));
    }

    showMapFailed(info) {
      const ov = document.querySelector("#center-overlay");
      if (!ov) return;
      ov.classList.remove("hidden");
      ov.innerHTML = `
        <div class="overlay-card dmglog-overlay-card danger-theme">
          <div class="overlay-kicker danger">${this.ico("skull", { size: 16, color: "#fb7185" })} Utracono Wszystkie 3 Portale</div>
          <h2>Mapa Poziom ${info.tier} Zamknięta</h2>
          <div class="victory-stats-strip">
            <span class="victory-stat-pill">${this.ico("clock", { size: 15, color: "#cbd5e1" })} Czas: <strong>${formatTime(info.time || this.engine.mapTime)}</strong></span>
            <span class="victory-stat-pill">${this.ico("skull", { size: 15, color: "#fb923c" })} Zabitych: <strong>${info.kills ?? this.engine.mapKills}</strong></span>
          </div>
          ${this._renderDamageLogHtml(info)}
          <p class="overlay-text">Zachowujesz cały poziom, złoto, sprzęt oraz znalezione Klejnoty! Wróć do Kryjówki, aby wzmocnić postać, przetestować DPS na 3 Manekinach i otworzyć Portal.</p>
          <div class="overlay-actions">
            <button type="button" class="btn-primary" id="ov-hideout-fail">${this.ico("portal", { size: 16, color: "#fff" })} Wróć do Kryjówki (Sanktuarium)</button>
            <button type="button" class="btn-secondary" id="ov-gear3">${this.ico("backpack", { size: 16 })} Ekwipunek</button>
          </div>
        </div>
      `;
      ov.querySelector("#ov-hideout-fail")?.addEventListener("click", () => this.engine.enterHideout(true));
      ov.querySelector("#ov-gear3")?.addEventListener("click", () => this.toggleModal("gear"));
    }

    renderActiveModal() {
      const box = document.querySelector("#modal-content");
      if (!box) return;
      if (this.openModal === "gear") this.renderGearModal(box);
      else if (this.openModal === "spells") this.renderSpellsModal(box);
      else if (this.openModal === "maps") this.renderMapsModal(box);
      else if (this.openModal === "stash") this.renderStashModal(box);
      else if (this.openModal === "ignis") this.renderIgnisForgeModal(box);
      else if (this.openModal === "vendor") this.renderVendorModal(box);
      else if (this.openModal === "contracts") this.renderContractsModal(box);
      else if (this.openModal === "weapons" || this.openModal === "weapon_rack") this.renderWeaponRackModal(box);
      else if (this.openModal === "dps_report") this.renderDpsReportModal(box);
      else if (this.openModal === "talents" && HordeSkillTreeUI) HordeSkillTreeUI.mount(box, this);
    }

    renderDpsReportModal(box) {
      const eng = this.engine;
      const rep = eng.computeBuildDpsReport();
      const tab = this._dpsReportTab || "overview";
      const r = rep.readiness;
      const st = rep.stats;
      const statusLabels = {
        burn: { lbl: "🔥 Podpalenie", col: "#fb923c" },
        chill: { lbl: "❄️ Mróz", col: "#67e8f9" },
        poison: { lbl: "☣️ Trucizna", col: "#4ade80" },
        shock: { lbl: "⚡ Porażenie (+25%)", col: "#fde047" },
        bleed: { lbl: "🩸 Krwawienie", col: "#e11d48" },
        sunder: { lbl: "🛡️ Rozbicie Pancerza", col: "#f59e0b" }
      };

      const renderOverviewTab = () => {
        // Combine all concrete DPS sources sorted by Boss DPS + AoE DPS
        const sources = [];
        sources.push({
          label: `Broń: ${rep.weapon.itemName} (${rep.weapon.className})`,
          sub: `${rep.weapon.aps} cios./s • Cios: ${rep.weapon.normalRaw} • Kryt: ${rep.weapon.normalCrit}`,
          color: rep.weapon.accentColor,
          icon: rep.weapon.itemIcon,
          dpsSingle: rep.weapon.dpsSingle,
          dpsAoe: rep.weapon.dpsAoe
        });
        for (const ch of rep.chains) {
          if (!ch || ch.empty) continue;
          sources.push({
            label: `Łańcuch #${ch.chainIdx + 1}: ${ch.spell.name} [T${ch.skillTier}]`,
            sub: ch.isSupportUtility
              ? `Leczenie +${ch.healAmt} HP • Bariera +${ch.barrierAmt} • CD ${ch.realCdSingle.toFixed(2)}s`
              : `${ch.deliverySummary} • Cios: ${this._formatBigNum(ch.rawHit)} (Kryt: ${this._formatBigNum(ch.critHit)}) • CD: ${ch.realCdSingle.toFixed(2)}s`,
            color: ch.spell.color || "#c084fc",
            icon: ch.spell.icon,
            dpsSingle: ch.dpsSingle,
            dpsAoe: ch.dpsAoe
          });
        }
        for (const p of rep.powers) {
          sources.push({
            label: `${p.name}${p.count > 1 ? ` ×${p.count} (${p.scale}%)` : ""}`,
            sub: p.detail,
            color: p.color,
            icon: null,
            dpsSingle: p.dpsSingle,
            dpsAoe: p.dpsAoe
          });
        }
        for (const stRow of rep.activeStatuses) {
          if (stRow.dpsSingle > 0 || stRow.dpsAoe > 0) {
            sources.push({
              label: `Status: ${stRow.name}`,
              sub: `${stRow.desc} • Źródła: ${stRow.sources.slice(0, 2).join(", ")}`,
              color: stRow.color,
              icon: null,
              dpsSingle: stRow.dpsSingle,
              dpsAoe: stRow.dpsAoe
            });
          }
        }
        for (const cb of rep.activeCombos) {
          if (cb.dpsSingle > 0 || cb.dpsAoe > 0) {
            sources.push({
              label: `Reakcja: ${cb.name}`,
              sub: cb.formula,
              color: cb.color,
              icon: null,
              dpsSingle: cb.dpsSingle,
              dpsAoe: cb.dpsAoe
            });
          }
        }
        sources.sort((a, b) => (b.dpsSingle + b.dpsAoe * 0.35) - (a.dpsSingle + a.dpsAoe * 0.35));
        const maxSrc = Math.max(1, ...sources.map((x) => Math.max(x.dpsSingle, x.dpsAoe)));

        return `
          <div class="dpsr-section-anim">
            <div class="dpsr-prop-card">
              <div class="dpsr-prop-head">
                <strong>Podział Obrażeń Buildu (w Bossa / 1 cel)</strong>
                ${rep.amp.ampMul > 1 ? `<span class="dpsr-amp-pill">⚡ Mnożniki aktywne: ×${rep.amp.ampMul.toFixed(2)} (${[rep.amp.hasShock ? "Porażenie +25%" : "", rep.amp.hasSunder ? "Rozbicie Pancerza" : "", rep.amp.hasCursedGround ? `Przeklęta Ziemia +${rep.amp.cursedGroundPct}%` : ""].filter(Boolean).join(" + ")})</span>` : ""}
              </div>
              <div class="dpsr-stacked-bar">
                ${rep.categories.filter((c) => c.pctSingle > 0).map((c) => `
                  <div class="dpsr-seg" style="width:${Math.max(4, c.pctSingle)}%;--scol:${c.color}" title="${c.label}: ${this._formatBigNum(c.dpsSingle)}/s (${c.pctSingle}%)"></div>
                `).join("")}
              </div>
              <div class="dpsr-prop-legend">
                ${rep.categories.map((c) => `
                  <div class="dpsr-leg-item" style="--scol:${c.color}">
                    <span class="dpsr-leg-dot"></span>
                    <span>${c.label}</span>
                    <strong>${this._formatBigNum(c.dpsSingle)}/s</strong>
                    <em>(${c.pctSingle}%)</em>
                  </div>
                `).join("")}
              </div>
            </div>

            <div class="dpsr-overview-grid">
              <div class="dpsr-card">
                <h3 class="dpsr-card-title">${this.ico("crit", { size: 15, color: "#facc15" })} Ranking Źródeł Obrażeń (${sources.length})</h3>
                <div class="dpsr-src-list">
                  ${sources.slice(0, 9).map((src, idx) => {
                    const pctS = clamp((src.dpsSingle / maxSrc) * 100, src.dpsSingle > 0 ? 5 : 0, 100);
                    const pctA = clamp((src.dpsAoe / maxSrc) * 100, src.dpsAoe > 0 ? 5 : 0, 100);
                    return `
                      <div class="dpsr-src-row" style="--rcol:${src.color};--stagger:${idx * 38}ms">
                        <div class="dpsr-src-top">
                          <div class="dpsr-src-name">
                            ${src.icon ? `<img class="dpsr-src-ico" src="${src.icon}" alt="" />` : `<span class="dpsr-src-dot"></span>`}
                            <strong>${src.label}</strong>
                          </div>
                          <div class="dpsr-src-nums">
                            <span class="dpsr-num-boss" title="DPS w 1 cel (Bossa)">Boss: <strong>${this._formatBigNum(src.dpsSingle)}/s</strong></span>
                            <span class="dpsr-num-aoe" title="DPS w grupę potworów (Horda)">Horda: <strong>${this._formatBigNum(src.dpsAoe)}/s</strong></span>
                          </div>
                        </div>
                        <div class="dpsr-src-sub">${src.sub}</div>
                        <div class="dpsr-dual-bar">
                          <div class="dpsr-bar-aoe" style="width:${pctA.toFixed(1)}%"></div>
                          <div class="dpsr-bar-boss" style="width:${pctS.toFixed(1)}%"></div>
                        </div>
                      </div>
                    `;
                  }).join("")}
                </div>
              </div>

              <div class="dpsr-side-col">
                <div class="dpsr-card dpsr-boss-card" style="--bcol:${r.color}">
                  <h3 class="dpsr-card-title">${this.ico("skull", { size: 15, color: r.bossColor })} Gotowość na Wybraną Mapę</h3>
                  <div class="dpsr-boss-badge" style="--bcol:${r.color}">${r.label}</div>
                  <div class="dpsr-boss-meta">
                    <div><span>Mapa</span><strong>Poz. ${r.tier} • ${r.biomeName}</strong></div>
                    <div><span>Trudność</span><strong style="color:${r.difficultyColor}">${r.difficultyName}${r.modsCount > 0 ? ` (${r.modsCount} modów)` : ""}</strong></div>
                    <div><span>Boss: ${r.bossName}</span><strong>${this._formatBigNum(r.bossHp)} HP (${r.bossArmorPct}% pancerza)</strong></div>
                    <div><span>Twój DPS po pancerzu</span><strong style="color:#fb923c">${this._formatBigNum(r.effBossDps)}/s</strong></div>
                    <div><span>Szac. czas zabicia Bossa</span><strong style="color:${r.color}">~${r.estBossTtk.toFixed(1)} s</strong></div>
                  </div>
                  <p class="dpsr-boss-tip">${r.tip}</p>
                </div>

                <div class="dpsr-card">
                  <h3 class="dpsr-card-title">${this.ico("shield", { size: 15, color: "#38bdf8" })} Przeżywalność i Bilans Many</h3>
                  <div class="dpsr-mini-stats">
                    <div><span>Życie / Efektywne HP</span><strong>${rep.survival.maxHp} / <span style="color:#4ade80">${rep.survival.ehp}</span></strong></div>
                    <div><span>Pancerz (Redukcja Obrażeń)</span><strong>${rep.survival.armorRating} (${rep.survival.armorPct}%)</strong></div>
                    <div><span>Bariera Tarczy [SPACJA]</span><strong style="color:#38bdf8">+${rep.survival.guardBarrier}</strong></div>
                    <div><span>Kradzież Życia (${rep.survival.leechPct}%)</span><strong style="color:#fb7185">~${rep.survival.estLeechHps} HP/s</strong></div>
                    <div><span>Krytyk (Szansa × Mnożnik)</span><strong style="color:#facc15">${Math.round((st.critChance || 0) * 100)}% × ${(st.critMult || 1.75).toFixed(2)}×</strong></div>
                    <div><span>Regen. Many vs Koszt Zaklęć</span><strong class="dpsr-mana-${rep.mana.status}">${rep.mana.regen}/s vs ${rep.mana.costPerSec}/s</strong></div>
                  </div>
                  <div class="dpsr-mana-verdict is-${rep.mana.status}">${rep.mana.label}</div>
                </div>
              </div>
            </div>
          </div>
        `;
      };

      const renderSpellsTab = () => {
        const freeSkills = (eng.gemStash || []).filter((g) => g.kind === "skill" && (g.equippedChain === null || g.equippedChain === undefined));
        return `
          <div class="dpsr-section-anim">
            <div class="dpsr-chains-grid">
              ${rep.chains.map((ch, idx) => {
                if (!ch.unlocked) {
                  return `
                    <div class="dpsr-chain-card is-locked" style="--stagger:${idx * 45}ms">
                      <div class="dpsr-ch-head"><strong>🔒 Łańcuch #${idx + 1}</strong><span>Odblokuje się na Poziomie ${ch.unlockLevel}</span></div>
                    </div>
                  `;
                }
                if (ch.empty) {
                  return `
                    <div class="dpsr-chain-card is-empty" style="--stagger:${idx * 45}ms">
                      <div class="dpsr-ch-head"><strong>Łańcuch #${idx + 1} — Pusty</strong><span>Wstaw Klejnot Zaklęcia w oknie [L]</span></div>
                    </div>
                  `;
                }
                const sp = ch.spell;
                return `
                  <div class="dpsr-chain-card" style="--spcol:${sp.color || "#c084fc"};--stagger:${idx * 45}ms">
                    <div class="dpsr-ch-head">
                      <div class="dpsr-ch-title">
                        <img class="dpsr-ch-ico" src="${sp.icon}" alt="${sp.name}" />
                        <div>
                          <span class="dpsr-ch-num">ŁAŃCUCH #${idx + 1} • ${sp.tag || "Zaklęcie"}</span>
                          <strong style="color:${sp.color}">${sp.name} [T${ch.skillTier}]</strong>
                        </div>
                      </div>
                      <div class="dpsr-ch-dps-box">
                        ${ch.isSupportUtility
                          ? `<strong style="color:#4ade80">+${ch.hps} HP/s</strong><span>${(ch.healIsOffensive || ch.dpsSingle > 0) ? `✨ ${this._formatBigNum(ch.dpsSingle)}/s Boss • ${this._formatBigNum(ch.dpsAoe)}/s Horda` : "Leczenie + Bariera"}</span>`
                          : `<strong style="color:#fb923c">${this._formatBigNum(ch.dpsSingle)}/s Boss</strong><span style="color:#c084fc">${this._formatBigNum(ch.dpsAoe)}/s Horda</span>`}
                      </div>
                    </div>
                    <div class="dpsr-ch-metrics">
                      ${ch.isSupportUtility ? `
                        <span>Leczenie: <strong>+${ch.healAmt} HP</strong></span>
                        <span>Bariera: <strong>+${ch.barrierAmt}</strong></span>
                        ${(ch.healIsOffensive || ch.dpsSingle > 0) ? `<span>Święty cios: <strong style="color:#fef08a">${this._formatBigNum(ch.rawHit)}</strong></span>` : ""}
                      ` : `
                        <span>Zwykły cios: <strong>${this._formatBigNum(ch.rawHit)}</strong></span>
                        <span>Krytyk: <strong style="color:#facc15">${this._formatBigNum(ch.critHit)}!</strong></span>
                        <span>Trafień/rzut: <strong>${ch.hitsSingle} (Boss) / ${ch.hitsAoe} (Horda)</strong></span>
                      `}
                      <span>Efektywne CD: <strong>${ch.realCdSingle.toFixed(2)}s</strong> <small>(bazowo ${ch.baseCd.toFixed(1)}s)</small></span>
                      <span>Mana: <strong>${ch.isBloodSacrifice ? "0 (Krwawa Ofiara)" : `${ch.manaCost} (${ch.manaPerSec}/s)`}</strong></span>
                      ${!ch.isSupportUtility && ch.supportCount > 0 ? `<span class="dpsr-gain-chip">Wsparcia (${ch.supportCount}): <strong>${ch.supportGainPct >= 0 ? "+" : ""}${ch.supportGainPct}% Boss</strong> / <strong>${ch.supportGainAoePct >= 0 ? "+" : ""}${ch.supportGainAoePct}% Horda</strong></span>` : ""}
                    </div>
                    <div class="dpsr-ch-sups">
                      <span class="dpsr-ch-deliv">${ch.deliverySummary}</span>
                      ${(ch.supportGems || []).length === 0
                        ? `<span class="dpsr-ch-nosup">Brak Klejnotów Wsparcia — wstaw w [L], aby podbić obrażenia!</span>`
                        : ch.supportGems.map((g) => {
                            const rd = RUNES[g.gemId];
                            return `<span class="dpsr-sup-pill" style="--gcol:${rd?.color || "#38bdf8"}"><img src="${rd?.icon || ""}" alt="" /> ${rd?.name || g.gemId} [T${g.tier || 1}]</span>`;
                          }).join("")}
                    </div>
                    ${ch.mechanics.length > 0 ? `<div class="dpsr-ch-tags">${ch.mechanics.map((m) => `<span>${m}</span>`).join("")}</div>` : ""}
                  </div>
                `;
              }).join("")}
            </div>

            ${freeSkills.length > 0 ? `
              <div class="dpsr-card dpsr-stash-compare">
                <h3 class="dpsr-card-title">${this.ico("rune", { size: 15, color: "#2dd4bf" })} Wolne Klejnoty Zaklęć w Skrytce — Szybkie Porównanie (${freeSkills.length})</h3>
                <div class="dpsr-stash-skill-grid">
                  ${freeSkills.slice(0, 8).map((g) => {
                    const pr = eng.computeGemDamagePreview(g, st);
                    const m = pr?.standalone;
                    if (!m) return "";
                    return `
                      <div class="dpsr-stash-skill-pill" style="--spcol:${m.spell.color}">
                        <img src="${m.spell.icon}" alt="" />
                        <div>
                          <strong style="color:${m.spell.color}">${m.spell.name} [T${g.tier || 1}]</strong>
                          <span>${m.isSupportUtility ? `Leczy +${m.healAmt} HP (${m.hps} HP/s)` : `Cios: ${this._formatBigNum(m.rawHit)} • Boss: ${this._formatBigNum(m.dpsSingle)}/s • Horda: ${this._formatBigNum(m.dpsAoe)}/s`}</span>
                        </div>
                      </div>
                    `;
                  }).join("")}
                </div>
              </div>
            ` : ""}
          </div>
        `;
      };

      const renderGearPowersTab = () => `
        <div class="dpsr-section-anim">
          <div class="dpsr-card dpsr-weapon-detail" style="--wcol:${rep.weapon.accentColor}">
            <div class="dpsr-wpn-head">
              ${rep.weapon.itemIcon ? `<img class="dpsr-wpn-ico" src="${rep.weapon.itemIcon}" alt="" />` : ""}
              <div>
                <span class="dpsr-ch-num">KLASA BRONI: ${rep.weapon.className.toUpperCase()}</span>
                <strong style="color:${rep.weapon.accentColor}">${rep.weapon.itemName}</strong>
              </div>
              <div class="dpsr-ch-dps-box">
                <strong style="color:#fb923c">${this._formatBigNum(rep.weapon.dpsSingle)}/s Boss</strong>
                <span style="color:#c084fc">${this._formatBigNum(rep.weapon.dpsAoe)}/s Horda</span>
              </div>
            </div>
            <div class="dpsr-ch-metrics">
              <span>Szybkość ataku: <strong>${rep.weapon.aps} ciosów/s</strong></span>
              <span>Zwykły cios: <strong>${rep.weapon.normalRaw}</strong> (Kryt: <strong style="color:#facc15">${rep.weapon.normalCrit}!</strong>)</span>
              <span>Specjalny cios: <strong>${rep.weapon.specialRaw}</strong> (Kryt: <strong style="color:#facc15">${rep.weapon.specialCrit}!</strong>)</span>
              <span>Kadencja: <strong>${rep.weapon.specialLabel}</strong></span>
            </div>
            <ul class="dpsr-wpn-notes">
              ${rep.weapon.notes.map((n) => `<li>${n}</li>`).join("")}
            </ul>
          </div>

          <div class="dpsr-card">
            <h3 class="dpsr-card-title">${this.ico("sparkle", { size: 15, color: "#f59e0b" })} Aktywne Moce Przedmiotów, Cechy i Unikaty (${rep.powers.length})</h3>
            ${rep.powers.length === 0
              ? `<div class="dpsr-empty-box">Nie masz jeszcze założonych przedmiotów z Mocami Budującymi Build (Rzadki+). Zdobywaj lepszy sprzęt z hord, skrzyń i u Kupca!</div>`
              : `<div class="dpsr-powers-grid">
                  ${rep.powers.map((p, idx) => `
                    <div class="dpsr-power-card" style="--pcol:${p.color};--stagger:${idx * 45}ms;${p.bgArt ? `background-image:linear-gradient(100deg,rgba(10,7,18,0.92) 0%,rgba(16,11,28,0.78) 60%,rgba(10,7,18,0.90) 100%),url('${p.bgArt}');` : ""}">
                      <div class="dpsr-pwr-top">
                        <div>
                          <strong style="color:${p.color}">${p.name}</strong>
                          <span class="dpsr-pwr-cadence">${p.cadenceLabel}${p.count > 1 ? ` • Skumulowane ×${p.count} (${p.scale}% mocy!)` : ""}</span>
                        </div>
                        <div class="dpsr-pwr-dps">
                          <strong>${this._formatBigNum(p.dpsSingle)}/s Boss</strong>
                          <span>${this._formatBigNum(p.dpsAoe)}/s Horda</span>
                        </div>
                      </div>
                      <p class="dpsr-pwr-desc">${p.detail}</p>
                      <div class="dpsr-pwr-items">Założono na: ${p.items.join(" • ")}</div>
                    </div>
                  `).join("")}
                </div>`}
          </div>
        </div>
      `;

      const renderCombosTab = () => `
        <div class="dpsr-section-anim">
          <div class="dpsr-card">
            <h3 class="dpsr-card-title">${this.ico("fire", { size: 15, color: "#fb923c" })} Aktywne Statusy w Twoim Buildzie (${rep.activeStatuses.length}/6)</h3>
            <div class="dpsr-status-strip">
              ${Object.entries(statusLabels).map(([k, meta]) => {
                const found = rep.activeStatuses.find((x) => x.id === k);
                return `
                  <div class="dpsr-status-pill ${found ? "is-on" : "is-off"}" style="--stcol:${meta.col}">
                    <strong>${meta.lbl}</strong>
                    <span>${found ? found.desc : "Brak źródła w buildzie"}</span>
                    ${found ? `<em>Źródła: ${found.sources.slice(0, 2).join(", ")}</em>` : ""}
                  </div>
                `;
              }).join("")}
            </div>
          </div>

          <div class="dpsr-card">
            <h3 class="dpsr-card-title">${this.ico("sparkle", { size: 15, color: "#facc15" })} Aktywne Kombosy i Reakcje Żywiołów (${rep.activeCombos.length})</h3>
            ${rep.activeCombos.length === 0
              ? `<div class="dpsr-empty-box">Brak aktywnych reakcji żywiołów — połącz 2 różne żywioły w broni, klejnotach lub mocach sprzętu, aby odblokować ogromne wybuchy kombo!</div>`
              : `<div class="dpsr-combos-grid">
                  ${rep.activeCombos.map((cb, idx) => `
                    <div class="dpsr-combo-card" style="--ccol:${cb.color};--stagger:${idx * 50}ms">
                      <div class="dpsr-cb-head">
                        <span class="dpsr-cb-cat">${cb.category}</span>
                        ${cb.dpsAoe > 0 ? `<span class="dpsr-cb-dps">+${this._formatBigNum(cb.dpsSingle)}/s Boss • +${this._formatBigNum(cb.dpsAoe)}/s Horda</span>` : `<span class="dpsr-cb-dps">Aktywna Synergia</span>`}
                      </div>
                      <strong class="dpsr-cb-name" style="color:${cb.color}">${cb.name}</strong>
                      <div class="dpsr-cb-formula">${cb.formula}</div>
                      <p class="dpsr-cb-desc">${cb.desc}</p>
                      <div class="dpsr-cb-src">Połączenie: <strong>${cb.sourcesText}</strong></div>
                    </div>
                  `).join("")}
                </div>`}
          </div>

          ${rep.nearCombos.length > 0 ? `
            <div class="dpsr-card dpsr-near-card">
              <h3 class="dpsr-card-title">${this.ico("target", { size: 15, color: "#38bdf8" })} O Krok od Kolejnego Komba (Brakuje 1 Elementu!)</h3>
              <div class="dpsr-near-list">
                ${rep.nearCombos.map((nc) => `
                  <div class="dpsr-near-row" style="--ccol:${nc.color}">
                    <div>
                      <strong style="color:${nc.color}">${nc.name}</strong> ${nc.potentialDmg > 0 ? `<span class="dpsr-near-pot">(~${this._formatBigNum(nc.potentialDmg)} obr./wybuch!)</span>` : ""}
                      <div class="dpsr-near-have">✔ Masz już: <strong>${nc.have}</strong></div>
                      <div class="dpsr-near-miss">➕ Brakuje: <strong>${nc.missing}</strong></div>
                    </div>
                  </div>
                `).join("")}
              </div>
            </div>
          ` : ""}
        </div>
      `;

      box.innerHTML = `
        <div class="modal-head">
          <div class="modal-head-title">
            <h2>${this.ico("crit", { size: 22, color: "#facc15" })} Raport Obrażeń, Klejnotów i Kombosów</h2>
            <span class="modal-gem-counter" style="color:${r.color}">Gotowość na Poz. ${r.tier}: <strong>${r.label}</strong> (~${r.estBossTtk.toFixed(1)}s Boss)</span>
          </div>
          <button type="button" class="modal-close" data-close="1" title="Zamknij (ESC)">${this.ico("close", { size: 18 })}</button>
        </div>

        <div class="dpsr-kpi-strip">
          <div class="dpsr-kpi-card" style="--kcol:#fb923c">
            <span class="dpsr-kpi-lbl">DPS w Bossa (1 cel)</span>
            <strong class="dpsr-kpi-val">${this._formatBigNum(rep.totals.dpsSingle)}/s</strong>
            <span class="dpsr-kpi-sub">Po pancerzu Bossa: ${this._formatBigNum(r.effBossDps)}/s</span>
          </div>
          <div class="dpsr-kpi-card" style="--kcol:#c084fc">
            <span class="dpsr-kpi-lbl">DPS w Hordę (AoE)</span>
            <strong class="dpsr-kpi-val">${this._formatBigNum(rep.totals.dpsAoe)}/s</strong>
            <span class="dpsr-kpi-sub">Łańcuchy: ${rep.totals.activeChainsCount} • Moce: ${rep.totals.activePowersCount}</span>
          </div>
          <div class="dpsr-kpi-card" style="--kcol:#facc15">
            <span class="dpsr-kpi-lbl">Aktywne Kombosy</span>
            <strong class="dpsr-kpi-val">${rep.totals.activeCombosCount}</strong>
            <span class="dpsr-kpi-sub">Statusy: ${rep.activeStatuses.length}/6 • O krok: ${rep.nearCombos.length}</span>
          </div>
          <div class="dpsr-kpi-card" style="--kcol:${rep.mana.status === "starved" ? "#fb7185" : rep.mana.status === "tight" ? "#fbbf24" : "#4ade80"}">
            <span class="dpsr-kpi-lbl">Przeżywalność & Mana</span>
            <strong class="dpsr-kpi-val">${this._formatBigNum(rep.survival.ehp)} EHP</strong>
            <span class="dpsr-kpi-sub">Mana: ${rep.mana.regen}/s vs ${rep.mana.costPerSec}/s</span>
          </div>
        </div>

        <div class="dpsr-tabs-bar">
          ${[
            { id: "overview", label: "📊 Przegląd Buildu" },
            { id: "spells", label: `✨ Zaklęcia i Klejnoty (${rep.totals.activeChainsCount})` },
            { id: "gear", label: `⚔️ Broń i Moce (${rep.totals.activePowersCount})` },
            { id: "combos", label: `🔥 Kombosy i Reakcje (${rep.totals.activeCombosCount})` }
          ].map((t) => `
            <button type="button" class="dpsr-tab-btn ${tab === t.id ? "active" : ""}" data-dpsr-tab="${t.id}">${t.label}</button>
          `).join("")}
          <div class="dpsr-quick-nav">
            <button type="button" class="dpsr-nav-btn" data-open-modal="spells">Edytuj Zaklęcia [L]</button>
            <button type="button" class="dpsr-nav-btn" data-open-modal="gear">Ekwipunek [E]</button>
            <button type="button" class="dpsr-nav-btn primary" data-open-modal="maps">Urządzenie Map [M]</button>
          </div>
        </div>

        <div class="dpsr-body-scroll">
          ${tab === "spells" ? renderSpellsTab()
            : tab === "gear" ? renderGearPowersTab()
            : tab === "combos" ? renderCombosTab()
            : renderOverviewTab()}
        </div>
      `;

      box.querySelectorAll("[data-dpsr-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this._dpsReportTab = btn.dataset.dpsrTab;
          this.renderDpsReportModal(box);
        });
      });
      box.querySelectorAll("[data-open-modal]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const nextModal = btn.dataset.openModal;
          if (this.openModal === "talents" && nextModal !== "talents" && HordeSkillTreeUI) HordeSkillTreeUI.unmount();
          this.openModal = nextModal;
          document.querySelector("#modal-content")?.classList.toggle("is-skill-tree", nextModal === "talents");
          this.renderActiveModal();
        });
      });
    }

    formatItemStats(it) {
      if (!it) return `<span class="stat-tag" style="color:var(--text-muted)">Pusty slot</span>`;
      const s = this.getEffectiveStats(it);
      const tags = [];
      if (s.atk) tags.push(`<span class="stat-tag">${this.ico("sword", { size: 13 })} Atak +${s.atk}</span>`);
      if (s.spell) tags.push(`<span class="stat-tag">${this.ico("sparkle", { size: 13 })} Magia +${s.spell}</span>`);
      if (s.hp) tags.push(`<span class="stat-tag">${this.ico("heart", { size: 13 })} Życie +${s.hp}</span>`);
      if (s.armor) tags.push(`<span class="stat-tag">${this.ico("shield", { size: 13 })} Pancerz +${s.armor}</span>`);
      if (s.crit) tags.push(`<span class="stat-tag">${this.ico("target", { size: 13 })} Krytyk +${s.crit}%</span>`);
      if (s.leech) tags.push(`<span class="stat-tag">${this.ico("leech", { size: 13 })} Kradzież +${s.leech}%</span>`);
      return tags.join("");
    }

    renderComparisonStrip(cmp) {
      const axis = (label, delta) => {
        if (!delta) return "";
        const pos = delta > 0;
        return `<span class="fit-axis-pill ${pos ? "pos" : "neg"}">${label}: ${pos ? "▲" : "▼"}</span>`;
      };
      const axesHtml = [
        axis("Ofensywa", cmp.offDelta),
        axis("Obrona", cmp.defDelta),
        axis("Tempo", cmp.tempoDelta),
        cmp.hasSynergy ? `<span class="fit-synergy-badge">★ SYNERGIA</span>` : ""
      ].filter(Boolean).join("");
      if (cmp.diffs.length === 0) {
        return `<div class="gear-diff-strip">${axesHtml || `<span class="diff-pill eq">Identyczne statystyki</span>`}</div>`;
      }
      return `
        <div class="gear-diff-strip">
          ${axesHtml ? `<div class="gear-fit-row">${axesHtml}</div>` : ""}
          ${cmp.diffs.map((d) => {
            const pos = d.delta > 0;
            return `<span class="diff-pill ${pos ? "pos" : "neg"}">${this.ico(pos ? "arrow_up" : "arrow_down", { size: 11, color: pos ? "#86efac" : "#fca5a5" })}${pos ? "+" : ""}${d.delta}${d.suffix} ${d.label}</span>`;
          }).join("")}
        </div>
      `;
    }

    // v0.5.5 Visual Item Power Card (ZERO DRY TEXT — elemental PNG backdrop + bold keyword chips!)
    // TODO(NANO_BANANA_SWAP): power.bgArt uses img/ui/v3/power_bg_*.png from ContentCatalog.ITEM_POWERS
    _renderItemPowerCard(power, compact = false) {
      if (!power || !power.name) return "";
      const col = power.color || "#f59e0b";
      const bgStyle = power.bgArt ? `background-image: linear-gradient(96deg, rgba(10, 7, 18, 0.88) 0%, rgba(16, 11, 28, 0.72) 55%, rgba(10, 7, 18, 0.86) 100%), url('${power.bgArt}');` : "";
      return `
        <div class="item-power-card ${compact ? "is-compact" : ""}" style="--pcol:${col};${bgStyle}">
          <div class="ipc-head">
            <span class="ipc-badge">MOC PRZEDMIOTU</span>
            <strong class="ipc-title">${this.ico(power.svgIcon || "sparkle", { size: 13, color: col })} ${power.name}</strong>
          </div>
          <div class="ipc-chips">
            <span class="ipc-chip ipc-chip-trigger">${power.triggerChip || "WYZWALACZ"}</span>
            <span class="ipc-arrow">→</span>
            <span class="ipc-chip ipc-chip-effect">${power.effectChip || "EFEKT"}</span>
            ${power.synergyChip ? `<span class="ipc-chip ipc-chip-synergy">★ ${power.synergyChip}</span>` : ""}
          </div>
          <p class="ipc-desc">${power.richDesc || ""}</p>
        </div>
      `;
    }

    _renderItemMetaBlocks(it) {
      if (!it) return "";
      const blocks = [];
      if (it.power) {
        blocks.push(this._renderItemPowerCard(it.power, true));
      }
      if (it.trait) {
        const tCol = it.trait.color || "#c084fc";
        blocks.push(`
          <div class="gear-trait-box" style="--tcol:${tCol}">
            <div class="gear-trait-hdr">
              ${this.ico(it.trait.svgIcon || "sparkle", { size: 13, color: tCol })}
              <strong>${it.trait.name}</strong>
            </div>
            <p>${it.trait.shortDesc || it.trait.desc || ""}</p>
          </div>
        `);
      }
      if (it.isUnique && it.uniquePassive) {
        blocks.push(`
          <div class="gear-unique-box">
            <div class="gear-unique-hdr">
              ${this.ico("fire", { size: 13, color: "#fb923c" })}
              <strong>Moc Unikatu: ${it.uniquePassive.name}</strong>
            </div>
            <p>${it.uniquePassive.desc}</p>
          </div>
        `);
      }
      if (it.isUnique && it.flavor) {
        blocks.push(`<div class="gear-flavor-quote">${it.flavor}</div>`);
      }
      return blocks.join("");
    }

    _weaponClassPill(it) {
      if (!it || it.slot !== "weapon") return "";
      const wc = getWeaponClassDef(it.weaponClass || (it.isStaff ? "staff" : "sword"));
      const name = it.weaponClassName || wc.name || "Miecz";
      const col = it.accentColor || wc.accentColor || "#fb923c";
      const iconName = it.svgIcon || wc.svgIcon || "sword";
      return `<span class="weapon-class-pill" style="--wcol:${col}">${this.ico(iconName, { size: 11, color: col })}${name}</span>`;
    }

    _formatShortDiffHtml(cmp) {
      if (!cmp) return "";
      if (cmp.diffs.length === 0) return `<span class="diff-pill eq">Identyczne statystyki</span>`;
      return cmp.diffs.map((d) => {
        const pos = d.delta > 0;
        return `<span class="diff-pill ${pos ? "pos" : "neg"}">${pos ? "+" : ""}${d.delta}${d.suffix} ${d.label}</span>`;
      }).join("");
    }

    getIlvlTierClass(iLvl) {
      const n = Number(iLvl) || 1;
      if (n >= 55) return "ilvl-t4";
      if (n >= 40) return "ilvl-t3";
      if (n >= 20) return "ilvl-t2";
      return "ilvl-t1";
    }

    renderGearModal(box) {
      const eng = this.engine;
      const st = eng.getHeroStats();
      const wc = st.weaponDef || getWeaponClassDef(st.weaponClass);
      const rarityRank = { common: 0, rare: 1, epic: 2, legendary: 3 };
      const equippedSlot = this._justEquippedSlot;
      this._justEquippedSlot = null;
      this.hideTooltip();

      const slotDefs = {
        helmet: { label: "Hełm", ico: "crown" },
        amulet: { label: "Amulet", ico: "crystal" },
        weapon: { label: "Broń", ico: "sword" },
        armor: { label: "Zbroja", ico: "armor" },
        shield: { label: "Druga Ręka", ico: "shield" },
        ring: { label: "Pierścień I", ico: "ring" },
        boots: { label: "Buty", ico: "speed" },
        ring2: { label: "Pierścień II", ico: "ring" }
      };

      const commonCount = eng.backpack.filter((it) => !it.isUnique && it.rarityKey === "common").length;

      // Filter & sort backpack by clean v0.3.5 categories
      const indexedBag = eng.backpack.map((item, origIdx) => ({ item, origIdx }));
      const filteredBag = indexedBag.filter(({ item }) => {
        if (this._bagFilterTab === "weapon") return item.slot === "weapon";
        if (this._bagFilterTab === "armor_group") return ["helmet", "armor", "boots", "shield"].includes(item.slot);
        if (this._bagFilterTab === "jewelry_group") return ["amulet", "ring"].includes(item.slot);
        if (this._bagFilterTab === "rare_plus") return item.isUnique || ["rare", "epic", "legendary"].includes(item.rarityKey);
        return true;
      });

      filteredBag.sort((a, b) => {
        if (this._bagSort === "newest") return b.origIdx - a.origIdx;
        if (this._bagSort === "rarity") {
          const ra = a.item.isUnique ? 4 : (rarityRank[a.item.rarityKey] || 0);
          const rb = b.item.isUnique ? 4 : (rarityRank[b.item.rarityKey] || 0);
          if (rb !== ra) return rb - ra;
          return this.getEffectiveStats(b.item).power - this.getEffectiveStats(a.item).power;
        }
        return this.getEffectiveStats(b.item).power - this.getEffectiveStats(a.item).power;
      });

      const isTwoHanded = st.weaponClass === "daggers" || st.weaponClass === "warhammer";
      const offhandHintLabel = isTwoHanded
        ? "Zablokowane (2R)"
        : st.weaponClass === "bow"
          ? "Kołczan"
          : st.weaponClass === "staff"
            ? "Fokus / Tarcza"
            : "Tarcza";

      const renderPaperdollSlot = (slotKey) => {
        const meta = slotDefs[slotKey];
        const it = eng.equipment[slotKey];
        const lockedOffhand = slotKey === "shield" && isTwoHanded && !it;
        const rcol = it ? it.color : (lockedOffhand ? "#f43f5e" : "#475569");
        const isJust = equippedSlot === slotKey;
        const hasTraits = Boolean(it?.isEmpowered || it?.power || it?.trait || it?.secondTrait || it?.isUnique);
        const subBadge = it?.slot === "weapon"
          ? (it.weaponClassName || wc.name)
          : (slotKey === "shield")
            ? (it?.weaponClassName || offhandHintLabel)
            : meta.label;
        const iLvlVal = it ? (it.itemLevel || 1) : 1;

        return `
          <div
            class="pd-slot equip-dropzone pd-${slotKey} ${it ? "has-item" : "is-empty"} ${lockedOffhand ? "is-locked-offhand" : ""} ${isJust ? "just-equipped" : ""} ${it?.isUnique ? "is-unique" : ""} ${it?.isEmpowered ? "is-empowered" : ""}"
            data-equip-drop="${slotKey}"
            data-tt-equipped="${slotKey}"
            style="--rcol:${rcol}"
            ${lockedOffhand ? `title="Twoja broń (${wc.name}) zajmuje obie ręce i zyskuje +18% obrażeń bazowych!"` : ""}
          >
            ${it ? `
              <img class="pd-item-img" src="${it.icon}" alt="${it.name}" draggable="false" />
              ${it.upgrade ? `<span class="pd-badge-up">+${it.upgrade}</span>` : ""}
              ${hasTraits ? `<span class="pd-badge-star">${it.isUnique ? "★" : it.isEmpowered ? "✦" : "◆"}</span>` : ""}
              <span class="pd-badge-ilvl ilvl-chip ${this.getIlvlTierClass(iLvlVal)}" title="Poziom Przedmiotu (iLvl ${iLvlVal})">i${iLvlVal}</span>
            ` : `
              <div class="pd-empty-ico">${this.ico(lockedOffhand ? "lock" : meta.ico, { size: 22, color: lockedOffhand ? "#fb7185" : "#64748b" })}</div>
            `}
            <span class="pd-slot-lbl">${subBadge}</span>
          </div>
        `;
      };

      const bagCountLabel = this._bagFilterTab !== "all"
        ? `${filteredBag.length} / ${eng.backpack.length}`
        : `${eng.backpack.length}`;

      box.innerHTML = `
        <div class="modal-head">
          <div class="modal-head-title">
            <h2>${this.ico("backpack", { size: 22 })} Ekwipunek Bohatera</h2>
            <span class="modal-gold-badge">${this.ico("gold", { size: 16 })} <span class="gold-txt">${eng.gold} Złota</span></span>
          </div>
          <button type="button" class="modal-close" data-close="1" title="Zamknij (ESC)">${this.ico("close", { size: 18 })}</button>
        </div>

        <div class="gear25-layout">
          <!-- LEFT COLUMN: 8-Slot Visual Hero Silhouette + Stats -->
          <div class="gear25-left">
            <div class="paperdoll-stage">
              <div class="paperdoll-silhouette-bg" aria-hidden="true">
                <div class="pd-crest-ring"></div>
                ${this.ico(wc.svgIcon || "sword", { size: 52, color: wc.accentColor || "#c99738" })}
                <span class="pd-class-tag" style="color:${wc.accentColor || "#fef08a"}">${wc.name}</span>
              </div>

              <div class="paperdoll-grid">
                <div class="pd-spacer-cell">
                  <span class="pd-lvl-chip">${this.ico("xp", { size: 12, color: "#e879f9" })} Poz. ${eng.level}/${MAX_PLAYER_LEVEL}</span>
                  ${(eng.skillPoints || 0) > 0 ? `<span class="pd-sp-chip" title="Zebrane Punkty pod nadchodzące Drzewko Umiejętności PoE">🌳 +${eng.skillPoints} pkt</span>` : ""}
                </div>
                ${renderPaperdollSlot("helmet")}
                ${renderPaperdollSlot("amulet")}

                ${renderPaperdollSlot("weapon")}
                ${renderPaperdollSlot("armor")}
                ${renderPaperdollSlot("shield")}

                ${renderPaperdollSlot("ring")}
                ${renderPaperdollSlot("boots")}
                ${renderPaperdollSlot("ring2")}
              </div>
            </div>

            ${wc && wc.classPassive ? `
              <div class="pd-passive-bar" style="--wcol:${wc.accentColor || "#fb923c"}">
                ${this.ico(wc.classPassive.svgIcon || wc.svgIcon || "sword", { size: 15, color: wc.accentColor || "#fb923c" })}
                <div>
                  <strong>${wc.classPassive.name}</strong>
                  ${Array.isArray(wc.classPassive.details) && wc.classPassive.details.length > 0
                    ? `<ul class="pd-passive-list">${wc.classPassive.details.map((d) => `<li>${d}</li>`).join("")}</ul>`
                    : `<span>${wc.classPassive.desc || wc.classPassive.shortDesc}</span>`}
                </div>
              </div>
            ` : ""}

            <div class="pd-stats-grid">
              <div class="pd-stat"><span>${this.ico("sword", { size: 13 })} Atak</span><strong>${st.attackDmg}</strong></div>
              <div class="pd-stat"><span>${this.ico("sparkle", { size: 13 })} Magia</span><strong>${st.spellPower}</strong></div>
              <div class="pd-stat"><span>${this.ico("heart", { size: 13 })} Życie</span><strong>${st.maxHp}</strong></div>
              <div class="pd-stat" title="Łączny Pancerz: ${st.armorRating} (Redukcja obrażeń: ${Math.round(st.dmgReduction * 100)}%)"><span>${this.ico("shield", { size: 13 })} Pancerz</span><strong>${st.armorRating} (${Math.round(st.dmgReduction * 100)}%)</strong></div>
              <div class="pd-stat"><span>${this.ico("target", { size: 13 })} Krytyk</span><strong>${Math.round(st.critChance * 100)}%</strong></div>
              <div class="pd-stat"><span>${this.ico("leech", { size: 13 })} Kradzież</span><strong>${Math.round(st.leech * 100)}%</strong></div>
              <div class="pd-stat"><span>${this.ico("speed", { size: 13 })} Bieg</span><strong>${Math.round((st.moveSpeed / 335) * 100)}%</strong></div>
              <div class="pd-stat"><span>${this.ico("clock", { size: 13 })} Szybsze Czary</span><strong>-${Math.round(st.cdrPct || 0)}%</strong></div>
              <div class="pd-stat" title="Pula Many i regeneracja na sekundę (Mikstura Many pod [R])"><span>${this.ico("mana", { size: 13 })} Mana</span><strong>${Math.round(st.maxMana || 0)} (${Number((st.manaRegen || 0).toFixed(1))}/s)</strong></div>
              <div class="pd-stat" title="Kradzież Many + Mana za zabicie wroga"><span>${this.ico("mana", { size: 13 })} Odzysk Many</span><strong>${Number(((st.manaLeechPct || 0)).toFixed(1))}% • +${Number((st.manaOnKill || 1.5).toFixed(1))}/kill</strong></div>
            </div>
            ${(() => {
              const rep = eng.computeBuildDpsReport();
              return `
                <div class="gear-dps-strip">
                  <div class="gear-dps-nums">
                    <div><span>DPS w Bossa</span><strong style="color:#fb923c">${this._formatBigNum(rep.totals.dpsSingle)}/s</strong></div>
                    <div><span>DPS w Hordę</span><strong style="color:#c084fc">${this._formatBigNum(rep.totals.dpsAoe)}/s</strong></div>
                    <div><span>Kombosy</span><strong style="color:#facc15">${rep.totals.activeCombosCount}</strong></div>
                  </div>
                  <button type="button" class="btn-dps-report-open" id="btn-gear-dps-report">
                    ${this.ico("crit", { size: 14, color: "#facc15" })} Pełny Raport Obrażeń i Kombosów
                  </button>
                </div>
              `;
            })()}
          </div>

          <!-- RIGHT COLUMN: Visual Icon Grid Backpack -->
          <div class="gear25-right">
            <div class="bag25-top-row">
              <h3 class="section-title">${this.ico("chest", { size: 16 })} Plecak (${bagCountLabel})</h3>
              <div class="bag-head-controls">
                <button type="button" class="btn-quick-sell" id="btn-sell-common" ${commonCount === 0 ? "disabled" : ""}>
                  ${this.ico("gold", { size: 13, color: "#cbd5e1" })} Sprzedaj Zwykłe (${commonCount})
                </button>
                <label class="autosell-toggle">
                  <input type="checkbox" class="sr-only" id="chk-autosell" ${eng.autoSellCommon ? "checked" : ""} />
                  <span class="gothic-switch" aria-hidden="true"></span>
                  <span>Auto-sprzedaż</span>
                </label>
              </div>
            </div>

            <div class="bag25-toolbar">
              <div class="filter-group">
                ${[
                  { id: "all", label: "Wszystkie" },
                  { id: "weapon", label: "Broń" },
                  { id: "armor_group", label: "Pancerz" },
                  { id: "jewelry_group", label: "Biżuteria" },
                  { id: "rare_plus", label: "Rzadkie+", col: "#60a5fa" }
                ].map((f) => `<button type="button" class="filter-pill ${this._bagFilterTab === f.id ? "active" : ""}" ${f.col ? `style="--fcol:${f.col}"` : ""} data-filter-tab="${f.id}">${f.label}</button>`).join("")}
              </div>
              <div class="filter-group">
                ${[
                  { id: "power", label: "Moc" },
                  { id: "rarity", label: "Rzadkość" },
                  { id: "newest", label: "Nowe" }
                ].map((s) => `<button type="button" class="filter-pill ${this._bagSort === s.id ? "active" : ""}" data-bag-sort="${s.id}">${s.label}</button>`).join("")}
              </div>
            </div>

            <div class="bag25-scroll-box">
              ${eng.backpack.length === 0
                ? `<div class="empty-msg">Plecak jest pusty — pokonuj hordy, Czempionów i Bossów, aby zdobyć łupy!</div>`
                : filteredBag.length === 0
                  ? `<div class="empty-msg">Brak przedmiotów w wybranej zakładce.</div>`
                  : `<div class="bag-icon-grid">
                      ${filteredBag.map(({ item: it }) => {
                        const cmp = this.compareToEquipped(it);
                        const hasTraits = Boolean(it.isEmpowered || it.power || it.trait || it.secondTrait || it.isUnique);
                        const offhandChk = it.slot === "shield" ? eng.canEquipOffhand(it) : { ok: true };
                        const reqLvl = Number.isFinite(it.reqLevel) ? it.reqLevel : 1;
                        const tooHighLvl = reqLvl > (eng.level || 1);
                        const incompatible = !offhandChk.ok || tooHighLvl;
                        const lockReason = tooHighLvl ? `Wymagany poziom ${reqLvl}` : offhandChk.reason;
                        const iLvlVal = it.itemLevel || 1;
                        return `
                          <div
                            role="button"
                            tabindex="0"
                            class="bag-tile bag-draggable ${cmp.isUpgrade && !incompatible ? "is-upgrade" : ""} ${incompatible ? "is-incompatible" : ""} ${it.isUnique ? "is-unique" : ""} ${it.isEmpowered ? "is-empowered" : ""} rarity-${it.isUnique ? "unique" : it.rarityKey}"
                            draggable="true"
                            data-drag-item="${it.id}"
                            data-drag-slot="${it.slot}"
                            style="--rcol:${it.color}"
                          >
                            <img src="${it.icon}" alt="${it.name}" draggable="false" />
                            ${incompatible
                              ? `<span class="tile-ind tile-locked" title="${lockReason}">${tooHighLvl ? `🔒${reqLvl}` : "🔒"}</span>`
                              : cmp.isEmptySlot
                                ? `<span class="tile-ind tile-empty" title="Pusty slot">+</span>`
                                : cmp.isUpgrade
                                  ? `<span class="tile-ind tile-up" title="Lepsze od założonego">▲</span>`
                                  : ""}
                            ${hasTraits ? `<span class="tile-star">${it.isUnique ? "★" : "✦"}</span>` : ""}
                            <span class="tile-ilvl ilvl-chip ${this.getIlvlTierClass(iLvlVal)}" title="Poziom Przedmiotu (iLvl ${iLvlVal})">i${iLvlVal}</span>
                            ${it.upgrade ? `<span class="tile-up-lvl">+${it.upgrade}</span>` : ""}
                          </div>
                        `;
                      }).join("")}
                    </div>`}
            </div>

            <div id="gear-sell-dropzone" class="sell-dropzone compact-sell">
              ${this.ico("bag_coin", { size: 18, color: "#facc15" })}
              <div class="sell-dropzone-text">
                <strong>Strefa Sprzedaży</strong>
                <span id="sell-dropzone-sub">LPM: Załóż • PPM (prawoklik): Szybka sprzedaż • Przeciągnij tutaj aby sprzedać</span>
              </div>
            </div>

            <div id="gear-feedback" class="modal-feedback-bar ${this._gearFeedback ? (this._gearFeedback.ok ? "is-success" : "is-error") : ""}">
              ${this._gearFeedback ? `${this.ico(this._gearFeedback.ok ? "check" : "warning", { size: 14, color: this._gearFeedback.ok ? "#86efac" : "#fb7185" })}<span>${this._gearFeedback.msg}</span>` : ""}
            </div>
          </div>
        </div>

        <div class="modal-footer-row">
          <div class="modal-roadmap-note">${this.ico("sparkle", { size: 14, color: "#c99738" })}<span>Najedź po porównanie • LPM zakłada / zdejmuje • PPM sprzedaje z plecaka</span></div>
          <button type="button" class="btn-danger-outline ${this._confirmReset ? "confirming" : ""}" id="btn-reset-run">
            ${this.ico("reset", { size: 15, color: this._confirmReset ? "#fff" : "#fca5a5" })}
            ${this._confirmReset ? "Kliknij ponownie, aby zacząć od nowa!" : "Nowa Przygoda (Wybierz Broń)"}
          </button>
        </div>
      `;

      // Attach PoE floating hover tooltips + LPM/PPM unequip to all 8 equipped slots
      const doUnequipSlot = (slotKey) => {
        const it = eng.equipment[slotKey];
        if (!it) return;
        this.hideTooltip();
        if (eng.unequipSlot(slotKey)) {
          this._gearFeedback = { ok: true, msg: `Zdjęto do plecaka: ${it.name}` };
          this.showToast(`Zdjęto do plecaka: ${it.name}`, "bag", "#93c5fd");
        } else {
          const err = eng.lastEquipError || "Nie można zdjąć tego przedmiotu.";
          this._gearFeedback = { ok: false, msg: err };
          this.showToast(err, "warning", "#fb7185");
          this.renderGearModal(box);
        }
      };

      box.querySelectorAll("[data-tt-equipped]").forEach((el) => {
        const slotKey = el.dataset.ttEquipped;
        this.attachTooltipEvents(el, () => {
          const it = eng.equipment[slotKey];
          return it ? this.buildItemTooltipHtml(it, { isEquipped: true }) : "";
        });
        el.addEventListener("click", () => {
          if (eng.equipment[slotKey]) doUnequipSlot(slotKey);
        });
        el.addEventListener("contextmenu", (e) => {
          e.preventDefault();
          if (eng.equipment[slotKey]) doUnequipSlot(slotKey);
        });
      });

      // Drag & Drop Helpers for Equipment 2.5 (8-slot silhouette + Sell Zone)
      const sellZone = box.querySelector("#gear-sell-dropzone");
      const sellSub = box.querySelector("#sell-dropzone-sub");
      const canDropInSlot = (itemSlot, targetSlot, itemObj = null) => {
        if (itemSlot === "ring") return targetSlot === "ring" || targetSlot === "ring2";
        if (itemSlot === "shield" && targetSlot === "shield" && itemObj) {
          return eng.canEquipOffhand(itemObj).ok;
        }
        return itemSlot === targetSlot;
      };
      const clearGearDragVisuals = () => {
        this._draggingItem = null;
        box.querySelectorAll(".bag-draggable.is-dragging").forEach((el) => el.classList.remove("is-dragging"));
        box.querySelectorAll(".equip-dropzone").forEach((el) => el.classList.remove("drop-ready", "drop-hover"));
        if (sellZone) sellZone.classList.remove("drop-ready", "drop-hover");
        if (sellSub) sellSub.textContent = "LPM: Załóż • PPM (prawoklik): Szybka sprzedaż • Przeciągnij tutaj aby sprzedać";
      };

      const doEquipItem = (it, explicitSlot = null) => {
        if (!it) return;
        this.hideTooltip();
        const targetSlot = explicitSlot || (it.slot === "ring" ? (!eng.equipment.ring ? "ring" : (!eng.equipment.ring2 ? "ring2" : "ring")) : it.slot);
        if (eng.equipItemById(it.id, explicitSlot)) {
          this._justEquippedSlot = targetSlot;
          this._gearFeedback = { ok: true, msg: `Założono: ${it.name}` };
          this.showToast(`Założono: ${it.name}`, "check", "#86efac");
        } else {
          const err = eng.lastEquipError || "Nie można założyć tego przedmiotu z obecną bronią.";
          this._gearFeedback = { ok: false, msg: err };
          this.showToast(err, "warning", "#fb7185");
          this.renderGearModal(box);
        }
      };

      const doSellItem = (it) => {
        if (!it) return;
        this.hideTooltip();
        const val = getItemSellValue(it);
        this._gearFeedback = { ok: true, msg: `Sprzedano ${it.name} za +${val} Złota.` };
        if (eng.sellItemById(it.id)) {
          this.showToast(`Sprzedano za +${val} Złota`, "gold", "#facc15");
        }
      };

      box.querySelectorAll(".bag-draggable").forEach((tile) => {
        const itemId = tile.dataset.dragItem;
        const getItem = () => eng.backpack.find((x) => x.id === itemId);

        this.attachTooltipEvents(tile, () => {
          const it = getItem();
          return it ? this.buildItemTooltipHtml(it, { isEquipped: false }) : "";
        });

        // 1-click quick equip!
        tile.addEventListener("click", () => doEquipItem(getItem()));

        // Right-click (contextmenu) instant quick-sell!
        tile.addEventListener("contextmenu", (e) => {
          e.preventDefault();
          doSellItem(getItem());
        });

        tile.addEventListener("dragstart", (e) => {
          const it = getItem();
          if (!it) return;
          this.hideTooltip();
          this._draggingItem = it;
          tile.classList.add("is-dragging");
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", JSON.stringify({ kind: "item", itemId: it.id, slot: it.slot }));
          }
          box.querySelectorAll("[data-equip-drop]").forEach((z) => {
            if (canDropInSlot(it.slot, z.dataset.equipDrop, it)) z.classList.add("drop-ready");
          });
          if (sellZone) {
            const sellVal = getItemSellValue(it);
            sellZone.classList.add("drop-ready");
            if (sellSub) sellSub.innerHTML = `Upuść <strong>${it.name}</strong>, aby sprzedać za <strong>+${sellVal} Złota</strong>`;
          }
        });

        tile.addEventListener("dragend", () => clearGearDragVisuals());
      });

      box.querySelectorAll("[data-equip-drop]").forEach((zone) => {
        const slot = zone.dataset.equipDrop;
        zone.addEventListener("dragenter", (e) => {
          if (this._draggingItem && canDropInSlot(this._draggingItem.slot, slot, this._draggingItem)) {
            e.preventDefault();
            zone.classList.add("drop-hover");
          }
        });
        zone.addEventListener("dragover", (e) => {
          if (this._draggingItem && canDropInSlot(this._draggingItem.slot, slot, this._draggingItem)) {
            e.preventDefault();
            if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
            zone.classList.add("drop-hover");
          }
        });
        zone.addEventListener("dragleave", (e) => {
          if (!zone.contains(e.relatedTarget)) zone.classList.remove("drop-hover");
        });
        zone.addEventListener("drop", (e) => {
          e.preventDefault();
          let itemId = this._draggingItem?.id;
          if (!itemId && e.dataTransfer) {
            try {
              const parsed = JSON.parse(e.dataTransfer.getData("text/plain"));
              if (parsed.kind === "item") itemId = parsed.itemId;
            } catch (_) {}
          }
          const it = eng.backpack.find((x) => x.id === itemId);
          clearGearDragVisuals();
          if (!it) return;
          if (it.slot !== slot && !(it.slot === "ring" && (slot === "ring" || slot === "ring2"))) return;
          doEquipItem(it, slot);
        });
      });

      if (sellZone) {
        sellZone.addEventListener("dragenter", (e) => {
          if (this._draggingItem) {
            e.preventDefault();
            sellZone.classList.add("drop-hover");
          }
        });
        sellZone.addEventListener("dragover", (e) => {
          e.preventDefault();
          if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
          sellZone.classList.add("drop-hover");
        });
        sellZone.addEventListener("dragleave", (e) => {
          if (!sellZone.contains(e.relatedTarget)) sellZone.classList.remove("drop-hover");
        });
        sellZone.addEventListener("drop", (e) => {
          e.preventDefault();
          let itemId = this._draggingItem?.id;
          if (!itemId && e.dataTransfer) {
            try {
              const parsed = JSON.parse(e.dataTransfer.getData("text/plain"));
              if (parsed.kind === "item") itemId = parsed.itemId;
            } catch (_) {}
          }
          const it = eng.backpack.find((x) => x.id === itemId);
          clearGearDragVisuals();
          doSellItem(it);
        });
      }

      // Filter & Sort buttons
      box.querySelectorAll("[data-filter-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this._bagFilterTab = btn.dataset.filterTab;
          this.renderGearModal(box);
        });
      });
      box.querySelectorAll("[data-bag-sort]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this._bagSort = btn.dataset.bagSort;
          this.renderGearModal(box);
        });
      });

      box.querySelector("#btn-gear-dps-report")?.addEventListener("click", () => {
        this._dpsReportTab = "overview";
        this.openModal = "dps_report";
        this.renderActiveModal();
      });

      box.querySelector("#btn-sell-common")?.addEventListener("click", () => {
        const res = eng.sellFilteredBackpack("common");
        if (res.count > 0) {
          this._gearFeedback = { ok: true, msg: `Sprzedano ${res.count} Zwykłych przedmiotów za +${res.gold} Złota!` };
          this.showToast(`Sprzedano ${res.count} Zwykłych (+${res.gold} Złota)`, "gold", "#facc15");
        }
      });

      box.querySelector("#chk-autosell")?.addEventListener("change", (e) => {
        eng.autoSellCommon = e.target.checked;
        eng.save();
        this.showToast(
          eng.autoSellCommon ? "Włączono auto-sprzedaż Zwykłych przedmiotów" : "Wyłączono auto-sprzedaż Zwykłych przedmiotów",
          "gold",
          "#facc15"
        );
      });

      box.querySelector("#btn-reset-run")?.addEventListener("click", () => {
        if (!this._confirmReset) {
          this._confirmReset = true;
          this.renderGearModal(box);
          return;
        }
        eng.resetRun();
      });
    }

    renderGothicPicker({ key, value, options, accentColor }) {
      const active = options.find((o) => o.value === value) || options[0];
      const isOpen = this._openPickerKey === key;
      return `
        <div class="gothic-picker ${isOpen ? "is-open" : ""}" style="--rc:${accentColor || "#c99738"}">
          <button type="button" class="gothic-picker-trigger" data-picker-toggle="${key}" aria-expanded="${isOpen}">
            <span class="gothic-picker-val">
              ${active?.icon ? `<img src="${active.icon}" alt="" />` : ""}
              <span>${active ? active.label : "Wybierz"}</span>
            </span>
            <span class="picker-chev">${this.ico("chevron_down", { size: 15, color: "#c4bdd4" })}</span>
          </button>
          <div class="gothic-picker-menu" role="listbox">
            ${options.map((o) => `
              <button
                type="button"
                class="gothic-picker-opt ${o.value === value ? "selected" : ""}"
                data-picker-key="${key}"
                data-picker-val="${o.value}"
              >
                <div class="opt-top">
                  <span class="opt-top-left">
                    ${o.icon ? `<img src="${o.icon}" alt="" />` : ""}
                    <span style="color:${o.color || "#f6f2ea"}">${o.label}</span>
                  </span>
                  ${o.badge ? `<span class="tier-chip" style="--rc:${o.color || "#facc15"}">${o.badge}</span>` : ""}
                </div>
                ${o.sub ? `<span class="opt-sub">${o.sub}</span>` : ""}
              </button>
            `).join("")}
          </div>
        </div>
      `;
    }

    renderSpellsModal(box) {
      const eng = this.engine;
      const st = eng.getHeroStats();
      const justSocketed = this._justSocketed;
      this._justSocketed = null;
      this.hideTooltip();

      const socketMeta = [
        { slotKey: "skill", accepts: "skill", label: "ZAKLĘCIE", emptyLbl: "Wstaw Zaklęcie", themeClass: "sock-violet", themeColor: "#c084fc", ico: "spells" },
        { slotKey: 0, accepts: "support", label: "WSPARCIE 1", emptyLbl: "Dowolne Wsparcie", themeClass: "sock-universal", themeColor: "#38bdf8", ico: "rune" },
        { slotKey: 1, accepts: "support", label: "WSPARCIE 2", emptyLbl: "Dowolne Wsparcie", themeClass: "sock-universal", themeColor: "#2dd4bf", ico: "rune" },
        { slotKey: 2, accepts: "support", label: "WSPARCIE 3", emptyLbl: "Dowolne Wsparcie", themeClass: "sock-universal", themeColor: "#fbbf24", ico: "rune" }
      ];

      const getGemDef = (g) => (g.kind === "skill" ? SPELLS[g.gemId] : RUNES[g.gemId]);
      const gemFitsAccepts = (gemKind, accepts) => (accepts === "skill" ? gemKind === "skill" : gemKind !== "skill");
      const canFuseGem = (g) => {
        if (!g || (g.tier || 1) >= MAX_GEM_TIER) return false;
        return eng.gemStash.some(
          (m) => m.uid !== g.uid && m.kind === g.kind && m.gemId === g.gemId && m.tier === g.tier && m.equippedChain === null
        );
      };

      // True PoE Stash: ONLY free (unequipped) gems live in Stash! Equipped gems live physically in their sockets!
      const freeGems = (eng.gemStash || []).filter((g) => g.equippedChain === null || g.equippedChain === undefined);
      const stashList = freeGems.filter((g) => this._gemFilter === "all" || g.kind === this._gemFilter);
      const kindOrder = { skill: 0, trigger: 1, delivery: 2, effect: 3 };
      const sortedStash = [...stashList].sort((a, b) => {
        const ka = kindOrder[a.kind] ?? 9;
        const kb = kindOrder[b.kind] ?? 9;
        if (ka !== kb) return ka - kb;
        if ((b.tier || 1) !== (a.tier || 1)) return (b.tier || 1) - (a.tier || 1);
        return String(a.uid).localeCompare(String(b.uid));
      });

      const activeSelected = this._selectedGem;
      const selectedGemObj = activeSelected ? eng.getGemByUid(activeSelected.uid) : null;
      const selectedDef = selectedGemObj ? getGemDef(selectedGemObj) : null;

      const totalSkills = (eng.gemStash || []).filter((g) => g.kind === "skill").length;
      const totalSupports = (eng.gemStash || []).length - totalSkills;
      const buildRep = eng.computeBuildDpsReport();

      box.innerHTML = `
        <div class="modal-head">
          <div class="modal-head-title">
            <h2>${this.ico("spells", { size: 22 })} Łańcuchy Zaklęć i Klejnoty</h2>
            <span class="modal-gem-counter">${this.ico("spells", { size: 14, color: "#c084fc" })} Zaklęcia: ${totalSkills} • ${this.ico("rune", { size: 14, color: "#2dd4bf" })} Wsparcia: ${totalSupports} • Wolne: ${freeGems.length}</span>
          </div>
          <div class="modal-head-actions">
            <button type="button" class="btn-dps-report-mini" id="btn-spells-dps-report" title="Otwórz pełny raport obrażeń, ekwipunku i kombosów">
              ${this.ico("crit", { size: 14, color: "#facc15" })} Raport DPS (${this._formatBigNum(buildRep.totals.dpsSingle)}/s)
            </button>
            <button type="button" class="modal-close" data-close="1" title="Zamknij (ESC)">${this.ico("close", { size: 18 })}</button>
          </div>
        </div>

        <div class="spells-live-summary-bar">
          <span class="sls-pill"><strong>DPS Zaklęć:</strong> <span style="color:#fb923c">${this._formatBigNum(buildRep.totals.spellsDpsSingle)}/s Boss</span> • <span style="color:#c084fc">${this._formatBigNum(buildRep.chains.reduce((a, c) => a + (c?.dpsAoe || 0), 0))}/s Horda</span></span>
          <span class="sls-pill sls-mana-${buildRep.mana.status}"><strong>Mana:</strong> ${buildRep.mana.costPerSec}/s zużycia vs ${buildRep.mana.regen}/s regeneracji</span>
          <span class="sls-pill"><strong>Aktywne Kombosy:</strong> <span style="color:#facc15">${buildRep.totals.activeCombosCount}</span></span>
        </div>

        <p class="modal-desc">
          Każde z <strong>3 Gniazd Wsparcia</strong> jest uniwersalne — łącz <strong>2 identyczne klejnoty aż do [T${MAX_GEM_TIER}]</strong>!
          Każdy poziom Klejnotu Zaklęcia (<strong>T2 → T5</strong>) odblokowuje unikalną ewolucję (najedź myszką, aby zobaczyć pełną drabinkę). Prawoklik lub <strong>×</strong> zwraca klejnot do skrytki.
        </p>

        <div class="poe-chains-list">
          ${eng.spellSlots.map((slot, chainIdx) => {
            if (!slot.unlocked) {
              return `
                <div class="poe-chain-row locked">
                  ${this.ico("lock", { size: 18, color: "#94a3b8" })}
                  <strong>Łańcuch #${chainIdx + 1}</strong>
                  <span>Odblokujesz automatycznie na <strong>Poziomie ${slot.unlockLevel}</strong> (masz Poz. ${eng.level})</span>
                </div>
              `;
            }

            const sp = slot.spellId ? SPELLS[slot.spellId] : null;
            const chRep = buildRep.chains[chainIdx];
            const effCd = chRep && !chRep.empty ? chRep.realCdSingle.toFixed(2) : (sp ? eng.getEffectiveSpellCd(slot, st).toFixed(2) : null);
            const rowSurged = justSocketed && justSocketed.chainIdx === chainIdx;
            const supUids = Array.isArray(slot.supportUids) ? slot.supportUids : [slot.triggerUid, slot.deliveryUid, slot.effectUid];

            const renderSocket = (m) => {
              const uid = m.slotKey === "skill" ? slot.skillUid : supUids[m.slotKey];
              const gem = uid ? eng.getGemByUid(uid) : null;
              const def = gem ? getGemDef(gem) : null;
              const isJust = rowSurged && String(justSocketed.socketSlot) === String(m.slotKey);
              const isSelectTarget = selectedGemObj && gemFitsAccepts(selectedGemObj.kind, m.accepts) && selectedGemObj.uid !== uid;
              const isSelectedSelf = selectedGemObj && selectedGemObj.uid === uid;
              const gemCatCol = gem ? (gem.kind === "skill" ? "#c084fc" : gem.kind === "trigger" ? "#fbbf24" : gem.kind === "delivery" ? "#38bdf8" : "#2dd4bf") : m.themeColor;
              const gemCol = def?.color || gemCatCol;
              const isSkillSocket = m.accepts === "skill" || (gem && gem.kind === "skill");
              const gemShapeCls = isSkillSocket ? "is-skill-gem" : "is-support-gem";
              const gemTag = gem ? (gem.kind === "skill" ? "★ ZAKLĘCIE" : gem.kind === "trigger" ? "⚡ RYTM" : gem.kind === "delivery" ? "📐 KSZTAŁT" : "✦ EFEKT") : (isSkillSocket ? "★ " + m.label : m.label);

              return `
                <div
                  class="poe-socket socket-dropzone ${m.themeClass} ${gemShapeCls} ${gem ? "is-filled" : "is-empty"} ${isJust ? "just-socketed" : ""} ${isSelectTarget ? "drop-ready click-target" : ""} ${isSelectedSelf ? "is-selected" : ""}"
                  ${gem ? `draggable="true" data-socket-gem-uid="${gem.uid}" data-socket-gem-kind="${gem.kind}"` : ""}
                  data-drop-chain="${chainIdx}"
                  data-drop-slot="${m.slotKey}"
                  data-accepts="${m.accepts}"
                  ${gem ? `data-tt-gem-uid="${gem.uid}"` : ""}
                  style="--sock-col:${gem ? gemCatCol : m.themeColor};--gem-col:${gemCol}"
                >
                  <div class="poe-sock-top">
                    <span class="poe-sock-lbl">${gemTag}</span>
                    ${gem ? `
                      <div class="poe-sock-actions">
                        ${canFuseGem(gem) ? `<button type="button" class="socket-fuse-mini" data-fuse-uid="${gem.uid}" title="Połącz z duplikatem w Skrytce → T${(gem.tier || 1) + 1}">⚡ T${(gem.tier || 1) + 1}</button>` : ""}
                        <span class="tier-chip t${gem.tier || 1}" style="--rc:${gemCol}">T${gem.tier || 1}</span>
                        <button type="button" class="socket-unsocket-btn" data-unsocket-chain="${chainIdx}" data-unsocket-slot="${m.slotKey}" title="Zwróć do skrytki">×</button>
                      </div>
                    ` : ""}
                  </div>
                  ${gem && def ? `
                    <div class="poe-sock-body">
                      <div class="poe-sock-orb ${gemShapeCls}" style="--orb-col:${gemCol}">
                        <img src="${def.icon}" alt="${def.name}" draggable="false" />
                      </div>
                      <strong class="poe-sock-name" style="color:${gemCol}">${def.name}</strong>
                    </div>
                  ` : `
                    <div class="poe-sock-empty-body">
                      ${this.ico(m.ico, { size: 18, color: m.themeColor })}
                      <span>${m.emptyLbl}</span>
                    </div>
                  `}
                </div>
              `;
            };

            const chainCalcStrip = chRep && !chRep.empty ? (
              chRep.isSupportUtility ? `
                <div class="poe-chain-dps-strip">
                  <span class="pcd-chip pcd-heal">💚 Leczenie: <strong>+${chRep.healAmt} HP</strong> (+${chRep.hps}/s)</span>
                  <span class="pcd-chip">🛡️ Bariera: <strong>+${chRep.barrierAmt}</strong></span>
                  ${(chRep.healIsOffensive || chRep.dpsSingle > 0 || chRep.dpsAoe > 0)
                    ? `<span class="pcd-chip pcd-boss">✨ Święty DPS: <strong>${this._formatBigNum(chRep.dpsSingle)}/s</strong> <em style="color:#c084fc">(${this._formatBigNum(chRep.dpsAoe)}/s AoE)</em></span>`
                    : ""}
                  <span class="pcd-chip">💧 Mana: <strong>${chRep.isBloodSacrifice ? "0 (HP)" : `${chRep.manaCost} (${chRep.manaPerSec}/s)`}</strong></span>
                </div>
              ` : `
                <div class="poe-chain-dps-strip">
                  <span class="pcd-chip">⚔️ Cios: <strong>${this._formatBigNum(chRep.rawHit)}</strong> <em style="color:#facc15">(Kryt ${this._formatBigNum(chRep.critHit)}!)</em></span>
                  <span class="pcd-chip pcd-boss">🎯 Boss: <strong>${this._formatBigNum(chRep.dpsSingle)}/s</strong></span>
                  <span class="pcd-chip pcd-aoe">💥 Horda: <strong>${this._formatBigNum(chRep.dpsAoe)}/s</strong></span>
                  <span class="pcd-chip pcd-deliv">${chRep.deliverySummary}</span>
                  ${chRep.supportCount > 0 ? `<span class="pcd-chip pcd-boost">✨ Wsparcia: <strong>${chRep.supportGainPct >= 0 ? "+" : ""}${chRep.supportGainPct}%</strong></span>` : ""}
                </div>
              `
            ) : "";

            const chainManaCost = chRep && !chRep.empty
              ? (chRep.isBloodSacrifice ? 0 : chRep.manaCost)
              : (sp ? sp.manaCost : 0);
            const chainManaTitle = chRep && !chRep.empty
              ? (chRep.isBloodSacrifice
                ? "Krwawa Ofiara: 0 Many (koszt 6% Maks. HP)"
                : `Koszt Many: ${chRep.manaCost} (bazowo ${chRep.baseManaCost} × ${(chRep.manaMul || 1).toFixed(2)})`)
              : "Koszt Many";

            return `
              <div class="poe-chain-row ${rowSurged ? "row-surged" : ""} ${sp ? "has-skill" : "no-skill"}" style="--sp-col:${sp ? sp.color : "#64748b"}">
                <div class="poe-chain-main">
                  <div class="poe-chain-meta">
                    <span class="poe-chain-num">#${chainIdx + 1}</span>
                    ${sp ? `
                      <span class="poe-chain-cd" title="Realny czas odnowienia z rytmem i skróceniem (min. 0.45s)">${this.ico("clock", { size: 12, color: "#fef08a" })} <strong>${effCd}s</strong></span>
                      <span class="poe-chain-mana" title="${chainManaTitle}">${this.ico("mana", { size: 12, color: "#38bdf8" })} ${chainManaCost}</span>
                    ` : `<span class="poe-chain-empty-tag">Brak Zaklęcia</span>`}
                  </div>

                  <div class="poe-socket-strip ${rowSurged ? "energy-surge" : ""}">
                    ${renderSocket(socketMeta[0])}
                    <div class="poe-link-bar ${slot.skillUid && supUids[0] ? "is-lit" : ""}" aria-hidden="true"><span></span></div>
                    ${renderSocket(socketMeta[1])}
                    <div class="poe-link-bar ${slot.skillUid && supUids[1] ? "is-lit" : ""}" aria-hidden="true"><span></span></div>
                    ${renderSocket(socketMeta[2])}
                    <div class="poe-link-bar ${slot.skillUid && supUids[2] ? "is-lit" : ""}" aria-hidden="true"><span></span></div>
                    ${renderSocket(socketMeta[3])}
                  </div>
                </div>
                ${chainCalcStrip}
              </div>
            `;
          }).join("")}
        </div>

        <div class="gem-stash-panel" id="gem-stash-dropzone">
          <div class="gem-stash-head">
            <h3 class="section-title">${this.ico("rune", { size: 16, color: "#2dd4bf" })} Skrytka Wolnych Klejnotów (${sortedStash.length})</h3>
            <div class="gem-filter-tabs">
              ${[
                { id: "all", label: "Wszystkie", col: "#fef08a" },
                { id: "skill", label: "Zaklęcia", col: "#c084fc" },
                { id: "trigger", label: "Rytm", col: "#fbbf24" },
                { id: "delivery", label: "Kształt", col: "#38bdf8" },
                { id: "effect", label: "Efekty", col: "#2dd4bf" }
              ].map((t) => `
                <button type="button" class="gem-tab-btn ${this._gemFilter === t.id ? "active" : ""}" style="--tcol:${t.col}" data-gem-filter="${t.id}">
                  ${t.label}
                </button>
              `).join("")}
            </div>
          </div>

          ${selectedGemObj && selectedDef ? `
            <div class="gem-select-banner">
              ${this.ico("sparkle", { size: 14, color: "#fef08a" })}
              <span>Wybrano <strong>${selectedDef.name} [T${selectedGemObj.tier}]</strong> — kliknij podświetlone gniazdo powyżej, aby wsadzić lub zamienić!</span>
              <button type="button" class="gem-cancel-sel" id="btn-cancel-gem-sel">Anuluj</button>
            </div>
          ` : ""}

          <div class="gem-stash-compact-scroll">
            ${freeGems.length === 0
              ? `<div class="empty-msg">${(eng.gemStash || []).length === 0
                  ? "Skrytka jest pusta — pokonuj hordy, Czempionów i Bossów, aby zdobyć pierwsze Klejnoty Zaklęć i Wsparcia!"
                  : "Wszystkie Twoje klejnoty są obecnie osadzone w łańcuchach! Przeciągnij klejnot z gniazda tutaj (lub prawokliknij), aby go wyjąć."}</div>`
              : sortedStash.length === 0
                ? `<div class="empty-msg">Brak wolnych klejnotów w tej kategorii.</div>`
                : `<div class="gem-instance-grid">
                    ${sortedStash.map((g) => {
                      const def = getGemDef(g);
                      if (!def) return "";
                      const tier = g.tier || 1;
                      const isSkillGem = g.kind === "skill";
                      const gemShapeCls = isSkillGem ? "is-skill-gem" : "is-support-gem";
                      const catCol = isSkillGem ? "#c084fc" : g.kind === "trigger" ? "#fbbf24" : g.kind === "delivery" ? "#38bdf8" : "#2dd4bf";
                      const catShort = isSkillGem ? "★ ZAKLĘCIE" : g.kind === "trigger" ? "⚡ RYTM" : g.kind === "delivery" ? "📐 KSZTAŁT" : "✦ EFEKT";
                      const isSelected = selectedGemObj && selectedGemObj.uid === g.uid;
                      const fusable = canFuseGem(g);
                      const gPrev = eng.computeGemDamagePreview(g, st);
                      let gemDmgBadge = "";
                      if (g.kind === "skill" && gPrev?.standalone) {
                        const m = gPrev.standalone;
                        gemDmgBadge = m.isSupportUtility
                          ? `<div class="gem-inst-dmg is-heal">💚 +${m.healAmt} HP • ${m.hps}/s${(m.healIsOffensive || m.dpsSingle > 0) ? ` • ✨ ${this._formatBigNum(m.dpsSingle)}/s` : ""}</div>`
                          : `<div class="gem-inst-dmg">⚔️ <strong>${this._formatBigNum(m.rawHit)}</strong> obr. • <span>${this._formatBigNum(m.dpsSingle)}/s</span></div>`;
                      } else if (gPrev) {
                        const best = gPrev.bestImpact;
                        if (best && best.isSupportUtility && (best.deltaHeal || best.deltaBarrier)) {
                          const hTxt = best.deltaHeal ? `+${best.deltaHeal} HP` : "";
                          const bTxt = best.deltaBarrier ? `+${best.deltaBarrier} Bar.` : "";
                          gemDmgBadge = `<div class="gem-inst-dmg is-heal">🔗 #${best.chainIdx + 1}: <strong>${[hTxt, bTxt].filter(Boolean).join(" • ")}</strong></div>`;
                        } else if (best && (best.deltaSingle !== 0 || best.deltaAoe !== 0)) {
                          const sSign = best.deltaSingle >= 0 ? "+" : "";
                          gemDmgBadge = `<div class="gem-inst-dmg is-sup">🔗 #${best.chainIdx + 1}: <strong>${sSign}${this._formatBigNum(best.deltaSingle)}/s</strong>${best.deltaAoe > best.deltaSingle ? ` • AoE +${this._formatBigNum(best.deltaAoe)}/s` : ""}</div>`;
                        } else if (gPrev.shortStat) {
                          gemDmgBadge = `<div class="gem-inst-dmg is-sup">${gPrev.shortStat}</div>`;
                        }
                      }

                      return `
                        <div
                          class="gem-inst-tile ${gemShapeCls} ${isSelected ? "is-selected" : ""}"
                          draggable="true"
                          data-gem-uid="${g.uid}"
                          data-gem-kind="${g.kind}"
                          data-tt-gem-uid="${g.uid}"
                          style="--gcol:${def.color || catCol};--sc:${catCol}"
                        >
                          <div class="gem-inst-top">
                            <div class="gem-inst-ico ${gemShapeCls}" style="--orb-col:${def.color || catCol}">
                              <img src="${def.icon}" alt="${def.name}" draggable="false" />
                            </div>
                            <div class="gem-inst-info">
                              <div class="gem-inst-badges">
                                <span class="gem-cat-mini ${gemShapeCls}" style="--sc:${catCol}">${catShort}</span>
                                <span class="tier-chip t${tier}" style="--rc:${def.color || catCol}">T${tier}</span>
                              </div>
                              <strong class="gem-inst-name" style="color:${def.color || catCol}">${def.name}</strong>
                            </div>
                          </div>
                          ${gemDmgBadge}
                          ${fusable ? `
                            <button type="button" class="btn-fuse-gem" data-fuse-uid="${g.uid}">
                              ${this.ico("sparkle", { size: 12, color: "#fef08a" })} Połącz 2× [T${tier}] → [T${tier + 1}]
                            </button>
                          ` : ""}
                        </div>
                      `;
                    }).join("")}
                  </div>`}
          </div>
        </div>
      `;

      box.querySelector("#btn-spells-dps-report")?.addEventListener("click", () => {
        this._dpsReportTab = "spells";
        this.openModal = "dps_report";
        this.renderActiveModal();
      });

      // Floating PoE tooltips on every socketed gem AND every stash gem
      box.querySelectorAll("[data-tt-gem-uid]").forEach((el) => {
        const uid = el.dataset.ttGemUid;
        this.attachTooltipEvents(el, () => {
          const g = eng.getGemByUid(uid);
          return g ? this.buildGemTooltipHtml(g) : "";
        });
      });

      // Filter tabs
      box.querySelectorAll("[data-gem-filter]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this._gemFilter = btn.dataset.gemFilter;
          this.renderSpellsModal(box);
        });
      });

      box.querySelector("#btn-cancel-gem-sel")?.addEventListener("click", () => {
        this._selectedGem = null;
        this.renderSpellsModal(box);
      });

      // Fuse duplicate gems buttons
      box.querySelectorAll("[data-fuse-uid]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.hideTooltip();
          const uid = btn.dataset.fuseUid;
          const res = eng.fuseDuplicateGems(uid);
          if (res.ok && res.gem) {
            const def = getGemDef(res.gem);
            this._selectedGem = null;
            this.showToast(`Połączono: ${def ? def.name : "Klejnot"} [T${res.gem.tier}]!`, "sparkle", "#fef08a");
            this.renderSpellsModal(box);
            this.updateHud();
          } else if (res.msg) {
            this.showToast(res.msg, "warning", "#fb7185");
          }
        });
      });

      const stashDrop = box.querySelector("#gem-stash-dropzone");
      const clearGemDragVisuals = () => {
        this._draggingGem = null;
        box.querySelectorAll(".is-dragging").forEach((el) => el.classList.remove("is-dragging"));
        box.querySelectorAll(".socket-dropzone").forEach((el) => {
          if (!el.classList.contains("click-target")) el.classList.remove("drop-ready");
          el.classList.remove("drop-hover");
        });
        if (stashDrop) stashDrop.classList.remove("drop-ready", "drop-hover");
      };

      const parseSocketSlot = (raw) => (raw === "skill" ? "skill" : Number(raw));

      const performSocketUid = (chainIdx, socketSlot, gemUid, deferRender = false) => {
        const gem = eng.getGemByUid(gemUid);
        const def = gem ? getGemDef(gem) : null;
        this._draggingGem = null;
        this._selectedGem = null;
        this._suppressStateModalRender = true;
        let res;
        try {
          res = eng.socketGemUid(chainIdx, socketSlot, gemUid);
        } finally {
          this._suppressStateModalRender = false;
        }
        if (res && res.ok) {
          this._selectedGem = null;
          this._draggingGem = null;
          this._justSocketed = { chainIdx, socketSlot };
          this.hideTooltip();
          if (def) this.showToast(`Osadzono: ${def.name} [T${gem.tier || 1}] w Łańcuchu #${chainIdx + 1}`, "rune", def.color || "#2dd4bf");
          this.updateHud();
          const doRender = () => {
            if (this.openModal === "spells") this.renderSpellsModal(box);
          };
          if (deferRender && typeof setTimeout === "function") setTimeout(doRender, 0);
          else doRender();
        } else if (res && res.msg) {
          this.showToast(res.msg, "warning", "#fb7185");
        }
      };

      // Stash gem Drag & Drop + Click-to-select
      box.querySelectorAll(".gem-inst-tile").forEach((tile) => {
        const uid = tile.dataset.gemUid;
        const kind = tile.dataset.gemKind;

        tile.addEventListener("dragstart", (e) => {
          this.hideTooltip();
          this._draggingGem = { uid, kind, fromSocket: false };
          this._selectedGem = null;
          tile.classList.add("is-dragging");
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", JSON.stringify({ kind: "gem_uid", uid, gemKind: kind, fromSocket: false }));
          }
          const acceptAttr = kind === "skill" ? "skill" : "support";
          box.querySelectorAll(`.socket-dropzone[data-accepts="${acceptAttr}"]`).forEach((z) => z.classList.add("drop-ready"));
        });

        tile.addEventListener("dragend", () => clearGemDragVisuals());

        tile.addEventListener("click", (e) => {
          if (e.target.closest(".btn-fuse-gem")) return;
          if (this._selectedGem && this._selectedGem.uid === uid) {
            this._selectedGem = null;
          } else {
            this._selectedGem = { uid, kind };
          }
          this.renderSpellsModal(box);
        });
      });

      // Socket Drop Zones (dragstart for Socket->Socket & Socket->Stash, dragover, drop, click-to-socket/swap, right-click unsocket)
      box.querySelectorAll(".socket-dropzone").forEach((zone) => {
        const chainIdx = Number(zone.dataset.dropChain);
        const socketSlot = parseSocketSlot(zone.dataset.dropSlot);
        const accepts = zone.dataset.accepts;

        if (zone.dataset.socketGemUid) {
          const srcUid = zone.dataset.socketGemUid;
          const srcKind = zone.dataset.socketGemKind;
          zone.addEventListener("dragstart", (e) => {
            if (e.target.closest(".socket-unsocket-btn")) { e.preventDefault(); return; }
            this.hideTooltip();
            this._draggingGem = { uid: srcUid, kind: srcKind, fromSocket: true, srcChain: chainIdx, srcSlot: socketSlot };
            this._selectedGem = null;
            zone.classList.add("is-dragging");
            if (e.dataTransfer) {
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", JSON.stringify({ kind: "gem_uid", uid: srcUid, gemKind: srcKind, fromSocket: true, srcChain: chainIdx, srcSlot: socketSlot }));
            }
            const acceptAttr = srcKind === "skill" ? "skill" : "support";
            box.querySelectorAll(`.socket-dropzone[data-accepts="${acceptAttr}"]`).forEach((z) => {
              if (z !== zone) z.classList.add("drop-ready");
            });
            if (stashDrop) stashDrop.classList.add("drop-ready");
          });
          zone.addEventListener("dragend", () => clearGemDragVisuals());
        }

        zone.addEventListener("dragenter", (e) => {
          if (this._draggingGem && gemFitsAccepts(this._draggingGem.kind, accepts)) {
            e.preventDefault();
            zone.classList.add("drop-hover");
          }
        });

        zone.addEventListener("dragover", (e) => {
          if (this._draggingGem && gemFitsAccepts(this._draggingGem.kind, accepts)) {
            e.preventDefault();
            if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
            zone.classList.add("drop-hover");
          }
        });

        zone.addEventListener("dragleave", (e) => {
          if (!zone.contains(e.relatedTarget)) zone.classList.remove("drop-hover");
        });

        zone.addEventListener("drop", (e) => {
          e.preventDefault();
          let uid = this._draggingGem?.uid;
          let gemKind = this._draggingGem?.kind;
          if (!uid && e.dataTransfer) {
            try {
              const parsed = JSON.parse(e.dataTransfer.getData("text/plain"));
              if (parsed.kind === "gem_uid") {
                uid = parsed.uid;
                gemKind = parsed.gemKind;
              }
            } catch (_) {}
          }
          clearGemDragVisuals();
          if (!uid || !gemFitsAccepts(gemKind, accepts)) return;
          performSocketUid(chainIdx, socketSlot, uid, true);
        });

        zone.addEventListener("click", (e) => {
          if (e.target.closest(".socket-unsocket-btn")) return;
          if (this._selectedGem && gemFitsAccepts(this._selectedGem.kind, accepts)) {
            performSocketUid(chainIdx, socketSlot, this._selectedGem.uid);
          } else if (zone.dataset.socketGemUid) {
            const uid = zone.dataset.socketGemUid;
            const kind = zone.dataset.socketGemKind;
            this._selectedGem = (this._selectedGem && this._selectedGem.uid === uid) ? null : { uid, kind };
            this.renderSpellsModal(box);
          }
        });

        zone.addEventListener("contextmenu", (e) => {
          e.preventDefault();
          this.hideTooltip();
          const res = eng.unsocketGem(chainIdx, socketSlot);
          if (res.ok) {
            this.showToast("Zwrócono klejnot do skrytki", "rune", "#94a3b8");
            this.renderSpellsModal(box);
            this.updateHud();
          }
        });
      });

      // Drag from Socket -> Stash Dropzone returns gem cleanly to Stash!
      if (stashDrop) {
        stashDrop.addEventListener("dragenter", (e) => {
          if (this._draggingGem?.fromSocket) {
            e.preventDefault();
            stashDrop.classList.add("drop-hover");
          }
        });
        stashDrop.addEventListener("dragover", (e) => {
          if (this._draggingGem?.fromSocket) {
            e.preventDefault();
            if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
            stashDrop.classList.add("drop-hover");
          }
        });
        stashDrop.addEventListener("dragleave", (e) => {
          if (!stashDrop.contains(e.relatedTarget)) stashDrop.classList.remove("drop-hover");
        });
        stashDrop.addEventListener("drop", (e) => {
          e.preventDefault();
          const drag = this._draggingGem;
          clearGemDragVisuals();
          if (!drag || !drag.fromSocket) return;
          this._suppressStateModalRender = true;
          let res;
          try {
            res = eng.unsocketGem(drag.srcChain, drag.srcSlot);
          } finally {
            this._suppressStateModalRender = false;
          }
          if (res && res.ok) {
            this.showToast("Zwrócono klejnot do skrytki", "rune", "#94a3b8");
            this.updateHud();
            setTimeout(() => {
              if (this.openModal === "spells") this.renderSpellsModal(box);
            }, 0);
          }
        });
      }

      // Small × unsocket buttons
      box.querySelectorAll(".socket-unsocket-btn").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.hideTooltip();
          const chainIdx = Number(btn.dataset.unsocketChain);
          const socketSlot = parseSocketSlot(btn.dataset.unsocketSlot);
          const res = eng.unsocketGem(chainIdx, socketSlot);
          if (res.ok) {
            this.showToast("Zwrócono klejnot do skrytki", "rune", "#94a3b8");
            this.renderSpellsModal(box);
            this.updateHud();
          }
        });
      });
    }

    renderMapModEmblemHtml(m, size = 24) {
      if (m && m.emblemSheet && typeof m.emblemIdx === "number") {
        const bx = (clamp(m.emblemIdx, 0, 2) / 2) * 100;
        return `<span class="map-mod-emblem is-sheet" aria-hidden="true" style="width:${size}px;height:${size}px;background-image:url('${m.emblemSheet}');background-size:300% 100%;background-position:${bx.toFixed(2)}% 0%;background-repeat:no-repeat;display:inline-block;flex-shrink:0;"></span>`;
      }
      // Exact visual index map for img/ui/v3/map_mods_emblems_sheet.png (7x2 = 14 emblems)
      const SHEET_IDX = {
        meteor_shower: 0, acid_fissures: 1, solar_pylons: 2, frost_gale: 3,
        blood_eclipse: 4, berserk_elites: 5, iron_carapace: 6,
        cursed_haste: 7, volatile_blood: 8, dense_swarms: 9, shadow_hunters: 10,
        gold_rush: 11, gem_seal: 12, forge_bounty: 13
      };
      if (m && Object.prototype.hasOwnProperty.call(SHEET_IDX, m.id)) {
        const idx = SHEET_IDX[m.id];
        const col = idx % 7;
        const row = Math.floor(idx / 7);
        const bx = (col / 6) * 100;
        const by = row * 100;
        return `<span class="map-mod-emblem is-sheet" aria-hidden="true" style="width:${size}px;height:${size}px;background-image:url('img/ui/v3/map_mods_emblems_sheet.png');background-size:700% 200%;background-position:${bx.toFixed(2)}% ${by}%;background-repeat:no-repeat;display:inline-block;flex-shrink:0;"></span>`;
      }
      // 4 extra Act I map modifier emblems (4x1 RGBA sheet)
      const EXTRA_IDX = {
        immortal_escort: 0,
        ancient_caches: 1,
        lightning_conduits: 2,
        gravity_wells: 3
      };
      if (m && Object.prototype.hasOwnProperty.call(EXTRA_IDX, m.id)) {
        const bx = (EXTRA_IDX[m.id] / 3) * 100;
        return `<span class="map-mod-emblem is-sheet" aria-hidden="true" style="width:${size}px;height:${size}px;background-image:url('img/ui/v3/map_mods_extra_emblems_sheet.png');background-size:400% 100%;background-position:${bx.toFixed(2)}% 0%;background-repeat:no-repeat;display:inline-block;flex-shrink:0;"></span>`;
      }
      const socketImg = (ContentCatalog?.V070_ASSETS?.ui?.map_mods_emblems_sheet?.fallbackSrc) || "img/ui/v3/hud_hex_socket.png";
      return `<span class="map-mod-emblem" aria-hidden="true"><img src="${socketImg}" alt="" /><span class="map-mod-emblem-ico">${this.ico(m?.svgIcon || "warning", { size: Math.max(12, Math.round(size * 0.54)), color: m?.color || "#94a3b8" })}</span></span>`;
    }

    renderMapsModal(box) {
      const eng = this.engine;
      const cfg = eng.activeMapConfig;
      const selTier = cfg.tier || eng.tier || 1;
      const biome = eng.getBiome(selTier);
      const maxT = Math.max(eng.highestTier, selTier);
      const diffIcons = { normal: "shield", hard: "sword", nightmare: "skull" };
      const curDiff = eng.getDifficulty();
      const rarities = (ContentCatalog && ContentCatalog.MAP_TIERS_RARITY) ? ContentCatalog.MAP_TIERS_RARITY : {};
      const selRar = rarities[cfg.rarity || "normal"] || { id: "normal", name: "Zwykła Mapa", color: "#cbd5e1", lootBonus: 0, gemBonus: 0 };
      const rerollCost = 25 + selTier * 12;

      let totalLoot = (curDiff.lootBonus || 0) + Math.round((selRar.lootBonus || 0) * 100);
      let totalGold = 0;
      let totalGem = (curDiff.gemBonus || 1) + (selRar.gemBonus || 0);
      for (const m of (cfg.mods || [])) {
        totalLoot += Math.round((m.lootBonus || 0) * 100);
        totalGold += Math.round((m.goldBonus || 0) * 100);
        totalGem += (m.gemBonus || 0);
      }

      const seals = typeof eng.getAtlasSealsCount === "function" ? eng.getAtlasSealsCount() : 0;
      const sealMilestones = [5, 10, 15, 20, 25];
      const atlasCircles = [
        { title: "Krąg I (1–5)", from: 1, to: 5, endgame: false },
        { title: "Krąg II (6–10)", from: 6, to: 10, endgame: false },
        { title: "Krąg III (11–15)", from: 11, to: 15, endgame: true },
        { title: "Krąg IV (16–20)", from: 16, to: 20, endgame: true }
      ].filter((c) => maxT >= c.from);

      box.innerHTML = `
        <div class="modal-head">
          <div class="modal-head-title">
            <h2>${this.ico("portal", { size: 22, color: "#38bdf8" })} Urządzenie do Map</h2>
            <span class="modal-gold-badge">${this.ico("gold", { size: 16 })} <span class="gold-txt">${eng.gold} Złota</span></span>
            <button type="button" class="btn-map-tut-trigger" id="btn-map-tutorial" title="Otwórz 4-krokowy samouczek Urządzenia do Map">📘 Samouczek</button>
          </div>
          <button type="button" class="modal-close" data-close="1" title="Zamknij (ESC)">${this.ico("close", { size: 18 })}</button>
        </div>

        <div id="map-tutorial-host"></div>

        <div class="diff-section">
          <div class="diff-section-hdr">
            <h3 class="section-title">${this.ico("skull", { size: 16, color: curDiff.color })} Poziom Trudności</h3>
            <span class="diff-active-note">Aktywny: <strong style="color:${curDiff.color}">${curDiff.name}</strong></span>
          </div>
          <div class="diff-grid">
            ${Object.values(DIFFICULTIES).map((d) => {
              const active = eng.difficulty === d.id;
              return `
                <button type="button" class="diff-card ${active ? "active" : ""}" data-diff="${d.id}" style="--dcol:${d.color}">
                  <div class="diff-card-top">
                    <span class="diff-card-title">${this.ico(diffIcons[d.id] || "shield", { size: 16, color: d.color })} <strong>${d.name}</strong></span>
                    <span class="diff-badge" style="--dcol:${d.color}">${d.badge}</span>
                  </div>
                  <p class="diff-card-desc">${d.desc}</p>
                </button>
              `;
            }).join("")}
          </div>
        </div>

        <div class="atlas-seals-bar">
          <div class="atlas-seals-title">
            ${this.ico("crown", { size: 15, color: "#fbbf24" })}
            <span>Pieczęć Atlasu: <strong>${seals}/5</strong></span>
            <small class="atlas-seals-bonus">+${seals * 5}% Klejnoty • +${seals * 4}% Nasycone</small>
          </div>
          <div class="atlas-seals-pills">
            ${sealMilestones.map((m) => {
              const unlockedSeal = Boolean(eng.clearedTiers && eng.clearedTiers[m]);
              return `<span class="atlas-seal-pill ${unlockedSeal ? "is-unlocked" : ""}" title="${unlockedSeal ? `Ukończono Krąg Mapy ${m}` : `Ukończ Mapę ${m}, aby zdobyć Pieczęć Atlasu`}">${unlockedSeal ? "🏅" : "🔒"} T${m}</span>`;
            }).join("")}
          </div>
        </div>

        <div class="atlas-circles-wrap">
          ${atlasCircles.map((c) => {
            const end = Math.min(c.to, maxT);
            const tiers = Array.from({ length: end - c.from + 1 }, (_, i) => c.from + i);
            return `
              <div class="atlas-circle-group ${c.endgame ? "is-endgame-circle" : ""}">
                <span class="atlas-circle-lbl">${c.title}</span>
                <div class="tier-bar">
                  ${tiers.map((t) => {
                    const bm = eng.getBiome(t, false);
                    const tMLvl = eng.getMapMonsterLevel(t, eng.difficulty);
                    return `<button type="button" class="tier-btn ${t >= 11 ? "is-endgame-tier" : ""} ${t === selTier ? "active" : ""}" data-tier="${t}">${this.ico("map", { size: 14, color: t === selTier ? "#fef08a" : "#94a3b8" })} Mapa ${t} <small class="tier-mlvl">mLvl ${tMLvl}</small> • ${bm.name}</button>`;
                  }).join("")}
                </div>
              </div>
            `;
          }).join("")}
          ${maxT >= 21 ? (() => {
            const vTier = selTier >= 21 ? selTier : 21;
            const vBm = eng.getBiome(vTier, false);
            const vMLvl = eng.getMapMonsterLevel(vTier, eng.difficulty);
            return `
              <div class="atlas-circle-group is-endgame-circle">
                <span class="atlas-circle-lbl">Krąg V+ (21–${maxT})</span>
                <div class="tier-bar atlas-stepper">
                  <button type="button" class="tier-step-btn" data-tier-step="-1" ${vTier <= 21 ? "disabled" : ""} title="Poprzedni Poziom Mapy">−</button>
                  <button type="button" class="tier-btn is-endgame-tier ${selTier >= 21 ? "active" : ""}" data-tier="${vTier}">${this.ico("crown", { size: 14, color: selTier >= 21 ? "#fde047" : "#c084fc" })} Mapa ${vTier} <small class="tier-mlvl">mLvl ${vMLvl}</small> • ${vBm.name}</button>
                  <button type="button" class="tier-step-btn" data-tier-step="1" ${vTier >= maxT ? "disabled" : ""} title="Następny Poziom Mapy">+</button>
                </div>
              </div>
            `;
          })() : ""}
        </div>

        <div class="map-preview astrolabe-preview">
          <div class="astrolabe-column">
            <div class="astrolabe-stage">
              <div class="astrolabe-ring astrolabe-ring-outer" aria-hidden="true"></div>
              <div class="astrolabe-ring astrolabe-ring-inner" aria-hidden="true"></div>
              <div class="map-art-frame astrolabe-core">
                <img src="${biome.bg}" alt="${biome.name}" />
              </div>
            </div>
            <div class="astrolabe-caption">
              <span class="astrolabe-boss-tag">${this.ico("skull", { size: 13, color: biome.boss.color })} Boss: <strong>${biome.boss.name}</strong></span>
              <span class="astrolabe-time-tag">mLvl ${eng.getMapMonsterLevel(selTier, eng.difficulty)}</span>
            </div>
          </div>

          <div>
            <h3>Astrolabium • Mapa ${selTier} (mLvl ${eng.getMapMonsterLevel(selTier, eng.difficulty)}): ${biome.name} <span style="color:${selRar.color};font-size:0.8em">(${selRar.shortName || selRar.name})</span></h3>
            <p class="modal-desc">${biome.desc}. 4 soczyste fale + 2 fizyczne zdarzenia + Boss <strong>${biome.boss.name}</strong>.</p>
            ${(biome.layoutTag && biome.mechanicTag) ? `
              <div class="act2-preview-banner" style="--acol:${(biome.palette && biome.palette.accent) || biome.boss.color || "#fbbf24"}">
                <span>🗺️ <strong>Układ:</strong> ${biome.layoutTag}</span>
                <span>⚙️ <strong>Mechanika:</strong> ${biome.mechanicTag}</span>
              </div>
            ` : ""}

            <div class="map-rarity-strip">
              ${Object.values(rarities).map((r) => {
                const isAct = cfg.rarity === r.id;
                const isPaid = Boolean(r.id !== "normal" && cfg.paidRarities && cfg.paidRarities[r.id] && Array.isArray(cfg.paidRarities[r.id].mods) && cfg.paidRarities[r.id].mods.length > 0);
                const costTxt = isAct
                  ? (r.id === "normal" ? "0 modów • Aktywna" : `${r.modCount} modów • ✓ Aktywna`)
                  : isPaid
                    ? `${r.modCount} modów • ✓ Opłacone (0 🪙)`
                    : `${r.modCount} modów • ${r.goldCost > 0 ? `${r.goldCost} 🪙` : "Darmo"}`;
                return `
                  <button type="button" class="map-rar-btn ${isAct ? "active" : ""} ${isPaid ? "is-paid" : ""}" data-map-rar="${r.id}" style="--rcol:${r.color}">
                    <strong>${r.shortName}</strong>
                    <span>${costTxt}</span>
                  </button>
                `;
              }).join("")}
            </div>

            <div class="map-stats-line">
              <span class="map-stat-pill">${this.ico("chest", { size: 15 })} Łup: <strong>+${totalLoot}%</strong></span>
              ${totalGold > 0 ? `<span class="map-stat-pill">${this.ico("gold", { size: 15 })} Złoto: <strong>+${totalGold}%</strong></span>` : ""}
              <span class="map-stat-pill">${this.ico("rune", { size: 15 })} Klejnoty: <strong>×${totalGem.toFixed(2).replace(/\.00$/, "")}</strong></span>
              <span class="map-stat-pill">${this.ico("portal", { size: 15 })} Portale: <strong>3</strong></span>
            </div>

            <div class="map-mods-wrap v5-mods-list">
              ${(cfg.mods || []).length === 0
                ? `<span class="mod-empty">Zwykła mapa (0 modyfikatorów) — kliknij Magiczną, Rzadką lub Przeklętą powyżej, aby wylosować mody i wielkie nagrody!</span>`
                : cfg.mods.map((m) => {
                  const locked = cfg.lockedModId === m.id;
                  const vTheme = m.visualTheme || m.category || "environment";
                  const themeLabel = m.themeLabel || m.categoryLabel || "Mod";
                  const trBg = ContentCatalog?.V070_ASSETS?.ui?.mod_bg_treasure;
                  const cardArt = m.bgArt || ((trBg && !trBg.needsNanoBanana && trBg.targetSrc) ? trBg.targetSrc : trBg?.fallbackSrc) || "img/ui/v3/power_bg_shadow.png";
                  return `
                    <div class="map-mod-card theme-${vTheme} ${locked ? "is-locked" : ""}" style="--mcol:${m.color};--mbg:url('${cardArt}')">
                      <div class="map-mod-top">
                        ${this.renderMapModEmblemHtml(m, 26)}
                        <span class="map-mod-cat">${themeLabel}</span>
                        <strong>${m.name}</strong>
                        <button type="button" class="btn-lock-mod ${locked ? "locked" : ""}" data-lock-mod="${m.id}" title="Zablokuj ten mod przy przerzucaniu">${locked ? "🔒 Zablokowany" : "🔓 Zablokuj"}</button>
                      </div>
                      <div class="map-mod-rich-desc">${m.richDesc || m.desc}</div>
                      ${(m.riskLabel || m.rewardLabel) ? `
                        <div class="map-mod-pills">
                          ${m.riskLabel ? `<span class="affix-pill is-risk">${m.riskLabel}</span>` : ""}
                          ${m.rewardLabel ? `<span class="affix-pill is-reward">${m.rewardLabel}</span>` : ""}
                        </div>
                      ` : ""}
                    </div>
                  `;
                }).join("")}
            </div>

            ${(() => {
              const mRep = eng.computeBuildDpsReport(selTier);
              const rd = mRep.readiness;
              return `
                <div class="map-readiness-card" style="--bcol:${rd.color}">
                  <div class="mrc-top">
                    <span class="mrc-title">${this.ico("crit", { size: 14, color: "#facc15" })} <strong>Gotowość Twojego Buildu</strong></span>
                    <span class="mrc-verdict" style="--bcol:${rd.color}">${rd.label}</span>
                  </div>
                  <div class="mrc-grid">
                    <div class="mrc-stat"><span>DPS w Bossa</span><strong style="color:#fb923c">${this._formatBigNum(mRep.totals.dpsSingle)}/s</strong></div>
                    <div class="mrc-stat"><span>DPS w Hordę</span><strong style="color:#c084fc">${this._formatBigNum(mRep.totals.dpsAoe)}/s</strong></div>
                    <div class="mrc-stat"><span>Kombosy</span><strong style="color:#facc15">${mRep.totals.activeCombosCount}</strong></div>
                    <div class="mrc-stat"><span>Boss (${this._formatBigNum(rd.bossHp)} HP)</span><strong style="color:${rd.color}">~${rd.estBossTtk.toFixed(1)}s</strong></div>
                  </div>
                  <div class="mrc-foot">
                    <span class="mrc-tip ${mRep.mana.status === "starved" ? "is-warn" : ""}">
                      ${mRep.mana.status === "starved" ? "⚠️ Uwaga: zużycie Many przekracza regenerację! " : ""}${rd.tip}
                    </span>
                    <button type="button" class="btn-dps-report-mini" id="btn-map-dps-report">📊 Pełny Raport DPS</button>
                  </div>
                </div>
              `;
            })()}

            <div class="map-btns">
              ${cfg.rarity !== "normal" ? `
                <button type="button" class="btn-gold" id="map-reroll">
                  ${this.ico("dice", { size: 16, color: "#fef08a" })} Przerzuć Mody (${rerollCost} 🪙)
                </button>
              ` : ""}
              ${eng.state === "hideout" ? `
                <button type="button" class="btn-primary" id="map-open-portal">
                  ${this.ico("portal", { size: 16, color: "#fff" })} Otwórz Portal w Kryjówce!
                </button>
              ` : `
                <button type="button" class="btn-primary" id="map-return-hideout">
                  ${this.ico("home", { size: 16, color: "#fff" })} Wróć do Kryjówki (Otwórz Portal)
                </button>
              `}
            </div>
            <div id="map-msg" class="map-msg"></div>
          </div>
        </div>

        <div class="modal-footer-row map-footer-row">
          <span class="modal-roadmap-note">${this.ico("sword", { size: 14, color: "#94a3b8" })}<span>Pełny reset zapisu (od Poziomu 1, pusta skrytka, wybór broni):</span></span>
          <button type="button" class="btn-danger-outline ${this._confirmNewAdventure ? "confirming" : ""}" id="btn-map-new-adventure">
            ${this._confirmNewAdventure ? "⚠️ Kliknij ponownie — WYCZYŚĆ ZAPIS I ZACZNIJ OD NOWA!" : "⚔️ Nowa Przygoda (Pełny Reset)"}
          </button>
        </div>
      `;

      if (HordeStoryUI) {
        HordeStoryUI.renderMapTutorialBanner(this, box);
      }
      box.querySelector("#btn-map-tutorial")?.addEventListener("click", () => {
        if (!HordeStoryUI) return;
        if (HordeStoryUI.state.mapTutorialOpen) {
          HordeStoryUI.closeMapTutorial(this, box, false);
        } else {
          HordeStoryUI.openMapTutorial(this, box, 0);
        }
      });
      box.querySelector("#btn-map-dps-report")?.addEventListener("click", () => {
        this._dpsReportTab = "overview";
        this.openModal = "dps_report";
        this.renderActiveModal();
      });
      box.querySelectorAll("[data-diff]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (eng.setDifficulty(btn.dataset.diff)) {
            const d = DIFFICULTIES[btn.dataset.diff];
            this.showToast(`Poziom trudności: ${d.name}`, diffIcons[d.id] || "skull", d.color);
            this.renderMapsModal(box);
          }
        });
      });
      box.querySelectorAll("[data-tier]").forEach((btn) => {
        btn.addEventListener("click", () => {
          eng.setMapDeviceTier(Number(btn.dataset.tier));
          this.renderMapsModal(box);
        });
      });
      box.querySelectorAll("[data-tier-step]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const step = Number(btn.dataset.tierStep) || 0;
          const baseT = selTier >= 21 ? selTier : 21;
          const nextT = clamp(baseT + step, 21, maxT);
          eng.setMapDeviceTier(nextT);
          this.renderMapsModal(box);
        });
      });
      box.querySelectorAll("[data-map-rar]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          const res = eng.rollMapDevice(btn.dataset.mapRar, true);
          if (!res.ok) {
            this.pulseEl(e.currentTarget, "btn-denied", 340);
            const msg = box.querySelector("#map-msg");
            if (msg) msg.innerHTML = `${this.ico("warning", { size: 14, color: "#fb7185" })} <span>${res.msg}</span>`;
          } else if (res.alreadyActive) {
            const msg = box.querySelector("#map-msg");
            if (msg && btn.dataset.mapRar !== "normal") {
              msg.innerHTML = `${this.ico("sparkle", { size: 14, color: "#93c5fd" })} <span>Ta rzadkość jest już aktywna (0 🪙). Aby wylosować inne mody, użyj „Przerzuć Mody”.</span>`;
            }
          } else {
            if (res.restoredPaid) {
              this.showToast("✓ Przywrócono opłaconą konfigurację mapy za 0 Złota!", "check", "#4ade80");
            }
            this.renderMapsModal(box);
          }
        });
      });
      box.querySelectorAll("[data-lock-mod]").forEach((btn) => {
        btn.addEventListener("click", () => {
          eng.toggleLockMapMod(btn.dataset.lockMod);
          this.renderMapsModal(box);
        });
      });
      box.querySelector("#map-reroll")?.addEventListener("click", (e) => {
        const res = eng.rerollMapDeviceMods();
        if (!res.ok) {
          this.pulseEl(e.currentTarget, "btn-denied", 340);
          const msg = box.querySelector("#map-msg");
          if (msg) msg.innerHTML = `${this.ico("warning", { size: 14, color: "#fb7185" })} <span>${res.msg}</span>`;
        } else {
          this.renderMapsModal(box);
        }
      });
      box.querySelector("#map-open-portal")?.addEventListener("click", () => {
        eng.openPortalFromHideout();
        this.closeModals();
      });
      box.querySelector("#map-return-hideout")?.addEventListener("click", () => {
        this._resumeAfterModal = false;
        this.closeModals();
        eng.enterHideout(false);
      });
      box.querySelector("#btn-map-new-adventure")?.addEventListener("click", () => {
        if (!this._confirmNewAdventure) {
          this._confirmNewAdventure = true;
          this.renderMapsModal(box);
          return;
        }
        this._confirmNewAdventure = false;
        this.closeModals();
        eng.resetNewAdventure(null);
      });
    }

    // =========================================================================
    // v0.5.0 HIDEOUT STATION MODALS (Stash, Ignis Teaser, Vendor, Contracts, Weapons)
    // =========================================================================
    renderStashModal(box) {
      const eng = this.engine;
      const tab = this._stashTab || "gear";
      const allUniques = (ContentCatalog && ContentCatalog.BOSS_UNIQUES) ? Object.values(ContentCatalog.BOSS_UNIQUES) : [];
      const foundCount = allUniques.filter((u) => eng.discoveredUniques?.[u.id]).length;

      box.innerHTML = `
        <div class="modal-head">
          <div class="modal-head-title">
            <h2>${this.ico("chest", { size: 22, color: "#f59e0b" })} Skrytka Kryjówki</h2>
            <span class="modal-gold-badge">${this.ico("gold", { size: 16 })} <span class="gold-txt">${eng.gold} Złota</span></span>
          </div>
          <button type="button" class="modal-close" data-close="1">${this.ico("close", { size: 18 })}</button>
        </div>

        <div class="hideout-tabs">
          <button type="button" class="htab ${tab === "gear" ? "active" : ""}" data-stab="gear">🎒 Sprzęt (${eng.stash.length})</button>
          <button type="button" class="htab ${tab === "gems" ? "active" : ""}" data-stab="gems">💎 Klejnoty (${eng.gemStash.length})</button>
          <button type="button" class="htab ${tab === "uniques" ? "active" : ""}" data-stab="uniques">🔥 Kolekcja Unikatów (${foundCount}/${allUniques.length})</button>
          <button type="button" class="btn-secondary" id="stash-open-eq" style="margin-left:auto">Otwórz Ekwipunek [E]</button>
        </div>

        ${tab === "gear" ? `
          <div class="stash-split">
            <div class="stash-col">
              <div class="stash-col-head">
                <strong>Skrytka (${eng.stash.length})</strong>
                <span class="muted">Kliknij, aby zabrać do plecaka</span>
              </div>
              <div class="stash-grid">
                ${eng.stash.length === 0 ? `<div class="empty-msg">Skrytka jest pusta. Odkładaj tu rzadkie przedmioty i alternatywne bronie!</div>` :
                  eng.stash.map((it) => `
                    <button type="button" class="stash-item-card" data-take-stash="${it.id}" style="--rcol:${it.color}">
                      <img src="${it.icon}" alt="" />
                      <div class="stash-item-meta">
                        <strong style="color:${it.color}">${it.isEmpowered ? "✦ " : ""}${it.name}</strong>
                        <span><span class="ilvl-chip ${this.getIlvlTierClass(it.itemLevel || 1)}">i${it.itemLevel || 1}</span> ${it.rarity} • Wym. Poz. ${it.reqLevel || 1}</span>
                      </div>
                      <span class="stash-act">← Zabierz</span>
                    </button>
                  `).join("")}
              </div>
            </div>
            <div class="stash-col">
              <div class="stash-col-head">
                <strong>Plecak (${eng.backpack.length})</strong>
                <button type="button" class="btn-gold btn-sm" id="stash-all-btn" ${eng.backpack.length === 0 ? "disabled" : ""}>Odłóż cały plecak →</button>
              </div>
              <div class="stash-grid">
                ${eng.backpack.length === 0 ? `<div class="empty-msg">Plecak jest pusty.</div>` :
                  eng.backpack.map((it) => `
                    <button type="button" class="stash-item-card" data-put-stash="${it.id}" style="--rcol:${it.color}">
                      <img src="${it.icon}" alt="" />
                      <div class="stash-item-meta">
                        <strong style="color:${it.color}">${it.isEmpowered ? "✦ " : ""}${it.name}</strong>
                        <span><span class="ilvl-chip ${this.getIlvlTierClass(it.itemLevel || 1)}">i${it.itemLevel || 1}</span> ${it.rarity} • Wym. Poz. ${it.reqLevel || 1}</span>
                      </div>
                      <span class="stash-act">Odłóż →</span>
                    </button>
                  `).join("")}
              </div>
            </div>
          </div>
        ` : tab === "gems" ? `
          <div class="stash-gems-panel">
            <p class="modal-desc">Wszystkie Twoje Klejnoty Zaklęć i Wsparcia są bezpiecznie przechowywane w Kryjówce. Możesz je dowolnie osadzać i łączyć (Fuzja 2→T2, T3) w oknie Zaklęć!</p>
            <div class="stash-gem-list">
              ${eng.gemStash.length === 0 ? `<div class="empty-msg">Nie zdobyłeś jeszcze żadnych Klejnotów — pokonaj pierwsze hordy na mapie!</div>` :
                eng.gemStash.map((g) => {
                  const def = g.kind === "skill" ? SPELLS[g.gemId] : RUNES[g.gemId];
                  const isSkill = g.kind === "skill";
                  const col = def?.color || (isSkill ? "#c084fc" : "#2dd4bf");
                  const kindLabel = isSkill ? "★ Zaklęcie" : g.kind === "trigger" ? "⚡ Rytm" : g.kind === "delivery" ? "📐 Kształt" : "✦ Wsparcie";
                  const shapeCls = isSkill ? "is-skill-gem" : "is-support-gem";
                  return `<div class="stash-gem-pill ${shapeCls}" style="--gcol:${col}"><div class="stash-gem-ico ${shapeCls}" style="--orb-col:${col}"><img src="${def?.icon || ""}" alt="" /></div><div class="stash-gem-meta"><strong>${def?.name || g.gemId}</strong><small>${kindLabel}</small></div><span class="stash-gem-tier">T${g.tier || 1}</span></div>`;
                }).join("")}
            </div>
            <button type="button" class="btn-primary" id="stash-open-spells" style="margin-top:12px">💎 Otwórz Łańcuchy Zaklęć i Fuzję [L]</button>
          </div>
        ` : `
          <div class="uniques-gallery">
            ${allUniques.map((u) => {
              const found = Boolean(eng.discoveredUniques?.[u.id]);
              return `
                <div class="unique-codex-card ${found ? "found" : "locked"}">
                  <div class="unique-codex-ico"><img src="${u.icon}" alt="" /></div>
                  <div class="unique-codex-body">
                    <strong>${found ? u.name : "??? (Nieodkryty Unikat)"}</strong>
                    <span class="unique-boss-src">Boss: ${u.bossName}</span>
                    <p>${found ? (u.uniquePassive?.desc || u.flavor) : "Pokonaj tego Bossa na mapach, aby zdobyć i odblokować wpis w kolekcji."}</p>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        `}
      `;

      box.querySelectorAll("[data-stab]").forEach((btn) => {
        btn.addEventListener("click", () => { this._stashTab = btn.dataset.stab; this.renderStashModal(box); });
      });
      box.querySelectorAll("[data-take-stash]").forEach((btn) => {
        const itId = Number(btn.dataset.takeStash) || btn.dataset.takeStash;
        this.attachTooltipEvents(btn, () => {
          const it = eng.stash.find((x) => x && x.id == itId);
          return it ? this.buildItemTooltipHtml(it, { isEquipped: false }) : "";
        });
        btn.addEventListener("click", () => {
          this.hideTooltip();
          eng.takeFromStash(itId);
          this.renderStashModal(box);
        });
      });
      box.querySelectorAll("[data-put-stash]").forEach((btn) => {
        const itId = Number(btn.dataset.putStash) || btn.dataset.putStash;
        this.attachTooltipEvents(btn, () => {
          const it = eng.backpack.find((x) => x && x.id == itId);
          return it ? this.buildItemTooltipHtml(it, { isEquipped: false }) : "";
        });
        btn.addEventListener("click", () => {
          this.hideTooltip();
          eng.moveToStash(itId);
          this.renderStashModal(box);
        });
      });
      box.querySelector("#stash-all-btn")?.addEventListener("click", () => {
        const n = eng.stashAllBackpack();
        if (n > 0) this.showToast(`Odłożono ${n} przedmiotów do Skrytki!`, "chest", "#f59e0b");
        this.renderStashModal(box);
      });
      box.querySelector("#stash-open-eq")?.addEventListener("click", () => this.toggleModal("gear"));
      box.querySelector("#stash-open-spells")?.addEventListener("click", () => this.toggleModal("spells"));
    }

    renderIgnisTeaserModal(box) {
      return this.renderIgnisForgeModal(box);
    }

    renderIgnisForgeModal(box) {
      const eng = this.engine;
      this.hideTooltip();
      const unlocks = eng.getForgeUnlocks();
      const tab = this._forgeTab === "gems" ? "gems" : "equipment";
      const embers = eng.ignisEmbers || 0;
      const essence = eng.runeEssence || 0;
      const gold = eng.gold || 0;
      const flashClass = this._forgeCraftFlash ? "forge-flash-hit" : "";
      this._forgeCraftFlash = false;

      // Gather all craftable equipment items (Equipped first, then Backpack, then Stash)
      const eqItems = [];
      for (const slotKey of GEAR_SLOT_KEYS) {
        const it = eng.equipment[slotKey];
        if (it) eqItems.push({ item: it, loc: "equipment", slotKey, locLabel: "Założony" });
      }
      for (const it of (eng.backpack || [])) {
        if (it) eqItems.push({ item: it, loc: "backpack", slotKey: null, locLabel: "Plecak" });
      }
      for (const it of (eng.stash || [])) {
        if (it) eqItems.push({ item: it, loc: "stash", slotKey: null, locLabel: "Skrytka" });
      }

      let selEqEntry = eqItems.find((e) => e.item.id === this._forgeSelectedItemId) || eqItems[0] || null;
      this._forgeSelectedItemId = selEqEntry ? selEqEntry.item.id : null;

      // Gather all owned gems (Socketed first, then Free in Stash)
      const allGems = [...(eng.gemStash || [])].sort((a, b) => {
        const aEq = a.equippedChain !== null && a.equippedChain !== undefined ? 0 : 1;
        const bEq = b.equippedChain !== null && b.equippedChain !== undefined ? 0 : 1;
        if (aEq !== bEq) return aEq - bEq;
        if (a.kind === "skill" && b.kind !== "skill") return -1;
        if (a.kind !== "skill" && b.kind === "skill") return 1;
        return (b.tier || 1) - (a.tier || 1) || (b.quality || 0) - (a.quality || 0);
      });
      let selGem = allGems.find((g) => g.uid === this._forgeSelectedGemUid) || allGems[0] || null;
      this._forgeSelectedGemUid = selGem ? selGem.uid : null;

      const costChip = (icoName, val, have, col, label) => {
        const ok = have >= val;
        return `<span class="forge-cost-chip ${ok ? "ok" : "lack"}" style="--ccol:${col}">${this.ico(icoName, { size: 12, color: col })} <strong>${val}</strong> ${label}</span>`;
      };

      const renderEquipTab = () => {
        const selIt = selEqEntry ? selEqEntry.item : null;
        const listHtml = eqItems.length === 0
          ? `<div class="forge-empty">Brak przedmiotów do wykucia.</div>`
          : eqItems.map((entry) => {
              const it = entry.item;
              const isSel = selIt && it.id === selIt.id;
              const ft = it.forgeTier || 0;
              const maxFt = it.maxForgeTier || ((it.isEmpowered || it.uniqueId) ? 5 : 3);
              return `
                <button type="button" class="forge-pick-card ${isSel ? "active" : ""} ${it.isEmpowered ? "is-empowered" : ""}" data-forge-item="${it.id}" style="--rcol:${it.color || "#94a3b8"}">
                  <div class="forge-pick-ico"><img src="${it.icon}" alt="" /></div>
                  <div class="forge-pick-info">
                    <strong style="color:${it.color || "#e2e8f0"}">${it.isEmpowered && !it.uniqueId ? "✦ " : ""}${it.name}</strong>
                    <div class="forge-pick-tags">
                      <span class="forge-loc-tag ${entry.loc}">${entry.locLabel}</span>
                      <span>iLvl ${it.itemLevel || 1}</span>
                      ${ft > 0 ? `<span class="forge-tier-pill">+${ft}/${maxFt}</span>` : ""}
                    </div>
                  </div>
                </button>
              `;
            }).join("");

        const bulkCommonRare = eng.getForgeBulkSalvagePreview("common_rare");
        const bulkAll = eng.getForgeBulkSalvagePreview("all");
        const bulkBarHtml = `
          <div class="forge-bulk-bar">
            <div class="forge-bulk-head">
              <span class="forge-bulk-title">🔥 Masowy Odzysk (Plecak)</span>
              <span class="forge-bulk-note">Chroni założony sprzęt, Skrytkę oraz Poświatę/Epiki/Unikaty przy szybkim odzysku</span>
            </div>
            <div class="forge-bulk-actions">
              <button type="button" class="forge-bulk-btn" data-forge-action="salvage_bulk_common_rare" ${bulkCommonRare.count === 0 ? "disabled" : ""} title="Przetapia wyłącznie niezałożone Zwykłe i Rzadkie przedmioty bez Poświaty i Unikatów z plecaka">
                🔥 Odzyskaj Zwykłe i Rzadkie (${bulkCommonRare.count}) · +${bulkCommonRare.embersTotal} 🔥
              </button>
              <button type="button" class="forge-bulk-btn danger" data-forge-action="salvage_bulk_all" ${bulkAll.count === 0 ? "disabled" : ""} title="Przetapia wszystkie niezałożone przedmioty z plecaka (nie rusza założonych ani Skrytki)">
                🔥 Odzyskaj Wszystkie Niezałożone (${bulkAll.count}) · +${bulkAll.embersTotal} 🔥
              </button>
            </div>
          </div>
        `;

        let workbenchHtml = `<div class="forge-empty-bench">Wybierz przedmiot z listy po lewej, aby położyć go na Kowadle Ignisa.</div>`;
        if (selIt) {
          const eff = this.getEffectiveStats(selIt);
          const ranges = !selIt.uniqueId ? eng.getForgeReforgeRanges(selIt) : null;
          const curFT = selIt.forgeTier || 0;
          const maxFT = selIt.maxForgeTier || ((selIt.isEmpowered || selIt.uniqueId) ? 5 : 3);
          const fmtStatPill = (key, icon, label, val, suffix = "", prefixSign = "+") => {
            const r = ranges && ranges[key];
            let rangeHtml = "";
            if (r && r.max > 0) {
              const span = r.max - r.min;
              const isMax = span > 0 && val >= r.max;
              const isNearMax = !isMax && span > 0 && val >= r.min + Math.ceil(span * 0.8);
              const cls = isMax ? "is-max" : isNearMax ? "is-near-max" : "";
              const rangeTxt = r.min === r.max ? `${r.min}${suffix}` : `${r.min}–${r.max}${suffix}`;
              const titleTxt = isMax
                ? "Maksymalny rzut dla tego poziomu przedmiotu!"
                : isNearMax
                  ? "Blisko maksymalnego rzutu dla tego poziomu przedmiotu"
                  : `Zakres przekucia dla iLvl ${selIt.itemLevel || 1}: ${rangeTxt}`;
              rangeHtml = ` <em class="forge-roll-range ${cls}" title="${titleTxt}">(${rangeTxt}${isMax ? " ★" : ""})</em>`;
            }
            return `<span>${icon} ${label} ${prefixSign}${val}${suffix}${rangeHtml}</span>`;
          };
          const statPills = [];
          if (eff.atk) statPills.push(fmtStatPill("atk", "⚔️", "Atak", eff.atk));
          if (eff.spell) statPills.push(fmtStatPill("spell", "✨", "Moc", eff.spell));
          if (eff.hp) statPills.push(fmtStatPill("hp", "❤️", "Życie", eff.hp));
          if (eff.armor) statPills.push(fmtStatPill("armor", "🛡️", "Pancerz", eff.armor, ""));
          if (eff.crit) statPills.push(fmtStatPill("crit", "🎯", "Krytyk", eff.crit, "%"));
          if (eff.leech) statPills.push(fmtStatPill("leech", "🩸", "Kradzież", eff.leech, "%"));
          if (eff.movePct) statPills.push(fmtStatPill("movePct", "💨", "Ruch", eff.movePct, "%"));
          if (eff.cdrPct) statPills.push(fmtStatPill("cdrPct", "⏱️", "Odnow.", eff.cdrPct, "%", "-"));

          const temperCost = eng.getForgeTemperCost(selIt);
          const reforgeCost = eng.getForgeReforgeCost();
          const upgCost = eng.getForgeUpgradeRarityCost(selIt);
          const empCost = eng.getForgeEmpowerCost();
          const rerollCost = eng.getForgeRerollPowerCost(selIt);
          const salvageYield = eng.getForgeSalvageYield(selIt);
          const rarPl = { common: "Zwykły", rare: "Rzadki", epic: "Epicki", legendary: "Legendarny" };

          const recipesHtml = (unlocks.equipment || []).map((rec) => {
            const unlocked = rec.unlocked;
            let preview = rec.desc;
            let costsHtml = "";
            let btnLabel = "Wykonaj";
            let canRun = unlocked;
            let statusNote = "";

            if (rec.id === "temper_item") {
              btnLabel = temperCost.maxed ? "MAKSYMALNE (+)" : `Hartuj → +${curFT + 1}`;
              preview = temperCost.maxed
                ? `Osiągnięto limit Hartowania (+${maxFT}/${maxFT}, +${maxFT * 7}% głównych statystyk).`
                : `Poziom Kuźni: <strong>+${curFT} → +${curFT + 1}</strong> (+${(curFT + 1) * 7}% do ATK/Mocy/Życia/Pancerza).`;
              if (temperCost.maxed) canRun = false;
              else {
                costsHtml = costChip("fire", temperCost.embers, embers, "#fb923c", "Żaru") + costChip("gold", temperCost.gold, gold, "#facc15", "Złota");
                if (embers < temperCost.embers || gold < temperCost.gold) canRun = false;
              }
            } else if (rec.id === "reforge_affixes") {
              btnLabel = "Przekuj Statystyki";
              if (selIt.uniqueId) {
                canRun = false;
                statusNote = "Unikaty Bossów mają stałe statystyki.";
              } else {
                const rangeDefs = [
                  { key: "atk", label: "Atak", suf: "" },
                  { key: "spell", label: "Moc", suf: "" },
                  { key: "hp", label: "Życie", suf: "" },
                  { key: "armor", label: "Pancerz", suf: "" },
                  { key: "crit", label: "Krytyk", suf: "%" },
                  { key: "leech", label: "Kradzież", suf: "%" },
                  { key: "movePct", label: "Bieg", suf: "%" },
                  { key: "cdrPct", label: "Odnow.", suf: "%" }
                ];
                const rangeChips = ranges
                  ? rangeDefs
                      .filter((m) => ranges[m.key] && ranges[m.key].max > 0)
                      .map((m) => {
                        const r = ranges[m.key];
                        const canUp = r.max > r.min && r.current < r.max;
                        const isMax = r.max > r.min && r.current >= r.max;
                        const col = isMax ? "#facc15" : canUp ? "#86efac" : "#cbd5e1";
                        const txt = r.min === r.max ? `${r.max}${m.suf}` : `${r.min}–${r.max}${m.suf}`;
                        return `<span class="forge-reforge-chip ${isMax ? "is-max" : canUp ? "can-up" : ""}">${m.label}: <strong style="color:${col}">${txt}</strong></span>`;
                      })
                  : [];
                const upgradableCount = ranges
                  ? Object.values(ranges).filter((r) => r && r.max > r.min && r.current < r.max).length
                  : 0;
                const upHint = upgradableCount > 0
                  ? `<span class="forge-reforge-hint up">↑ ${upgradableCount} ${upgradableCount === 1 ? "statystyka może" : upgradableCount < 5 ? "statystyki mogą" : "statystyk może"} wzrosnąć</span>`
                  : `<span class="forge-reforge-hint maxed">★ Wszystkie rzuty na maksimum</span>`;
                preview = `Przelosuje wartości statystyk (zachowując Kuźnię +${curFT}${selIt.isEmpowered ? " i Poświatę" : ""}).`
                  + (rangeChips.length > 0
                    ? `<div class="forge-reforge-summary"><div class="forge-reforge-hdr">Zakres przekucia dla iLvl ${selIt.itemLevel || 1} ${upHint}</div><div class="forge-reforge-chips">${rangeChips.join("")}</div></div>`
                    : "");
                costsHtml = costChip("fire", reforgeCost.embers, embers, "#fb923c", "Żaru") + costChip("gold", reforgeCost.gold, gold, "#facc15", "Złota");
                if (embers < reforgeCost.embers || gold < reforgeCost.gold) canRun = false;
              }
            } else if (rec.id === "upgrade_rarity") {
              btnLabel = upgCost.blocked ? "Limit: Epicki" : `Awansuj → ${rarPl[upgCost.nextKey] || upgCost.nextKey}`;
              if (upgCost.blocked) {
                canRun = false;
                statusNote = selIt.uniqueId ? "Unikat ma najwyższą rangę." : "Działa tylko dla Zwykłych i Rzadkich (maks. Epicki).";
              } else {
                preview = `Rzadkość: <strong>${rarPl[selIt.rarityKey] || selIt.rarity} → ${rarPl[upgCost.nextKey]}</strong> (podbija bazę i statystyki poboczne!).`;
                costsHtml = costChip("fire", upgCost.embers, embers, "#fb923c", "Żaru") + costChip("gold", upgCost.gold, gold, "#facc15", "Złota");
                if (embers < upgCost.embers || gold < upgCost.gold) canRun = false;
              }
            } else if (rec.id === "empower_item") {
              btnLabel = selIt.isEmpowered ? "Ma już Poświatę" : "✦ Nasyć Poświatą";
              if (selIt.uniqueId || selIt.isEmpowered || (selIt.rarityKey !== "rare" && selIt.rarityKey !== "epic")) {
                canRun = false;
                statusNote = selIt.isEmpowered ? "Ten przedmiot posiada już ✦ Poświatę!" : "Wymaga Rzadkiego lub Epickiego przedmiotu bez Poświaty.";
              } else {
                preview = `Dodaje <strong>✦ Poświatę</strong>, losuje Moc Przedmiotu i podnosi limit Hartowania <strong>+3 → +5</strong>!`;
                costsHtml = costChip("fire", empCost.embers, embers, "#fb923c", "Żaru")
                  + costChip("rune", empCost.essence, essence, "#38bdf8", "Esencji")
                  + costChip("gold", empCost.gold, gold, "#facc15", "Złota");
                if (embers < empCost.embers || essence < empCost.essence || gold < empCost.gold) canRun = false;
              }
            } else if (rec.id === "reroll_power") {
              btnLabel = rerollCost.blocked ? (rerollCost.reason === "maxed" ? "Zahartowany (2/2)" : "Wymaga Poświaty") : `Przekuj Moc (${rerollCost.used + 1}/${rerollCost.maxR})`;
              if (rerollCost.blocked) {
                canRun = false;
                statusNote = rerollCost.reason === "maxed"
                  ? "Osiągnięto limit 2/2 przekuć Mocy — przedmiot Zahartowany na Stałe!"
                  : "Dostępne tylko dla Przedmiotów z ✦ Poświatą.";
              } else {
                preview = `Przelosowuje Moc Reliktu na inną pasującą do slotu (pozostało <strong>${rerollCost.maxR - rerollCost.used}</strong> przekuć).`;
                costsHtml = costChip("fire", rerollCost.embers, embers, "#fb923c", "Żaru")
                  + costChip("rune", rerollCost.essence, essence, "#38bdf8", "Esencji")
                  + costChip("gold", rerollCost.gold, gold, "#facc15", "Złota");
                if (embers < rerollCost.embers || essence < rerollCost.essence || gold < rerollCost.gold) canRun = false;
              }
            } else if (rec.id === "salvage_item") {
              btnLabel = `🔥 Przetop (+${salvageYield} Żaru)`;
              if (selEqEntry.loc === "equipment") {
                canRun = false;
                statusNote = "Najpierw zdejmij przedmiot z bohatera do plecaka.";
              } else {
                preview = `Niszczy przedmiot z ${selEqEntry.locLabel === "Plecak" ? "plecaka" : "skrytki"} i odzyskuje <strong style="color:#fb923c">+${salvageYield} 🔥 Żaru Ignisa</strong>.`;
                costsHtml = `<span class="forge-cost-chip ok" style="--ccol:#fb923c">+${salvageYield} 🔥 Odzysku</span>`;
              }
            }

            return `
              <div class="forge-recipe-card ${unlocked ? "" : "is-locked"}">
                <div class="forge-recipe-top">
                  <div class="forge-recipe-title">
                    <strong>${rec.name}</strong>
                    ${unlocked
                      ? `<span class="forge-unlock-pill unlocked">✓ Odblokowane</span>`
                      : `<span class="forge-unlock-pill locked">🔒 Od Mapy ${rec.unlockTier}</span>`}
                  </div>
                  <p class="forge-recipe-desc">${statusNote || preview}</p>
                </div>
                <div class="forge-recipe-foot">
                  <div class="forge-cost-row">${unlocked ? costsHtml : `<span class="forge-lock-hint">Ukończ Mapę ${rec.unlockTier}, aby odblokować tę recepturę</span>`}</div>
                  <button type="button" class="forge-act-btn ${rec.id === "salvage_item" ? "danger" : ""}" data-forge-eq-act="${rec.id}" ${canRun ? "" : "disabled"}>${btnLabel}</button>
                </div>
              </div>
            `;
          }).join("");

          workbenchHtml = `
            <div class="forge-showcase ${flashClass}" style="--rcol:${selIt.color || "#fb923c"}">
              <div class="forge-showcase-head">
                <div class="forge-showcase-ico ${selIt.isEmpowered ? "is-empowered" : ""}"><img src="${selIt.icon}" alt="" /></div>
                <div class="forge-showcase-meta">
                  <div class="forge-showcase-kicker">
                    <span style="color:${selIt.color || "#cbd5e1"}">${selIt.uniqueId ? "UNIKAT" : selIt.rarity}</span>
                    <span>• iLvl ${selIt.itemLevel || 1}</span>
                    <span class="forge-loc-tag ${selEqEntry.loc}">${selEqEntry.locLabel}</span>
                    <span class="forge-tier-pill">🔨 Kuźnia +${curFT}/${maxFT}</span>
                    ${selIt.isEmpowered && !selIt.uniqueId ? `<span class="forge-emp-pill">✦ POŚWIATA (${selIt.powerRerolls || 0}/2 przekuć)</span>` : ""}
                  </div>
                  <h3 style="color:${selIt.color || "#f8fafc"}">${selIt.isEmpowered && !selIt.uniqueId ? "✦ " : ""}${selIt.name}</h3>
                  <div class="forge-stat-strip">${statPills.join("")}</div>
                  ${selIt.power ? `<div class="forge-power-line">✦ <strong>${selIt.power.name}:</strong> ${selIt.power.shortDesc || selIt.power.desc || ""}</div>` : ""}
                  ${selIt.trait ? `<div class="forge-trait-line">⚡ <strong>${selIt.trait.name}:</strong> ${selIt.trait.shortDesc || ""}</div>` : ""}
                </div>
              </div>
            </div>
            <div class="forge-recipes-grid">${recipesHtml}</div>
          `;
        }

        return `
          <div class="forge-layout">
            <aside class="forge-sidebar">
              <div class="forge-side-hdr">Wybierz Przedmiot (${eqItems.length})</div>
              <div class="forge-pick-list">${listHtml}</div>
            </aside>
            <section class="forge-workbench">${bulkBarHtml}${workbenchHtml}</section>
          </div>
        `;
      };

      const renderGemsTab = () => {
        const listHtml = allGems.length === 0
          ? `<div class="forge-empty">Brak klejnotów. Zdobywaj je z mobów, Bossów i Wyłomów!</div>`
          : allGems.map((g) => {
              const isSkill = g.kind === "skill";
              const def = isSkill ? SPELLS[g.gemId] : RUNES[g.gemId];
              if (!def) return "";
              const isSel = selGem && g.uid === selGem.uid;
              const eqTxt = g.equippedChain !== null && g.equippedChain !== undefined ? `Łańcuch #${g.equippedChain + 1}` : "Skrytka";
              return `
                <button type="button" class="forge-pick-card ${isSel ? "active" : ""} ${g.awakened ? "is-awakened" : ""}" data-forge-gem="${g.uid}" style="--rcol:${def.color || "#38bdf8"}">
                  <div class="forge-pick-ico"><img src="${def.icon}" alt="" /></div>
                  <div class="forge-pick-info">
                    <strong style="color:${def.color || "#e2e8f0"}">${g.awakened ? "✦ " : ""}${def.name} <span class="forge-gem-t">[T${g.tier || 1}]</span></strong>
                    <div class="forge-pick-tags">
                      <span class="forge-loc-tag ${g.equippedChain !== null && g.equippedChain !== undefined ? "equipment" : "backpack"}">${eqTxt}</span>
                      <span>${isSkill ? "Zaklęcie" : "Wsparcie"}</span>
                      ${(g.quality || 0) > 0 ? `<span class="forge-qual-pill ${g.awakened ? "awakened" : ""}">+${g.quality}%</span>` : ""}
                    </div>
                  </div>
                </button>
              `;
            }).join("");

        let workbenchHtml = `<div class="forge-empty-bench">Wybierz Klejnot z listy po lewej lub wykuj nowy w sekcji poniżej.</div>`;
        const targetedUnlocked = eng.isForgeRecipeUnlocked("gem_craft_targeted");
        const targetedCats = eng.getForgeTargetedGemCategories();
        const targetedSectionHtml = `
          <div class="forge-targeted-box ${targetedUnlocked ? "" : "is-locked"}">
            <div class="forge-recipe-title">
              <strong>🔮 Wykucie Ukierunkowanego Klejnotu [T1]</strong>
              ${targetedUnlocked
                ? `<span class="forge-unlock-pill unlocked">✓ Odblokowane</span>`
                : `<span class="forge-unlock-pill locked">🔒 Od Mapy 10</span>`}
            </div>
            <p class="forge-recipe-desc">Wykuwa nowy Klejnot [T1] z wybranej puli (preferuje jeszcze nieposiadane klejnoty!).</p>
            <div class="forge-targeted-grid">
              ${targetedCats.map((cat) => {
                const ok = targetedUnlocked && essence >= cat.essence && gold >= cat.gold;
                return `
                  <button type="button" class="forge-target-btn" data-forge-craft-cat="${cat.id}" style="--tcol:${cat.color}" ${ok ? "" : "disabled"}>
                    <strong>${cat.label}</strong>
                    <span>💎 ${cat.essence} • 🪙 ${cat.gold}</span>
                  </button>
                `;
              }).join("")}
            </div>
          </div>
        `;

        if (selGem) {
          const isSkill = selGem.kind === "skill";
          const def = isSkill ? SPELLS[selGem.gemId] : RUNES[selGem.gemId];
          const curQ = selGem.quality || 0;
          const qSteps = Math.floor(curQ / 5);
          const qBonusTxt = isSkill ? `+${qSteps * 3}% obrażeń zaklęcia` : `+${qSteps * 2.5}% siły efektu wsparcia`;
          const eqTxt = selGem.equippedChain !== null && selGem.equippedChain !== undefined ? `Osadzony w Łańcuchu #${selGem.equippedChain + 1}` : "Wolny w Skrytce";

          const qualCost = eng.getForgeGemQualityCost(selGem);
          const transCost = eng.getForgeTransmuteGemCost(selGem);
          const tierCost = eng.getForgeUpgradeGemTierCost(selGem);
          const awakeCost = eng.getForgeAwakenGemCost(selGem);
          const crushYield = eng.getForgeCrushGemYield(selGem);

          const gemRecList = (unlocks.gems || []).filter((r) => r.id !== "gem_craft_targeted");
          const gemCardsHtml = gemRecList.map((rec) => {
            let unlocked = rec.unlocked;
            let preview = rec.desc;
            let costsHtml = "";
            let btnLabel = "Wykonaj";
            let canRun = unlocked;
            let statusNote = "";

            if (rec.id === "gem_quality") {
              btnLabel = qualCost.maxed ? "Jakość +20% (MAKS)" : `Szlifuj → +${qualCost.nextQ}%`;
              preview = qualCost.maxed
                ? `Osiągnięto limit zwykłego szlifu (+20%). Przebudzenie do +25% odblokuje Korona Run (Mapa 14).`
                : `Jakość: <strong>+${curQ}% → +${qualCost.nextQ}%</strong> (${isSkill ? "+3% obrażeń" : "+2.5% mocy wsparcia"}).`;
              if (qualCost.maxed) canRun = false;
              else {
                costsHtml = costChip("rune", qualCost.essence, essence, "#38bdf8", "Esencji") + costChip("gold", qualCost.gold, gold, "#facc15", "Złota");
                if (essence < qualCost.essence || gold < qualCost.gold) canRun = false;
              }
            } else if (rec.id === "gem_transmute") {
              btnLabel = `Transmutuj [T${selGem.tier || 1}]`;
              preview = `Zamienia na inny losowy klejnot typu <strong>${isSkill ? "Zaklęcie" : "Wsparcie"}</strong>, zachowując Tier [T${selGem.tier || 1}] i Jakość +${curQ}%!`;
              costsHtml = costChip("rune", transCost.essence, essence, "#38bdf8", "Esencji") + costChip("gold", transCost.gold, gold, "#facc15", "Złota");
              if (essence < transCost.essence || gold < transCost.gold) canRun = false;
            } else if (rec.id === "gem_resonance") {
              if (tierCost.maxed) {
                btnLabel = `MAKS [T${MAX_GEM_TIER}]`;
                canRun = false;
                statusNote = `Ten klejnot osiągnął już maksymalny Tier [T${MAX_GEM_TIER}]!`;
              } else if (tierCost.requiresCrown) {
                unlocked = eng.isForgeRecipeUnlocked("gem_crown");
                canRun = unlocked;
                btnLabel = "Korona: T4 → T5";
                preview = `Finałowy awans <strong>[T4] → [T5]</strong> bez duplikatu (wymaga Korony Run — Mapa 14)!`;
                costsHtml = costChip("rune", tierCost.essence, essence, "#38bdf8", "Esencji")
                  + costChip("fire", tierCost.embers, embers, "#fb923c", "Żaru")
                  + costChip("gold", tierCost.gold, gold, "#facc15", "Złota");
                if (essence < tierCost.essence || embers < tierCost.embers || gold < tierCost.gold) canRun = false;
              } else {
                btnLabel = `Awansuj → [T${tierCost.nextT}]`;
                preview = `Podnosi Tier: <strong>[T${tierCost.curT}] → [T${tierCost.nextT}]</strong> bez potrzeby duplikatu!`;
                costsHtml = costChip("rune", tierCost.essence, essence, "#38bdf8", "Esencji") + costChip("gold", tierCost.gold, gold, "#facc15", "Złota");
                if (essence < tierCost.essence || gold < tierCost.gold) canRun = false;
              }
            } else if (rec.id === "gem_crown") {
              btnLabel = awakeCost.alreadyAwakened ? "✦ PRZEBUDZONY" : "✦ Przebudź (+25%)";
              if (awakeCost.alreadyAwakened) {
                canRun = false;
                statusNote = "Ten klejnot jest już ✦ PRZEBUDZONY (+25% Jakości)!";
              } else if (awakeCost.needsQuality20) {
                canRun = false;
                statusNote = `Najpierw wyszlifuj klejnot do +20% Jakości (obecnie +${curQ}%).`;
              } else {
                preview = `Przebudza klejnot do <strong>+25% Jakości</strong> i złotej korony (maks. 1 Przebudzony na łańcuch zaklęć!).`;
                costsHtml = costChip("rune", awakeCost.essence, essence, "#38bdf8", "Esencji") + costChip("gold", awakeCost.gold, gold, "#facc15", "Złota");
                if (essence < awakeCost.essence || gold < awakeCost.gold) canRun = false;
              }
            } else if (rec.id === "gem_crush") {
              btnLabel = `💎 Rozkrusz (+${crushYield} Esencji)`;
              if (selGem.equippedChain !== null && selGem.equippedChain !== undefined) {
                canRun = false;
                statusNote = "Najpierw wyjmij klejnot z łańcucha zaklęć.";
              } else {
                preview = `Rozkrusza klejnot ze skrytki na <strong style="color:#38bdf8">+${crushYield} 💎 Esencji Runicznej</strong>.`;
                costsHtml = `<span class="forge-cost-chip ok" style="--ccol:#38bdf8">+${crushYield} 💎 Odzysku</span>`;
              }
            }

            const lockTierLabel = (rec.id === "gem_resonance" && tierCost.requiresCrown) ? 14 : rec.unlockTier;
            return `
              <div class="forge-recipe-card ${unlocked ? "" : "is-locked"}">
                <div class="forge-recipe-top">
                  <div class="forge-recipe-title">
                    <strong>${rec.name}</strong>
                    ${unlocked
                      ? `<span class="forge-unlock-pill unlocked">✓ Odblokowane</span>`
                      : `<span class="forge-unlock-pill locked">🔒 Od Mapy ${lockTierLabel}</span>`}
                  </div>
                  <p class="forge-recipe-desc">${statusNote || preview}</p>
                </div>
                <div class="forge-recipe-foot">
                  <div class="forge-cost-row">${unlocked ? costsHtml : `<span class="forge-lock-hint">Ukończ Mapę ${lockTierLabel}, aby odblokować</span>`}</div>
                  <button type="button" class="forge-act-btn ${rec.id === "gem_crush" ? "danger" : ""}" data-forge-gem-act="${rec.id}" ${canRun ? "" : "disabled"}>${btnLabel}</button>
                </div>
              </div>
            `;
          }).join("");

          const qBarPct = clamp((curQ / 25) * 100, 0, 100);
          workbenchHtml = `
            <div class="forge-showcase ${flashClass} ${selGem.awakened ? "is-awakened" : ""}" style="--rcol:${def?.color || "#38bdf8"}">
              <div class="forge-showcase-head">
                <div class="forge-showcase-ico"><img src="${def?.icon || ""}" alt="" /></div>
                <div class="forge-showcase-meta">
                  <div class="forge-showcase-kicker">
                    <span style="color:${def?.color || "#38bdf8"}">${isSkill ? "Klejnot Zaklęcia" : "Klejnot Wsparcia"}</span>
                    <span class="forge-tier-pill">[T${selGem.tier || 1} / T${MAX_GEM_TIER}]</span>
                    <span class="forge-loc-tag ${selGem.equippedChain !== null && selGem.equippedChain !== undefined ? "equipment" : "backpack"}">${eqTxt}</span>
                    ${selGem.awakened ? `<span class="forge-emp-pill">✦ PRZEBUDZONY +25%</span>` : ""}
                  </div>
                  <h3 style="color:${def?.color || "#f8fafc"}">${selGem.awakened ? "✦ " : ""}${def?.name || selGem.gemId}</h3>
                  <div class="forge-qual-bar-wrap">
                    <div class="forge-qual-bar"><i style="width:${qBarPct}%"></i></div>
                    <span>Jakość: <strong>+${curQ}%</strong> (${qBonusTxt})</span>
                  </div>
                </div>
              </div>
            </div>
            <div class="forge-recipes-grid">${gemCardsHtml}</div>
            ${targetedSectionHtml}
          `;
        } else {
          workbenchHtml += targetedSectionHtml;
        }

        return `
          <div class="forge-layout">
            <aside class="forge-sidebar">
              <div class="forge-side-hdr">Twoje Klejnoty (${allGems.length})</div>
              <div class="forge-pick-list">${listHtml}</div>
            </aside>
            <section class="forge-workbench">${workbenchHtml}</section>
          </div>
        `;
      };

      box.innerHTML = `
        <div class="modal-head forge-modal-head">
          <div class="modal-head-title">
            <h2>${this.ico("anvil", { size: 22, color: "#fb923c" })} Kuźnia Kowala Ignisa</h2>
            <span class="forge-progress-pill">Postęp Atlasu: Ukończona Mapa ${unlocks.clearedTier}</span>
          </div>
          <div class="forge-currency-bar">
            <span class="forge-cur-pill embers" title="Żar Ignisa — Kucie Ekwipunku">${this.ico("fire", { size: 14, color: "#fb923c" })} <strong>${embers}</strong> Żaru</span>
            <span class="forge-cur-pill essence" title="Esencja Runiczna — Szlif Klejnotów">${this.ico("rune", { size: 14, color: "#38bdf8" })} <strong>${essence}</strong> Esencji</span>
            <span class="forge-cur-pill gold" title="Złoto">${this.ico("gold", { size: 14, color: "#facc15" })} <strong>${gold}</strong></span>
          </div>
          <button type="button" class="modal-close" data-close="1">${this.ico("close", { size: 18 })}</button>
        </div>

        <div class="forge-tabs">
          <button type="button" class="forge-tab-btn ${tab === "equipment" ? "active" : ""}" data-forge-tab="equipment">
            ${this.ico("anvil", { size: 15, color: "#fb923c" })} Kowadło Ekwipunku <small>(🔥 Żar Ignisa)</small>
          </button>
          <button type="button" class="forge-tab-btn ${tab === "gems" ? "active" : ""}" data-forge-tab="gems">
            ${this.ico("rune", { size: 15, color: "#38bdf8" })} Ołtarz Klejnotów <small>(💎 Esencja Runiczna)</small>
          </button>
        </div>

        <div class="forge-body">
          ${tab === "equipment" ? renderEquipTab() : renderGemsTab()}
        </div>
      `;

      // Tab switch handlers
      box.querySelectorAll("[data-forge-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this._forgeTab = btn.dataset.forgeTab;
          this.renderIgnisForgeModal(box);
        });
      });

      // Equipment item picker + PoE hover tooltips
      box.querySelectorAll("[data-forge-item]").forEach((btn) => {
        const itemId = btn.dataset.forgeItem;
        btn.addEventListener("click", () => {
          this._forgeSelectedItemId = itemId;
          this.renderIgnisForgeModal(box);
        });
        this.attachTooltipEvents(btn, () => {
          const ref = eng.findItemRef(itemId);
          return ref ? this.buildItemTooltipHtml(ref.item, { isEquipped: ref.location === "equipment" }) : "";
        });
      });

      // Gem picker + PoE hover tooltips
      box.querySelectorAll("[data-forge-gem]").forEach((btn) => {
        const gemUid = btn.dataset.forgeGem;
        btn.addEventListener("click", () => {
          this._forgeSelectedGemUid = gemUid;
          this.renderIgnisForgeModal(box);
        });
        this.attachTooltipEvents(btn, () => {
          const g = eng.getGemByUid(gemUid);
          return g ? this.buildGemTooltipHtml(g) : "";
        });
      });

      // Equipment Forge recipe actions
      box.querySelectorAll("[data-forge-eq-act]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const act = btn.dataset.forgeEqAct;
          const id = this._forgeSelectedItemId;
          if (!id) return;
          let res = { ok: false, msg: "Nieznana akcja Kuźni." };
          if (act === "temper_item") res = eng.forgeTemperItem(id);
          else if (act === "reforge_affixes") res = eng.forgeReforgeItem(id);
          else if (act === "upgrade_rarity") res = eng.forgeUpgradeRarity(id);
          else if (act === "empower_item") res = eng.forgeEmpowerItem(id);
          else if (act === "reroll_power") res = eng.forgeRerollPower(id);
          else if (act === "salvage_item") res = eng.forgeSalvageItem(id);

          if (res.ok) {
            this._forgeCraftFlash = true;
            this.showToast(res.msg, "anvil", "#fb923c");
          } else {
            this.showToast(res.msg || "Nie można wykonać operacji.", "warning", "#fb7185");
          }
          this.updateHud();
          this.renderIgnisForgeModal(box);
        });
      });

      // Bulk Salvage (Equipment Tab — Backpack)
      box.querySelectorAll("[data-forge-action]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const act = btn.dataset.forgeAction;
          let res = null;
          if (act === "salvage_bulk_common_rare") res = eng.forgeSalvageBulk("common_rare");
          else if (act === "salvage_bulk_all") res = eng.forgeSalvageBulk("all");
          if (!res) return;
          if (res.ok) {
            this._forgeCraftFlash = true;
            if (this._forgeSelectedItemId && !eng.findItemRef(this._forgeSelectedItemId)) {
              this._forgeSelectedItemId = null;
            }
            this.showToast(res.msg, "anvil", "#fb923c");
          } else {
            this.showToast(res.msg || "Brak pasujących przedmiotów w plecaku.", "warning", "#fb7185");
          }
          this.updateHud();
          this.renderIgnisForgeModal(box);
        });
      });

      // Gem Forge recipe actions
      box.querySelectorAll("[data-forge-gem-act]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const act = btn.dataset.forgeGemAct;
          const uid = this._forgeSelectedGemUid;
          if (!uid) return;
          let res = { ok: false, msg: "Nieznana akcja Ołtarza Klejnotów." };
          if (act === "gem_quality") res = eng.forgeQualityGem(uid);
          else if (act === "gem_transmute") res = eng.forgeTransmuteGem(uid);
          else if (act === "gem_resonance") res = eng.forgeUpgradeGemTier(uid);
          else if (act === "gem_crown") res = eng.forgeAwakenGem(uid);
          else if (act === "gem_crush") res = eng.forgeCrushGem(uid);

          if (res.ok) {
            this._forgeCraftFlash = true;
            this.showToast(res.msg, "rune", "#38bdf8");
          } else {
            this.showToast(res.msg || "Nie można wykonać operacji.", "warning", "#fb7185");
          }
          this.updateHud();
          this.renderIgnisForgeModal(box);
        });
      });

      // Targeted Gem crafting
      box.querySelectorAll("[data-forge-craft-cat]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const res = eng.forgeCraftTargetedGem(btn.dataset.forgeCraftCat);
          if (res.ok) {
            this._forgeSelectedGemUid = res.gemUid || this._forgeSelectedGemUid;
            this._forgeCraftFlash = true;
            this.showToast(res.msg, "rune", "#38bdf8");
          } else {
            this.showToast(res.msg || "Nie można wykuć klejnotu.", "warning", "#fb7185");
          }
          this.updateHud();
          this.renderIgnisForgeModal(box);
        });
      });
    }

    renderVendorModal(box) {
      const eng = this.engine;
      this.hideTooltip();
      const maxILvl = eng.getVendorMaxILvl ? eng.getVendorMaxILvl() : eng.getVendorReferenceLevel();
      const refLvl = eng.getVendorReferenceLevel();
      // v0.6.1 / v0.9.6 Safety Sync: respect full Shop Lock & per-offer locks; always strip Legendaries!
      const hasLegendary = Array.isArray(eng.vendorStock)
        && eng.vendorStock.some((o) => o.kind === "item" && o.item && o.item.rarityKey === "legendary");
      const staleStock = !Array.isArray(eng.vendorStock)
        || eng.vendorStock.length === 0
        || hasLegendary
        || (!eng.vendorLocked && eng.vendorStock.some((o) => o.kind === "item" && !o.locked && o.item && o.item.itemLevel !== refLvl));
      if (staleStock) {
        eng.refreshVendorStock(false, { force: hasLegendary });
      }
      const refreshCost = eng.getVendorRefreshCost();
      const gambleCost = eng.getVendorGambleCost();
      const stock = Array.isArray(eng.vendorStock) ? eng.vendorStock : [];
      const isShopLocked = Boolean(eng.vendorLocked);
      const lockedOffersCount = stock.filter((o) => o && o.locked && !o.sold).length;
      const itemOffers = stock.map((o, idx) => ({ o, idx })).filter((x) => x.o.kind === "item");
      const gemOffers = stock.map((o, idx) => ({ o, idx })).filter((x) => x.o.kind !== "item");
      const gambleSlots = [
        { k: "weapon", label: "Broń" },
        { k: "shield", label: "Druga Ręka" },
        { k: "helmet", label: "Hełm" },
        { k: "armor", label: "Zbroja" },
        { k: "boots", label: "Buty" },
        { k: "amulet", label: "Amulet" },
        { k: "ring", label: "Pierścień" }
      ];

      box.innerHTML = `
        <div class="modal-head">
          <div class="modal-head-title">
            <h2>${this.ico("trade", { size: 22, color: "#facc15" })} Zdzisław z Nadarzyna — Kupiec Relikwii</h2>
            <span class="vendor-lvl-badge">⭐ Towary: iLvl ${refLvl}</span>
            <div class="vendor-ilvl-stepper" title="Ustaw docelowy iLvl oferty Kupca i Hazardu (maks. Twój Poziom lub najwyższy ukończony mLvl)">
              <button type="button" class="vendor-step-btn" data-vendor-ilvl-step="-5" ${refLvl <= 1 ? "disabled" : ""}>-5</button>
              <span class="vendor-ilvl-readout">iLvl <strong>${refLvl}</strong> / Maks ${maxILvl}</span>
              <button type="button" class="vendor-step-btn" data-vendor-ilvl-step="5" ${refLvl >= maxILvl ? "disabled" : ""}>+5</button>
              <button type="button" class="vendor-step-btn is-max ${refLvl >= maxILvl ? "active" : ""}" data-vendor-ilvl-max="1" ${refLvl >= maxILvl ? "disabled" : ""}>MAX</button>
            </div>
            <span class="modal-gold-badge">${this.ico("gold", { size: 16 })} <span class="gold-txt">${eng.gold} Złota</span></span>
          </div>
          <button type="button" class="modal-close" data-close="1" title="Zamknij (ESC)">${this.ico("close", { size: 18 })}</button>
        </div>

        <div class="vendor-toolbar ${isShopLocked ? "is-shop-locked" : ""}">
          <p class="modal-desc">
            ${isShopLocked
              ? `<strong>🔒 Sklep ZABLOKOWANY!</strong> Towar nie zniknie po mapie ani po awansie — kliknij <strong>Odblokuj</strong>, aby znów odświeżać.`
              : `„10 relikwii na <strong>iLvl ${refLvl}</strong> (zwiększona szansa na <strong style="color:#c084fc">Epiki</strong> i <strong style="color:#67e8f9">✦ Poświatę</strong>, bez Legend) + <strong>${gemOffers.length === 1 ? "1 Klejnot" : "2 Klejnoty"}</strong>! Kliknij 🔒 na karcie lub zablokuj cały sklep.”`}
          </p>
          <div class="vendor-toolbar-actions">
            <button type="button" class="btn-secondary vendor-lock-btn ${isShopLocked ? "is-locked" : ""}" id="vendor-lock-btn" title="Zablokuj cały sklep, aby oferta przetrwała kolejne mapy, awanse i odświeżenia">
              <span>${isShopLocked ? "🔒 Sklep Zablokowany" : "🔓 Zablokuj Sklep"}</span>
              ${!isShopLocked && lockedOffersCount > 0 ? `<small class="vendor-lock-count">(${lockedOffersCount} 🔒)</small>` : ""}
            </button>
            <button type="button" class="btn-gold vendor-refresh-hot" id="vendor-refresh-btn" ${isShopLocked || eng.gold < refreshCost ? "disabled" : ""} title="${isShopLocked ? "Odblokuj sklep, aby odświeżyć towar" : "Szybkie odświeżenie klawiszem [R] — zablokowane karty 🔒 pozostaną na miejscu!"}">
              <span>🔄 Odśwież Towar</span>
              <kbd class="vendor-keycap">R</kbd>
              <strong class="vendor-ref-cost">${refreshCost} 🪙</strong>
            </button>
          </div>
        </div>

        <div class="vendor-grid-10">
          ${itemOffers.map(({ o, idx }) => {
            const it = o.item;
            const col = it.color || "#cbd5e1";
            const isEmp = Boolean(it.isEmpowered);
            const isLocked = Boolean(o.locked && !o.sold);
            const tooHigh = (it.reqLevel || 1) > (eng.level || 1);
            const iLvlVal = it.itemLevel || 1;
            return `
              <div class="vendor-card vendor-item-card ${o.sold ? "is-sold" : ""} ${isEmp ? "is-empowered" : ""} ${isLocked ? "is-locked-offer" : ""}" data-vendor-tt="${idx}" style="--vcol:${col}">
                ${!o.sold ? `<button type="button" class="vendor-card-lock-btn ${isLocked ? "is-locked" : ""}" data-vlock="${idx}" title="${isLocked ? "Odblokuj ten przedmiot (zniknie przy kolejnym odświeżeniu)" : "Zablokuj ten przedmiot — przetrwa odświeżenia [R] i kolejne mapy!"}">${isLocked ? "🔒" : "🔓"}</button>` : ""}
                <div class="vendor-item-top">
                  <div class="vendor-ico-wrap ${isEmp ? "is-empowered" : ""}">
                    <img src="${it.icon}" alt="${it.name}" />
                    ${isEmp ? `<span class="vendor-emp-star" title="Przedmiot z Poświatą (specjalna Moc)">✦</span>` : ""}
                  </div>
                  <div class="vendor-item-meta">
                    <div class="vendor-lvl-row">
                      <span class="item-lvl-pill ilvl-chip ${this.getIlvlTierClass(iLvlVal)}">iLvl ${iLvlVal}</span>
                      <span class="item-lvl-pill ${tooHigh ? "req-fail" : ""}">Poz. ${it.reqLevel || 1}</span>
                    </div>
                    <strong class="vendor-item-name" style="color:${col}">${isEmp ? "✦ " : ""}${it.name}</strong>
                    <div class="vendor-sub">${this.formatItemStats(it)}</div>
                  </div>
                </div>
                ${isEmp && it.power ? `<div class="vendor-power-chip">✦ ${it.power.name}</div>` : isEmp && it.trait ? `<div class="vendor-power-chip">✦ ${it.trait.name}</div>` : ""}
                <button type="button" class="btn-gold vendor-buy-btn" data-vbuy="${idx}" ${o.sold || eng.gold < o.price ? "disabled" : ""}>
                  ${o.sold ? "WYKUPIONO" : `Kup • ${o.price} 🪙`}
                </button>
              </div>
            `;
          }).join("")}
        </div>

        ${gemOffers.length > 0 ? `
          <div class="vendor-gems-row">
            ${gemOffers.map(({ o, idx }) => {
              const isSkill = o.gemKind === "skill";
              const isLocked = Boolean(o.locked && !o.sold);
              const spDef = isSkill && o.gemId ? SPELLS[o.gemId] : null;
              const runeDef = !isSkill && o.gemId ? RUNES[o.gemId] : null;
              const accentCol = isSkill ? (spDef?.color || "#c084fc") : "#2dd4bf";
              const shapeCls = isSkill ? "is-skill-gem" : "is-support-gem";
              const gemDesc = typeof o.desc === "function"
                ? o.desc(o.gemTier || 1)
                : (o.desc || (spDef ? (spDef.shortDesc || "") : runeDef ? (typeof runeDef.desc === "function" ? runeDef.desc(o.gemTier || 1) : (runeDef.shortDesc || "")) : ""));
              return `
                <div class="vendor-card vendor-gem-card ${shapeCls} ${o.sold ? "is-sold" : ""} ${isLocked ? "is-locked-offer" : ""}" data-vendor-gem-tt="${idx}" style="--vcol:${accentCol}">
                  <div class="vendor-top">
                    <div class="vendor-gem-ico ${shapeCls}" style="--orb-col:${accentCol}">
                      <img src="${o.icon}" alt="" />
                    </div>
                    <div>
                      <span class="vendor-gem-kind-badge ${isSkill ? "is-skill" : "is-support"}">${isSkill ? "★ Klejnot Zaklęcia" : "◆ Klejnot Wsparcia"}</span>
                      <div><strong style="color:${accentCol}">${o.name} [T${o.gemTier || 1}]</strong></div>
                      <div class="vendor-sub">${gemDesc}</div>
                    </div>
                  </div>
                  <div class="vendor-gem-actions">
                    ${!o.sold ? `<button type="button" class="vendor-card-lock-btn is-inline ${isLocked ? "is-locked" : ""}" data-vlock="${idx}" title="${isLocked ? "Odblokuj ten klejnot" : "Zablokuj ten klejnot — przetrwa odświeżenia!"}">${isLocked ? "🔒" : "🔓"}</button>` : ""}
                    <button type="button" class="btn-gold vendor-buy-btn" data-vbuy="${idx}" ${o.sold || eng.gold < o.price ? "disabled" : ""}>
                      ${o.sold ? "WYKUPIONO" : `Kup • ${o.price} 🪙`}
                    </button>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        ` : ""}

        <div class="vendor-gamble-box">
          <div class="vendor-gamble-head">
            <div>
              <h3>🎲 Tajemnicza Paczka (Hazard • iLvl ${refLvl})</h3>
              <p class="modal-desc">Losowy przedmiot na wybrany slot (iLvl ${refLvl}, 0.60% na ★ Legendę + szansa na Epik i ✦ Poświatę!) — <strong>${gambleCost} Złota</strong>.</p>
            </div>
          </div>
          <div class="gamble-slots">
            ${(() => {
              const slotSprites = (ContentCatalog && ContentCatalog.V070_ASSETS && ContentCatalog.V070_ASSETS.ui && ContentCatalog.V070_ASSETS.ui.gamble_slots_sheet && ContentCatalog.V070_ASSETS.ui.gamble_slots_sheet.slotFallbacks) || {};
              return gambleSlots.map((s) => {
                const slotArt = slotSprites[s.k] || "img/icons/v2/swords/sword_1.png";
                const isRolling = this._gambleRollingSlot === s.k;
                return `
                  <button type="button" class="btn-gamble ${isRolling ? "is-rolling" : ""}" data-gamble-slot="${s.k}" ${eng.gold < gambleCost ? "disabled" : ""}>
                    <span class="gamble-ico-wrap"><img class="gamble-slot-ico" src="${slotArt}" alt="" /></span>
                    <span class="gamble-slot-meta">
                      <strong>${s.label}</strong>
                      <span class="gamble-price"><img src="img/icons/ui/coins.png" alt="" />${gambleCost}</span>
                    </span>
                  </button>
                `;
              }).join("");
            })()}
          </div>
          ${this._lastGambledItem ? (() => {
            const gIt = this._lastGambledItem;
            const gIlvl = gIt.itemLevel || 1;
            const inBag = eng.backpack.some((x) => x && x.id === gIt.id);
            return `
              <div class="gamble-result ${gIt.isEmpowered ? "is-empowered" : ""} rarity-${gIt.rarityKey || "common"}" data-gamble-result-tt="1" style="--vcol:${gIt.color};border-color:${gIt.color}">
                <img class="gamble-res-ico" src="${gIt.icon}" alt="${gIt.name}" />
                <div class="gamble-res-body">
                  <div class="gamble-res-top">
                    <span class="ilvl-chip ${this.getIlvlTierClass(gIlvl)}">i${gIlvl}</span>
                    <strong style="color:${gIt.color}">${gIt.isEmpowered ? "✦ " : ""}${gIt.name}</strong>
                    <small>(${gIt.rarity} • Wym. Poz. ${gIt.reqLevel || 1})</small>
                  </div>
                  <div class="gamble-res-stats">${this.formatItemStats(gIt)}</div>
                </div>
                ${inBag ? `
                  <div class="gamble-res-actions">
                    <button type="button" class="btn-primary btn-sm" id="gamble-equip-btn">Załóż</button>
                    <button type="button" class="btn-gold btn-sm" id="gamble-sell-btn">Sprzedaj</button>
                  </div>
                ` : ""}
              </div>
            `;
          })() : ""}
        </div>
      `;

      box.querySelectorAll("[data-vendor-tt]").forEach((card) => {
        this.attachTooltipEvents(card, () => {
          const offer = stock[Number(card.dataset.vendorTt)];
          return offer && offer.item ? this.buildItemTooltipHtml(offer.item, { isEquipped: false }) : "";
        });
      });

      const resCard = box.querySelector("[data-gamble-result-tt]");
      if (resCard && this._lastGambledItem) {
        const gIt = this._lastGambledItem;
        this.attachTooltipEvents(resCard, () => this.buildItemTooltipHtml(gIt, { isEquipped: false }));
      }
      box.querySelector("#gamble-equip-btn")?.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!this._lastGambledItem) return;
        this.hideTooltip();
        const gIt = this._lastGambledItem;
        if (eng.equipItemById(gIt.id)) {
          this.showToast(`Założono: ${gIt.name}`, "shield", gIt.color);
          this._lastGambledItem = null;
        } else {
          this.showToast(eng.lastEquipError || "Nie można założyć przedmiotu!", "warning", "#fb7185");
        }
        this.renderVendorModal(box);
        this.updateHud();
      });
      box.querySelector("#gamble-sell-btn")?.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!this._lastGambledItem) return;
        this.hideTooltip();
        const gIt = this._lastGambledItem;
        if (eng.sellItemById(gIt.id)) {
          this.showToast(`Sprzedano: ${gIt.name} (+${getItemSellValue(gIt)} Złota)`, "gold", "#facc15");
          this._lastGambledItem = null;
        }
        this.renderVendorModal(box);
        this.updateHud();
      });

      box.querySelectorAll("[data-vendor-gem-tt]").forEach((card) => {
        this.attachTooltipEvents(card, () => {
          const offer = stock[Number(card.dataset.vendorGemTt)];
          if (!offer || !offer.gemId) return "";
          return this.buildGemTooltipHtml({
            uid: `vendor_preview_${offer.gemId}`,
            kind: offer.gemKind || "effect",
            gemId: offer.gemId,
            tier: offer.gemTier || 1,
            equippedChain: null,
            _isVendorPreview: true
          });
        });
      });

      box.querySelectorAll("[data-vlock]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const res = eng.toggleVendorOfferLock(Number(btn.dataset.vlock));
          if (res.ok) {
            this.showToast(
              res.locked ? "🔒 Zablokowano ofertę — przetrwa odświeżenia i mapy!" : "🔓 Odblokowano ofertę.",
              "shield",
              res.locked ? "#facc15" : "#94a3b8"
            );
          }
          this.renderVendorModal(box);
        });
      });
      box.querySelector("#vendor-lock-btn")?.addEventListener("click", () => {
        const res = eng.toggleVendorLock();
        this.showToast(
          res.locked ? "🔒 Cały sklep Zdzisława ZABLOKOWANY! Oferta nie zniknie." : "🔓 Sklep Zdzisława odblokowany.",
          "shield",
          res.locked ? "#facc15" : "#4ade80"
        );
        this.renderVendorModal(box);
      });
      box.querySelectorAll("[data-vbuy]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const res = eng.buyVendorOffer(Number(btn.dataset.vbuy));
          if (res.ok) this.showToast("Zakupiono towar od Zdzisława!", "gold", "#facc15");
          this.renderVendorModal(box);
        });
      });
      box.querySelector("#vendor-refresh-btn")?.addEventListener("click", () => {
        const res = eng.refreshVendorStock(true);
        if (res.ok) this.showToast(`Zdzisław odświeżył ofertę (-${res.cost} Złota)!`, "dice", "#facc15");
        else this.showToast(res.msg || "Za mało Złota!", "warning", "#fb7185");
        this.renderVendorModal(box);
      });
      box.querySelectorAll("[data-vendor-ilvl-step]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const step = Number(btn.dataset.vendorIlvlStep) || 0;
          eng.setVendorTargetILvl(refLvl + step);
          this.renderVendorModal(box);
          this.updateHud();
        });
      });
      box.querySelector("[data-vendor-ilvl-max]")?.addEventListener("click", () => {
        eng.setVendorTargetILvl(null);
        this.renderVendorModal(box);
        this.updateHud();
      });
      box.querySelectorAll("[data-gamble-slot]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const slotKey = btn.dataset.gambleSlot;
          const res = eng.gambleVendorSlot(slotKey);
          if (res.ok) {
            this._lastGambledItem = res.item;
            this._gambleRollingSlot = slotKey;
            clearTimeout(this._gambleRollTimer);
            this._gambleRollTimer = setTimeout(() => { this._gambleRollingSlot = null; }, 420);
            this.showToast(`Hazard: ${res.item.isEmpowered ? "✦ " : ""}${res.item.name}!`, "sparkle", res.item.color);
          } else {
            this.showToast(res.msg || "Za mało Złota!", "warning", "#fb7185");
          }
          this.renderVendorModal(box);
        });
      });
    }

    renderContractsModal(box) {
      const eng = this.engine;
      const catalog = (ContentCatalog && Array.isArray(ContentCatalog.BOUNTY_CONTRACTS)) ? ContentCatalog.BOUNTY_CONTRACTS : [];
      const trophyOrder = {
        SkeletonKing: 0,
        MagmaColossus: 1,
        ShadowGargoyle: 2,
        Ignis: 3,
        UfoLichwaly: 4
      };

      const renderRewardPills = (rw) => {
        if (!rw) return `<span class="bounty-rw-pill rw-gold">🎁 Nagroda</span>`;
        const pills = [];
        if (rw.gold > 0) {
          pills.push(`<span class="bounty-rw-pill rw-gold"><img src="img/icons/ui/coins.png" alt="" /> +${rw.gold} Złota</span>`);
        }
        if (rw.embers > 0) {
          pills.push(`<span class="bounty-rw-pill rw-ember">🔥 +${rw.embers} Żaru</span>`);
        }
        if (rw.essence > 0) {
          pills.push(`<span class="bounty-rw-pill rw-essence">💎 +${rw.essence} Esencji</span>`);
        }
        if (rw.gemCount > 0) {
          pills.push(`<span class="bounty-rw-pill rw-gem"><img src="img/icons/gems/prototype/trigger.png" alt="" /> +${rw.gemCount} Klejnot [T${rw.gemTier || 1}]</span>`);
        }
        if (rw.itemMinRarity) {
          const rarLabel = rw.itemMinRarity === "epic" ? "Epicki Relikt" : "Rzadki Relikt";
          const iLvlTag = rw.itemLevel ? ` (iLvl ${rw.itemLevel})` : "";
          pills.push(`<span class="bounty-rw-pill ${rw.empowered ? "rw-empowered" : "rw-item"}">${rw.empowered ? "✦ Nasycony " : "⚔️ "}${rarLabel}${iLvlTag}</span>`);
        }
        return pills.join("");
      };

      const activeList = Array.isArray(eng.activeContracts) ? eng.activeContracts : [];
      const claimableCount = activeList.filter((c) => c && c.completed && !c.claimed).length;
      const rerollCost = eng.getContractRerollCost ? eng.getContractRerollCost() : 0;
      const completedTotal = eng.contractsCompletedTotal || 0;
      if (!["active", "ready", "all"].includes(this._contractsTab)) this._contractsTab = "active";
      const curTab = this._contractsTab;
      const shownContracts = curTab === "ready"
        ? activeList.filter((c) => c && c.completed && !c.claimed)
        : activeList;
      const activeById = new Map(activeList.map((c) => [c.id, c]));
      const catNames = {
        combat: "Walka",
        elite: "Elity",
        status: "Statusy",
        tactics: "Taktyka",
        event: "Zdarzenia",
        map: "Mapy",
        economy: "Bogactwo"
      };

      box.innerHTML = `
        <div class="bounty-board-shell">
          <div class="modal-head">
            <div class="modal-head-title">
              <h2>${this.ico("trophy", { size: 22, color: "#facc15" })} Dębowa Tablica Kontraktów & Trofea</h2>
              <span class="contracts-total-pill" title="Łącznie ukończone i odebrane zlecenia">📜 Ukończono: <strong>${completedTotal}</strong></span>
              <span class="modal-gold-badge">${this.ico("gold", { size: 16 })} <span class="gold-txt">${eng.gold} Złota</span></span>
            </div>
            <button type="button" class="modal-close" data-close="1" title="Zamknij (ESC)">${this.ico("close", { size: 18 })}</button>
          </div>

          <div class="contracts-toolbar">
            <div class="contracts-tabs" role="tablist">
              <button type="button" class="contracts-tab-btn ${curTab === "active" ? "active" : ""}" data-ctab="active">
                📜 Aktywne Lista (${activeList.length})
              </button>
              <button type="button" class="contracts-tab-btn ${curTab === "ready" ? "active" : ""} ${claimableCount > 0 ? "has-ready" : ""}" data-ctab="ready">
                ✨ Do Odbioru (${claimableCount})
              </button>
              <button type="button" class="contracts-tab-btn ${curTab === "all" ? "active" : ""}" data-ctab="all">
                📚 Wszystkie Zlecenia (${catalog.length})
              </button>
            </div>
            <span class="contracts-reroll-hint">
              ${rerollCost === 0
                ? "🎁 <strong>1. wymiana zlecenia na mapę DARMOWA!</strong>"
                : `🔄 Kolejna wymiana zlecenia: <strong>${rerollCost} 🪙</strong>`}
            </span>
          </div>

          ${curTab === "all" ? `
            <div class="contracts-catalog-list">
              ${catalog.map((def) => {
                const act = activeById.get(def.id);
                const cTarget = act ? Math.max(1, act.target || def.target || 1) : Math.max(1, def.target || 1);
                const artSrc = def.artIcon || "img/icons/ui/attack_sword.png";
                const catLbl = catNames[def.category] || def.badge || "Zlecenie";
                const statusHtml = act
                  ? (act.completed
                    ? `<button type="button" class="btn-primary btn-xs contract-claim-btn" data-claim-contract="${act.id}">✨ Odbierz!</button>`
                    : `<span class="ccat-status is-active">AKTYWNE (${act.progress}/${cTarget})</span>`)
                  : `<span class="ccat-status is-pool">W PULI</span>`;
                return `
                  <div class="contract-catalog-row ${act ? (act.completed ? "is-done" : "is-active") : ""}" style="--ccol:${def.color}">
                    <div class="ccat-ico"><img src="${artSrc}" alt="${def.name}" /></div>
                    <div class="ccat-info">
                      <div class="ccat-head">
                        <span class="contract-badge">${def.badge || catLbl}</span>
                        <strong>${def.name}</strong>
                      </div>
                      <p class="ccat-desc">${def.richDesc || def.desc}</p>
                    </div>
                    <div class="ccat-rewards">${renderRewardPills(act ? (act.reward || def.reward) : def.reward)}</div>
                    <div class="ccat-action">${statusHtml}</div>
                  </div>
                `;
              }).join("")}
            </div>
          ` : `
            ${shownContracts.length === 0 ? `
              <div class="empty-msg" style="margin:12px 0">Brak ukończonych zleceń do odbioru — ruszaj na mapę i wykonaj jedno z 5 aktywnych zleceń!</div>
            ` : `
              <div class="contracts-grid contracts-list-5">
                ${shownContracts.map((c) => {
                  const def = catalog.find((d) => d.id === c.id);
                  if (!def) return "";
                  const cTarget = Math.max(1, c.target || def.target || 1);
                  const cRw = c.reward || def.reward;
                  const pct = clamp((c.progress / cTarget) * 100, 0, 100);
                  const artSrc = def.artIcon || "img/icons/ui/attack_sword.png";
                  const badgeTxt = def.badge || "ZLECENIE";
                  const minMLvlBadge = (c.minMLvl || 0) > 0
                    ? `<span class="contract-min-mlvl" title="Postęp liczy się na mapach o poziomie co najmniej mLvl ${c.minMLvl}">Min. mLvl ${c.minMLvl}</span>`
                    : "";
                  const descHtml = cTarget !== def.target
                    ? `${def.desc} <strong>(Cel: ${cTarget})</strong>`
                    : (def.richDesc || def.desc);
                  const canAffordReroll = rerollCost === 0 || eng.gold >= rerollCost;
                  return `
                    <div class="contract-card parchment-scroll ${c.completed ? "is-done" : ""}" style="--ccol:${def.color}">
                      <div class="contract-pin" aria-hidden="true"></div>
                      <div class="contract-head-v06">
                        <div class="contract-crest" style="--ccol:${def.color}">
                          <img src="${artSrc}" alt="${def.name}" />
                        </div>
                        <div class="contract-title-wrap">
                          <span class="contract-badge">${badgeTxt}${minMLvlBadge}</span>
                          <strong>${def.name}</strong>
                        </div>
                        <span class="contract-prog ${c.completed ? "done" : ""}">${c.progress} / ${cTarget}</span>
                      </div>
                      <p class="contract-rich-desc">${descHtml}</p>
                      <div class="contract-bar">
                        <div class="contract-bar-fill" style="width:${pct.toFixed(1)}%"></div>
                      </div>
                      <div class="contract-rw-strip">
                        ${renderRewardPills(cRw)}
                      </div>
                      <div class="contract-foot">
                        ${c.completed
                          ? `<button type="button" class="btn-primary btn-sm contract-claim-btn" data-claim-contract="${c.id}">✨ Odbierz Nagrodę!</button>`
                          : `<span class="contract-status-pill">${Math.round(pct)}% ukończono</span>
                             <button type="button" class="btn-secondary btn-xs contract-reroll-btn ${rerollCost === 0 ? "is-free" : ""}" data-reroll-contract="${c.id}" ${canAffordReroll ? "" : "disabled"} title="Wymień to zlecenie na inne z listy ${catalog.length} kontraktów">
                               🔄 Zmień (${rerollCost === 0 ? "Darmowe" : `${rerollCost} 🪙`})
                             </button>`}
                      </div>
                    </div>
                  `;
                }).join("")}
              </div>
            `}
          `}

          <h3 class="section-title" style="margin-top:16px">${this.ico("crown", { size: 16, color: "#facc15" })} Ściana Trofeów 5 Bossów</h3>
          <div class="trophy-wall">
            ${BIOMES.map((b, idx) => {
              const kills = eng.bossTrophies?.[b.boss.id] || 0;
              const sliceIdx = trophyOrder[b.boss.id] !== undefined ? trophyOrder[b.boss.id] : (idx % 5);
              const bgPosPct = (sliceIdx / 4) * 100;
              return `
                <div class="trophy-hook ${kills > 0 ? "unlocked" : "locked"}" style="--tcol:${b.boss.color}">
                  <div class="trophy-medallion">
                    <div class="trophy-sprite" style="background-position:${bgPosPct}% 50%" aria-hidden="true"></div>
                    <span class="trophy-count-pill">${kills > 0 ? `${kills}×` : "🔒"}</span>
                  </div>
                  <strong>${b.boss.name}</strong>
                  <span class="trophy-biome-sub">${b.name}</span>
                  <small>${kills > 0 ? "Trofeum zdobyte" : "Niepokonany"}</small>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      `;

      box.querySelectorAll("[data-ctab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this._contractsTab = btn.dataset.ctab;
          this.renderContractsModal(box);
        });
      });

      box.querySelectorAll("[data-reroll-contract]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const res = eng.rerollContract(btn.dataset.rerollContract);
          if (res.ok) {
            this.showToast(
              res.cost > 0
                ? `Wymieniono zlecenie na: ${res.def?.name} (-${res.cost} Złota)`
                : `🎁 Darmowa wymiana! Nowe zlecenie: ${res.def?.name}`,
              "dice",
              "#facc15"
            );
          } else {
            this.showToast(res.msg || "Nie udało się wymienić zlecenia.", "warning", "#fb7185");
          }
          this.renderContractsModal(box);
          this.updateHud();
        });
      });

      box.querySelectorAll("[data-claim-contract]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const res = eng.claimContract(btn.dataset.claimContract);
          if (res.ok) {
            const rw = res.reward || res.def?.reward || {};
            const summary = rw.embers
              ? `+${rw.gold || 0} 🪙 • +${rw.embers} 🔥 • +${rw.essence || 0} 💎`
              : (rw.label || "Nagroda");
            this.showToast(`Odebrano nagrodę: ${summary}!`, "trophy", "#a3e635");
          }
          this.renderContractsModal(box);
          this.updateHud();
        });
      });
    }

    renderWeaponRackModal(box) {
      const eng = this.engine;
      const curClass = eng.getHeroStats().weaponClass || "sword";
      const weaponIcons = {
        sword: "img/icons/v2/swords/sword_1.png",
        staff: "img/icons/v2/staves/staff_1.png",
        bow: "img/icons/v2/bows/bow_1.png",
        daggers: "img/icons/v2/daggers/dagger_1.png",
        warhammer: "img/icons/v2/warhammers/hammer_1.png"
      };
      box.innerHTML = `
        <div class="modal-head">
          <div class="modal-head-title">
            <h2>${this.ico("sword", { size: 22, color: "#c084fc" })} Stojak z Broniami Zakonu</h2>
          </div>
          <button type="button" class="modal-close" data-close="1">${this.ico("close", { size: 18 })}</button>
        </div>
        <p class="modal-desc">Każda klasa broni ma własną pasywkę i zestaw Kart Przełomowych na awans. Wybranie nowej przygody na stojaku uruchamia <strong>czysty start od Poziomu 1</strong> (zeruje zapis, mapy i skrytkę).</p>
        <div class="weapon-rack-grid">
          ${WEAPON_CLASS_IDS.map((cls) => {
            const wc = getWeaponClassDef(cls);
            const active = cls === curClass;
            const iconSrc = wc.icon || weaponIcons[cls] || "img/icons/v2/swords/sword_1.png";
            return `
              <div class="weapon-rack-card ${active ? "active" : ""}">
                <div class="wr-head">
                  <img src="${iconSrc}" alt="${wc.name}" />
                  <div>
                    <strong>${wc.name}</strong>
                    ${active ? `<span class="wr-active-tag">AKTYWNA</span>` : ""}
                  </div>
                </div>
                <p class="wr-passive">${wc.classPassive?.desc || wc.desc || ""}</p>
                <button type="button" class="${this._confirmRackClass === cls ? "btn-danger-outline confirming" : "btn-secondary"} btn-sm" data-rack-start="${cls}">
                  ${this._confirmRackClass === cls ? "⚠️ Kliknij ponownie — Wyzeruj Slot i Zacznij!" : "Rozpocznij Nową Przygodę tą Bronią"}
                </button>
              </div>
            `;
          }).join("")}
        </div>
      `;
      box.querySelectorAll("[data-rack-start]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const cls = btn.dataset.rackStart;
          if (this._confirmRackClass !== cls) {
            this._confirmRackClass = cls;
            this.renderWeaponsModal(box);
            return;
          }
          this._confirmRackClass = null;
          this.closeModals();
          eng.selectStarterWeapon(cls);
        });
      });
    }

    _updateNavBadge(btnSelector, countOrBool) {
      const btn = document.querySelector(btnSelector);
      if (!btn) return;
      let badge = btn.querySelector(".nav-badge");
      const show = typeof countOrBool === "number" ? countOrBool > 0 : Boolean(countOrBool);
      if (!show) {
        if (badge) badge.remove();
        return;
      }
      if (!badge) {
        badge = document.createElement("span");
        badge.className = "nav-badge";
        btn.appendChild(badge);
      }
      badge.textContent = typeof countOrBool === "number" ? String(countOrBool) : "!";
    }

    updateHud() {
      const eng = this.engine;
      const isHideout = eng.state === "hideout" || (eng.state === "paused" && Boolean(eng.inHideout));
      document.body?.classList.toggle("is-hideout", isHideout);
      const biome = eng.getBiome();
      const plan = WAVE_PLAN[eng.waveIdx] || WAVE_PLAN[WAVE_PLAN.length - 1];
      const pct = eng.getMapProgressPercent();

      const setHtml = (sel, html) => {
        const el = document.querySelector(sel);
        if (el && el.dataset.lastHtml !== html) {
          el.innerHTML = html;
          el.dataset.lastHtml = html;
        }
      };
      const setTxt = (sel, txt) => {
        const el = document.querySelector(sel);
        if (el && el.textContent !== txt) el.textContent = txt;
      };

      const diff = eng.getDifficulty();
      const diffBadge = diff && diff.id !== "normal"
        ? ` <span class="hud-diff-tag diff-${diff.id}" style="--dcol:${diff.color}">${diff.name}</span>`
        : "";
      if (isHideout) {
        setHtml("#hud-biome", `${this.ico("home", { size: 14, color: "#fef08a" })}<span>Kryjówka • Przygotowanie</span>${diffBadge}`);
      } else {
        const mLvl = eng.getMapMonsterLevel(eng.tier, eng.difficulty);
        setHtml("#hud-biome", `${this.ico("crown", { size: 14, color: "#fef08a" })}<span>Mapa ${eng.tier} (mLvl ${mLvl}) • ${biome.name}</span>${diffBadge}`);
      }

      const affixBox = document.querySelector("#hud-active-affixes");
      if (affixBox) {
        const mods = (!isHideout && Array.isArray(eng.mapMods)) ? eng.mapMods : [];
        const sig = mods.map((m) => m.id).join("|");
        if (this._lastHudAffixSig !== sig) {
          this._lastHudAffixSig = sig;
          if (mods.length === 0) {
            affixBox.innerHTML = "";
            affixBox.classList.add("is-empty");
          } else {
            affixBox.classList.remove("is-empty");
            affixBox.innerHTML = mods.map((m) => `
              <span class="hud-affix-chip theme-${m.visualTheme || m.category || "environment"}" style="--mcol:${m.color || "#94a3b8"}" title="${m.name}: ${m.desc || ""}">
                ${this.renderMapModEmblemHtml(m, 20)}
                <span class="hud-affix-txt">${m.name}</span>
              </span>
            `).join("");
          }
        }
      }

      const portalsHtml = [0, 1, 2].map((i) =>
        this.ico("portal", {
          size: 15,
          color: i < eng.portals ? "#67e8f9" : "#475569",
          className: i < eng.portals ? "" : "portal-dot-spent"
        })
      ).join("");
      setHtml("#hud-portals", portalsHtml);

      setHtml("#hud-timer", `${this.ico("clock", { size: 14, color: "#cbd5e1" })}<span>${formatTime(eng.mapTime)}</span>`);
      const spCount = eng.skillPoints || 0;
      const spSuffix = spCount > 0 ? ` <small class="hud-sp-tag">+${spCount}🌳</small>` : "";
      setHtml("#hud-level", `${this.ico("xp", { size: 14, color: "#e879f9" })}<span>Poz. ${eng.level}/${MAX_PLAYER_LEVEL}</span>${spSuffix}`);
      document.querySelector("#hud-level")?.classList.toggle("has-sp", spCount > 0);
      setHtml("#hud-gold", `${this.ico("gold", { size: 14, color: "#facc15" })}<span>${eng.gold}</span>`);
      setHtml("#hud-embers", `${this.ico("fire", { size: 14, color: "#fb923c" })}<span>${eng.ignisEmbers || 0}</span>`);
      setHtml("#hud-essence", `${this.ico("rune", { size: 14, color: "#38bdf8" })}<span>${eng.runeEssence || 0}</span>`);

      // Gold / Embers / Essence tactile pulse
      if (eng.gold !== this._lastGold) {
        const goldEl = document.querySelector("#hud-gold");
        this.pulseEl(goldEl, eng.gold > this._lastGold ? "gold-gain" : "gold-spend", 340);
        this._lastGold = eng.gold;
      }
      if ((eng.ignisEmbers || 0) !== this._lastEmbers) {
        const embEl = document.querySelector("#hud-embers");
        if (this._lastEmbers !== undefined) {
          this.pulseEl(embEl, (eng.ignisEmbers || 0) > this._lastEmbers ? "gold-gain" : "gold-spend", 340);
        }
        this._lastEmbers = eng.ignisEmbers || 0;
      }
      if ((eng.runeEssence || 0) !== this._lastEssence) {
        const essEl = document.querySelector("#hud-essence");
        if (this._lastEssence !== undefined) {
          this.pulseEl(essEl, (eng.runeEssence || 0) > this._lastEssence ? "gold-gain" : "gold-spend", 340);
        }
        this._lastEssence = eng.runeEssence || 0;
      }

      const displayDps = eng.getCurrentDps();
      setHtml("#hud-dps", `${this.ico("sword", { size: 14, color: "#fb923c" })}<span>DPS: ${displayDps}</span>`);
      setHtml("#hud-kills", `${this.ico("skull", { size: 14, color: "#e2e8f0" })}<span>${eng.mapKills}</span>`);
      setTxt("#hud-version", GAME_VERSION);
      if (isHideout) {
        const pCfg = eng.activeMapConfig;
        const pBiome = eng.getBiome(pCfg.tier);
        setTxt("#hud-wave-label", pCfg.portalOpen
          ? `Portal P${pCfg.tier}: ${pBiome.name} — wejdź!`
          : `Kryjówka • Portal [M]`);
      } else if (eng.arenaClearPhase === "cleanup") {
        const rem = (eng.enemies || []).filter((e) => e && e.hp > 0).length;
        setTxt("#hud-wave-label", `⚔️ Wybij pozostałych wrogów: ${rem}`);
      } else if (eng.arenaClearPhase === "portal_ready") {
        setTxt("#hud-wave-label", "✦ Portal Wyjścia otwarty u góry areny! Zbierz łupy i wejdź w Portal.");
      } else {
        setTxt("#hud-wave-label", `${plan.title} (${pct}%) • Wrogów: ${eng.enemies.length}`);
      }

      // Sync v0.5.0 Hideout Quick-Action Dock states & badges
      if (isHideout) {
        const dock = document.querySelector("#hideout-dock");
        if (dock) {
          const claimable = eng.getClaimableContractsCount ? eng.getClaimableContractsCount() : 0;
          this._updateNavBadge("#hd-btn-contracts", claimable);
          dock.querySelectorAll("[data-hd-modal]").forEach((btn) => {
            btn.classList.toggle("is-open", this.openModal === btn.dataset.hdModal);
          });
          const curDummyMode = eng.hideoutDummy?.mode || "normal";
          dock.querySelectorAll("[data-dummy-mode]").forEach((btn) => {
            btn.classList.toggle("active", btn.dataset.dummyMode === curDummyMode);
          });
        }
      }

      const aimBtn = document.querySelector("#btn-aim-mode");
      if (aimBtn) {
        const isCursor = eng.aimMode === "cursor";
        const curCfg = (HordeAim && HordeAim.getCursorVisualConfig) ? HordeAim.getCursorVisualConfig(eng) : { palette: { primary: "#bef264" } };
        aimBtn.classList.toggle("is-cursor-aim", isCursor);
        setHtml("#btn-aim-mode", isCursor
          ? `${this.ico("target", { size: 13, color: curCfg.palette.primary })}<span>Kursor</span><kbd>C</kbd>`
          : `${this.ico("sparkle", { size: 13, color: "#fef08a" })}<span>Auto</span><kbd>C</kbd>`);
        aimBtn.title = isCursor
          ? "Tryb celowania: KURSOR High-Vis [C] • LPM: Auto/Kursor • PPM: Kolor i rozmiar celownika"
          : "Tryb celowania: AUTO [C] • LPM: przełącz na Kursor High-Vis • PPM: Kolor i rozmiar celownika";
      }
      if (this.canvas) {
        const showCustomCursor = Boolean(eng.isCursorAimActive && eng.isCursorAimActive() && !this.openModal && eng.hasChosenStarter);
        this.canvas.style.cursor = showCustomCursor ? "none" : "";
        this.canvas.classList.toggle("is-cursor-aim-canvas", showCustomCursor);
      }

      const speedBtn = document.querySelector("#btn-gamespeed");
      if (speedBtn) {
        speedBtn.classList.toggle("speed-fast", eng.speed > 1);
        setHtml("#btn-gamespeed", `${eng.speed > 1 ? this.ico("fast_forward", { size: 14, color: "#fef08a" }) : ""}<span>${eng.speed}x</span>`);
      }

      const pauseBtn = document.querySelector("#btn-pause");
      if (pauseBtn) {
        const isPaused = eng.state === "paused";
        pauseBtn.classList.toggle("is-paused", isPaused);
        setHtml("#btn-pause", this.ico(isPaused ? "play" : "pause", { size: 15, color: isPaused ? "#4ade80" : "#e2e8f0" }));
      }

      // Highlight open modal button + badges
      document.querySelector("#btn-gear")?.classList.toggle("is-open", this.openModal === "gear");
      document.querySelector("#btn-spells")?.classList.toggle("is-open", this.openModal === "spells");
      document.querySelector("#btn-talents")?.classList.toggle("is-open", this.openModal === "talents");
      document.querySelector("#btn-talents")?.classList.toggle("has-sp", (eng.skillPoints || 0) > 0);
      document.querySelector("#btn-maps")?.classList.toggle("is-open", this.openModal === "maps");
      this._updateNavBadge("#btn-gear", this._newGearCount);
      this._updateNavBadge("#btn-spells", this._newSpellNotif);
      this._updateNavBadge("#btn-talents", eng.skillPoints || 0);
      this._updateNavBadge("#hd-btn-talents", eng.skillPoints || 0);

      const prog = document.querySelector("#hud-progress-fill");
      if (prog) prog.style.width = `${pct}%`;

      // Vitals + Animated Damage Trail + Low-HP Danger Vignette
      const hpPct = clamp((eng.hero.hp / Math.max(1, eng.hero.maxHp)) * 100, 0, 100);
      const barPct = clamp((eng.hero.barrier / Math.max(1, eng.hero.maxHp)) * 100, 0, 100);
      const mpPct = clamp((eng.hero.mana / Math.max(1, eng.hero.maxMana)) * 100, 0, 100);
      const isMaxLvl = eng.level >= MAX_PLAYER_LEVEL;
      const xpPct = isMaxLvl ? 100 : clamp((eng.xp / Math.max(1, eng.xpToNext)) * 100, 0, 100);

      const setW = (sel, p) => { const el = document.querySelector(sel); if (el) el.style.width = `${p}%`; };
      const setH = (sel, p) => { const el = document.querySelector(sel); if (el) el.style.height = `${p}%`; };
      // v0.5.5 Sculpted Blood & Mana Orbs fill vertically; XP Ribbon fills horizontally!
      setH("#bar-hp", hpPct);
      setH("#bar-hp-trail", hpPct);
      setH("#bar-shield", barPct);
      setH("#bar-mana", mpPct);
      setW("#bar-xp", xpPct);

      const lowHp = hpPct < 32 && eng.hero.hp > 0;
      document.querySelector("#vital-hp-wrap")?.classList.toggle("is-low-hp", lowHp);
      document.querySelector("#danger-vignette")?.classList.toggle("is-low-hp", lowHp);

      const mpWrap = document.querySelector("#vital-mp-wrap");
      const lowMana = mpPct < 22;
      const manaStarved = (eng.hero.manaStarvedTimer || 0) > 0;
      const manaFlaskBuff = eng.hero.manaFlaskBuff || 0;
      const mVal = clamp(Number(eng.hero.manaFlask) || 0, 0, 100);
      const mCharges = Math.floor(mVal / 50);
      const mCd = eng.hero.manaFlaskCd || 0;
      if (mpWrap) {
        mpWrap.classList.toggle("is-low-mana", lowMana);
        mpWrap.classList.toggle("mana-starved-pulse", manaStarved);
        mpWrap.classList.toggle("is-flask-active", manaFlaskBuff > 0);
        mpWrap.classList.toggle("charges-0", mCharges === 0);
        mpWrap.classList.toggle("charges-1", mCharges === 1);
        mpWrap.classList.toggle("charges-2", mCharges >= 2);
      }
      const manaFlaskSub = manaFlaskBuff > 0
        ? `<span class="orb-mana-flask-sub is-buff">+45% ${manaFlaskBuff.toFixed(1)}s</span>`
        : mCd > 0
          ? `<span class="orb-mana-flask-sub is-cd">[R] ${mCd.toFixed(1)}s</span>`
          : mCharges >= 1
            ? `<span class="orb-mana-flask-sub">[R] ${mCharges}/2</span>`
            : `<span class="orb-mana-flask-sub is-empty">[R] 0/2 (${Math.floor((mVal % 50) * 2)}%)</span>`;

      const shieldHtml = eng.hero.barrier > 0
        ? `<span class="orb-shield-sub">+${Math.round(eng.hero.barrier)} ${this.ico("barrier", { size: 10, color: "#93c5fd" })}</span>`
        : "";
      setHtml("#txt-hp", `<span class="orb-val-main">${Math.round(eng.hero.hp)}/${eng.hero.maxHp}</span>${shieldHtml}`);
      setHtml("#txt-mana", `<span class="orb-val-main">${Math.round(eng.hero.mana)}/${eng.hero.maxMana}</span>${manaFlaskSub}`);
      setHtml("#txt-xp", isMaxLvl
        ? `${this.ico("xp", { size: 13, color: "#facc15" })}<span>MAKS. POZIOM ${MAX_PLAYER_LEVEL}</span>`
        : `${this.ico("xp", { size: 13, color: "#f0abfc" })}<span>XP ${eng.xp} / ${eng.xpToNext}</span>`);

      // Active Levers + Readiness Shimmer & Active Buff Glow
      const gReady = eng.hero.guardCd <= 0;
      const gBtn = document.querySelector("#btn-guard");
      if (gBtn) {
        gBtn.classList.toggle("ready", gReady);
        gBtn.classList.toggle("is-active", eng.hero.guardActive > 0 || eng.hero.counterBuff > 0);
        if (gReady && !this._prevGuardReady) this.pulseEl(gBtn, "just-ready", 680);
      }
      this._prevGuardReady = gReady;
      const parryActive = eng.hero.guardActive > 0 && (eng.hero.guardElapsed || 0) <= (eng.hero.guardParryWindow || 0.26);
      const counterPctTxt = Math.round((eng.hero.counterDmgBonus || 0.35) * 100);
      setTxt("#cd-guard", eng.hero.guardActive > 0 ? (parryActive ? "PARADA!" : "BLOK!") : eng.hero.counterBuff > 0 ? `+${counterPctTxt}% (${eng.hero.counterBuff.toFixed(1)}s)` : gReady ? "GOTOWE" : `${eng.hero.guardCd.toFixed(1)}s`);

      const formatFlaskText = (val, cd, activeSec = 0) => {
        const v = clamp(Number(val) || 0, 0, 100);
        const charges = Math.floor(v / 50);
        const nextPct = Math.floor((v % 50) * 2);
        if (activeSec > 0) return `AKTYWNE ${activeSec.toFixed(1)}s (${charges}/2)`;
        if (cd > 0) return `CD ${cd.toFixed(1)}s (${charges}/2)`;
        if (charges >= 1) return `Ładunki: ${charges}/2`;
        return `0/2 (${nextPct}%)`;
      };

      const lVal = clamp(Number(eng.hero.lifeFlask) || 0, 0, 100);
      const lCharges = Math.floor(lVal / 50);
      const lCd = eng.hero.lifeFlaskCd || 0;
      const lReady = lCharges >= 1 && lCd <= 0;
      const lBtn = document.querySelector("#btn-life");
      setW("#fill-life", lVal);
      setTxt("#cd-life", formatFlaskText(lVal, lCd, 0));
      if (lBtn) {
        lBtn.classList.toggle("ready", lReady);
        lBtn.classList.toggle("charges-0", lCharges === 0);
        lBtn.classList.toggle("charges-1", lCharges === 1);
        lBtn.classList.toggle("charges-2", lCharges >= 2);
        if (lReady && !this._prevLifeReady) this.pulseEl(lBtn, "just-ready", 680);
      }
      this._prevLifeReady = lReady;

      const sVal = clamp(Number(eng.hero.speedFlask) || 0, 0, 100);
      const sCharges = Math.floor(sVal / 50);
      const sCd = eng.hero.speedFlaskCd || 0;
      const sReady = sCharges >= 1 && sCd <= 0;
      const sBtn = document.querySelector("#btn-speed");
      setW("#fill-speed", sVal);
      setTxt("#cd-speed", formatFlaskText(sVal, sCd, eng.hero.speedBuff || 0));
      if (sBtn) {
        sBtn.classList.toggle("ready", sReady);
        sBtn.classList.toggle("is-active", eng.hero.speedBuff > 0);
        sBtn.classList.toggle("charges-0", sCharges === 0);
        sBtn.classList.toggle("charges-1", sCharges === 1);
        sBtn.classList.toggle("charges-2", sCharges >= 2);
        if (sReady && !this._prevSpeedReady) this.pulseEl(sBtn, "just-ready", 680);
      }
      this._prevSpeedReady = sReady;

      // Spell slots bar — All 4 PoE Spell Chains with live Cooldown Overlay, Mana Starvation & Support Dots!
      const slotsEl = document.querySelector("#hud-spell-slots");
      if (slotsEl) {
        const heroSt = eng.getHeroStats();
        const html = eng.spellSlots.map((slot, idx) => {
          if (!slot.unlocked) {
            return `
              <button type="button" class="hud-spell locked" title="Łańcuch #${idx + 1} — odblokujesz na Poziomie ${slot.unlockLevel} (kliknij [L])">
                ${this.ico("lock", { size: 15, color: "#94a3b8" })}
                <span>Poz. ${slot.unlockLevel}</span>
              </button>
            `;
          }
          const sp = slot.spellId ? SPELLS[slot.spellId] : null;
          if (!sp) {
            return `
              <button type="button" class="hud-spell empty" title="Puste gniazdo zaklęcia #${idx + 1} — kliknij, aby wstawić Klejnot Zaklęcia [L]">
                <span class="hud-spell-empty-ico">${this.ico("spells", { size: 16, color: "#64748b" })}</span>
                <span>Puste [L]</span>
              </button>
            `;
          }
          const maxCd = Math.max(0.1, slot.maxCd || sp.baseCd || 3);
          const cd = Math.max(0, slot.cd || 0);
          const cdPct = clamp((cd / maxCd) * 100, 0, 100);
          const isReady = cd <= 0.05;
          const mInfo = typeof eng.getEffectiveSpellManaCost === "function"
            ? eng.getEffectiveSpellManaCost(slot, heroSt)
            : { cost: sp.manaCost || 0, isBloodSacrifice: false };
          const noMana = isReady && !mInfo.isBloodSacrifice && (eng.hero.mana || 0) < mInfo.cost;
          const procced = (eng.time - slot.lastProcAt) < 0.35;
          const supUids = Array.isArray(slot.supportUids) ? slot.supportUids : [slot.triggerUid, slot.deliveryUid, slot.effectUid];
          const dotsHtml = [0, 1, 2].map((k) => {
            const g = supUids[k] ? eng.getGemByUid(supUids[k]) : null;
            if (!g) return `<i class="sdot"></i>`;
            const cls = g.kind === "trigger" ? "sdot-gold" : g.kind === "delivery" ? "sdot-cyan" : "sdot-em";
            return `<i class="sdot ${cls} lit"></i>`;
          }).join("");
          const manaCostDesc = mInfo.isBloodSacrifice ? "0 Many (Krwawa Ofiara)" : `${mInfo.cost} Many`;

          return `
            <button
              type="button"
              class="hud-spell has-skill ${noMana ? "no-mana" : isReady ? "is-ready" : "on-cd"} ${procced ? "procced" : ""}"
              style="--sp-col:${sp.color};--cd-pct:${cdPct.toFixed(1)}%"
              title="${sp.name} (Koszt: ${manaCostDesc}) — kliknij, aby otworzyć Łańcuchy Zaklęć [L]"
            >
              <div class="hud-spell-ico-wrap">
                <img src="${sp.icon}" alt="${sp.name}" />
                <div class="hud-spell-cd-veil"></div>
              </div>
              <div class="hud-spell-dots" aria-hidden="true">${dotsHtml}</div>
              <span class="hud-spell-status">${noMana ? "BRAK MANY" : isReady ? "GOTOWE!" : `${cd.toFixed(1)}s`}</span>
            </button>
          `;
        }).join("");
        if (slotsEl.dataset.lastHtml !== html) {
          slotsEl.innerHTML = html;
          slotsEl.dataset.lastHtml = html;
        }
      }
    }

    startLoop() {
      const tick = (ts) => {
        if (!this.lastTs) this.lastTs = ts;
        const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
        this.lastTs = ts;

        try {
          this.engine.step(dt);
          this.renderer.render();
        } catch (err) {
          console.error("HordeApp tick error:", err);
        }

        this._hudT = (this._hudT || 0) + dt;
        if (this._hudT >= 0.1) {
          this._hudT = 0;
          this.updateHud();
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }


  return {
    HordeApp
  };
});
