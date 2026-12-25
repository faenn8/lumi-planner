# Lumi

ADHD-barát élettervező 2027-re, Windowsra: sötét, kártyás vezérlőpult, rózsaszínben. Internet és fiók nélkül működik.

![Today](docs/today.png)

## Telepítés

1. Töltsd le a `Lumi-Setup-….exe` fájlt a **Releases** oldalról, és indítsd el.
2. A Windows figyelmeztethet, hogy ismeretlen a kiadó, mert a telepítő nincs aláírva. **További információ**, majd **Futtatás mindenképpen**.

## Mit tud

- **Just this one:** egyszerre egy feladat, az első apró lépéssel és egy fogyó időzítővel.
- **Clear your head:** soronként egy gondolat, magyarul vagy angolul. A `fogorvos kedden 16:00`, a `gym every mon wed fri 7am` és a `buy flowers` a helyére kerül.
- **Low energy:** rossz napon szinte mindent elrejt.
- **Mai nap:** idővonal, víz, alvás, mozgás, szokások, olvasás, hangulat, számlák.
- **My 2027:** életkerék és az év pixelekben. **Maps:** buborékos gondolattérkép.
- **Mappák:** víziótábla, könyvtár, rutinok, pénz, egészség, személyes, vásárlás, és ha kell, tartalom és hit.
- **Windows-értesítések:** tíz perccel előbb, és amikor készülődni kell. Ehhez az app az óra mellett fut tovább.
- **Ctrl + Shift + Space:** bárhonnan felugrik egy kis ablak, beírod a gondolatot, Enter, és mész tovább.

  ![Capture](docs/capture.png)
- Két kinézet: éjszakai és világos rózsaszín.

| Maps | My 2027 |
|---|---|
| ![Maps](docs/maps.png) | ![My 2027](docs/year.png) |

## Hol vannak az adataim?

Csak a gépeden, a `%APPDATA%\Lumi` mappában. Ha korábban a Pinknight nevű változatot használtad, az első indulás átmásolja az adataidat, és a régi mappát is meghagyja. Naponta készül másolat, az utolsó 14 marad meg. Semmi nem kerül fel az internetre, és ebben a tárolóban sincs személyes adat. A mentésfájl a fotókat nem tartalmazza; azok a `photos` mappában vannak.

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
| `main.js`, `preload.js` | ablak, fájlok, értesítések |
| `app/` | a felület; `lib.js` a dátumlogika |
| `test/` | tesztek |
| `web/` | a két korábbi webes változat, claude.ai-ra készült oldalak |

MIT licenc. A betűtípusok (Fraunces, Figtree, Sacramento, Barlow Condensed) SIL Open Font licencűek, a szövegük az `app/fonts` mappában van.
