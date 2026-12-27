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

  function drawCursorReticle(ctx, engine, time = 0) {
    if (!ctx || !isCursorAimActive(engine)) return;
    const aim = getAimContext(engine, null);
    if (!aim || !aim.isCursor) return;

    const hero = engine.hero;
    const t = Number.isFinite(time) ? time : 0;
    const locked = aim.target;
    const rx = locked ? locked.x : aim.cursorX;
    const ry = locked ? (locked.y - (locked.size || 64) * 0.36) : aim.cursorY;

    ctx.save();

    // Subtle directional line from hero chest toward cursor aim point (zero shadowBlur!)
    if (hero) {
      const hx = hero.x;
      const hy = hero.y - 38;
      const d = dist(hx, hy, rx, ry);
      if (d > 48) {
        const ux = (rx - hx) / d;
        const uy = (ry - hy) / d;
        const x1 = hx + ux * 36;
        const y1 = hy + uy * 36;
        const x2 = rx - ux * (locked ? 28 : 18);
        const y2 = ry - uy * (locked ? 28 : 18);
        ctx.strokeStyle = locked ? "rgba(251, 113, 133, 0.28)" : "rgba(56, 189, 248, 0.24)";
        ctx.lineWidth = locked ? 2 : 1.5;
        ctx.setLineDash([7, 7]);
        ctx.lineDashOffset = -t * 36;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    if (locked) {
      // Rotating crimson-gold magnetic lock (#fb7185 / #facc15) around hovered enemy!
      const baseR = clamp((locked.size || 64) * 0.34, 22, 54);
      const pulse = 1 + Math.sin(t * 7.5) * 0.06;
      const r = baseR * pulse;

      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(t * 1.9);

      ctx.strokeStyle = "#fb7185";
      ctx.lineWidth = 2.6;
      for (let i = 0; i < 4; i++) {
        const a0 = (i * Math.PI) / 2 - 0.36;
        const a1 = (i * Math.PI) / 2 + 0.36;
        ctx.beginPath();
        ctx.arc(0, 0, r, a0, a1);
        ctx.stroke();
      }

      // Inner counter-rotating golden diamond ticks
      ctx.rotate(-t * 3.4);
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 2.0;
      const ir = r * 0.62;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const c = Math.cos(a);
        const s = Math.sin(a);
        ctx.beginPath();
        ctx.moveTo(c * (ir - 4), s * (ir - 4));
        ctx.lineTo(c * (ir + 7), s * (ir + 7));
        ctx.stroke();
      }
      ctx.restore();

      // Sharp center pip
      ctx.fillStyle = "#facc15";
      ctx.fillRect(rx - 2, ry - 2, 4, 4);
    } else {
      // Crisp cyan tactical corner brackets (#38bdf8) at cursorWorld
      const half = 13 + Math.sin(t * 5.0) * 1.4;
      const arm = 6;
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2.2;
      ctx.lineCap = "square";

      const corners = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1]
      ];
      ctx.beginPath();
      for (const [sx, sy] of corners) {
        const cx = rx + sx * half;
        const cy = ry + sy * half;
        ctx.moveTo(cx - sx * arm, cy);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx, cy - sy * arm);
      }
      ctx.stroke();

      // Tiny inner crosshair dot
      ctx.fillStyle = "#e0f2fe";
      ctx.fillRect(rx - 1.5, ry - 1.5, 3, 3);
    }

    ctx.restore();
  }

  return {
    MAGNET_RADIUS,
    normalizeAimMode,
    createAimState,
    ensureAimState,
    updatePointerFromClient,
    setPointerScreen,
    isCursorAimActive,
    findMagneticTarget,
    projectCursorWorld,
    getAimContext,
    drawCursorReticle
  };
});
