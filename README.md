# Lumi

ADHD-barát élettervező 2027-re, Windowsra: kártyás vezérlőpult, magyarul, angolul és németül. Fiók nélkül működik, internet pedig csak a telefonos emlékeztetőkhöz és a frissítésekhez kell.

![A mai nap](docs/today.png)

## Telepítés

1. Töltsd le a `Lumi-Setup-….exe` fájlt a **Releases** oldalról, és indítsd el. Az elején kiválaszthatod a nyelvet; ezen indul az app is, és a beállításokban bármikor átváltható.
2. A Windows figyelmeztethet, hogy ismeretlen a kiadó, mert a telepítő nincs aláírva. **További információ**, majd **Futtatás mindenképpen**.

## Mit tud

- **Most csak ez az egy:** egyszerre egy feladat, az első apró lépéssel és egy fogyó időzítővel.
- **Brain dump:** soronként egy gondolat, magyarul, angolul vagy németül. A `fogorvos jövő kedden fél 5-kor`, a `tea 20 perc múlva`, a `2027.01.12 10:00 szerelő` az `edzés minden második hétfő 18:30` és a `megbeszélés holnap 10:00-12:00` a helyére kerül. Amit nem ért biztosan, azt nem találgatja, hanem változtatás nélkül a gondolatokhoz teszi.
- **Semmi nem vész el:** gépelés közben is ment, és a félbehagyott űrlapot újraindítás után is visszahozza.
- **Lemerültem:** rossz napon szinte mindent elrejt.
- **Mai nap:** idővonal, víz, alvás, mozgás, szokások, olvasás, hangulat, számlák.
- **2027:** életkerék és year in pixels. **Mind map:** egymásba nyíló buborékok.
- **Mappák:** vision board, könyvek, habit tracker, rutinok, pénzügyek, egészség, magánélet, vásárlás, és ha kell, content és hit.
- **Windows-értesítések:** tíz perccel előbb, és amikor készülődni kell. Ehhez az app az óra mellett fut tovább.
- **Emlékeztetők a telefonra:** az ingyenes ntfy appon keresztül, kikapcsolt gépnél is, legfeljebb három napra előre. Alapból ki van kapcsolva.
- **Ctrl + Shift + Space:** bárhonnan felugrik egy kis ablak, beírod a gondolatot, Enter, és mész tovább.

  ![Gyors gondolat](docs/capture.png)
- **Témák:** nyolc kész téma, vagy saját színek. A szövegek színe magától igazodik, hogy minden olvasható maradjon.
- **Ismétlődő programok:** `minden hétfő szerda péntek 18:00 edzés` egyetlen program több nappal, és egy-egy alkalom külön is törölhető. A `minden nap 8:00 és 20:00 gyógyszer` naponta kétszer szól.
- **Frissítések:** szól, ha megjelent egy új verzió. Letölteni és telepíteni csak gombnyomásra fog, az adataid megmaradnak.
- **Keresés mindenben:** a teendők lépéseiben és a mind mapek buborékaiban is, ékezet nélkül is.
- **Nagyítás:** Ctrl és + vagy −, illetve Ctrl és egérgörgő.
- **Mappák kinézete:** jobb kattintás egy mappára oldalt. Tíz kész minta, saját két szín, emoji, fotó és név; a forma mappa, kör, négyzet vagy szív.

  ![Témák](docs/themes.png)

| Mappa átalakítása | 2027 |
|---|---|
| ![Mappa](docs/folder.png) | ![2027](docs/year.png) |

## Hol vannak az adataim?

Csak a gépeden (a telefonos emlékeztetők kivételével, ha bekapcsolod őket), a `%APPDATA%\Lumi` mappában. Ha korábban a Pinknight nevű változatot használtad, az első indulás átmásolja az adataidat, és a régi mappát is meghagyja. Naponta készül másolat, az utolsó 14 marad meg. A telefonos emlékeztetők az ntfy.sh szerverén mennek át; elrejthető, hogy miről szólnak. Az app naponta kétszer megnézi a GitHubon, van-e új verzió; ehhez semmit nem küld a plannerből, és a beállításokban kikapcsolható. Más nem kerül fel az internetre, és ebben a tárolóban sincs személyes adat. A **Mentés exportálása** egyetlen zipbe teszi a plannert és a fotókat; betöltés előtt a Lumi rákérdez, és a mostani állapotot is elmenti. A régi `.json` mentések is megnyílnak. Azok a fotók, amelyeket már sem a planner, sem egy mentés nem használ, egy hónap után a Lomtárba kerülnek.

## Fejlesztés

```
npm ci
npm start        # az app indítása
npm test         # dátum- és szövegértelmező tesztek
npm run smoke    # a valódi ablak végigkattintása, ideiglenes adatokkal
npm run features # a második kör: ismétlődések, mentés fotókkal, nagyítás, új telefonos kód
npm run updates  # a harmadik kör: új verzió jelzése, letöltése és telepítése, ál-GitHubbal
npm run screens  # a negyedik kör: szám a napról, új hónap, keresés, ablakméret, hosszú szövegek
npm run everyday # az ötödik kör: ismétlődők szerkesztése, billentyűzet, gépalvás, olvasható színek
npm run dist     # telepítő a dist mappába
```

Egy `v1.0.1` formájú címke feltöltése automatikusan új kiadást készít.

| Hely | Mi van benne |
|---|---|
| `phone.js` | emlékeztetők küldése a telefonra |
| `update.js` | az új verziók figyelése és letöltése |
| `files.js` | a fájlok biztonságos olvasása és írása |
| `zip.js` | a mentésfájl: planner és fotók egy zipben |
| `main.js`, `preload.js` | ablak, fájlok, értesítések |
| `app/` | a felület; `lib.js` a dátumlogika, `lang.js` a szövegek minden nyelven, `theme.js` a témák, `check.js` az adatok ellenőrzése |
| `build/installer.nsh` | a telepítő nyelvválasztója |
| `test/` | tesztek |
| `web/` | a két korábbi webes változat, claude.ai-ra készült oldalak |

MIT licenc. A betűtípusok (Fraunces, Figtree, Sacramento, Barlow Condensed) SIL Open Font licencűek, a szövegük az `app/fonts` mappában van.
