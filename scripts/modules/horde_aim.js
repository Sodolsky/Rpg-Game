/* Moduł Celowania Kursorem [C] i Celownika Taktycznego (Horda Podziemi).
 * Odpowiada za: stan aimMode ("auto"|"cursor"), projekcję kursora ekran→świat co klatkę, magnetyczny lock wroga (48px) i rysowanie celownika 60 FPS (0 shadowBlur).
 * Przyjmuje: instancję HordeEngine, element canvas oraz opcjonalny fallbackTarget; aktualizuje engine.aimState.
 * Eksportuje: window.Game.Aim (oraz module.exports w Node/CommonJS).
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.Game = root.Game || {};
    root.Game.Aim = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const Config = (root && root.Game && root.Game.Config)
    || (typeof require === "function" ? require("./horde_config.js") : null);
  const MathUtil = (root && root.Game && root.Game.Math)
    || (typeof require === "function" ? require("./horde_math.js") : null);

  const CANVAS_W = (Config && Config.CANVAS_W) || 1280;
  const CANVAS_H = (Config && Config.CANVAS_H) || 720;
  const CAMERA_ZOOM = (Config && Config.CAMERA_ZOOM) || 0.76;
  const WORLD_W = (Config && Config.WORLD_W) || 3420;
  const WORLD_H = (Config && Config.WORLD_H) || 1860;
  const clamp = (MathUtil && MathUtil.clamp) || ((v, lo, hi) => Math.max(lo, Math.min(hi, v)));
  const dist = (MathUtil && MathUtil.dist) || ((ax, ay, bx, by) => Math.hypot(bx - ax, by - ay));

  const MAGNET_RADIUS = 48;

  const CURSOR_COLORS = {
    lime: { label: "Limonka", primary: "#bef264", line: "rgba(190, 242, 100, 0.72)", ring: "#bef264" },
    gold: { label: "Złoto", primary: "#fde047", line: "rgba(253, 224, 71, 0.72)", ring: "#fde047" },
    cyan: { label: "Cyjan", primary: "#22d3ee", line: "rgba(34, 211, 238, 0.72)", ring: "#22d3ee" },
    magenta: { label: "Magenta", primary: "#f472b6", line: "rgba(244, 114, 182, 0.74)", ring: "#f472b6" }
  };

  const CURSOR_SIZES = {
    normal: { label: "Normalny", freePx: 50, lockPx: 68, mousePx: 26 },
    large: { label: "Duży", freePx: 64, lockPx: 84, mousePx: 32 },
    xl: { label: "XL", freePx: 78, lockPx: 100, mousePx: 38 }
  };

  let _freeReticleImg = null;
  let _lockReticleImg = null;
  function ensureReticleSprites() {
    if (typeof Image === "undefined") return;
    if (!_freeReticleImg) {
      _freeReticleImg = new Image();
      _freeReticleImg.src = "img/vfx/v3/reticle_cursor_free_sheet.png";
    }
    if (!_lockReticleImg) {
      _lockReticleImg = new Image();
      _lockReticleImg.src = "img/vfx/v3/reticle_cursor_lock_sheet.png";
    }
  }

  function worldToScreen(engine, wx, wy) {
    if (!engine || engine.state === "hideout") {
      return { x: wx, y: wy };
    }
    return {
      x: (wx - (engine.cameraX || 0)) * CAMERA_ZOOM,
      y: (wy - (engine.cameraY || 0)) * CAMERA_ZOOM
    };
  }

  function getCursorVisualConfig(engine) {
    const raw = (engine && engine.cursorSettings) || {};
    const colorKey = CURSOR_COLORS[raw.color] ? raw.color : "lime";
    const sizeKey = CURSOR_SIZES[raw.size] ? raw.size : "normal";
    return {
      colorKey,
      sizeKey,
      palette: CURSOR_COLORS[colorKey],
      dims: CURSOR_SIZES[sizeKey]
    };
  }

  function normalizeAimMode(mode) {
    return mode === "cursor" ? "cursor" : "auto";
  }

  function createAimState() {
    return {
      pointerScreen: null,
      pointerOverCanvas: false,
      overUi: false,
      cursorWorld: null,
      hoveredEnemyId: null,
      hoveredTargetKind: null,
      hoverRadius: MAGNET_RADIUS
    };
  }

  function ensureAimState(engine) {
    if (!engine) return createAimState();
    if (!engine.aimState || typeof engine.aimState !== "object") {
      engine.aimState = createAimState();
    }
    if (engine.aimMode !== "cursor" && engine.aimMode !== "auto") {
      engine.aimMode = "auto";
    }
    return engine.aimState;
  }

  function updatePointerFromClient(engine, canvas, clientX, clientY, overUi = false) {
    const st = ensureAimState(engine);
    st.overUi = Boolean(overUi);
    if (!canvas || typeof canvas.getBoundingClientRect !== "function") {
      st.pointerOverCanvas = false;
      return st;
    }
    const rect = canvas.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) {
      st.pointerOverCanvas = false;
      return st;
    }
    const inside = clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
    st.pointerOverCanvas = inside;
    if (inside) {
      const sx = clamp(((clientX - rect.left) / rect.width) * CANVAS_W, 0, CANVAS_W);
      const sy = clamp(((clientY - rect.top) / rect.height) * CANVAS_H, 0, CANVAS_H);
      st.pointerScreen = { x: sx, y: sy };
      projectCursorWorld(engine);
    }
    return st;
  }

  function setPointerScreen(engine, sx, sy, overCanvas = true, overUi = false) {
    const st = ensureAimState(engine);
    st.pointerOverCanvas = Boolean(overCanvas);
    st.overUi = Boolean(overUi);
    if (Number.isFinite(sx) && Number.isFinite(sy)) {
      st.pointerScreen = { x: clamp(sx, 0, CANVAS_W), y: clamp(sy, 0, CANVAS_H) };
      projectCursorWorld(engine);
    } else {
      st.pointerScreen = null;
      st.cursorWorld = null;
      st.hoveredEnemyId = null;
      st.hoveredTargetKind = null;
    }
    return st;
  }

  function isCursorAimActive(engine) {
    if (!engine || engine.aimMode !== "cursor") return false;
    if (engine.state !== "running" && engine.state !== "hideout") return false;
    const st = engine.aimState;
    if (!st || !st.pointerScreen || !st.pointerOverCanvas || st.overUi) return false;
    return true;
  }

  function findMagneticTarget(engine, wx, wy, hoverRadius = MAGNET_RADIUS) {
    if (!engine || !Number.isFinite(wx) || !Number.isFinite(wy)) return null;
    const rMax = Math.max(16, Number(hoverRadius) || MAGNET_RADIUS);
    let best = null;
    let bestScore = Infinity;

    const pool = engine.state === "hideout"
      ? (Array.isArray(engine.hideoutDummies) && engine.hideoutDummies.length > 0
        ? engine.hideoutDummies
        : (engine.hideoutDummy ? [engine.hideoutDummy] : []))
      : (Array.isArray(engine.enemies) ? engine.enemies : []);

    for (const e of pool) {
      if (!e || e.hp <= 0) continue;
      const bodyY = e.y - (e.size || 64) * 0.35;
      const bodyHalf = Math.min(34, (e.size || 64) * 0.30);
      const dCenter = dist(wx, wy, e.x, bodyY);
      const dFeet = dist(wx, wy, e.x, e.y);
      const dEff = Math.min(dCenter, dFeet);
      if (dEff <= rMax + bodyHalf && dEff < bestScore) {
        bestScore = dEff;
        best = { entity: e, kind: e.isDummy ? "dummy" : "enemy" };
      }
    }

    if (engine.state === "running" && Array.isArray(engine.totems)) {
      for (const tm of engine.totems) {
        if (!tm || tm.hp <= 0) continue;
        const dEff = Math.min(dist(wx, wy, tm.x, tm.y - 28), dist(wx, wy, tm.x, tm.y));
        if (dEff <= rMax + 24 && dEff < bestScore) {
          bestScore = dEff;
          best = { entity: tm, kind: "totem" };
        }
      }
    }

    if (engine.state === "running" && typeof engine.isHeroInsideActiveCage === "function" && engine.isHeroInsideActiveCage()) {
      for (const cage of (engine.activeCages || [])) {
        if (!cage || cage.phase !== "active") continue;
        for (const seg of (cage.segments || [])) {
          if (!seg || !seg.active || seg.hitsLeft <= 0) continue;
          const dEff = dist(wx, wy, seg.x, seg.y);
          if (dEff <= rMax + 24 && dEff < bestScore) {
            bestScore = dEff;
            best = { entity: seg, kind: "cage" };
          }
        }
      }
    }

    return best;
  }

  function projectCursorWorld(engine) {
    const st = ensureAimState(engine);
    if (!st.pointerScreen) {
      st.cursorWorld = null;
      st.hoveredEnemyId = null;
      st.hoveredTargetKind = null;
      return null;
    }
    const sx = st.pointerScreen.x;
    const sy = st.pointerScreen.y;
    let wx, wy;
    if (engine.state === "hideout") {
      wx = clamp(sx, 0, CANVAS_W);
      wy = clamp(sy, 0, CANVAS_H);
    } else {
      wx = clamp((sx / CAMERA_ZOOM) + (engine.cameraX || 0), 0, WORLD_W);
      wy = clamp((sy / CAMERA_ZOOM) + (engine.cameraY || 0), 0, WORLD_H);
    }
    st.cursorWorld = { x: wx, y: wy };

    const mag = findMagneticTarget(engine, wx, wy, st.hoverRadius || MAGNET_RADIUS);
    if (mag && mag.entity) {
      st.hoveredEnemyId = mag.entity.id || null;
      st.hoveredTargetKind = mag.kind;
    } else {
      st.hoveredEnemyId = null;
      st.hoveredTargetKind = null;
    }
    return st.cursorWorld;
  }

  function getAimContext(engine, fallbackTarget = null) {
    const hero = engine && engine.hero ? engine.hero : { x: 0, y: 0, facing: 1 };
    const originX = hero.x || 0;
    const originY = (hero.y || 0) - 46;

    if (isCursorAimActive(engine)) {
      const cw = projectCursorWorld(engine);
      if (cw) {
        const mag = findMagneticTarget(engine, cw.x, cw.y, engine.aimState.hoverRadius || MAGNET_RADIUS);
        const locked = mag ? mag.entity : null;
        const aimX = locked ? locked.x : cw.x;
        const aimY = locked ? locked.y : cw.y;
        const dyAim = locked ? ((locked.y - 36) - originY) : (aimY - originY);
        const dxAim = aimX - originX;
        const len = Math.hypot(dxAim, dyAim);
        const angle = len > 0.001 ? Math.atan2(dyAim, dxAim) : (hero.facing < 0 ? Math.PI : 0);
        const dirX = Math.cos(angle);
        const dirY = Math.sin(angle);
        const facing = Math.abs(dxAim) > 2 ? (dxAim >= 0 ? 1 : -1) : (hero.facing || 1);
        const pseudoTarget = locked || {
          id: null,
          x: aimX,
          y: aimY,
          size: 40,
          isCursorPoint: true
        };
        return {
          isCursor: true,
          x: aimX,
          y: aimY,
          cursorX: cw.x,
          cursorY: cw.y,
          angle,
          dirX,
          dirY,
          facing,
          target: locked,
          pseudoTarget
        };
      }
    }

    const fb = fallbackTarget || (engine && typeof engine.pickTarget === "function" ? engine.pickTarget() : null);
    if (fb) {
      const dxAim = fb.x - originX;
      const dyAim = (fb.y - 36) - originY;
      const len = Math.hypot(dxAim, dyAim);
      const angle = len > 0.001 ? Math.atan2(dyAim, dxAim) : (hero.facing < 0 ? Math.PI : 0);
      return {
        isCursor: false,
        x: fb.x,
        y: fb.y,
        cursorX: null,
        cursorY: null,
        angle,
        dirX: Math.cos(angle),
        dirY: Math.sin(angle),
        facing: dxAim >= 0 ? 1 : -1,
        target: fb,
        pseudoTarget: fb
      };
    }

    const defaultFacing = hero.facing || 1;
    const angle = defaultFacing < 0 ? Math.PI : 0;
    return {
      isCursor: false,
      x: originX + defaultFacing * 180,
      y: hero.y || 0,
      cursorX: null,
      cursorY: null,
      angle,
      dirX: defaultFacing,
      dirY: 0,
      facing: defaultFacing,
      target: null,
      pseudoTarget: null
    };
  }

  function drawHighVisCrosshair(ctx, x, y, radius, primaryColor) {
    // Ultra-crisp dual-stroke crosshair (obsidian black outline + vivid inner color + white core)
    const r = Math.max(8, radius);
    const gap = Math.max(4, r * 0.34);
    ctx.save();
    ctx.lineCap = "round";

    // 1. Thick obsidian outer stroke for 100% contrast on bright effects
    ctx.strokeStyle = "#05050b";
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(x - r, y); ctx.lineTo(x - gap, y);
    ctx.moveTo(x + gap, y); ctx.lineTo(x + r, y);
    ctx.moveTo(x, y - r); ctx.lineTo(x, y - gap);
    ctx.moveTo(x, y + gap); ctx.lineTo(x, y + r);
    ctx.stroke();

    // 2. Vivid inner High-Vis stroke
    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // 3. Center obsidian + white diamond pip
    ctx.fillStyle = "#05050b";
    ctx.beginPath();
    ctx.arc(x, y, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(x, y, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Drawn in crisp SCREEN-SPACE (1:1 pixels, immune to CAMERA_ZOOM, 0 shadowBlur, 0 ctx.filter!)
  function drawCursorReticle(ctx, engine, time = 0) {
    if (!ctx || !isCursorAimActive(engine)) return;
    const aim = getAimContext(engine, null);
    if (!aim || !aim.isCursor) return;

    ensureReticleSprites();
    const cfg = getCursorVisualConfig(engine);
    const { palette, dims, colorKey } = cfg;
    const hero = engine.hero;
    const t = Number.isFinite(time) ? time : 0;
    const locked = aim.target;

    const aimWx = locked ? locked.x : aim.cursorX;
    const aimWy = locked ? (locked.y - (locked.size || 64) * 0.36) : aim.cursorY;
    const targetSc = worldToScreen(engine, aimWx, aimWy);
    const mouseSc = engine.aimState && engine.aimState.pointerScreen
      ? engine.aimState.pointerScreen
      : worldToScreen(engine, aim.cursorX, aim.cursorY);

    ctx.save();

    // 1. Dual-layer high-contrast directional guide line from hero chest toward aim point
    if (hero) {
      const heroSc = worldToScreen(engine, hero.x, hero.y - 38);
      const d = dist(heroSc.x, heroSc.y, targetSc.x, targetSc.y);
      if (d > 46) {
        const ux = (targetSc.x - heroSc.x) / d;
        const uy = (targetSc.y - heroSc.y) / d;
        const x1 = heroSc.x + ux * 32;
        const y1 = heroSc.y + uy * 32;
        const endPad = locked ? dims.lockPx * 0.44 : dims.freePx * 0.44;
        const x2 = targetSc.x - ux * endPad;
        const y2 = targetSc.y - uy * endPad;

        if (dist(x1, y1, x2, y2) > 12) {
          ctx.setLineDash([9, 8]);
          ctx.lineDashOffset = -t * 48;
          // Dark obsidian underlay so the guide line stays visible over bright VFX
          ctx.strokeStyle = "rgba(5, 5, 11, 0.62)";
          ctx.lineWidth = locked ? 4.8 : 4.0;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          // Bright High-Vis inner guide line
          ctx.strokeStyle = locked ? "rgba(253, 224, 71, 0.78)" : palette.line;
          ctx.lineWidth = locked ? 2.4 : 2.0;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.setLineDash([]);

          // Crisp directional chevron near hero so aiming direction is unmistakable
          const chX = heroSc.x + ux * 52;
          const chY = heroSc.y + uy * 52;
          const ang = Math.atan2(uy, ux);
          ctx.save();
          ctx.translate(chX, chY);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.moveTo(8, 0);
          ctx.lineTo(-5, -6);
          ctx.lineTo(-2, 0);
          ctx.lineTo(-5, 6);
          ctx.closePath();
          ctx.fillStyle = locked ? "#fde047" : palette.primary;
          ctx.strokeStyle = "#05050b";
          ctx.lineWidth = 2.4;
          ctx.stroke();
          ctx.fill();
          ctx.restore();
        }
      }
    }

    const frameIdx = Math.floor(t * 12) % 6;

    if (locked) {
      // 2A. Magnetic Lock Reticle on Target (large animated High-Vis PNG sprite!)
      const enemyScale = clamp((locked.size || 64) / 64, 0.92, 1.45);
      const drawSize = Math.round(dims.lockPx * enemyScale);
      const lockReady = Boolean(_lockReticleImg && _lockReticleImg.complete && _lockReticleImg.naturalWidth >= 768);

      if (lockReady) {
        ctx.drawImage(
          _lockReticleImg,
          frameIdx * 128, 0, 128, 128,
          Math.round(targetSc.x - drawSize * 0.5),
          Math.round(targetSc.y - drawSize * 0.5),
          drawSize,
          drawSize
        );
      } else {
        drawHighVisCrosshair(ctx, targetSc.x, targetSc.y, drawSize * 0.38, "#fde047");
      }

      // Optional color ring accent if user picked a non-default High-Vis color
      if (colorKey !== "lime" && colorKey !== "gold") {
        ctx.strokeStyle = "#05050b";
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.arc(targetSc.x, targetSc.y, drawSize * 0.48, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = palette.ring;
        ctx.lineWidth = 2.0;
        ctx.stroke();
      }

      // 2B. Dual Indicator: subtle tether + crisp crosshair at REAL mouse position so player never loses mouse!
      const mouseDist = dist(mouseSc.x, mouseSc.y, targetSc.x, targetSc.y);
      if (mouseDist > 12) {
        ctx.strokeStyle = "rgba(5, 5, 11, 0.65)";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(mouseSc.x, mouseSc.y);
        ctx.lineTo(targetSc.x, targetSc.y);
        ctx.stroke();

        ctx.strokeStyle = palette.line;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(mouseSc.x, mouseSc.y);
        ctx.lineTo(targetSc.x, targetSc.y);
        ctx.stroke();
      }
      drawHighVisCrosshair(ctx, mouseSc.x, mouseSc.y, dims.mousePx * 0.48, palette.primary);
    } else {
      // 3. Free Cursor Reticle at exact screen mouse coordinates (animated 6-frame High-Vis PNG sprite!)
      const drawSize = dims.freePx;
      const freeReady = Boolean(_freeReticleImg && _freeReticleImg.complete && _freeReticleImg.naturalWidth >= 768);

      // Subtle high-contrast ring matching user's chosen High-Vis color
      if (colorKey !== "lime") {
        ctx.strokeStyle = "#05050b";
        ctx.lineWidth = 5.0;
        ctx.beginPath();
        ctx.arc(mouseSc.x, mouseSc.y, drawSize * 0.44, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = palette.ring;
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }

      if (freeReady) {
        ctx.drawImage(
          _freeReticleImg,
          frameIdx * 128, 0, 128, 128,
          Math.round(mouseSc.x - drawSize * 0.5),
          Math.round(mouseSc.y - drawSize * 0.5),
          drawSize,
          drawSize
        );
      } else {
        drawHighVisCrosshair(ctx, mouseSc.x, mouseSc.y, drawSize * 0.42, palette.primary);
      }
    }

    ctx.restore();
  }

  return {
    MAGNET_RADIUS,
    CURSOR_COLORS,
    CURSOR_SIZES,
    normalizeAimMode,
    createAimState,
    ensureAimState,
    getCursorVisualConfig,
    worldToScreen,
    updatePointerFromClient,
    setPointerScreen,
    isCursorAimActive,
    findMagneticTarget,
    projectCursorWorld,
    getAimContext,
    drawCursorReticle
  };
});
