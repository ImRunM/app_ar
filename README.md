# Mostrari de materials

Web de realitat augmentada per a 3r d'ESO (Tecnologia). S'enfoca una targeta impresa i a sobre hi surt una paret d'aquell material, amb una ona sonora que hi arriba: quina part rebota, quina s'absorbeix i quina travessa.

Funciona a Safari (iPhone) i a Chrome (Android) sense instal·lar res. És una web estàtica: no hi ha cap pas de compilació.

**Fase 1:** una targeta (formigó).

## Fitxers

| Fitxer | Què hi ha |
|---|---|
| `index.html`, `style.css` | Pàgina i estils |
| `app.js` | Uneix-ho tot: fitxa, mode RA i mode 3D |
| `materials.js` | Dades de cada material i fonts |
| `acustica.js` | Càlculs (llei de massa i repartiment de l'energia) |
| `seguiment.js` | Càmera i reconeixement de targetes (MindAR) |
| `mostra3d.js` | Paret, altaveu, sonòmetre i ones |
| `textures.js` | Dibuix de les targetes i de les parets |
| `targetes.html` | Imprimir i generar targetes |
| `targetes/` | `targetes.mind` (el que reconeix l'app), una imatge per material i `targetes.pdf` |

## Publicar a GitHub Pages

Puja-ho tot a l'arrel del repositori, inclosa la carpeta `targetes/`, i activa **Settings → Pages → Deploy from a branch → main / (root)**.

Per provar-ho a l'ordinador: `python3 -m http.server 8080` i obre `http://localhost:8080`.

## Imprimir les targetes

1. Imprimeix `targetes/targetes.pdf` al **100 %** (sense «ajustar a la pàgina»). La imatge ha de fer 15 x 10,5 cm.
2. Paper **mat**. El paper brillant o plastificat fa reflexos i no es reconeix bé.
3. Enganxa-la sobre cartolina perquè quedi ben plana, i deixa el marge blanc.

En color o en blanc i negre, perquè el reconeixement treballa en grisos.

## Afegir un material

1. Afegeix-lo al **final** de `materials.js`.
2. Afegeix el seu dibuix a `PATRONS`, a `textures.js`. Ha de tenir molts detalls, molt contrast i cap repetició regular.
3. Obre `targetes.html` a l'ordinador, desplega «He canviat materials.js» i toca «Generar i descarregar».
4. Copia els fitxers descarregats a `targetes/` i torna a imprimir.

## Opcions a l'adreça

- `?debug`: consola dins de la pàgina, per veure errors a l'iPhone sense un Mac.
- `?hd`: càmera a més resolució. Es veu més nítid, però va més lent.

## Model acústic

- **Aïllament (RA):** llei de massa del DB-HR del CTE, annex A. Si m ≤ 150 kg/m², RA = 16,6·log m + 5. Si m ≥ 150 kg/m², RA = 36,5·log m − 38,5. És fiable per a parets massisses. Per a materials lleugers cal una dada mesurada (camp `aillament`).
- **Reflexió i absorció:** coeficient α mitjà del Catálogo de Elementos Constructivos del CTE. Rebota 1 − α. Travessa 10^(−RA/10). La resta s'absorbeix.
- **Simplificacions:** una sola paret, sense forats, juntes ni altres camins del so, i un únic valor per a totes les freqüències.

## Llicències

MindAR, three.js i eruda: MIT.
