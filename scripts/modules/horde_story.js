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
      portrait: "img/portraits/portrait_hero.png"
    },
    zdzislaw: {
      id: "zdzislaw",
      name: "Zdzisław z Nadarzyna",
      title: "Kupiec z Kryjówki",
      color: "#facc15",
      portrait: "img/portraits/portrait_zdzislaw.png"
    },
    ignis: {
      id: "ignis",
      name: "Kowal Ignis",
      title: "Mistrz Kuźni Dusz",
      color: "#f97316",
      portrait: "img/portraits/portrait_ignis.png"
    },
    narrator: {
      id: "narrator",
      name: "Kronika Pościgu",
      title: "Narrator",
      color: "#c084fc",
      portrait: "img/portraits/portrait_piotrek_echo.png"
    },
    piotrek_echo: {
      id: "piotrek_echo",
      name: "Echo Piotrka Sodolskiego",
      title: "Zbieg z Podziemi",
      color: "#fb923c",
      portrait: "img/portraits/portrait_piotrek_echo.png"
    },
    skeleton_king: {
      id: "skeleton_king",
      name: "Król Szkieletów",
      title: "Władca Tronu Kości",
      color: "#38bdf8",
      portrait: "img/portraits/portrait_skeleton_king.png"
    },
    boruta: {
      id: "boruta",
      name: "Książę Boruta",
      title: "Wielka Ropucha Moczaru",
      color: "#84cc16",
      portrait: "img/portraits/portrait_boruta.png"
    },
    marzanna: {
      id: "marzanna",
      name: "Marzanna",
      title: "Zamarznięta Pani Północy",
      color: "#38bdf8",
      portrait: "img/portraits/portrait_marzanna.png"
    },
    kronos: {
      id: "kronos",
      name: "Arcyzegarmistrz Kronos",
      title: "Prezes Złotej Kancelarii Czasu",
      color: "#fbbf24",
      portrait: "img/portraits/portrait_kronos.png"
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
    },

    // =========================================================================
    // AKT II: „SPADEK PO LICHWALE” (Mapy 6–8: Boruta → Marzanna → Kronos)
    // =========================================================================
    act2_intro_after_ufo: {
      id: "act2_intro_after_ufo",
      chapter: 6,
      title: "Akt II: Spadek po Lichwale",
      nextObjective: "Otwórz Portal na Mapę 6: Topielisko Zarazy [M] i rozpraw się z Księciem Borutą",
      lines: [
        {
          speaker: "zdzislaw",
          text: "Panie Łowco! Spodek Jarka Lichwały runął prosto w południowe bagna! Ale jak dym opadł, Astrolabium wypluło trzy nowe pieczęcie — ktoś przejął jego długi i paliwo kosmiczne!"
        },
        {
          speaker: "ignis",
          text: "To nie byle kto. Książę Boruta już pędzi w bagnach swój bursztynowy zacier na paliwie z UFO. Jak go nie powstrzymasz, cała dolina zamieni się w świecącą breję."
        },
        {
          speaker: "hero",
          text: "Więc Akt II dopiero się zaczyna. Topielisko Zarazy jest pierwsze na liście — ruszam na mosty!"
        }
      ]
    },
    act2_mire_boss: {
      id: "act2_mire_boss",
      chapter: 6,
      title: "Książę Boruta — Wielka Ropucha Moczaru",
      lines: [
        {
          speaker: "boruta",
          text: "Kum-kum, śmiertelniku! Spodek Lichwały spadł na moje błoto, więc jego reaktor należy teraz do mnie! Chodź bliżej, sprawdzimy jak smakuje bursztynowy zacier!"
        },
        {
          speaker: "hero",
          text: "Paskudna ropucha z halabardą... Odbiję Twój jęzor tarczą i rozbiję każdy bąbel miazmy!"
        }
      ]
    },
    act2_after_boruta: {
      id: "act2_after_boruta",
      chapter: 7,
      title: "Chłód z Północy — Bastion Wiecznego Szronu",
      nextObjective: "Otwórz Portal na Mapę 7: Bastion Wiecznego Szronu [M] i pokonaj Marzannę",
      lines: [
        {
          speaker: "ignis",
          text: "Dobra robota z Borutą! Ale przy jego tronie znalazłeś zamarznięty weksel z pieczęcią Północy. W Bastionie Wiecznego Szronu przebudziła się Marzanna."
        },
        {
          speaker: "zdzislaw",
          text: "Mówię Ci, tam jest taki mróz, że nawet wódka zamarza w locie! Pamiętaj — rozpalaj koksowniki i uważaj na kryształowe pryzmaty, bo odbijają każdą włócznię i strzałę!"
        },
        {
          speaker: "hero",
          text: "Ogień z koksowników kontra jej Absolutne Zero. Czas stopić lód Północy."
        }
      ]
    },
    act2_frost_boss: {
      id: "act2_frost_boss",
      chapter: 7,
      title: "Marzanna — Zamarznięta Pani Północy",
      lines: [
        {
          speaker: "marzanna",
          text: "Ludzie topili mnie przez wieki, a teraz ja zamrożę cały ten świat na wieczność. Zgaście koksowniki — niech nadejdzie Absolutne Zero!"
        },
        {
          speaker: "hero",
          text: "Nie pozwolę, żeby Twoje pryzmaty zgasiły ten ogień. Szykuj się na Kruszenie Mrozu!"
        }
      ]
    },
    act2_after_marzanna: {
      id: "act2_after_marzanna",
      chapter: 8,
      title: "Klucz do Złotej Kancelarii Czasu",
      nextObjective: "Otwórz Portal na Mapę 8: Złota Kancelaria Czasu [M] i stań przed Kronosem",
      lines: [
        {
          speaker: "piotrek_echo",
          text: "„Ha! Myślałeś, że to ja pociągam za sznurki? Ja tylko nie zapłaciłem raty u Prezesa Czasu! Teraz Złota Kancelaria stoi przed Tobą otworem — powodzenia z Audytorami!”"
        },
        {
          speaker: "ignis",
          text: "Arcyzegarmistrz Kronos włada samą tarczą czasu ponad chmurami. Jego wielka wskazówka przyspiesza wrogów i tnie przestrzeń — wykorzystuj Klepsydry, aby odwrócić jego wyrok!"
        },
        {
          speaker: "hero",
          text: "Koniec ucieczki. Idę rozliczyć samą Kancelarię Czasu — raz na zawsze!"
        }
      ]
    },
    act2_chancery_entry: {
      id: "act2_chancery_entry",
      chapter: 8,
      title: "Złota Kancelaria Czasu",
      nextObjective: "Przebij się przez Złote Zębatki i pokonaj Arcyzegarmistrza Kronosa",
      lines: [
        {
          speaker: "kronos",
          text: "Witamy w Złotej Kancelarii Czasu, Panie Łowco. Pański bilans godzin właśnie dobiegł końca — prosimy nie dotykać Klepsydr i poczekać na egzekucję."
        },
        {
          speaker: "hero",
          text: "Złoty marmur, gigantyczne koła zębate i wskazówka na środku tarczy... Zaraz poprzestawiam Ci ten zegarek!"
        }
      ]
    },
    act2_chancery_boss: {
      id: "act2_chancery_boss",
      chapter: 8,
      title: "Arcyzegarmistrz Kronos — Prezes Czasu",
      lines: [
        {
          speaker: "kronos",
          text: "Nikt nie wychodzi z mojej Kancelarii bez spłaty odsetek! Złote Zębatki cofną moje rany, a gdy wybije północ — CZAS STANIE W MIEJSCU!"
        },
        {
          speaker: "hero",
          text: "Zniszczę Twoje Zębatki i przejdę między Twoimi ostrzami. Czas na ostateczny audyt, Kronosie!"
        }
      ]
    },
    act2_epilogue_after_kronos: {
      id: "act2_epilogue_after_kronos",
      chapter: 8,
      title: "Epilog Aktu II: Mistrz Czasu i Podziemi",
      nextObjective: "Gratulacje! Podbiłeś Akt I i Akt II — doskonal build, poluj na Unikaty i testuj 4. Style Broni!",
      lines: [
        {
          speaker: "zdzislaw",
          text: "NIEMOŻLIWE!! Zegar stanął, a Ty wróciłeś z trofeum samego Kronosa! Nawet Tadek z Firmy i Misiek z Nadarzyna klaskali w Kryjówce!"
        },
        {
          speaker: "ignis",
          text: "Wszystkie 8 trofeów wisi na filarach Sanktuarium. Wykułeś legendę, która przetrwa wieki — od Tronu Kości aż po Złotą Kancelarię Czasu."
        },
        {
          speaker: "hero",
          text: "Spadek po Lichwale rozliczony co do ostatniej zębatki. Ale w głębi Atlasu wciąż czekają przeklęte mapy i nowe Style Broni — polowanie nigdy się nie kończy!"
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
