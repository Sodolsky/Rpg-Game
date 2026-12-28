/* Moduł Systemu Fabuły, Cutscenek, Dialogów Górnych i Samouczka Urządzenia Map (Horda Podziemi).
 * Odpowiada za: deklaratywne definicje cutscenek (wideo MP4/WebM + fallback storyboard), dialogów wstrzymujących grę na górze ekranu oraz kroków samouczka Astrolabium.
 * Przyjmuje: obiekt storyProgress zapisywany w slocie kampanii HordeEngine.
 * Eksportuje: window.Game.Story oraz module.exports w Node/CommonJS.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.Game = root.Game || {};
    root.Game.Story = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const SPEAKERS = {
    hero: {
      id: "hero",
      name: "Łowca w Kapturze",
      title: "Ścigający Piotrka",
      color: "#4ade80",
      portrait: "img/icons/v2/helmets/helmet_1.png"
    },
    zdzislaw: {
      id: "zdzislaw",
      name: "Zdzisław z Nadarzyna",
      title: "Kupiec z Kryjówki",
      color: "#facc15",
      portrait: "img/icons/v2/rings/ring_1.png"
    },
    narrator: {
      id: "narrator",
      name: "Kronika Pościgu",
      title: "Narrator",
      color: "#c084fc",
      portrait: "img/icons/v2/amulets/amulet_1.png"
    },
    piotrek_echo: {
      id: "piotrek_echo",
      name: "Echo Piotrka Sodolskiego",
      title: "Zbieg z Podziemi",
      color: "#fb923c",
      portrait: "img/icons/v2/focuses/focus_1.png"
    },
    skeleton_king: {
      id: "skeleton_king",
      name: "Król Szkieletów",
      title: "Władca Tronu Kości",
      color: "#38bdf8",
      portrait: "img/icons/v2/swords/sword_1.png"
    }
  };

  // =========================================================================
  // REJESTR CUTSCENEK — wstaw własne wideo AI w `videoSrc` (np. "img/cutscenes/intro_piotrek.mp4")!
  // Jeśli `videoSrc` jest null lub plik jeszcze nie istnieje, silnik płynnie pokaże animowane slajdy.
  // =========================================================================
  const CUTSCENES = {
    intro_piotrek_chase: {
      id: "intro_piotrek_chase",
      chapter: 1,
      title: "Prolog: Pościg za Piotrkiem Sodolskim",
      subtitle: "Akt I • Ślad prowadzi w głąb podziemi",
      videoSrc: "img/cutscenes/intro_piotrek.mp4",
      skippable: true,
      slides: [
        {
          image: "img/backgrounds/v2/arena_1_throne.png",
          speaker: "narrator",
          heading: "I. Nieuchwytny Zbieg",
          text: "Przez trzy dni i trzy noce goniłeś Piotrka Sodolskiego przez mroczne trakty i zapomniane ruiny. Mimo wszelkich starań nie zdołałeś go dopaść — za każdym razem znikał w kłębach dziwnego dymu, zostawiając za sobą jedynie kpiący śmiech."
        },
        {
          image: "img/backgrounds/v2/hideout_main.png",
          speaker: "narrator",
          heading: "II. Tajemnicza Kryjówka",
          text: "Ostatni ślad zaprowadził Cię prosto do jego ukrytej Kryjówki. Piotrka już tu nie było, ale wokół płonęły przedziwne urządzenia, z których korzystał: mosiężne Astrolabium otwierające portale, potężna Kuźnia, skrytki pełne relikwii i podejrzany kupiec z Nadarzyna."
        },
        {
          image: "img/backgrounds/v2/arena_1_throne.png",
          speaker: "narrator",
          heading: "III. Trop do Krainy Szkieletów",
          text: "Na środku posadzki wciąż żarzył się krąg niedawno zamkniętego portalu, a tarcza Astrolabium wskazywała jeden kierunek — Krainę Szkieletów zwaną Tronem Kości. Zgarnij broń ze stojaka i ruszaj za nim w pościg!"
        }
      ],
      nextObjective: "Wybierz broń startową i zbadaj Kryjówkę Piotrka"
    }
  };

  // =========================================================================
  // REJESTR DIALOGÓW GÓRNYCH (FREEZUJĄ GRĘ NA CZAS ROZMOWY!)
  // Dodawaj tutaj kolejne sceny fabularne dla następnych map i rozdziałów.
  // =========================================================================
  const DIALOGS = {
    hideout_arrival: {
      id: "hideout_arrival",
      chapter: 1,
      title: "Kryjówka Piotrka Sodolskiego",
      nextObjective: "Podejdź do Urządzenia do Map [M] i otwórz Portal do Tronu Kości",
      lines: [
        {
          speaker: "hero",
          text: "Spóźniłem się o włos... To musi być kryjówka Piotrka Sodolskiego. Pełno tu dziwnych maszyn, run i broni — czym on się tutaj zajmował?"
        },
        {
          speaker: "zdzislaw",
          text: "O, nowy klient! Jak szukasz Piotrka, to przed minutą wyleciał przez to wielkie mosiężne ustrojstwo na środku. Krzyczał coś o kościotrupach i nawet za wózek z towarem nie zapłacił!"
        },
        {
          speaker: "hero",
          text: "Mosiężne urządzenie na środku sali... To ono otwiera portale do innych krain. Czas uruchomić Urządzenie do Map [M] i ruszyć za nim do Krainy Szkieletów!"
        }
      ]
    },
    throne_of_bones_entry: {
      id: "throne_of_bones_entry",
      chapter: 1,
      title: "Kraina Szkieletów — Tron Kości",
      nextObjective: "Przebij się przez hordę szkieletów i pokonaj Króla Szkieletów",
      lines: [
        {
          speaker: "hero",
          text: "Wszędzie kości i zimny pył... Ślady butów Piotrka prowadzą w głąb tej krypty. Najwyraźniej rozwścieczył tutejszą hordę uciekając przede mną."
        },
        {
          speaker: "piotrek_echo",
          text: "„Zostawiam Ci mały komitet powitalny! Jeśli przeżyjesz Króla Szkieletów, może spotkamy się głębiej w podziemiach!”"
        },
        {
          speaker: "hero",
          text: "Znowu te sztuczki... Czas wyciąć sobie drogę przez armię nieumarłych!"
        }
      ]
    },
    throne_of_bones_boss: {
      id: "throne_of_bones_boss",
      chapter: 1,
      title: "Władca Krainy Szkieletów",
      lines: [
        {
          speaker: "skeleton_king",
          text: "Kolejny śmiertelnik depcze moje kości?! Ten pierwszy uciekł jak szczur przez szczelinę — Ty zapłacisz za Was obu!"
        },
        {
          speaker: "hero",
          text: "Więc Piotrek naprawdę tędy uciekł! Odsuń się, kupo gnatów, albo zaraz sprawdzimy Twoją koronę!"
        }
      ]
    },
    throne_of_bones_cleared: {
      id: "throne_of_bones_cleared",
      chapter: 2,
      title: "Ślad prowadzi głębiej",
      nextObjective: "Użyj Urządzenia do Map [M], aby podążać tropem Piotrka na Mapę 2 (Płonąca Otchłań)",
      lines: [
        {
          speaker: "zdzislaw",
          text: "Wróciłeś w jednym kawałku! Słyszałem, że rozbiłeś Króla Szkieletów w pył. Astrolabium w Kryjówce właśnie odblokowało kolejne współrzędne Piotrka!"
        },
        {
          speaker: "hero",
          text: "Ślad prowadzi w stronę ognia i popiołu... Przygotuję sprzęt, wzmocnię zaklęcia i otworzę kolejny portal. Tym razem mi nie ucieknie."
        }
      ]
    }
  };

  // =========================================================================
  // SAMOUCZEK URZĄDZENIA DO MAP (ASTROLABIUM [M])
  // =========================================================================
  const MAP_DEVICE_TUTORIAL_STEPS = Object.freeze([
    {
      id: "diff_and_tier",
      stepNum: 1,
      title: "1. Wybierz Krainę, Poziom Mapy i Trudność",
      highlightSelector: ".atlas-circles-wrap",
      body: "Na górze wybierasz Poziom Trudności (Normalny / Trudny / Koszmar) oraz numer Mapy z Atlasu (np. Mapa 1: Tron Kości). Każda ukończona mapa odblokowuje kolejną krainę i wyższy poziom potworów (mLvl), a co 5 poziomów zdobywasz stałą Pieczęć Atlasu!"
    },
    {
      id: "rarity_and_paid",
      stepNum: 2,
      title: "2. Rzadkość Mapy i Opłacone Modyfikatory",
      highlightSelector: ".map-rarity-strip",
      body: "Zwykła mapa jest darmowa (0 modów). Magiczna, Rzadka i Przeklęta kosztują Złoto, ale dodają potężne premie do Łupu, Złota i Klejnotów! Zapłacone konfiguracje są zapamiętywane — jeśli przełączysz się na Zwykłą, wrócisz do opłaconej rzadkości za 0 Złota (etykieta „✓ Opłacone”)."
    },
    {
      id: "lock_and_reroll",
      stepNum: 3,
      title: "3. Blokowanie Moda 🔒 i Przerzucanie",
      highlightSelector: ".v5-mods-list",
      body: "Każdy wylosowany modyfikator pokazuje czerwone Ryzyko i zieloną Nagrodę. Jeśli wylosujesz wymarzony mod (np. Złoty Skarbiec), kliknij 🔓 Zablokuj — zostanie z Tobą podczas klikania „Przerzuć Mody”!"
    },
    {
      id: "open_portal",
      stepNum: 4,
      title: "4. Otwórz Portal w Kryjówce i Wejdź!",
      highlightSelector: ".map-btns",
      body: "Sprawdź wskaźnik Gotowości Twojego Buildu, a potem kliknij „Otwórz Portal w Kryjówce!”. Zamknie się okno i na środku Kryjówki rozbłyśnie wirujący Portal — wejdź w niego postacią (WASD lub kliknięciem), aby rozpocząć wyprawę! Masz 3 Portale (życia) na mapę."
    }
  ]);

  function createDefaultStoryProgress() {
    return {
      chapter: 1,
      introWatched: false,
      mapTutorialDone: false,
      seenCutscenes: {},
      seenDialogs: {},
      objectiveText: "Zbadaj Kryjówkę i otwórz Portal do Tronu Kości [M]"
    };
  }

  function normalizeStoryProgress(raw) {
    const def = createDefaultStoryProgress();
    if (!raw || typeof raw !== "object") return def;
    return {
      chapter: Number.isFinite(raw.chapter) ? Math.max(1, Math.round(raw.chapter)) : def.chapter,
      introWatched: Boolean(raw.introWatched),
      mapTutorialDone: Boolean(raw.mapTutorialDone),
      seenCutscenes: (raw.seenCutscenes && typeof raw.seenCutscenes === "object") ? { ...raw.seenCutscenes } : {},
      seenDialogs: (raw.seenDialogs && typeof raw.seenDialogs === "object") ? { ...raw.seenDialogs } : {},
      objectiveText: (typeof raw.objectiveText === "string" && raw.objectiveText.trim())
        ? raw.objectiveText.trim()
        : def.objectiveText
    };
  }

  function getSpeaker(speakerId) {
    return SPEAKERS[speakerId] || SPEAKERS.narrator;
  }

  function getCutscene(cutsceneId) {
    return (cutsceneId && CUTSCENES[cutsceneId]) || null;
  }

  function getDialog(dialogId) {
    return (dialogId && DIALOGS[dialogId]) || null;
  }

  function registerCutscene(cutsceneId, def) {
    if (!cutsceneId || !def || typeof def !== "object") return false;
    CUTSCENES[cutsceneId] = { id: cutsceneId, skippable: true, ...def };
    return true;
  }

  function registerDialog(dialogId, def) {
    if (!dialogId || !def || typeof def !== "object" || !Array.isArray(def.lines)) return false;
    DIALOGS[dialogId] = { id: dialogId, ...def };
    return true;
  }

  return {
    SPEAKERS,
    CUTSCENES,
    DIALOGS,
    MAP_DEVICE_TUTORIAL_STEPS,
    createDefaultStoryProgress,
    normalizeStoryProgress,
    getSpeaker,
    getCutscene,
    getDialog,
    registerCutscene,
    registerDialog
  };
});
