# RA Parets · Beta 3

App web de realitat augmentada per a 3r d'ESO. L'alumne marca una paret sobre el terra i hi llança pilotes virtuals que reboten. Les portes i finestres compten com a paret i els mobles s'ignoren.

- **Una sola paret** (recomanat): dos tocs, un a cada extrem del peu de la paret.
- **Tota l'habitació** (experimental): una cantonada darrere l'altra. Amb 8th Wall es desvia molt.
- **Mode simulació**: per provar la lògica a l'ordinador amb el ratolí.

## Motors de seguiment

L'app tria sola el millor que hi ha:

| On s'obre | Motor | Estabilitat |
|---|---|---|
| iPhone, Safari | 8th Wall (dins de la pàgina) | Bona si et quedes davant d'una paret. Dolenta si camines per l'habitació |
| iPhone, botó «Obrir amb ARKit (Needle Go)» | WebXR amb ARKit, dins d'un App Clip | La millor a l'iPhone, si l'App Clip s'obre |
| Android, Chrome | WebXR amb ARCore; si el mòbil no en té, 8th Wall | Bona |

## Fitxers

| Fitxer | Què hi ha |
|---|---|
| `index.html`, `style.css` | Pàgina i estils |
| `app.js` | Escena, interfície i mode simulació |
| `habitacio.js` | Geometria de les parets i física (cannon-es). Aquí aniran els materials i el so |
| `seguiment.js` | Tria el motor de seguiment |
| `seguiment-8thwall.js`, `seguiment-webxr.js` | Un fitxer per motor |
| `comu.js` | Utilitats compartides |

No hi ha cap pas de compilació: es publica tal com està.

## Publicar a GitHub Pages

Copia els fitxers a l'arrel del repositori i publica:

```bash
git add .
git commit -m "Beta 3: una sola paret i WebXR"
git push
```

Si és la primera vegada: **Settings → Pages → Deploy from a branch → main / (root)**.

## Provar-ho a l'iPhone

1. Enganxa dues marques de cinta al peu d'una paret, a una distància coneguda (p. ex. 2 m).
2. Obre la pàgina amb **Safari**, deixa triat «Una sola paret» i toca «Iniciar RA».
3. Posa't a 2 o 3 metres de la paret, apunta al terra i mou el mòbil endavant i enrere fins que surti l'anella.
4. Toca la pantalla amb l'anella sobre cada marca. La paret apareix sola.
5. Mira si les boles taronges es queden sobre la cinta quan et mous a poc a poc.

### Opcions a l'adreça

- `?debug`: consola dins de la pàgina i una línia amb el motor, els fotogrames per segon i la posició del mòbil en metres.
- `?motor=8thwall`: força 8th Wall encara que hi hagi WebXR.
- `?escala=responsive`: no calcula l'escala real i suposa que el mòbil és a 1,5 m. Serveix per saber si el problema és el càlcul de l'escala. Les mides no seran fiables.

### Si alguna cosa falla

| Què passa | Què fer |
|---|---|
| «Cal acceptar el permís de moviment» | Tanca la pestanya, torna a obrir la pàgina i accepta'l |
| No s'obre la càmera | Configuració → Apps → Safari → Càmera → Preguntar o Permetre |
| L'anella no surt | Més llum, terra amb textura i moviments d'uns 30 cm endavant i enrere |
| Surt l'avís taronja sovint | El terra és massa llis o brillant, o el moviment és massa ràpid |

## Limitacions conegudes

- Amb 8th Wall, com més camines i gires, més es desplaça tot. Si passa, toca «Reiniciar» i torna a marcar la paret.
- Amb 8th Wall, l'escala és una estimació. Comprova sempre una paret amb cinta mètrica.
- L'app no detecta parets: són les que marca l'alumne.
- En mòbils molt lents (menys d'uns 10 fotogrames per segon) l'escala es desvia molt.
- Amb una sola paret no hi ha sostre: una pilota alta passa per sobre.
- Les cantonades tapades per mobles s'han de marcar a ull.

## Llicències

- **XR Engine** (8th Wall): © 2026 Niantic Spatial, Inc. Tots els drets reservats. Binari tancat i gratuït, ofert sense garanties segons l'[XR Engine License Agreement](https://github.com/8thwall/engine/blob/main/LICENSE). No es pot modificar ni usar en productes de pagament basats sobretot en el motor. No treguis l'atribució de la pantalla d'inici.
- **Needle Go**: App Clip extern de Needle, gratuït per a ús no comercial segons la seva documentació.
- **XRExtras**, **three.js**, **cannon-es** i **eruda**: MIT.
