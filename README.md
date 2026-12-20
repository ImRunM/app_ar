# RA Parets · Beta 2

App web de realitat augmentada per a 3r d'ESO. L'alumne marca les cantonades de l'aula sobre el terra, l'app aixeca parets virtuals (portes i finestres compten com a paret, els mobles s'ignoren) i pot llançar pilotes que reboten contra les parets, el terra i el sostre.

- **iPhone (Safari) i Android (Chrome)**: no cal instal·lar res. El seguiment el fa el motor de 8th Wall dins de la pàgina, sense App Clip ni claus.
- **Ordinador**: «Mode simulació» per provar la lògica amb el ratolí (clic = cantonada, arrossegar = girar la càmera).

## Fitxers

| Fitxer | Què hi ha |
|---|---|
| `index.html`, `style.css` | Pàgina i estils |
| `app.js` | Escena, interfície i mode simulació |
| `habitacio.js` | Geometria de les parets i física (cannon-es). Aquí aniran els materials i el so |
| `seguiment.js` | Càmera i seguiment RA. És l'únic fitxer que depèn de 8th Wall |

No hi ha cap pas de compilació: es publica tal com està.

## Publicar a GitHub Pages

Abans de substituir els fitxers, guarda la versió antiga (Variant Launch / WebXR) en una branca. Serveix de pla B:

```bash
git branch beta1-webxr
git push origin beta1-webxr
```

Copia els fitxers nous a l'arrel del repositori i publica:

```bash
git add .
git commit -m "Beta 2: seguiment amb 8th Wall"
git push
```

Si és la primera vegada: **Settings → Pages → Deploy from a branch → main / (root)**.

## Provar-ho a l'iPhone

1. Obre la pàgina amb **Safari**.
2. Toca «Iniciar RA» i accepta els permisos de moviment i de càmera.
3. Apunta al terra i mou el mòbil endavant i enrere fins que surti l'anella.
4. Mira l'alçada que surt a dalt («El mòbil és a 1,40 m del terra»). Si no s'assembla a la real, toca «Sortir» i torna a començar.
5. Marca les cantonades en ordre, tanca l'habitació i llança pilotes.

### Opcions a l'adreça

- `?debug`: consola dins de la pàgina, per veure els errors a l'iPhone sense un Mac.
- `?escala=responsive`: no calcula l'escala real i suposa que el mòbil és a 1,5 m. Serveix per saber si el problema és el càlcul de l'escala. Les mides no seran fiables.

### Si alguna cosa falla

| Què passa | Què fer |
|---|---|
| «Cal acceptar el permís de moviment» | Tanca la pestanya, torna a obrir la pàgina i accepta'l |
| No s'obre la càmera | Configuració → Apps → Safari → Càmera → Preguntar o Permetre |
| L'anella no surt | Més llum, terra amb textura i moviments d'uns 30 cm endavant i enrere |
| Surt l'avís taronja sovint | El terra és massa llis o brillant, o el moviment és massa ràpid |

## Limitacions conegudes

- L'escala és una estimació. Comprova sempre una paret amb cinta mètrica.
- El motor no detecta parets: són les que marca l'alumne.
- En mòbils molt lents (menys d'uns 10 fotogrames per segon) l'escala es desvia molt.
- Les cantonades tapades per mobles s'han de marcar a ull.

## Llicències

- **XR Engine** (8th Wall): © 2026 Niantic Spatial, Inc. Tots els drets reservats. Binari tancat i gratuït, ofert sense garanties segons l'[XR Engine License Agreement](https://github.com/8thwall/engine/blob/main/LICENSE). No es pot modificar ni usar en productes de pagament basats sobretot en el motor. No treguis l'atribució de la pantalla d'inici.
- **XRExtras**, **three.js**, **cannon-es** i **eruda**: MIT.
