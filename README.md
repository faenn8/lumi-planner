# Lumi

ADHD-barát élettervező 2027-re, Windowsra: kártyás vezérlőpult, magyarul, angolul és németül. Fiók nélkül működik, internet pedig csak a telefonos emlékeztetőkhöz kell.

![A mai nap](docs/today.png)

## Telepítés

1. Töltsd le a `Lumi-Setup-….exe` fájlt a **Releases** oldalról, és indítsd el. Az elején kiválaszthatod a nyelvet; ezen indul az app is, és a beállításokban bármikor átváltható.
2. A Windows figyelmeztethet, hogy ismeretlen a kiadó, mert a telepítő nincs aláírva. **További információ**, majd **Futtatás mindenképpen**.

## Mit tud

- **Csak ez az egy:** egyszerre egy feladat, az első apró lépéssel és egy fogyó időzítővel.
- **Ürítsd ki a fejed:** soronként egy gondolat, magyarul, angolul vagy németül. A `fogorvos kedden 16:00`, a `tea 20 perc múlva` és a `virágot venni` a helyére kerül.
- **Kevés energia:** rossz napon szinte mindent elrejt.
- **Mai nap:** idővonal, víz, alvás, mozgás, szokások, olvasás, hangulat, számlák.
- **2027-em:** életkerék és az év képkockákban. **Gondolattérképek:** egymásba nyíló buborékok.
- **Mappák:** víziótábla, könyvtár, rutinok, pénz, egészség, személyes, vásárlás, és ha kell, tartalom és hit.
- **Windows-értesítések:** tíz perccel előbb, és amikor készülődni kell. Ehhez az app az óra mellett fut tovább.
- **Emlékeztetők a telefonra:** az ingyenes ntfy appon keresztül, kikapcsolt gépnél is, legfeljebb három napra előre. Alapból ki van kapcsolva.
- **Ctrl + Shift + Space:** bárhonnan felugrik egy kis ablak, beírod a gondolatot, Enter, és mész tovább.

  ![Gyors gondolat](docs/capture.png)
- **Témák:** nyolc kész téma, vagy saját színek. A szövegek színe magától igazodik, hogy minden olvasható maradjon.
- **Mappák kinézete:** jobb kattintás egy mappára oldalt. Tíz kész minta, saját két szín, emoji, fotó és név; a forma mappa, kör, négyzet vagy szív.

  ![Témák](docs/themes.png)

| Mappa átalakítása | 2027-em |
|---|---|
| ![Mappa](docs/folder.png) | ![2027-em](docs/year.png) |

## Hol vannak az adataim?

Csak a gépeden (a telefonos emlékeztetők kivételével, ha bekapcsolod őket), a `%APPDATA%\Lumi` mappában. Ha korábban a Pinknight nevű változatot használtad, az első indulás átmásolja az adataidat, és a régi mappát is meghagyja. Naponta készül másolat, az utolsó 14 marad meg. A telefonos emlékeztetők az ntfy.sh szerverén mennek át; elrejthető, hogy miről szólnak. Más nem kerül fel az internetre, és ebben a tárolóban sincs személyes adat. A mentésfájl a fotókat nem tartalmazza; azok a `photos` mappában vannak.

## Fejlesztés

```
npm ci
npm start        # az app indítása
npm test         # dátum- és szövegértelmező tesztek
npm run smoke    # a valódi ablak végigkattintása, ideiglenes adatokkal
npm run dist     # telepítő a dist mappába
```

Egy `v1.0.1` formájú címke feltöltése automatikusan új kiadást készít.

| Hely | Mi van benne |
|---|---|
| `phone.js` | emlékeztetők küldése a telefonra |
| `main.js`, `preload.js` | ablak, fájlok, értesítések |
| `app/` | a felület; `lib.js` a dátumlogika, `lang.js` a szövegek minden nyelven, `theme.js` a témák |
| `build/installer.nsh` | a telepítő nyelvválasztója |
| `test/` | tesztek |
| `web/` | a két korábbi webes változat, claude.ai-ra készült oldalak |

MIT licenc. A betűtípusok (Fraunces, Figtree, Sacramento, Barlow Condensed) SIL Open Font licencűek, a szövegük az `app/fonts` mappában van.
