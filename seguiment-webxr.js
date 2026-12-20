// Seguiment RA amb WebXR: ARCore (Chrome a Android) o ARKit (Needle Go a l'iPhone).

import * as THREE from 'three';
import { ErrorSeguiment } from './comu.js';

const COS_HORITZONTAL = Math.cos(THREE.MathUtils.degToRad(20));

// Vegeu a seguiment.js què ha de fer cada paràmetre.
export async function iniciarWebXR({
  canvas, overlay, contingut, terraFixat,
  enProgres, enLlest, enFotograma, enToc, enSeguiment,
}) {
  enProgres('Accepta el permís de càmera…');
  let sessio;
  try {
    sessio = await navigator.xr.requestSession('immersive-ar', {
      requiredFeatures: ['local', 'hit-test'],
      optionalFeatures: ['dom-overlay'],
      domOverlay: { root: overlay },
    });
  } catch (err) {
    throw new ErrorSeguiment(`No s'ha pogut iniciar la RA: ${err.message}`);
  }
  sessio.addEventListener('end', () => location.reload());

  // La càmera es dibuixa darrere de la pàgina: cal que tot sigui transparent
  document.documentElement.classList.add('en-ra');
  canvas.hidden = false;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local'); // l'única que admeten tots els visors
  await renderer.xr.setSession(sessio);

  const escena = new THREE.Scene();
  escena.add(contingut);
  const camEscena = new THREE.PerspectiveCamera();
  const camera = new THREE.PerspectiveCamera(); // en coordenades del contingut (terra = 0)
  camera.matrixAutoUpdate = false;

  const espai = renderer.xr.getReferenceSpace();
  const fontTerra = await sessio.requestHitTestSource({ space: await sessio.requestReferenceSpace('viewer') });

  let terraY = null;
  let seguimentBo = true;
  const m = new THREE.Matrix4();

  // Terra: superfície horitzontal, per sota del mòbil. Un cop marcat un punt ja no es mou.
  function buscarTerra(frame, yMobil) {
    if (terraY !== null && terraFixat()) return;
    for (const r of frame.getHitTestResults(fontTerra)) {
      const pose = r.getPose(espai);
      if (!pose) continue;
      m.fromArray(pose.transform.matrix); // l'eix Y de la pose és la normal de la superfície
      const y = m.elements[13];
      if (m.elements[5] < COS_HORITZONTAL || y > yMobil - 0.3) continue;
      const primer = terraY === null;
      terraY = y;
      contingut.position.y = y;
      if (primer) enLlest();
      return;
    }
  }

  renderer.setAnimationLoop((_, frame) => {
    const pose = frame?.getViewerPose(espai);
    const bo = !!pose && !pose.emulatedPosition;
    if (bo !== seguimentBo) { seguimentBo = bo; enSeguiment(bo); }
    if (pose) {
      const vista = pose.views[0];
      buscarTerra(frame, vista.transform.position.y);
      camera.matrix.fromArray(vista.transform.matrix);
      camera.matrix.elements[13] -= terraY ?? 0;
      camera.matrix.decompose(camera.position, camera.quaternion, camera.scale);
      camera.matrixWorld.copy(camera.matrix);
      camera.projectionMatrix.fromArray(vista.projectionMatrix);
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      enFotograma(camera);
    }
    renderer.render(escena, camEscena);
  });

  // Tocar un botó no ha de comptar com a toc a l'escena
  let darrerBoto = -Infinity;
  for (const tipus of ['pointerdown', 'touchstart', 'click']) {
    overlay.addEventListener(tipus, (e) => {
      if (e.target.closest('button')) darrerBoto = performance.now();
    }, { capture: true, passive: true });
  }
  overlay.addEventListener('beforexrselect', (e) => { if (e.target.closest('button')) e.preventDefault(); });

  sessio.addEventListener('select', (e) => {
    if (performance.now() - darrerBoto < 600) return;
    const pose = e.frame.getPose(e.inputSource.targetRaySpace, espai);
    if (!pose) return;
    const { position: p, orientation: q } = pose.transform;
    enToc(new THREE.Ray(
      new THREE.Vector3(p.x, p.y - (terraY ?? 0), p.z),
      new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w)),
    ));
  });

  return { nom: 'WebXR (ARKit / ARCore)', aturar: () => sessio.end().catch(() => {}) };
}
