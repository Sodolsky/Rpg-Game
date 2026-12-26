/* Moduł Czystych Funkcji Matematycznych, Geometrii Kolizji i Pomocniczych (Horda Podziemi).
 * Odpowiada za: clamp/dist/pick, konwersję kolorów hexToRgba, kotwice broni, raycast/kolizje z przeszkodami (resolveCircleObstacles) i formatTime.
 * Przyjmuje: odczyt ARENA_BOX z Game.Config oraz SPELL_ENCHANT_PROFILES z Game.Data; czyste funkcje bez efektów ubocznych.
 * Eksportuje: window.Game.Math (oraz module.exports w Node/CommonJS).
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.Game = root.Game || {};
    root.Game.Math = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const Config = (root && root.Game && root.Game.Config)
    || (typeof require === "function" ? require("./horde_config.js") : null);
  const Data = (root && root.Game && root.Game.Data)
    || (typeof require === "function" ? require("./horde_data.js") : null);
  const { ARENA_BOX } = Config;
  const { SPELL_ENCHANT_PROFILES } = Data;

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }
  function pick(arr, rng) { return arr[Math.floor(rng() * arr.length)]; }

  function hexToRgba(hex, alpha = 1) {
    const a = clamp(Number.isFinite(alpha) ? alpha : 1, 0, 1);
    const raw = String(hex || "").trim();
    if (!raw.startsWith("#")) return raw || `rgba(255, 255, 255, ${a.toFixed(3)})`;
    let h = raw.slice(1);
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (h.length !== 6) return `rgba(255, 255, 255, ${a.toFixed(3)})`;
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
      return `rgba(255, 255, 255, ${a.toFixed(3)})`;
    }
    return `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
  }


  function getSpellEnchantProfile(spell) {
    if (!spell) return null;
    if (SPELL_ENCHANT_PROFILES[spell.id]) return SPELL_ENCHANT_PROFILES[spell.id];
    const byElem = {
      fire: SPELL_ENCHANT_PROFILES.fireball,
      lightning: SPELL_ENCHANT_PROFILES.spark,
      cold: SPELL_ENCHANT_PROFILES.splash,
      blood: SPELL_ENCHANT_PROFILES.blood_magic,
      arcane: SPELL_ENCHANT_PROFILES.arcane_nova,
      poison: SPELL_ENCHANT_PROFILES.poison_orb,
      holy: SPELL_ENCHANT_PROFILES.light_beam
    };
    return byElem[spell.element] || { color: spell.color || "#c084fc", accent: "#f8fafc", element: spell.element || "arcane" };
  }

  function getHeroWeaponAnchorOffset(weaponClass, facing = 1, isAttacking = false) {
    const cls = weaponClass === "hammer" ? "warhammer" : (weaponClass || "sword");
    const dir = facing < 0 ? -1 : 1;
    const reach = isAttacking ? 8 : 0;
    switch (cls) {
      case "bow":
        return { x: dir * (34 + reach), y: -54, radius: 34 };
      case "daggers":
        return { x: dir * (32 + reach), y: -44, secondaryX: -dir * 16, secondaryY: -40, radius: 28 };
      case "warhammer":
        return { x: dir * (40 + reach), y: -64, radius: 40 };
      case "staff":
        return { x: dir * (38 + reach), y: -74, radius: 38 };
      case "sword":
      default:
        return { x: dir * (36 + reach), y: -54, radius: 34 };
    }
  }

  // Segment vs circle intersection: returns smallest t in [0, 1] or null
  function segmentIntersectsCircle(x1, y1, x2, y2, cx, cy, r) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-6) {
      return dist(x1, y1, cx, cy) <= r ? 0 : null;
    }
    const fx = x1 - cx;
    const fy = y1 - cy;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - r * r;
    if (c <= 0) return 0; // start point already inside circle
    const disc = b * b - 4 * lenSq * c;
    if (disc < 0) return null;
    const sqrtD = Math.sqrt(disc);
    const t1 = (-b - sqrtD) / (2 * lenSq);
    if (t1 >= 0 && t1 <= 1) return t1;
    const t2 = (-b + sqrtD) / (2 * lenSq);
    if (t2 >= 0 && t2 <= 1) return t2;
    return null;
  }

  function raycastObstacles(x1, y1, x2, y2, props, pad = 0) {
    if (!Array.isArray(props) || props.length === 0) return null;
    let bestT = Infinity;
    let bestObs = null;
    for (const p of props) {
      if (!p || !p.active || !p.isObstacle) continue;
      const t = segmentIntersectsCircle(x1, y1, x2, y2, p.x, p.y, (p.radius || 48) + pad);
      if (t !== null && t < bestT) {
        bestT = t;
        bestObs = p;
      }
    }
    if (!bestObs) return null;
    return {
      hit: true,
      t: bestT,
      x: x1 + (x2 - x1) * bestT,
      y: y1 + (y2 - y1) * bestT,
      obstacle: bestObs
    };
  }

  function resolveCircleObstacles(x, y, entityRadius, props, clampArena = true) {
    let rx = x;
    let ry = y;
    let collided = false;
    let hitObstacle = null;
    let nx = 0;
    let ny = 0;
    if (Array.isArray(props)) {
      for (let pass = 0; pass < 2; pass++) {
        let pushed = false;
        for (const p of props) {
          if (!p || !p.active || !p.isObstacle) continue;
          const minD = (p.radius || 48) + entityRadius;
          const dx = rx - p.x;
          const dy = ry - p.y;
          const d = Math.hypot(dx, dy);
          if (d < minD) {
            collided = true;
            pushed = true;
            hitObstacle = p;
            if (d < 0.001) {
              nx = 1;
              ny = 0;
            } else {
              nx = dx / d;
              ny = dy / d;
            }
            rx = p.x + nx * minD;
            ry = p.y + ny * minD;
          }
        }
        if (!pushed) break;
      }
    }
    if (clampArena) {
      rx = clamp(rx, ARENA_BOX.minX, ARENA_BOX.maxX);
      ry = clamp(ry, ARENA_BOX.minY, ARENA_BOX.maxY);
    }
    return { x: rx, y: ry, collided, obstacle: hitObstacle, nx, ny };
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }


  return {
    clamp,
    dist,
    pick,
    hexToRgba,
    getSpellEnchantProfile,
    getHeroWeaponAnchorOffset,
    segmentIntersectsCircle,
    raycastObstacles,
    resolveCircleObstacles,
    formatTime
  };
});
