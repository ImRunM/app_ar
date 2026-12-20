// Càmera i reconeixement de targetes amb MindAR.
//
// Fa servir només el nucli de MindAR (Controller). El seu mòdul per a three.js no funciona amb
// les versions actuals, perquè importa «sRGBEncoding», que three.js ja no té.
//
// Cada targeta té una àncora: un THREE.Group on 1 unitat = amplada de la targeta,
// origen al centre, x cap a la dreta, y cap amunt i z perpendicular, cap a qui mira.

import * as THREE from 'three';

// Error amb un missatge pensat perquè el llegeixi l'alumne.
export class ErrorSeguiment extends Error {}

const FOV_MINDAR = 45; // graus, l'angle de càmera que MindAR suposa

const ERRORS_CAMERA = {
  NotAllowedError: "No hi ha permís per fer servir la càmera. Permet-la a la configuració del navegador i torna-ho a provar.",
  NotFoundError: "Aquest dispositiu no té cap càmera.",
  NotReadableError: "Una altra app està fent servir la càmera. Tanca-la i torna-ho a provar.",
};

async function obrirCamera(contenidor, altaResolucio) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new ErrorSeguiment('Aquest navegador no pot obrir la càmera. Cal HTTPS i Safari o Chrome.');
  }
  const [width, height] = altaResolucio ? [1280, 720] : [640, 480];
  let flux;
  try {
    flux = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: width }, height: { ideal: height } },
    });
  } catch (err) {
    throw new ErrorSeguiment(ERRORS_CAMERA[err.name] ?? `No s'ha pogut obrir la càmera: ${err.message}`);
  }
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true; // sense això l'iPhone obre el vídeo a pantalla completa
  video.srcObject = flux;
  contenidor.prepend(video);
  await video.play();
  while (!video.videoWidth) await new Promise(requestAnimationFrame);
  video.width = video.videoWidth;   // MindAR llegeix aquests atributs
  video.height = video.videoHeight;
  return { video, flux };
}

/**
 * @param contenidor   element on es posen el vídeo i el canvas (pantalla completa)
 * @param fitxer       ruta del fitxer .mind
 * @param nombre       quantes targetes hi ha d'haver al fitxer
 * @param maxAlhora    quantes es poden seguir alhora (2 per a parets compostes)
 * @param enProgres(text), enTrobada(i), enPerduda(i), enFotograma()
 * @returns { ancores, aturar }
 */
export async function iniciarSeguiment({
  contenidor, fitxer, nombre, maxAlhora = 1, altaResolucio = false,
  enProgres, enTrobada, enPerduda, enFotograma,
}) {
  enProgres('Accepta el permís de càmera…');
  const { video, flux } = await obrirCamera(contenidor, altaResolucio);

  enProgres('Carregant el reconeixement de targetes…');
  let controller;
  let dimensions;
  const ancores = [];
  const visibles = [];
  try {
    const { Controller } = await import('mind-ar');
    controller = new Controller({
      inputWidth: video.videoWidth,
      inputHeight: video.videoHeight,
      maxTrack: maxAlhora,
      onUpdate: ({ type, targetIndex: i, worldMatrix }) => {
        if (type !== 'updateMatrix') return;
        const visible = worldMatrix !== null;
        if (visible) ancores[i].matrix.fromArray(worldMatrix).multiply(ancores[i].userData.base);
        ancores[i].visible = visible;
        if (visible !== visibles[i]) {
          visibles[i] = visible;
          (visible ? enTrobada : enPerduda)(i);
        }
      },
    });
    ({ dimensions } = await controller.addImageTargets(fitxer));
  } catch (err) {
    console.error(err);
    flux.getTracks().forEach((t) => t.stop());
    throw new ErrorSeguiment("No s'ha pogut carregar el reconeixement de targetes. Revisa la connexió i torna-ho a provar.");
  }
  if (dimensions.length !== nombre) {
    console.warn(`targetes.mind té ${dimensions.length} targetes i materials.js en té ${nombre}: cal tornar-les a generar.`);
  }

  const escena = new THREE.Scene();
  escena.add(new THREE.HemisphereLight(0xffffff, 0x555555, 2.4));
  const llum = new THREE.DirectionalLight(0xffffff, 1.6);
  llum.position.set(-1, 2, 3);
  escena.add(llum);
  for (const [w, h] of dimensions) {
    const g = new THREE.Group();
    g.matrixAutoUpdate = false;
    g.visible = false;
    // MindAR treballa en píxels de la targeta amb l'origen a la cantonada inferior esquerra
    g.userData.base = new THREE.Matrix4().compose(
      new THREE.Vector3(w / 2, h / 2, 0), new THREE.Quaternion(), new THREE.Vector3(w, w, w),
    );
    escena.add(g);
    ancores.push(g);
    visibles.push(false);
  }

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.localClippingEnabled = true;
  contenidor.append(renderer.domElement);
  const camera = new THREE.PerspectiveCamera(FOV_MINDAR, 1, 50, 100000);

  // El vídeo omple la pantalla i se'n retalla el que sobra (object-fit: cover).
  // La càmera virtual ha de veure exactament el mateix tros.
  const redimensionar = () => {
    const w = contenidor.clientWidth, h = contenidor.clientHeight;
    const alcadaVideo = Math.max(h, w / (video.videoWidth / video.videoHeight));
    const t = Math.tan(THREE.MathUtils.degToRad(FOV_MINDAR / 2)) * (h / alcadaVideo);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(t));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  redimensionar();
  window.addEventListener('resize', redimensionar);
  video.addEventListener('resize', () => { // en girar el mòbil canvien les mides del vídeo
    video.width = video.videoWidth;
    video.height = video.videoHeight;
    redimensionar();
  });
  // L'iPhone atura el vídeo quan es canvia d'app
  document.addEventListener('visibilitychange', () => { if (!document.hidden) video.play().catch(() => {}); });

  enProgres('Preparant la targeta gràfica…');
  await new Promise((r) => setTimeout(r, 50)); // deixa que es vegi el text abans del bloqueig
  controller.dummyRun(video);
  controller.processVideo(video);
  renderer.setAnimationLoop(() => { enFotograma(); renderer.render(escena, camera); });

  return {
    ancores,
    aturar() {
      renderer.setAnimationLoop(null);
      controller.dispose();
      flux.getTracks().forEach((t) => t.stop());
    },
  };
}
