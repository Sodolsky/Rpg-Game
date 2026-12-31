/* Silnik Grafu, Pathingu BFS, Alokacji, Respecu i Agregacji Statystyk Drzewka PoE (Horda Podziemi).
 * Odpowiada za: walidację sąsiedztwa i spójności grafu (BFS), najkrótszą ścieżkę allocatePathTo, darmowy respec <= Poz. 14, zawsze darmowy zwrot nieaktywnej broni, agregację statystyk/Keystonów i wyszukiwarkę.
 * Przyjmuje: Game.SkillTreeData (graf 150 węzłów) oraz instancję HordeEngine do operacji mutujących stan gracza.
 * Eksportuje: window.Game.SkillTree (oraz module.exports w Node/CommonJS).
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.Game = root.Game || {};
    root.Game.SkillTree = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const TreeData = (root && root.Game && root.Game.SkillTreeData)
    || (typeof require === "function" ? require("./horde_skill_tree_data.js") : null);

  const CATALOG = TreeData ? TreeData.SKILL_TREE_CATALOG : { startId: "start", nodes: {}, list: [], edges: [], adjacency: {}, sectors: {} };
  const NODES = CATALOG.nodes || {};
  const ADJ = CATALOG.adjacency || {};
  const LIST = CATALOG.list || [];
  const SECTORS = CATALOG.sectors || {};
  const EXCLUSIVE_GROUPS = CATALOG.exclusiveGroups || {};
  const TREE_VERSION = CATALOG.version || "v0.9.6";
  const START_ID = CATALOG.startId || "start";
  const FREE_RESPEC_MAX_LEVEL = 14;

  const EMPTY_STATS = {
    atkPct: 0,
    spellPct: 0,
    apsPct: 0,
    critFlat: 0,
    critDmgPct: 0,
    maxHpFlat: 0,
    maxHpPct: 0,
    armorFlat: 0,
    armorPct: 0,
    evasionFlat: 0,
    movePct: 0,
    leechPct: 0,
    cdrPct: 0,
    aoePct: 0,
    manaFlat: 0,
    manaPct: 0,
    manaRegenPct: 0,
    manaLeechPct: 0,
    manaOnKill: 0,
    manaCostRedPct: 0,
    elemDmgPct: 0,
    dotDmgPct: 0,
    reactionDmgPct: 0,
    bossDmgPct: 0,
    maxBarrierPct: 0,
    flaskChargeGainPct: 0,
    flaskEffectPct: 0,
    guardCdRedPct: 0,
    parryWindowAdd: 0,
    extraArrows: 0,
    extraPierce: 0,
    extraChains: 0,
    extraProjectiles: 0,
    extraOrbitals: 0,
    extraDaggerStabs: 0,
    swordReachPct: 0,
    extraAftershocks: 0,
    extraStaffBounces: 0
  };

  function createInitialAllocatedNodes() {
    return [START_ID];
  }

  function toAllocatedSet(input) {
    const set = new Set();
    if (input instanceof Set) {
      for (const id of input) if (NODES[id]) set.add(id);
    } else if (Array.isArray(input)) {
      for (const id of input) if (NODES[id]) set.add(id);
    } else if (input && Array.isArray(input.allocatedNodes)) {
      for (const id of input.allocatedNodes) if (NODES[id]) set.add(id);
    }
    if (NODES[START_ID]) set.add(START_ID);
    return set;
  }

  function getConnectedComponent(nodeSet) {
    const visited = new Set();
    if (!nodeSet.has(START_ID)) return visited;
    const queue = [START_ID];
    visited.add(START_ID);
    let head = 0;
    while (head < queue.length) {
      const u = queue[head++];
      const nbrs = ADJ[u] || [];
      for (let i = 0; i < nbrs.length; i++) {
        const v = nbrs[i];
        if (nodeSet.has(v) && !visited.has(v)) {
          visited.add(v);
          queue.push(v);
        }
      }
    }
    return visited;
  }

  function isGraphConnected(input) {
    const set = input instanceof Set ? input : toAllocatedSet(input);
    if (!set.has(START_ID)) return false;
    return getConnectedComponent(set).size === set.size;
  }

  function getExclusiveConflict(allocatedInput, nodeId) {
    const node = NODES[nodeId];
    if (!node) return null;
    const set = allocatedInput instanceof Set ? allocatedInput : toAllocatedSet(allocatedInput);
    for (const id of set) {
      if (id === nodeId) continue;
      const other = NODES[id];
      if (!other) continue;
      if (node.exclusiveGroup && other.exclusiveGroup && other.exclusiveGroup === node.exclusiveGroup) {
        return other;
      }
      if ((node.conflictsWith && node.conflictsWith.includes(id)) || (other.conflictsWith && other.conflictsWith.includes(nodeId))) {
        return other;
      }
    }
    return null;
  }

  function normalizeAllocatedNodes(raw) {
    const set = toAllocatedSet(raw);
    const filtered = new Set([START_ID]);
    for (const id of set) {
      if (id === START_ID) continue;
      const n = NODES[id];
      if (!n) continue;
      if (getExclusiveConflict(filtered, id)) continue;
      filtered.add(id);
    }
    const connected = getConnectedComponent(filtered);
    const out = [START_ID];
    for (const id of connected) {
      if (id !== START_ID) out.push(id);
    }
    return out;
  }

  function migrateAllocatedNodes(rawNodes, savedTreeVersion) {
    if (savedTreeVersion === TREE_VERSION) {
      return { migrated: false, refundedPoints: 0, allocatedNodes: normalizeAllocatedNodes(rawNodes) };
    }
    const prevCount = Array.isArray(rawNodes)
      ? rawNodes.filter((id) => id && id !== START_ID).length
      : 0;
    return {
      migrated: prevCount > 0,
      refundedPoints: prevCount,
      allocatedNodes: createInitialAllocatedNodes()
    };
  }

  function canAllocateNode(allocatedInput, nodeId, availablePoints = 1) {
    if (!NODES[nodeId]) return { ok: false, reason: "Nieznany węzeł drzewka." };
    const set = toAllocatedSet(allocatedInput);
    if (set.has(nodeId)) return { ok: false, reason: "Ten węzeł jest już odblokowany." };
    const conflict = getExclusiveConflict(set, nodeId);
    if (conflict) {
      const grpName = EXCLUSIVE_GROUPS[conflict.exclusiveGroup] || "Wykluczający się Styl";
      return {
        ok: false,
        conflictNode: conflict,
        reason: `Wyklucza się z aktywnym: «${conflict.name}» (${grpName}). Cofnij go najpierw, by zmienić styl!`
      };
    }
    if ((Number(availablePoints) || 0) < 1) return { ok: false, reason: "Brak wolnych Punktów Umiejętności." };
    const nbrs = ADJ[nodeId] || [];
    const adjacent = nbrs.some((n) => set.has(n));
    if (!adjacent) return { ok: false, reason: "Węzeł musi sąsiadować z odblokowaną ścieżką." };
    return { ok: true, reason: null };
  }

  function canDeallocateNode(allocatedInput, nodeId) {
    if (nodeId === START_ID) return { ok: false, reason: "Nie można cofnąć centralnego Serca Run." };
    if (!NODES[nodeId]) return { ok: false, reason: "Nieznany węzeł drzewka." };
    const set = toAllocatedSet(allocatedInput);
    if (!set.has(nodeId)) return { ok: false, reason: "Ten węzeł nie jest odblokowany." };
    const next = new Set(set);
    next.delete(nodeId);
    if (!isGraphConnected(next)) {
      return { ok: false, reason: "Cofnięcie tego węzła przerwałoby połączenie reszty drzewka z Sercem Run!" };
    }
    return { ok: true, reason: null };
  }

  function findShortestPath(allocatedInput, targetId) {
    if (!NODES[targetId]) return { ok: false, path: [], cost: 0, reason: "Nieznany węzeł docelowy." };
    const set = toAllocatedSet(allocatedInput);
    if (set.has(targetId)) return { ok: true, path: [], cost: 0, reason: null };
    const targetConflict = getExclusiveConflict(set, targetId);
    if (targetConflict) {
      const grpName = EXCLUSIVE_GROUPS[targetConflict.exclusiveGroup] || "Wykluczający się Styl";
      return {
        ok: false,
        path: [],
        cost: 0,
        conflictNode: targetConflict,
        reason: `Wyklucza się z aktywnym: «${targetConflict.name}» (${grpName}). Cofnij go najpierw, by zmienić styl!`
      };
    }

    const parent = {};
    const visited = new Set(set);
    const queue = [];
    for (const id of set) queue.push(id);

    let head = 0;
    let found = false;
    while (head < queue.length) {
      const u = queue[head++];
      const nbrs = ADJ[u] || [];
      for (let i = 0; i < nbrs.length; i++) {
        const v = nbrs[i];
        if (!visited.has(v)) {
          if (getExclusiveConflict(set, v)) continue; // Nie prowadź ścieżki przez zablokowany styl!
          visited.add(v);
          parent[v] = u;
          if (v === targetId) {
            found = true;
            break;
          }
          queue.push(v);
        }
      }
      if (found) break;
    }

    if (!found) return { ok: false, path: [], cost: 0, reason: "Brak połączenia do wybranego węzła." };

    const path = [];
    let cur = targetId;
    while (cur && !set.has(cur)) {
      path.push(cur);
      cur = parent[cur];
    }
    path.reverse();
    return { ok: true, path, cost: path.length, reason: null };
  }

  function getRespecCost(level = 1, pointsCount = 1) {
    const pts = Math.max(0, Math.round(pointsCount || 0));
    const lvl = Math.max(1, Math.round(level || 1));
    if (pts <= 0 || lvl <= FREE_RESPEC_MAX_LEVEL) return 0;
    const perPoint = 20 + (lvl - FREE_RESPEC_MAX_LEVEL) * 8;
    return Math.round(pts * perPoint);
  }

  function getRemovableInactiveWeaponNodes(allocatedInput, activeWeaponClass) {
    const working = toAllocatedSet(allocatedInput);
    const removable = [];
    let changed = true;
    while (changed) {
      changed = false;
      for (const id of Array.from(working)) {
        if (id === START_ID) continue;
        const node = NODES[id];
        if (!node || !node.weaponClass || node.weaponClass === activeWeaponClass) continue;
        const candidate = new Set(working);
        candidate.delete(id);
        if (isGraphConnected(candidate)) {
          working.delete(id);
          removable.push(id);
          changed = true;
        }
      }
    }
    const blocked = [];
    for (const id of working) {
      const node = NODES[id];
      if (node && node.weaponClass && node.weaponClass !== activeWeaponClass) blocked.push(id);
    }
    return { removable, blocked };
  }

  function _syncHeroVitalsAfterTreeChange(engine) {
    if (!engine || !engine.hero || typeof engine.getHeroStats !== "function") return;
    const st = engine.getHeroStats();
    const prevMaxHp = engine.hero.maxHp || st.maxHp;
    engine.hero.maxHp = st.maxHp;
    if (st.maxHp > prevMaxHp) {
      engine.hero.hp = Math.min(st.maxHp, (engine.hero.hp || st.maxHp) + (st.maxHp - prevMaxHp));
    } else {
      engine.hero.hp = Math.min(st.maxHp, engine.hero.hp || st.maxHp);
    }
    const prevMaxMana = engine.hero.maxMana || st.maxMana;
    engine.hero.maxMana = st.maxMana;
    if (st.maxMana > prevMaxMana) {
      engine.hero.mana = Math.min(st.maxMana, (engine.hero.mana || st.maxMana) + (st.maxMana - prevMaxMana));
    } else {
      engine.hero.mana = Math.min(st.maxMana, engine.hero.mana || st.maxMana);
    }
    if (typeof engine.getHeroBarrierCap === "function") {
      engine.hero.barrier = Math.min(engine.getHeroBarrierCap(st), engine.hero.barrier || 0);
    }
    // v0.9.8: Clear stale combat runtime state for keystones that are no longer allocated
    const allocSet = new Set(engine.allocatedNodes || []);
    if (!allocSet.has("ks_daggers_shadow_clone") && Array.isArray(engine.shadowClones)) {
      engine.shadowClones.length = 0;
    }
    if (!allocSet.has("ks_sword_cyclone")) {
      engine.cycloneActiveTimer = 0;
      if (engine.hero) engine.hero.cycloneTimer = 0;
    }
    if (!allocSet.has("ks_staff_supernova")) {
      engine.supernovaBeam = null;
      if (engine.hero) engine.hero.supernovaChannelTimer = 0;
    }
    if (!allocSet.has("ks_hammer_anvil") && engine.hero) {
      engine.hero.anvilStacks = 0;
    }
    if (!allocSet.has("ks_bow_ricochet") && engine.hero) {
      engine.hero.ricochetWindStacks = 0;
    }
    if (!allocSet.has("ks_bow_arrow_rain") && Array.isArray(engine.arrowRains)) {
      engine.arrowRains.length = 0;
    }
    if (!allocSet.has("ks_bow_ballista_totems")) {
      if (Array.isArray(engine.ballistaTurrets)) engine.ballistaTurrets.length = 0;
      if (engine.hero && Array.isArray(engine.hero.ballistaTurrets)) engine.hero.ballistaTurrets.length = 0;
    }
    if (!allocSet.has("ks_daggers_sanguine_tether")) {
      if (Array.isArray(engine.tetherBlades)) engine.tetherBlades.length = 0;
      if (engine.hero && Array.isArray(engine.hero.tetherBlades)) engine.hero.tetherBlades.length = 0;
    }
    if (!allocSet.has("ks_hammer_orbital_throw")) {
      if (Array.isArray(engine.orbitalHammers)) engine.orbitalHammers.length = 0;
      if (engine.hero && Array.isArray(engine.hero.orbitalHammers)) engine.hero.orbitalHammers.length = 0;
      if (engine.hero) engine.hero.forgeEmberCharges = 0;
    }
    if (!allocSet.has("ks_staff_black_hole")) {
      if (Array.isArray(engine.blackHoles)) engine.blackHoles.length = 0;
      if (engine.hero && Array.isArray(engine.hero.blackHoles)) engine.hero.blackHoles.length = 0;
    }
    if (!allocSet.has("ks_sword_flicker") && engine.hero) {
      engine.hero.flickerComboCount = 0;
      engine.hero.flickerPhaseTimer = 0;
    }
  }

  function allocateNode(engine, nodeId) {
    if (!engine) return { ok: false, reason: "Brak silnika gry." };
    engine.allocatedNodes = normalizeAllocatedNodes(engine.allocatedNodes);
    const chk = canAllocateNode(engine.allocatedNodes, nodeId, engine.skillPoints || 0);
    if (!chk.ok) return chk;

    engine.allocatedNodes.push(nodeId);
    engine.skillPoints = Math.max(0, (engine.skillPoints || 0) - 1);
    _syncHeroVitalsAfterTreeChange(engine);

    const node = NODES[nodeId];
    if (typeof engine.playSound === "function") {
      engine.playSound(node.type === "keystone" ? "keystone_unlock" : "skill_allocate");
    }
    if (typeof engine.save === "function") engine.save();
    if (typeof engine.emit === "function") {
      engine.emit("skill_tree_changed", { action: "allocate", nodeId, node });
      engine.emit("state_changed");
    }
    return { ok: true, nodeId, node, skillPoints: engine.skillPoints };
  }

  function allocatePathTo(engine, targetId) {
    if (!engine) return { ok: false, path: [], reason: "Brak silnika gry." };
    engine.allocatedNodes = normalizeAllocatedNodes(engine.allocatedNodes);
    const res = findShortestPath(engine.allocatedNodes, targetId);
    if (!res.ok) return res;
    if (res.path.length === 0) return { ok: true, path: [], cost: 0, skillPoints: engine.skillPoints || 0 };
    if ((engine.skillPoints || 0) < res.cost) {
      return { ok: false, path: res.path, cost: res.cost, reason: `Potrzeba ${res.cost} pkt umiejętności (masz ${engine.skillPoints || 0}).` };
    }
    let hasKeystone = false;
    for (const id of res.path) {
      engine.allocatedNodes.push(id);
      engine.skillPoints = Math.max(0, (engine.skillPoints || 0) - 1);
      if (NODES[id] && NODES[id].type === "keystone") hasKeystone = true;
    }
    _syncHeroVitalsAfterTreeChange(engine);
    if (typeof engine.playSound === "function") {
      engine.playSound(hasKeystone ? "keystone_unlock" : "skill_allocate");
    }
    if (typeof engine.save === "function") engine.save();
    if (typeof engine.emit === "function") {
      engine.emit("skill_tree_changed", { action: "allocate_path", targetId, path: res.path });
      engine.emit("state_changed");
    }
    return { ok: true, path: res.path, cost: res.cost, skillPoints: engine.skillPoints };
  }

  function deallocateNode(engine, nodeId, opts = {}) {
    if (!engine) return { ok: false, reason: "Brak silnika gry." };
    engine.allocatedNodes = normalizeAllocatedNodes(engine.allocatedNodes);
    const chk = canDeallocateNode(engine.allocatedNodes, nodeId);
    if (!chk.ok) return chk;

    const node = NODES[nodeId];
    const activeWeapon = engine.equipment?.weapon?.weaponClass || engine.starterWeaponClass || "sword";
    const isInactiveWeapon = Boolean(node && node.weaponClass && node.weaponClass !== activeWeapon);
    const cost = (opts.free || isInactiveWeapon) ? 0 : getRespecCost(engine.level || 1, 1);
    if (cost > 0 && (engine.gold || 0) < cost) {
      return { ok: false, cost, reason: `Brak złota na cofnięcie węzła (wymagane ${cost} złota).` };
    }

    if (cost > 0) engine.gold = Math.max(0, (engine.gold || 0) - cost);
    engine.allocatedNodes = engine.allocatedNodes.filter((id) => id !== nodeId);
    engine.skillPoints = (engine.skillPoints || 0) + 1;
    _syncHeroVitalsAfterTreeChange(engine);

    if (typeof engine.playSound === "function") engine.playSound("skill_respec");
    if (typeof engine.save === "function") engine.save();
    if (typeof engine.emit === "function") {
      engine.emit("skill_tree_changed", { action: "deallocate", nodeId, cost });
      engine.emit("state_changed");
    }
    return { ok: true, nodeId, cost, skillPoints: engine.skillPoints };
  }

  function respecAll(engine, opts = {}) {
    if (!engine) return { ok: false, refunded: 0, cost: 0, reason: "Brak silnika gry." };
    engine.allocatedNodes = normalizeAllocatedNodes(engine.allocatedNodes);
    const refunded = Math.max(0, engine.allocatedNodes.length - 1);
    if (refunded === 0) return { ok: true, refunded: 0, cost: 0, skillPoints: engine.skillPoints || 0 };

    const cost = opts.free ? 0 : getRespecCost(engine.level || 1, refunded);
    if (cost > 0 && (engine.gold || 0) < cost) {
      return { ok: false, refunded: 0, cost, reason: `Brak złota na pełny reset drzewka (wymagane ${cost} złota).` };
    }

    if (cost > 0) engine.gold = Math.max(0, (engine.gold || 0) - cost);
    engine.allocatedNodes = [START_ID];
    engine.skillPoints = (engine.skillPoints || 0) + refunded;
    _syncHeroVitalsAfterTreeChange(engine);

    if (typeof engine.playSound === "function") engine.playSound("skill_respec");
    if (typeof engine.save === "function") engine.save();
    if (typeof engine.emit === "function") {
      engine.emit("skill_tree_changed", { action: "respec_all", refunded, cost });
      engine.emit("state_changed");
    }
    return { ok: true, refunded, cost, skillPoints: engine.skillPoints };
  }

  function refundInactiveWeaponNodes(engine, activeWeaponOverride = null, opts = {}) {
    if (!engine) return { ok: false, refundedCount: 0, refundedIds: [], blockedIds: [], cost: 0 };
    engine.allocatedNodes = normalizeAllocatedNodes(engine.allocatedNodes);
    const activeWeapon = activeWeaponOverride || engine.equipment?.weapon?.weaponClass || engine.starterWeaponClass || "sword";
    const { removable, blocked } = getRemovableInactiveWeaponNodes(engine.allocatedNodes, activeWeapon);
    if (removable.length === 0) {
      return { ok: true, refundedCount: 0, refundedIds: [], blockedIds: blocked, cost: 0, skillPoints: engine.skillPoints || 0 };
    }
    const remSet = new Set(removable);
    engine.allocatedNodes = engine.allocatedNodes.filter((id) => !remSet.has(id));
    engine.skillPoints = (engine.skillPoints || 0) + removable.length;
    _syncHeroVitalsAfterTreeChange(engine);

    if (!opts.silent && typeof engine.playSound === "function") engine.playSound("skill_respec");
    if (!opts.silent && engine.hero && typeof engine.addFloatingText === "function") {
      engine.addFloatingText(
        engine.hero.x,
        engine.hero.y - 122,
        `🌳 Zwrócono za darmo +${removable.length} pkt nieaktywnej broni!`,
        "#4ade80",
        18,
        1.6
      );
    }
    if (!opts.skipSave && typeof engine.save === "function") engine.save();
    if (typeof engine.emit === "function") {
      engine.emit("skill_tree_changed", { action: "refund_inactive_weapon", refundedIds: removable, blockedIds: blocked, activeWeapon, cost: 0 });
      if (!opts.skipStateEmit) engine.emit("state_changed");
    }
    return { ok: true, refundedCount: removable.length, refundedIds: removable, blockedIds: blocked, cost: 0, skillPoints: engine.skillPoints };
  }

  function computeTreeBonuses(allocatedInput, activeWeaponClass = "sword") {
    const set = toAllocatedSet(allocatedInput);
    const stats = { ...EMPTY_STATS };
    const keystones = {};
    const activeKeystoneList = [];
    const activeNodes = [];
    const inactiveWeaponNodeIds = [];

    for (const id of set) {
      if (id === START_ID) continue;
      const node = NODES[id];
      if (!node) continue;
      if (node.weaponClass && activeWeaponClass && node.weaponClass !== activeWeaponClass) {
        inactiveWeaponNodeIds.push(id);
        continue;
      }
      activeNodes.push(node);
      if (node.stats) {
        for (const [k, v] of Object.entries(node.stats)) {
          if (Object.prototype.hasOwnProperty.call(stats, k) && Number.isFinite(v)) {
            stats[k] += v;
          }
        }
      }
      if (node.keystoneId) {
        keystones[node.keystoneId] = true;
        activeKeystoneList.push(node);
      }
    }

    return {
      allocatedCount: Math.max(0, set.size - 1),
      activeNodeCount: activeNodes.length,
      inactiveWeaponNodeIds,
      stats,
      keystones,
      activeKeystoneList,
      hasKeystone: (ksId) => Boolean(keystones[ksId])
    };
  }

  function _foldPl(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/[ąà]/g, "a")
      .replace(/ć/g, "c")
      .replace(/ę/g, "e")
      .replace(/ł/g, "l")
      .replace(/ń/g, "n")
      .replace(/ó/g, "o")
      .replace(/ś/g, "s")
      .replace(/[źż]/g, "z");
  }

  function searchNodes(query) {
    const q = _foldPl(query).trim();
    if (!q) return [];
    const tokens = q.split(/\s+/).filter(Boolean);
    const matches = [];
    for (const n of LIST) {
      const secName = (SECTORS[n.sector] && SECTORS[n.sector].name) || "";
      const hay = _foldPl(`${n.name} ${n.desc} ${secName} ${n.type} ${n.weaponClass || ""} ${(n.tags || []).join(" ")}`);
      if (tokens.every((tok) => hay.includes(tok))) matches.push(n.id);
    }
    return matches;
  }

  return {
    CATALOG,
    NODES,
    ADJ,
    LIST,
    SECTORS,
    EXCLUSIVE_GROUPS,
    TREE_VERSION,
    START_ID,
    FREE_RESPEC_MAX_LEVEL,
    EMPTY_STATS,
    createInitialAllocatedNodes,
    toAllocatedSet,
    isGraphConnected,
    getExclusiveConflict,
    normalizeAllocatedNodes,
    migrateAllocatedNodes,
    canAllocateNode,
    canDeallocateNode,
    findShortestPath,
    getRespecCost,
    getRemovableInactiveWeaponNodes,
    allocateNode,
    allocatePathTo,
    deallocateNode,
    respecAll,
    refundInactiveWeaponNodes,
    computeTreeBonuses,
    searchNodes
  };
});
