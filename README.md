# RA Parets · Beta 1

App web de realitat augmentada: l'alumne marca les cantonades de l'aula sobre el terra, l'app aixeca parets virtuals (portes i finestres compten com a paret, els mobles s'ignoren) i pot llançar pilotes que reboten contra les parets, el terra i el sostre.

- **iPhone**: funciona amb Safari a través de **Variant Launch** (s'obre un App Clip, no cal instal·lar res).
- **Android**: Chrome amb WebXR natiu (no cal Variant Launch).
- **Ordinador**: botó «Mode simulació» per provar la lògica amb el ratolí (clic = cantonada, arrossegar = girar la càmera).

## Fitxers

| Fitxer | Què hi ha |
|---|---|
| `index.html` | Pàgina, càrrega del SDK de Variant Launch i de les llibreries (three.js i cannon-es des de jsDelivr) |
| `app.js` | Tota la lògica: hit-test al terra, cantonades, parets, física de la pilota, mode simulació |
| `style.css` | Estils de la interfície |

## 1. Posa la clau de Variant Launch

1. Crea un compte a https://launchar.app/register i crea un projecte.
2. Copia la **SDK key** del projecte.
3. A `index.html`, substitueix `POSA_AQUI_LA_TEVA_CLAU` per la teva clau:
   ```html
   <script src="https://launchar.app/sdk/v1?key=LA_TEVA_CLAU"></script>
   ```

## 2. Publica-la amb HTTPS (GitHub Pages)

L'iPhone només obre la RA des d'una web amb HTTPS de confiança (un certificat autosignat no serveix).

1. Crea un repositori **públic** a GitHub (p. ex. `ra-parets`). GitHub Pages gratuït requereix repositori públic.
2. Puja-hi els tres fitxers (`index.html`, `app.js`, `style.css`) a l'arrel:
   ```bash
   cd RA_beta_parets
   git init && git add . && git commit -m "Beta 1"
   git branch -M main
   git remote add origin https://github.com/EL_TEU_USUARI/ra-parets.git
   git push -u origin main
   ```
3. Al repositori: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: main / (root) → Save**.
4. En un o dos minuts la web serà a `https://EL_TEU_USUARI.github.io/ra-parets/`.

## 3. Autoritza el domini a Variant Launch

Al panell de Variant Launch (launchar.app), dins del projecte, afegeix el domini autoritzat:

```
EL_TEU_USUARI.github.io
```

Sense això, el SDK no deixarà obrir la teva pàgina al visor. (`localhost` sempre està permès, però l'iPhone igualment necessita HTTPS de confiança.)

## 4. Prova-ho a l'iPhone

1. Obre `https://EL_TEU_USUARI.github.io/ra-parets/` amb **Safari** (no Chrome: l'App Clip només s'obre des de Safari).
2. Toca «Obrir en RA» i accepta el visor de Variant Launch i el permís de càmera.
3. Ja dins el visor, toca «Iniciar RA».
4. Apunta al terra, mou el mòbil a poc a poc, i quan surti l'anella toca cada cantonada en ordre.
5. «Tancar habitació» (o toca a prop de la primera cantonada) i després toca la pantalla per llançar pilotes.

Per compartir-ho amb l'alumnat, pots generar un **codi QR** des de la pàgina del projecte a Variant Launch.

## Provar des de Linux sense publicar (opcional)

Amb un túnel HTTPS temporal:
```bash
cd RA_beta_parets
python3 -m http.server 8080
# en un altre terminal:
cloudflared tunnel --url http://localhost:8080
```
Et donarà una adreça `https://xxxx.trycloudflare.com` que canvia cada vegada, i caldria autoritzar-la també a Variant Launch. Per això GitHub Pages sol ser més còmode.

## Limitacions conegudes (beta)

- Variant Launch només admet l'espai de referència `local`: l'alçada del terra es fixa amb el **primer toc**, i després només s'accepten punts a prop d'aquella alçada (s'ignoren taules i mobles).
- El seguiment empitjora amb poca llum o terres sense textura (p. ex. terra blanc brillant). Surt un avís taronja quan passa.
- Les cantonades s'han de marcar en ordre (seguint el perímetre). Si te n'equivoques, «Desfer».
- Si el mòbil perd el seguiment una estona, les parets poden quedar una mica desplaçades: «Reiniciar» i tornar a marcar.
