/* Moduł UI Menu Głównego (3 Sloty Zapisu), Odtwarzacza Cutscenek, Dialogów Górnych i Samouczka Map (Horda Podziemi).
 * Odpowiada za: pełnoekranowe Menu Główne z 3 slotami kampanii, odtwarzanie cutscenek (MP4/WebM + storyboard), freezujące dialogi na górze ekranu oraz interaktywny samouczek Astrolabium [M].
 * Przyjmuje: referencję do instancji HordeApp (app), moduły Game.SaveSlots oraz Game.Story.
 * Eksportuje: window.Game.StoryUI oraz module.exports w Node/CommonJS.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.Game = root.Game || {};
    root.Game.StoryUI = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const SaveSlots = (root && root.Game && root.Game.SaveSlots)
    || (typeof require === "function" ? require("./horde_save_slots.js") : null);
  const Story = (root && root.Game && root.Game.Story)
    || (typeof require === "function" ? require("./horde_story.js") : null);
  const Config = (root && root.Game && root.Game.Config)
    || (typeof require === "function" ? require("./horde_config.js") : {});

  const WEAPON_ICONS = {
    sword: "img/icons/v2/swords/sword_1.png",
    bow: "img/icons/v2/bows/bow_1.png",
    daggers: "img/icons/v2/daggers/dagger_1.png",
    warhammer: "img/icons/v2/warhammers/hammer_1.png",
    staff: "img/icons/v2/staves/staff_1.png"
  };

  const WEAPON_LABELS = {
    sword: "Miecz i Tarcza",
    bow: "Łuk",
    daggers: "Podwójne Sztylety",
    warhammer: "Młot Dwuręczny",
    staff: "Kostur Żywiołów"
  };

  const DIFF_LABELS = {
    normal: { name: "Normalny", color: "#4ade80" },
    hard: { name: "Trudny", color: "#fbbf24" },
    nightmare: { name: "Koszmar", color: "#fb7185" }
  };

  function _escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function _ensureLayer(id, className) {
    if (typeof document === "undefined") return null;
    let el = document.querySelector(`#${id}`);
    if (!el) {
      el = document.createElement("div");
      el.id = id;
      el.className = `${className} hidden`;
      (document.querySelector(".game-viewport") || document.body).appendChild(el);
    }
    return el;
  }

  // =========================================================================
  // STAN AKTYWNYCH NAKŁADEK (Menu / Cutscenka / Dialog Górny / Samouczek Map)
  // =========================================================================
  const state = {
    mainMenuOpen: false,
    mainMenuAllowResume: false,
    confirmDeleteSlotId: null,
    activeCutscene: null, // { def, slideIdx, onComplete, prevEngineState, videoFailed }
    activeDialog: null,   // { def, lineIdx, charIdx, typingDone, timerId, onComplete, prevEngineState }
    mapTutorialOpen: false,
    mapTutorialStep: 0
  };

  function isBlockingInput() {
    return Boolean(state.mainMenuOpen || state.activeCutscene || state.activeDialog);
  }

  function _freezeEngine(app) {
    const eng = app && app.engine;
    if (!eng) return "hideout";
    const prev = eng.state;
    eng.keys = {};
    if (eng.hideout) eng.hideout.moveTarget = null;
    if (prev !== "paused") eng.state = "paused";
    return prev;
  }

  function _unfreezeEngine(app, prevState) {
    const eng = app && app.engine;
    if (!eng) return;
    if (isBlockingInput() || (app && app.openModal)) return;
    if (eng.state === "paused" && prevState && prevState !== "paused") {
      eng.state = prevState;
    }
    if (app && typeof app.updateHud === "function") app.updateHud();
  }

  function _closeFloatingUi(app) {
    if (!app) return;
    if (typeof app.hideTooltip === "function") app.hideTooltip();
    if (typeof app.toggleAudioMixer === "function") app.toggleAudioMixer(false);
    if (typeof app.toggleCursorPopover === "function") app.toggleCursorPopover(false);
  }

  function resetMapTutorialSession() {
    state.mapTutorialOpen = false;
    state.mapTutorialStep = 0;
  }

  // =========================================================================
  // 1. GŁÓWNE MENU GRY Z 3 SLOTAMI ZAPISU
  // =========================================================================
  function openMainMenu(app, opts = {}) {
    if (typeof document === "undefined" || !SaveSlots) return;
    const layer = _ensureLayer("main-menu-overlay", "main-menu-overlay");
    if (!layer) return;

    _closeFloatingUi(app);
    if (app && app.openModal) app.closeModals();
    // Nie kasujemy #center-overlay — jeśli gracz wróci (Wznów Grę / ESC), aktywny ekran (np. levelup / portal_pause / map_complete) pozostanie nienaruszony!

    if (!state.mainMenuOpen) {
      state._menuPrevState = _freezeEngine(app);
    }
    state.mainMenuOpen = true;
    state.mainMenuAllowResume = Boolean(opts.allowResume && app && app.engine && app.engine.saveSlotId && app.engine.hasChosenStarter);
    state.confirmDeleteSlotId = null;
    document.body.classList.add("is-main-menu");
    renderMainMenu(app);
    layer.classList.remove("hidden");
  }

  function closeMainMenu(app, restoreState = true) {
    const layer = typeof document !== "undefined" ? document.querySelector("#main-menu-overlay") : null;
    state.mainMenuOpen = false;
    state.confirmDeleteSlotId = null;
    if (typeof document !== "undefined") document.body.classList.remove("is-main-menu");
    if (layer) {
      layer.classList.add("hidden");
      layer.innerHTML = "";
    }
    if (restoreState) {
      _unfreezeEngine(app, state._menuPrevState || "hideout");
    }
  }

  function renderMainMenu(app) {
    const layer = typeof document !== "undefined" ? document.querySelector("#main-menu-overlay") : null;
    if (!layer || !SaveSlots) return;
    const slots = SaveSlots.listSlots();
    const activeSlotId = (app && app.engine && app.engine.saveSlotId) || SaveSlots.getActiveSlotId();
    const ver = Config.GAME_VERSION || "v0.9.6";

    layer.innerHTML = `
      <div class="mm-backdrop-vignette" aria-hidden="true"></div>
      <div class="mm-panel">
        <div class="mm-header">
          <div class="mm-kicker">✦ KAMPANIA FABULARNA • AKT I: POŚCIG ZA PIOTRKIEM SODOLSKIM • ${ver}</div>
          <h1 class="mm-title">HORDA PODZIEMI</h1>
          <p class="mm-subtitle">Wybierz jeden z <strong>3 niezależnych slotów zapisu</strong>, aby kontynuować pościg lub rozpocząć nową kampanię od prologu.</p>
        </div>

        <div class="mm-slots-grid">
          ${slots.map((slot) => {
            const isCurrent = slot.occupied && slot.slotId === activeSlotId && state.mainMenuAllowResume;
            const isConfirmDel = state.confirmDeleteSlotId === slot.slotId;
            if (!slot.occupied) {
              return `
                <div class="mm-slot-card is-empty" data-slot-card="${slot.slotId}">
                  <div class="mm-slot-badge">SLOT ${slot.slotIndex + 1} • WOLNY</div>
                  <div class="mm-empty-crest">⚔️</div>
                  <h3 class="mm-slot-title">Nowa Kampania</h3>
                  <p class="mm-slot-empty-desc">Rozpocznij od cutscenki prologu, wybierz broń startową i rusz tropem Piotrka Sodolskiego do Krainy Szkieletów.</p>
                  <label class="mm-name-field">
                    <span>Nazwa kampanii (opcjonalna)</span>
                    <input type="text" maxlength="28" class="mm-name-input" data-slot-name="${slot.slotId}" placeholder="Kampania #${slot.slotIndex + 1}" value="" />
                  </label>
                  <button type="button" class="btn-primary mm-btn-start" data-slot-new="${slot.slotId}">
                    ⚔️ Rozpocznij Nową Kampanię
                  </button>
                </div>
              `;
            }
            const wIco = WEAPON_ICONS[slot.weaponClass] || WEAPON_ICONS.sword;
            const wLbl = WEAPON_LABELS[slot.weaponClass] || "Łowca";
            const dInfo = DIFF_LABELS[slot.difficulty] || DIFF_LABELS.normal;
            return `
              <div class="mm-slot-card is-occupied ${isCurrent ? "is-current" : ""}" data-slot-card="${slot.slotId}">
                <div class="mm-slot-top">
                  <span class="mm-slot-badge">SLOT ${slot.slotIndex + 1}${isCurrent ? " • AKTYWNY" : ""}</span>
                  <span class="mm-slot-diff" style="color:${dInfo.color}">${dInfo.name}</span>
                </div>
                <div class="mm-slot-hero-row">
                  <div class="mm-slot-ico"><img src="${wIco}" alt="${wLbl}" /></div>
                  <div class="mm-slot-meta">
                    <h3 class="mm-slot-title">${_escapeHtml(slot.campaignName)}</h3>
                    <div class="mm-slot-sub">Poz. <strong>${slot.level}</strong> • ${wLbl} • Mapa <strong>T${slot.highestTier}</strong></div>
                  </div>
                </div>
                <div class="mm-slot-stats">
                  <span>🪙 <strong>${slot.gold}</strong> Złota</span>
                  <span>☠️ <strong>${slot.totalKills}</strong> Zabitych</span>
                  <span>📖 Rozdział <strong>${slot.storyChapter}</strong></span>
                </div>
                <div class="mm-slot-objective" title="${_escapeHtml(slot.storyObjective)}">
                  <span class="mm-obj-lbl">Cel:</span> ${_escapeHtml(slot.storyObjective)}
                </div>
                <div class="mm-slot-date">Ostatni zapis: ${slot.updatedLabel}</div>
                <div class="mm-slot-actions">
                  <button type="button" class="btn-primary mm-btn-continue" data-slot-load="${slot.slotId}">
                    ${isCurrent ? "▶ Wznów Grę" : "▶ Kontynuuj Kampanię"}
                  </button>
                  <div class="mm-slot-sub-actions">
                    <button type="button" class="btn-secondary mm-btn-mini" data-slot-intro="${slot.slotId}" title="Obejrzyj cutscenkę prologu">
                      🎬 Prolog
                    </button>
                    <button type="button" class="btn-danger-outline mm-btn-mini ${isConfirmDel ? "confirming" : ""}" data-slot-delete="${slot.slotId}">
                      ${isConfirmDel ? "⚠️ Potwierdź Usunięcie!" : "🗑️ Usuń Slot"}
                    </button>
                  </div>
                </div>
              </div>
            `;
          }).join("")}
        </div>

        <div class="mm-footer">
          <span class="mm-footer-note">💾 Postęp kampanii, Kryjówki, ekwipunku i fabuły zapisuje się osobno w każdym slocie (localStorage).</span>
          ${state.mainMenuAllowResume ? `
            <button type="button" class="btn-secondary mm-btn-resume" id="mm-resume-game">
              ← Wróć do Gry [ESC]
            </button>
          ` : ""}
        </div>
      </div>
    `;

    layer.querySelectorAll("[data-slot-new]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const slotId = btn.dataset.slotNew;
        const input = layer.querySelector(`[data-slot-name="${slotId}"]`);
        const customName = input ? input.value.trim() : "";
        if (typeof window !== "undefined") window.AudioEngine?.unlock?.();
        resetMapTutorialSession();
        if (app && typeof app.hideOverlay === "function") app.hideOverlay();
        closeMainMenu(app, false);
        app.engine.startNewCampaignInSlot(slotId, customName);
        if (typeof app.syncAfterSlotSwitch === "function") app.syncAfterSlotSwitch();
        // Start kampanii: Cutscenka Prologowa -> Wybór Broni -> Dialog w Kryjówce!
        playCutscene(app, "intro_piotrek_chase", () => {
          app.engine.state = "paused";
          if (typeof app.showStarterWeaponOverlay === "function") {
            app.showStarterWeaponOverlay();
          }
        });
      });
    });

    layer.querySelectorAll("[data-slot-load]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const slotId = btn.dataset.slotLoad;
        if (typeof window !== "undefined") window.AudioEngine?.unlock?.();
        // Kliknięcie aktywnego slotu po prostu wznawia grę bez wyrzucania z bieżącej mapy!
        if (slotId === app.engine.saveSlotId && state.mainMenuAllowResume) {
          closeMainMenu(app, true);
          return;
        }
        resetMapTutorialSession();
        if (app && typeof app.hideOverlay === "function") app.hideOverlay();
        closeMainMenu(app, false);
        app.engine.loadFromSlot(slotId);
        if (typeof app.syncAfterSlotSwitch === "function") app.syncAfterSlotSwitch();
        if (!app.engine.hasChosenStarter) {
          app.engine.state = "paused";
          if (typeof app.showStarterWeaponOverlay === "function") {
            app.showStarterWeaponOverlay();
          }
        } else {
          app.engine.state = "hideout";
          app.updateHud();
        }
      });
    });

    layer.querySelectorAll("[data-slot-intro]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const slotId = btn.dataset.slotIntro;
        if (typeof window !== "undefined") window.AudioEngine?.unlock?.();
        // Jeśli powtarzamy prolog dla aktualnie uruchomionego slotu — nie przerywamy bieżącej mapy/stanu!
        if (slotId === app.engine.saveSlotId && state.mainMenuAllowResume) {
          const prevSt = state._menuPrevState || "hideout";
          closeMainMenu(app, false);
          playCutscene(app, "intro_piotrek_chase", () => {
            _unfreezeEngine(app, prevSt);
          });
          return;
        }
        resetMapTutorialSession();
        if (app && typeof app.hideOverlay === "function") app.hideOverlay();
        closeMainMenu(app, false);
        app.engine.loadFromSlot(slotId);
        if (typeof app.syncAfterSlotSwitch === "function") app.syncAfterSlotSwitch();
        playCutscene(app, "intro_piotrek_chase", () => {
          if (!app.engine.hasChosenStarter) {
            app.engine.state = "paused";
            app.showStarterWeaponOverlay();
          } else {
            app.engine.state = "hideout";
            app.updateHud();
          }
        });
      });
    });

    layer.querySelectorAll("[data-slot-delete]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const slotId = btn.dataset.slotDelete;
        if (state.confirmDeleteSlotId !== slotId) {
          state.confirmDeleteSlotId = slotId;
          renderMainMenu(app);
          return;
        }
        SaveSlots.deleteSlot(slotId);
        if (app && app.engine && app.engine.saveSlotId === slotId) {
          app.engine.saveSlotId = null;
          state.mainMenuAllowResume = false;
        }
        state.confirmDeleteSlotId = null;
        renderMainMenu(app);
      });
    });

    layer.querySelector("#mm-resume-game")?.addEventListener("click", () => {
      closeMainMenu(app, true);
    });
  }

  // =========================================================================
  // 2. SYSTEM CUTSCENEK (GOTOWY POD WIDEO MP4/WEBM + ANIMOWANY STORYBOARD)
  // =========================================================================
  function playCutscene(app, cutsceneId, onComplete = null) {
    const def = Story ? Story.getCutscene(cutsceneId) : null;
    if (!def) {
      if (typeof onComplete === "function") onComplete();
      return false;
    }
    if (typeof document === "undefined") {
      if (app && app.engine && typeof app.engine.markCutsceneSeen === "function") {
        app.engine.markCutsceneSeen(cutsceneId);
      }
      if (typeof onComplete === "function") onComplete();
      return true;
    }

    const layer = _ensureLayer("cutscene-overlay", "cutscene-overlay");
    if (!layer) return false;

    _closeFloatingUi(app);
    const ae = (typeof window !== "undefined" && window.AudioEngine) ? window.AudioEngine : null;
    const prevMusicMuted = ae && typeof ae.isMusicMuted === "function" ? Boolean(ae.isMusicMuted()) : null;
    // Wyciszamy BGM gry na czas cutscenki wideo AI, aby ścieżki dźwiękowe się nie nakładały!
    if (ae && typeof ae.setMusicMuted === "function" && prevMusicMuted === false) {
      try { ae.setMusicMuted(true); } catch (_) {}
    }

    const prevEngineState = (state.activeCutscene && state.activeCutscene.prevEngineState && state.activeCutscene.prevEngineState !== "paused")
      ? state.activeCutscene.prevEngineState
      : ((state.activeDialog && state.activeDialog.prevEngineState && state.activeDialog.prevEngineState !== "paused")
        ? state.activeDialog.prevEngineState
        : _freezeEngine(app));
    state.activeCutscene = {
      def,
      slideIdx: 0,
      onComplete,
      prevEngineState,
      prevMusicMuted,
      videoFailed: !def.videoSrc
    };
    renderCutscene(app);
    layer.classList.remove("hidden");
    return true;
  }

  function finishCutscene(app) {
    const cur = state.activeCutscene;
    if (!cur) return;
    const layer = typeof document !== "undefined" ? document.querySelector("#cutscene-overlay") : null;
    const vid = layer ? layer.querySelector("video") : null;
    if (vid && typeof vid.pause === "function") {
      try { vid.pause(); } catch (_) {}
    }
    const ae = (typeof window !== "undefined" && window.AudioEngine) ? window.AudioEngine : null;
    if (ae && typeof ae.setMusicMuted === "function" && cur.prevMusicMuted === false) {
      try { ae.setMusicMuted(false); } catch (_) {}
    }
    state.activeCutscene = null;
    if (layer) {
      layer.classList.add("hidden");
      layer.innerHTML = "";
    }
    if (app && app.engine && typeof app.engine.markCutsceneSeen === "function") {
      app.engine.markCutsceneSeen(cur.def.id);
    }
    if (typeof cur.onComplete === "function") {
      cur.onComplete();
    } else {
      _unfreezeEngine(app, cur.prevEngineState);
    }
  }

  function advanceCutscene(app) {
    const cur = state.activeCutscene;
    if (!cur) return;
    if (!cur.videoFailed && cur.def.videoSrc) {
      finishCutscene(app);
      return;
    }
    const slides = Array.isArray(cur.def.slides) ? cur.def.slides : [];
    if (cur.slideIdx + 1 < slides.length) {
      cur.slideIdx += 1;
      renderCutscene(app);
    } else {
      finishCutscene(app);
    }
  }

  function renderCutscene(app) {
    const cur = state.activeCutscene;
    const layer = typeof document !== "undefined" ? document.querySelector("#cutscene-overlay") : null;
    if (!cur || !layer) return;
    const def = cur.def;

    // Tryb pełnoekranowego wideo AI (MP4/WebM) gdy podpięto `videoSrc`!
    if (def.videoSrc && !cur.videoFailed) {
      layer.innerHTML = `
        <div class="cs-stage cs-video-mode">
          <div class="cs-topbar">
            <div class="cs-meta">
              <span class="cs-kicker">🎬 CUTSCENKA • ${_escapeHtml(def.subtitle || "")}</span>
              <strong class="cs-title">${_escapeHtml(def.title)}</strong>
            </div>
            ${def.skippable !== false ? `<button type="button" class="cs-skip-btn" id="cs-skip-btn">Pomiń [ESC]</button>` : ""}
          </div>
          <video id="cs-video-el" class="cs-video-el" src="${_escapeHtml(def.videoSrc)}" autoplay playsinline controls></video>
          <div class="cs-bottombar">
            <span class="cs-hint">Naciśnij <kbd>ESC</kbd> lub kliknij Pomiń, aby przejść dalej.</span>
            <button type="button" class="btn-primary" id="cs-next-btn">Kontynuuj ▸</button>
          </div>
        </div>
      `;
      const vid = layer.querySelector("#cs-video-el");
      if (vid) {
        vid.addEventListener("ended", () => finishCutscene(app));
        vid.addEventListener("error", () => {
          if (state.activeCutscene === cur) {
            cur.videoFailed = true;
            renderCutscene(app);
          }
        });
        // Bezpieczny autoplay dla cinematica MP4/WebM (z fallbackiem odciszenia przy restrykcji przeglądarki)
        const playPromise = typeof vid.play === "function" ? vid.play() : null;
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(() => {
            if (state.activeCutscene !== cur) return;
            vid.muted = true;
            vid.play?.().catch?.(() => {});
            const hint = layer.querySelector(".cs-hint");
            if (hint) {
              hint.innerHTML = `<button type="button" class="cs-skip-btn" id="cs-unmute-btn">🔊 Włącz dźwięk cinematica</button>`;
              hint.querySelector("#cs-unmute-btn")?.addEventListener("click", () => {
                vid.muted = false;
                vid.play?.().catch?.(() => {});
                hint.textContent = "Naciśnij ESC lub kliknij Pomiń, aby przejść dalej.";
              });
            }
          });
        }
      }
      layer.querySelector("#cs-skip-btn")?.addEventListener("click", () => finishCutscene(app));
      layer.querySelector("#cs-next-btn")?.addEventListener("click", () => finishCutscene(app));
      return;
    }

    // Tryb Storyboard (kinowe slajdy z animacją Ken Burns — działa od razu zanim dograsz plik wideo!)
    const slides = Array.isArray(def.slides) ? def.slides : [];
    const slide = slides[cur.slideIdx] || { heading: def.title, text: "", image: "img/backgrounds/v2/hideout_main.png" };
    const isLast = cur.slideIdx >= slides.length - 1;
    const spk = Story ? Story.getSpeaker(slide.speaker || "narrator") : { name: "Narrator", color: "#c084fc" };

    layer.innerHTML = `
      <div class="cs-stage cs-slide-mode" key="${cur.slideIdx}">
        <div class="cs-bg-art" style="background-image:url('${_escapeHtml(slide.image || "img/backgrounds/v2/hideout_main.png")}')"></div>
        <div class="cs-letterbox cs-letterbox-top" aria-hidden="true"></div>
        <div class="cs-letterbox cs-letterbox-bot" aria-hidden="true"></div>
        <div class="cs-topbar">
          <div class="cs-meta">
            <span class="cs-kicker">🎬 ${_escapeHtml(def.subtitle || "KAMPANIA")}</span>
            <strong class="cs-title">${_escapeHtml(def.title)}</strong>
          </div>
          ${def.skippable !== false ? `<button type="button" class="cs-skip-btn" id="cs-skip-btn">Pomiń [ESC]</button>` : ""}
        </div>

        <div class="cs-narration-card">
          <div class="cs-slide-head">
            <span class="cs-slide-speaker" style="color:${spk.color}">${_escapeHtml(spk.name)}</span>
            <span class="cs-slide-counter">Scena ${cur.slideIdx + 1} / ${Math.max(1, slides.length)}</span>
          </div>
          <h2 class="cs-slide-heading">${_escapeHtml(slide.heading || "")}</h2>
          <p class="cs-slide-text">${_escapeHtml(slide.text || "")}</p>
          <div class="cs-slide-foot">
            <div class="cs-dots">
              ${slides.map((_, i) => `<span class="cs-dot ${i === cur.slideIdx ? "active" : i < cur.slideIdx ? "done" : ""}"></span>`).join("")}
            </div>
            <button type="button" class="btn-primary cs-next-btn" id="cs-next-btn">
              ${isLast ? "Zacznij Przygodę ▸" : "Dalej ▸"} <kbd>SPACJA</kbd>
            </button>
          </div>
        </div>
      </div>
    `;

    layer.querySelector("#cs-skip-btn")?.addEventListener("click", () => finishCutscene(app));
    layer.querySelector("#cs-next-btn")?.addEventListener("click", () => advanceCutscene(app));
  }

  // =========================================================================
  // 3. SYSTEM DIALOGÓW GÓRNYCH FREEZUJĄCYCH EKRAN
  // =========================================================================
  function playDialog(app, dialogId, onComplete = null) {
    const def = Story ? Story.getDialog(dialogId) : null;
    if (!def || !Array.isArray(def.lines) || def.lines.length === 0) {
      if (typeof onComplete === "function") onComplete();
      return false;
    }
    if (typeof document === "undefined") {
      if (app && app.engine && typeof app.engine.markDialogSeen === "function") {
        app.engine.markDialogSeen(dialogId);
      }
      if (typeof onComplete === "function") onComplete();
      return true;
    }

    const layer = _ensureLayer("story-dialog-overlay", "story-dialog-overlay");
    if (!layer) return false;

    // Guard against duplicate trigger of the exact same dialog while already open
    // (prevents _freezeEngine from capturing "paused" and locking the game on close!).
    if (state.activeDialog && state.activeDialog.def && state.activeDialog.def.id === dialogId) {
      return true;
    }

    _closeFloatingUi(app);
    const carriedPrevState = (state.activeDialog && state.activeDialog.prevEngineState && state.activeDialog.prevEngineState !== "paused")
      ? state.activeDialog.prevEngineState
      : null;
    if (state.activeDialog && state.activeDialog.timerId) {
      clearInterval(state.activeDialog.timerId);
    }
    const prevEngineState = carriedPrevState || _freezeEngine(app);
    state.activeDialog = {
      def,
      lineIdx: 0,
      charIdx: 0,
      typingDone: false,
      timerId: null,
      onComplete,
      prevEngineState
    };
    renderDialogLine(app);
    layer.classList.remove("hidden");
    return true;
  }

  function finishDialog(app) {
    const cur = state.activeDialog;
    if (!cur) return;
    if (cur.timerId) clearInterval(cur.timerId);
    const layer = typeof document !== "undefined" ? document.querySelector("#story-dialog-overlay") : null;
    state.activeDialog = null;
    if (layer) {
      layer.classList.add("hidden");
      layer.innerHTML = "";
    }
    if (app && app.engine && typeof app.engine.markDialogSeen === "function") {
      app.engine.markDialogSeen(cur.def.id);
    }
    _unfreezeEngine(app, cur.prevEngineState);
    if (typeof cur.onComplete === "function") {
      cur.onComplete();
    }
  }

  function advanceDialog(app) {
    const cur = state.activeDialog;
    if (!cur) return;
    const line = cur.def.lines[cur.lineIdx];
    const fullText = (line && line.text) || "";
    if (!cur.typingDone) {
      if (cur.timerId) { clearInterval(cur.timerId); cur.timerId = null; }
      cur.charIdx = fullText.length;
      cur.typingDone = true;
      const textEl = typeof document !== "undefined" ? document.querySelector("#sd-line-text") : null;
      if (textEl) textEl.textContent = fullText;
      return;
    }
    if (cur.lineIdx + 1 < cur.def.lines.length) {
      cur.lineIdx += 1;
      renderDialogLine(app);
    } else {
      finishDialog(app);
    }
  }

  function renderDialogLine(app) {
    const cur = state.activeDialog;
    const layer = typeof document !== "undefined" ? document.querySelector("#story-dialog-overlay") : null;
    if (!cur || !layer) return;
    if (cur.timerId) { clearInterval(cur.timerId); cur.timerId = null; }

    const line = cur.def.lines[cur.lineIdx];
    const spk = Story ? Story.getSpeaker(line.speaker || "narrator") : { name: "Postać", title: "", color: "#facc15", portrait: "" };
    const fullText = String(line.text || "");
    const isLast = cur.lineIdx >= cur.def.lines.length - 1;
    cur.charIdx = 0;
    cur.typingDone = false;

    layer.innerHTML = `
      <div class="sd-freeze-scrim" aria-hidden="true"></div>
      <div class="sd-top-bar" style="--spk-col:${spk.color}">
        <div class="sd-portrait-wrap">
          <img src="${_escapeHtml(spk.portrait || "img/icons/v2/helmets/helmet_1.png")}" alt="${_escapeHtml(spk.name)}" />
        </div>
        <div class="sd-body">
          <div class="sd-head">
            <div class="sd-speaker-wrap">
              <strong class="sd-speaker-name" style="color:${spk.color}">${_escapeHtml(spk.name)}</strong>
              ${spk.title ? `<span class="sd-speaker-title">• ${_escapeHtml(spk.title)}</span>` : ""}
            </div>
            <div class="sd-meta-right">
              <span class="sd-freeze-pill">⏸ GRA WSTRZYMANA</span>
              <span class="sd-step-pill">${cur.lineIdx + 1} / ${cur.def.lines.length}</span>
            </div>
          </div>
          <p class="sd-line-text" id="sd-line-text"></p>
          <div class="sd-actions">
            <span class="sd-title-hint">📖 ${_escapeHtml(cur.def.title || "Dialog Fabularny")}</span>
            <div class="sd-btns">
              <button type="button" class="sd-btn-skip" id="sd-skip-btn">Pomiń [ESC]</button>
              <button type="button" class="btn-primary sd-btn-next" id="sd-next-btn">
                ${isLast ? "Zamknij i Graj ▸" : "Dalej ▸"} <kbd>SPACJA</kbd>
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    const textEl = layer.querySelector("#sd-line-text");
    cur.timerId = setInterval(() => {
      if (!state.activeDialog || state.activeDialog !== cur) {
        clearInterval(cur.timerId);
        return;
      }
      cur.charIdx = Math.min(fullText.length, cur.charIdx + 3);
      if (textEl) textEl.textContent = fullText.slice(0, cur.charIdx);
      if (cur.charIdx >= fullText.length) {
        cur.typingDone = true;
        clearInterval(cur.timerId);
        cur.timerId = null;
      }
    }, 18);

    layer.querySelector("#sd-next-btn")?.addEventListener("click", () => advanceDialog(app));
    layer.querySelector("#sd-skip-btn")?.addEventListener("click", () => finishDialog(app));
    layer.querySelector(".sd-top-bar")?.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      advanceDialog(app);
    });
  }

  function triggerStoryDialogOnce(app, dialogId, onComplete = null) {
    const eng = app && app.engine;
    if (!eng || !dialogId) {
      if (typeof onComplete === "function") onComplete();
      return false;
    }
    const seen = eng.storyProgress && eng.storyProgress.seenDialogs && eng.storyProgress.seenDialogs[dialogId];
    if (seen) {
      if (typeof onComplete === "function") onComplete();
      return false;
    }
    if (state.activeDialog && state.activeDialog.def && state.activeDialog.def.id === dialogId) {
      return false;
    }
    return playDialog(app, dialogId, onComplete);
  }

  // =========================================================================
  // 4. INTERAKTYWNY SAMOUCZEK URZĄDZENIA DO MAP (W MODALU ASTROLABIUM [M])
  // =========================================================================
  function openMapTutorial(app, box, forceStep = 0) {
    state.mapTutorialOpen = true;
    state.mapTutorialStep = Math.max(0, forceStep || 0);
    if (app && box) renderMapTutorialBanner(app, box);
  }

  function closeMapTutorial(app, box, markDone = true) {
    state.mapTutorialOpen = false;
    if (markDone && app && app.engine && typeof app.engine.setMapTutorialDone === "function") {
      app.engine.setMapTutorialDone(true);
    }
    if (box) {
      box.querySelectorAll(".map-tut-highlight").forEach((el) => el.classList.remove("map-tut-highlight"));
      const host = box.querySelector("#map-tutorial-host");
      if (host) host.innerHTML = "";
    }
  }

  function renderMapTutorialBanner(app, box) {
    if (!box || !Story) return;
    const host = box.querySelector("#map-tutorial-host");
    if (!host) return;
    box.querySelectorAll(".map-tut-highlight").forEach((el) => el.classList.remove("map-tut-highlight"));

    const steps = Story.MAP_DEVICE_TUTORIAL_STEPS || [];
    const done = Boolean(app && app.engine && app.engine.storyProgress && app.engine.storyProgress.mapTutorialDone);
    if (!state.mapTutorialOpen && done) {
      host.innerHTML = "";
      return;
    }
    if (!state.mapTutorialOpen && !done) {
      state.mapTutorialOpen = true;
      state.mapTutorialStep = 0;
    }
    const idx = Math.max(0, Math.min(steps.length - 1, state.mapTutorialStep));
    const step = steps[idx];
    if (!step) { host.innerHTML = ""; return; }
    const isLast = idx >= steps.length - 1;

    host.innerHTML = `
      <div class="map-tutorial-banner">
        <div class="map-tut-head">
          <div class="map-tut-title-wrap">
            <span class="map-tut-badge">📘 SAMOUCZEK URZĄDZENIA MAP (${idx + 1}/${steps.length})</span>
            <strong>${_escapeHtml(step.title)}</strong>
          </div>
          <button type="button" class="map-tut-close" id="map-tut-skip">Pomiń ✕</button>
        </div>
        <p class="map-tut-body">${_escapeHtml(step.body)}</p>
        <div class="map-tut-foot">
          <div class="map-tut-dots">
            ${steps.map((_, i) => `<button type="button" class="map-tut-dot ${i === idx ? "active" : i < idx ? "done" : ""}" data-tut-jump="${i}" aria-label="Krok ${i + 1}"></button>`).join("")}
          </div>
          <div class="map-tut-btns">
            ${idx > 0 ? `<button type="button" class="btn-secondary map-tut-btn" id="map-tut-prev">← Wstecz</button>` : ""}
            <button type="button" class="btn-primary map-tut-btn" id="map-tut-next">
              ${isLast ? "✓ Zrozumiałem! Zaczynamy" : "Dalej →"}
            </button>
          </div>
        </div>
      </div>
    `;

    if (step.highlightSelector) {
      const target = box.querySelector(step.highlightSelector);
      if (target) target.classList.add("map-tut-highlight");
    }

    host.querySelector("#map-tut-skip")?.addEventListener("click", () => closeMapTutorial(app, box, true));
    host.querySelector("#map-tut-prev")?.addEventListener("click", () => {
      state.mapTutorialStep = Math.max(0, idx - 1);
      renderMapTutorialBanner(app, box);
    });
    host.querySelector("#map-tut-next")?.addEventListener("click", () => {
      if (isLast) {
        closeMapTutorial(app, box, true);
      } else {
        state.mapTutorialStep = idx + 1;
        renderMapTutorialBanner(app, box);
      }
    });
    host.querySelectorAll("[data-tut-jump]").forEach((dot) => {
      dot.addEventListener("click", () => {
        state.mapTutorialStep = Number(dot.dataset.tutJump) || 0;
        renderMapTutorialBanner(app, box);
      });
    });
  }

  // =========================================================================
  // 5. OBSŁUGA KLAWIATURY (PRZEJMUJE KLAWISZE PODCZAS MENU / CUTSCENKI / DIALOGU)
  // =========================================================================
  function handleKeyDown(app, e) {
    if (state.activeDialog) {
      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        advanceDialog(app);
      } else if (e.code === "Escape") {
        e.preventDefault();
        finishDialog(app);
      }
      return true;
    }
    if (state.activeCutscene) {
      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        advanceCutscene(app);
      } else if (e.code === "Escape") {
        e.preventDefault();
        finishCutscene(app);
      }
      return true;
    }
    if (state.mainMenuOpen) {
      if (e.code === "Escape" && state.mainMenuAllowResume) {
        e.preventDefault();
        closeMainMenu(app, true);
      }
      return true;
    }
    return false;
  }

  return {
    state,
    isBlockingInput,
    openMainMenu,
    closeMainMenu,
    renderMainMenu,
    playCutscene,
    advanceCutscene,
    finishCutscene,
    playDialog,
    advanceDialog,
    finishDialog,
    triggerStoryDialogOnce,
    openMapTutorial,
    closeMapTutorial,
    resetMapTutorialSession,
    renderMapTutorialBanner,
    handleKeyDown
  };
});
