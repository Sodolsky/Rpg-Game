/* Moduł Menedżera 3 Slotów Zapisu Kampanii (Horda Podziemi — Architektura Modułowa).
 * Odpowiada za: obsługę 3 niezależnych slotów zapisu w localStorage, bezpieczną migrację starego pojedynczego zapisu na Slot 1 oraz podsumowania slotów dla Menu Głównego.
 * Przyjmuje: STORAGE_KEY z window.Game.Config oraz serializowane stany HordeEngine.
 * Eksportuje: window.Game.SaveSlots oraz module.exports w Node/CommonJS.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.Game = root.Game || {};
    root.Game.SaveSlots = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const Config = (root && root.Game && root.Game.Config)
    || (typeof require === "function" ? require("./horde_config.js") : {});

  const LEGACY_STORAGE_KEY = Config.STORAGE_KEY || "hordeArpgSaveV4_v060";
  const SLOT_IDS = Object.freeze(["slot_1", "slot_2", "slot_3"]);
  const ACTIVE_SLOT_KEY = `${LEGACY_STORAGE_KEY}_active_slot`;
  const MIGRATED_FLAG_KEY = `${LEGACY_STORAGE_KEY}_slots_migrated_v1`;

  function _getStorage(storageOverride = null) {
    if (storageOverride) return storageOverride;
    if (typeof localStorage !== "undefined") return localStorage;
    return null;
  }

  function isValidSlotId(slotId) {
    return typeof slotId === "string" && SLOT_IDS.includes(slotId);
  }

  function getStorageKeyForSlot(slotId) {
    if (!isValidSlotId(slotId)) return LEGACY_STORAGE_KEY;
    return `${LEGACY_STORAGE_KEY}_${slotId}`;
  }

  function migrateLegacySaveIfNeeded(storageOverride = null) {
    const ls = _getStorage(storageOverride);
    if (!ls) return false;
    try {
      const legacyRaw = ls.getItem(LEGACY_STORAGE_KEY);
      if (!legacyRaw) return false;
      const slot1Key = getStorageKeyForSlot("slot_1");
      if (!ls.getItem(slot1Key) && !ls.getItem(MIGRATED_FLAG_KEY)) {
        ls.setItem(slot1Key, legacyRaw);
        ls.setItem(MIGRATED_FLAG_KEY, "1");
        if (!ls.getItem(ACTIVE_SLOT_KEY)) {
          ls.setItem(ACTIVE_SLOT_KEY, "slot_1");
        }
        return true;
      }
    } catch (_) {}
    return false;
  }

  function getActiveSlotId(storageOverride = null) {
    const ls = _getStorage(storageOverride);
    if (!ls) return "slot_1";
    try {
      const saved = ls.getItem(ACTIVE_SLOT_KEY);
      if (isValidSlotId(saved)) return saved;
    } catch (_) {}
    return "slot_1";
  }

  function setActiveSlotId(slotId, storageOverride = null) {
    if (!isValidSlotId(slotId)) return false;
    const ls = _getStorage(storageOverride);
    if (!ls) return false;
    try {
      ls.setItem(ACTIVE_SLOT_KEY, slotId);
      return true;
    } catch (_) {
      return false;
    }
  }

  function loadSlotRaw(slotId, storageOverride = null) {
    const ls = _getStorage(storageOverride);
    if (!ls) return null;
    try {
      migrateLegacySaveIfNeeded(ls);
      return ls.getItem(getStorageKeyForSlot(slotId));
    } catch (_) {
      return null;
    }
  }

  function saveSlotRaw(slotId, serializedJson, storageOverride = null) {
    const ls = _getStorage(storageOverride);
    if (!ls || typeof serializedJson !== "string") return false;
    try {
      ls.setItem(getStorageKeyForSlot(slotId), serializedJson);
      if (isValidSlotId(slotId)) {
        ls.setItem(ACTIVE_SLOT_KEY, slotId);
        ls.setItem(MIGRATED_FLAG_KEY, "1");
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  function deleteSlot(slotId, storageOverride = null) {
    const ls = _getStorage(storageOverride);
    if (!ls || !isValidSlotId(slotId)) return false;
    try {
      ls.removeItem(getStorageKeyForSlot(slotId));
      ls.setItem(MIGRATED_FLAG_KEY, "1");
      return true;
    } catch (_) {
      return false;
    }
  }

  function _formatSlotUpdated(ts) {
    if (!Number.isFinite(ts) || ts <= 0) return "Zapis lokalny";
    try {
      const d = new Date(ts);
      const pad = (n) => String(n).padStart(2, "0");
      return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    } catch (_) {
      return "Zapis lokalny";
    }
  }

  function summarizeSlotPayload(slotId, raw) {
    const slotIndex = Math.max(0, SLOT_IDS.indexOf(slotId));
    const defaultName = `Kampania #${slotIndex + 1}`;
    if (!raw) {
      return {
        slotId,
        slotIndex,
        occupied: false,
        campaignName: defaultName,
        level: 1,
        weaponClass: null,
        highestTier: 1,
        difficulty: "normal",
        gold: 0,
        totalKills: 0,
        storyChapter: 1,
        storyObjective: "Nowy pościg za Piotrkiem Sodolskim",
        hasChosenStarter: false,
        updatedAt: 0,
        updatedLabel: "Pusty slot"
      };
    }
    try {
      const d = JSON.parse(raw);
      const story = (d && d.storyProgress && typeof d.storyProgress === "object") ? d.storyProgress : {};
      const weaponClass = d.starterWeaponClass || (d.equipment && d.equipment.weapon && d.equipment.weapon.weaponClass) || "sword";
      const updatedAt = Number.isFinite(d.savedAt) ? d.savedAt : 0;
      return {
        slotId,
        slotIndex,
        occupied: true,
        campaignName: (typeof d.campaignName === "string" && d.campaignName.trim()) ? d.campaignName.trim() : defaultName,
        level: Number.isFinite(d.level) ? d.level : 1,
        weaponClass,
        highestTier: Number.isFinite(d.highestTier) ? d.highestTier : 1,
        difficulty: d.difficulty || "normal",
        gold: Number.isFinite(d.gold) ? Math.round(d.gold) : 0,
        totalKills: Number.isFinite(d.totalKills) ? Math.round(d.totalKills) : 0,
        storyChapter: Number.isFinite(story.chapter) ? story.chapter : 1,
        storyObjective: typeof story.objectiveText === "string" && story.objectiveText
          ? story.objectiveText
          : (d.clearedTiers && d.clearedTiers[1] ? "Dalszy trop Piotrka Sodolskiego" : "Trop do Krainy Szkieletów (Tron Kości)"),
        hasChosenStarter: Boolean(d.hasChosenStarter),
        updatedAt,
        updatedLabel: _formatSlotUpdated(updatedAt)
      };
    } catch (_) {
      return {
        slotId,
        slotIndex,
        occupied: false,
        campaignName: defaultName,
        level: 1,
        weaponClass: null,
        highestTier: 1,
        difficulty: "normal",
        gold: 0,
        totalKills: 0,
        storyChapter: 1,
        storyObjective: "Uszkodzony zapis — możesz zacząć od nowa",
        hasChosenStarter: false,
        updatedAt: 0,
        updatedLabel: "Błąd odczytu"
      };
    }
  }

  function listSlots(storageOverride = null) {
    const ls = _getStorage(storageOverride);
    if (ls) migrateLegacySaveIfNeeded(ls);
    return SLOT_IDS.map((slotId) => {
      const raw = ls ? (() => { try { return ls.getItem(getStorageKeyForSlot(slotId)); } catch (_) { return null; } })() : null;
      return summarizeSlotPayload(slotId, raw);
    });
  }

  function hasAnyOccupiedSlot(storageOverride = null) {
    return listSlots(storageOverride).some((s) => s.occupied);
  }

  return {
    LEGACY_STORAGE_KEY,
    SLOT_IDS,
    ACTIVE_SLOT_KEY,
    isValidSlotId,
    getStorageKeyForSlot,
    migrateLegacySaveIfNeeded,
    getActiveSlotId,
    setActiveSlotId,
    loadSlotRaw,
    saveSlotRaw,
    deleteSlot,
    summarizeSlotPayload,
    listSlots,
    hasAnyOccupiedSlot
  };
});
