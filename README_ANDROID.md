# Jony Castaway – Android Live Wallpaper

Kotlin `WallpaperService` + WebView koji učitava `src/` iz assets (`wallpaper.html`).

- Vrijeme: Open-Meteo (kiša, snijeg, grmljavina, magla, vjetar -> lišće)
- Sunce/dan/noć/zvijezde iz GPS koordinata i sata
- Blagdani (HR + svijet), SOS ispod 15% baterije, dodir = Johnnyjeva šala
- Debug parametri u običnom pregledniku: `wallpaper.html?now=2026-12-24T22:00:00Z&weather=snow&wind=30&battery=9`

APK se gradi preko GitHub Actions (`.github/workflows/android.yml`).
Originalne datoteke igre (`src/data/`) su vlasništvo Sierra/Dynamix – drži repozitorij PRIVATNIM.

## Interakcije (dodir)
- **Johnny:** skok, piruete, raketa u svemir, nesvjestica, naduvavanje, ples. 5 dodira zaredom = "razbijen ekran".
- **Palma:** lomi se i pada u more, njiše se i ispušta kokose, ili se pretvori u helikopter (naraste natrag).
- **Sunce:** topi se, stavlja sunčane naočale ili se ljuti. **Mjesec (noću):** postaje sir, spava ili crveni.
- **More:** riba/dupin skoči, boca s porukom (dodirni je), peraja morskog psa. **Pijesak:** rak ili škrinja s blagom.
- **Nebo:** jato galebova, NLO s tračnim snopom, balon, avion; noću zvijezde padalice. **Splav:** reagira.
- **10 dodira brzo:** zabava (reflektori + konfeti). **Dugi dodir:** tsunami.
- **Ambijent:** galebovi, krijesnice u sumrak, duga uz sunce i kišu, kit s fontanom, hrkanje (z z Z) noću, zvijezde padalice.

Ručno testiranje u pregledniku: `wallpaper.html?now=...` pa u konzoli `JC.dbg.act('tree:break')`, `'sun:melt'`, `'johnny:rocket'`, `'party'`, `'tsunami'`...
