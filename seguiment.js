// Seguiment RA amb el motor de 8th Wall (XR Engine de Niantic Spatial).
//
// És l'ÚNIC fitxer que coneix 8th Wall. Si algun dia el motor deixa de funcionar,
// només cal reescriure aquest fitxer (p. ex. amb WebXR) mantenint la mateixa funció.
//
// Conveni: 1 unitat = 1 metre i el terra és el pla y = 0.

import * as THREE from 'three';

// Versions fixades expressament: així un canvi al CDN no trenca l'app.
const MOTOR = 'https://cdn.jsdelivr.net/npm/@8thwall/engine-binary@1.0.0/dist/xr.js';
const EXTRES = 'https://cdn.jsdelivr.net/npm/@8thwall/xrextras@1.0.0/dist/xrextras.js';

const ALCADA_MOBIL = 1.5; // m, posició inicial mentre no es coneix l'escala real

export class ErrorSeguiment extends Error {}

function carregarScript(src, atributs = {}) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.crossOrigin = 'anonymous';
    for (const [k, v] of Object.entries(atributs)) s.setAttribute(k, v);
    s.onload = resolve;
    s.onerror = () => reject(new ErrorSeguiment("No s'ha pogut descarregar el motor de RA. Revisa la connexió."));
    document.head.appendChild(s);
  });
}

async function carregarMotor() {
  if (!window.XR8) {
    const llest = new Promise((r) => window.addEventListener('xrloaded', r, { once: true }));
    await carregarScript(MOTOR, { 'data-preload-chunks': 'slam' });
    if (!window.XR8) await llest;
  }
  await window.XR8.loadChunk('slam');
  if (!window.XRExtras) await carregarScript(EXTRES);
}

// iOS només mostra aquest permís si es demana directament des d'un toc de l'usuari.
async function demanarPermisMoviment() {
  const E = window.DeviceMotionEvent;
  if (!E) throw new ErrorSeguiment('Aquest dispositiu no té sensors de moviment.');
  if (typeof E.requestPermission !== 'function') return; // Android
  const resposta = await E.requestPermission();
  if (resposta !== 'granted') {
    throw new ErrorSeguiment('Cal acceptar el permís de moviment. Tanca la pestanya, torna a obrir la pàgina i accepta-ho.');
  }
}

/**
 * Engega la càmera i el seguiment. S'ha de cridar directament des d'un clic.
 *
 * canvas:    on es dibuixen la càmera i l'escena
 * contingut: THREE.Group que es veurà sobre la càmera
 * escala:    'absolute' (metres reals) o 'responsive' (suposa el mòbil a 1,5 m; només per provar)
 * enProgres(text), enLlest(), enFotograma(camera), enSeguiment(bo), enError(missatge)
 *
 * Retorna una funció que atura la càmera.
 */
export async function iniciarSeguiment({
  canvas, contingut, escala = 'absolute',
  enProgres, enLlest, enFotograma, enSeguiment, enError,
}) {
  if (!window.isSecureContext) throw new ErrorSeguiment('La RA necessita una adreça HTTPS.');
  await demanarPermisMoviment();

  enProgres('Descarregant el motor de RA…');
  await carregarMotor();

  const { XR8, XRExtras } = window;
  const dispositius = { allowedDevices: XR8.XrConfig.device().MOBILE };
  if (!XR8.XrDevice.isDeviceBrowserCompatible(dispositius)) {
    throw new ErrorSeguiment("Aquest navegador no és compatible. A l'iPhone obre la pàgina amb Safari; a Android, amb Chrome.");
  }

  enProgres('Accepta el permís de càmera…');
  window.THREE = THREE; // el mòdul three.js de 8th Wall l'espera com a variable global

  let llest = false;
  let camera = null;

  const modulApp = {
    name: 'ra-parets',
    onStart: () => {
      const xr = XR8.Threejs.xrScene();
      camera = xr.camera;
      camera.position.set(0, ALCADA_MOBIL, 0);
      xr.scene.add(contingut);
      XR8.XrController.updateCameraProjectionMatrix({ origin: camera.position, facing: camera.quaternion });
    },
    onUpdate: ({ processCpuResult }) => {
      if (!camera || !processCpuResult.reality) return;
      camera.updateMatrixWorld();
      enFotograma(camera);
    },
    onCameraStatusChange: ({ status }) => {
      if (status === 'failed') {
        enError("No s'ha pogut obrir la càmera. Revisa el permís de càmera del navegador per a aquesta pàgina.");
      }
    },
    onException: (e) => enError(`Error del motor de RA: ${e?.message || e?.permission || e}`),
    listeners: [{
      event: 'reality.trackingstatus',
      process: ({ detail }) => {
        const bo = detail.status === 'NORMAL';
        if (bo && !llest) { llest = true; enLlest(); }
        if (llest) enSeguiment(bo);
      },
    }],
  };

  XR8.XrController.configure({ scale: escala });
  XR8.addCameraPipelineModules([
    XR8.GlTextureRenderer.pipelineModule(),     // dibuixa la càmera
    XR8.Threejs.pipelineModule(),               // escena de three.js sincronitzada
    XR8.XrController.pipelineModule(),          // seguiment (SLAM)
    XRExtras.FullWindowCanvas.pipelineModule(), // canvas a pantalla completa
    modulApp,
  ]);
  XR8.run({ canvas, ...dispositius });

  return () => {
    XR8.stop();
    XR8.clearCameraPipelineModules();
  };
}
