// RA Parets · Beta 1
// Marca les cantonades d'una habitació sobre el terra (WebXR hit-test),
// aixeca parets virtuals i llança una pilota que hi rebota (cannon-es).
// iPhone: funciona a través de Variant Launch. Android: WebXR natiu a Chrome.
 
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as CANNON from 'cannon-es';
 
// ---------- Paràmetres ----------
const ALCADA_INICIAL = 2.5;      // m
const GRUIX_PARET = 0.12;        // m
const RADI_PILOTA = 0.1;         // m
const VELOCITAT_LLANCAMENT = 6;  // m/s
const MAX_PILOTES = 15;
const DIST_TANCAR = 0.3;         // m: tocar a prop de la 1a cantonada tanca l'habitació
const COS_HORITZONTAL = Math.cos(THREE.MathUtils.degToRad(20));
 
// ---------- Elements de la pàgina ----------
const $ = (id) => document.getElementById(id);
const ui = {
  inici: $('inici'), overlay: $('overlay'), info: $('info'), avis: $('avis'),
  btnRA: $('btnRA'), btnSim: $('btnSim'), estat: $('estatDispositiu'),
  btnDesfer: $('btnDesfer'), btnTancar: $('btnTancar'),
  btnMenys: $('btnMenys'), btnMes: $('btnMes'), alcada: $('alcada'),
  btnNetejar: $('btnNetejar'), btnReiniciar: $('btnReiniciar'), btnSortir: $('btnSortir'),
};
 
// ---------- Escena three.js ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local'); // Variant Launch només admet 'local'
renderer.domElement.style.visibility = 'hidden';
document.body.appendChild(renderer.domElement);
 
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.01, 50);
scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 2.2));
const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
dirLight.position.set(1, 3, 2);
scene.add(dirLight);
 
window.addEventListener('resize', () => {
  if (renderer.xr.isPresenting) return;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
 
// Anella que indica on toca el terra
const reticle = new THREE.Mesh(
  new THREE.RingGeometry(0.07, 0.1, 32).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0xffffff })
);
reticle.matrixAutoUpdate = false;
reticle.visible = false;
scene.add(reticle);
 
// Grup on van les cantonades, la línia guia i l'habitació
const grupHabitacio = new THREE.Group();
scene.add(grupHabitacio);
const matCantonada = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
const geoCantonada = new THREE.SphereGeometry(0.035, 16, 12);
const liniaGuia = new THREE.Line(
  new THREE.BufferGeometry(),
  new THREE.LineBasicMaterial({ color: 0xf59e0b })
);
liniaGuia.frustumCulled = false;
scene.add(liniaGuia);
 
const matParet = new THREE.MeshStandardMaterial({
  color: 0x60a5fa, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false,
});
const matVoraParet = new THREE.LineBasicMaterial({ color: 0x93c5fd });
const matTerra = new THREE.MeshBasicMaterial({
  color: 0x22c55e, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false,
});
const matPilota = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });
const geoPilota = new THREE.SphereGeometry(RADI_PILOTA, 24, 16);
 
// ---------- Física (cannon-es) ----------
const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) });
const matFisParet = new CANNON.Material('paret');
const matFisPilota = new CANNON.Material('pilota');
world.addContactMaterial(new CANNON.ContactMaterial(matFisParet, matFisPilota, {
  restitution: 0.75, friction: 0.3,
}));
let cossosHabitacio = [];
const pilotes = []; // { mesh, body }
 
// ---------- Estat ----------
const estat = {
  mode: 'cantonades',     // 'cantonades' | 'jugar'
  cantonades: [],         // THREE.Vector3 (y = alçada del terra)
  terraY: null,           // alçada del terra, fixada amb el primer toc
  alcada: ALCADA_INICIAL,
  hitActual: null,        // THREE.Vector3 o null
  simulacio: false,
};
let ultimToqueUI = 0;
 
// ---------- Lògica de l'habitació ----------
function afegirCantonada(p) {
  if (estat.mode !== 'cantonades') return;
  if (estat.terraY === null) estat.terraY = p.y;
  const punt = new THREE.Vector3(p.x, estat.terraY, p.z);
 
  if (estat.cantonades.length >= 3 && punt.distanceTo(estat.cantonades[0]) < DIST_TANCAR) {
    tancarHabitacio();
    return;
  }
  estat.cantonades.push(punt);
  const m = new THREE.Mesh(geoCantonada, matCantonada);
  m.position.copy(punt);
  m.userData.esCantonada = true;
  grupHabitacio.add(m);
  vibrar();
  actualitzarUI();
}
 
function desfer() {
  if (estat.mode === 'jugar') {
    // Torna a mode cantonades mantenint els punts
    netejarParets();
    estat.mode = 'cantonades';
  } else if (estat.cantonades.length) {
    estat.cantonades.pop();
    const ultima = [...grupHabitacio.children].reverse().find((c) => c.userData.esCantonada);
    if (ultima) grupHabitacio.remove(ultima);
    if (!estat.cantonades.length && !estat.simulacio) estat.terraY = null;
  }
  actualitzarUI();
}
 
function tancarHabitacio() {
  if (estat.cantonades.length < 3) return;
  estat.mode = 'jugar';
  construirParets();
  vibrar();
  actualitzarUI();
}
 
function netejarParets() {
  for (const c of [...grupHabitacio.children]) {
    if (!c.userData.esCantonada) {
      grupHabitacio.remove(c);
      c.geometry?.dispose();
    }
  }
  for (const b of cossosHabitacio) world.removeBody(b);
  cossosHabitacio = [];
}
 
function construirParets() {
  netejarParets();
  const pts = estat.cantonades;
  const h = estat.alcada;
  const y0 = estat.terraY;
 
  // Parets: una caixa per cada costat del polígon (portes i finestres compten com a paret)
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const dx = b.x - a.x, dz = b.z - a.z;
    const llarg = Math.hypot(dx, dz);
    if (llarg < 0.05) continue;
    const angle = Math.atan2(dz, dx);
    const centre = new THREE.Vector3((a.x + b.x) / 2, y0 + h / 2, (a.z + b.z) / 2);
 
    const geo = new THREE.BoxGeometry(llarg, h, GRUIX_PARET);
    const mesh = new THREE.Mesh(geo, matParet);
    mesh.position.copy(centre);
    mesh.rotation.y = -angle;
    mesh.renderOrder = 1;
    const vores = new THREE.LineSegments(new THREE.EdgesGeometry(geo), matVoraParet);
    mesh.add(vores);
    grupHabitacio.add(mesh);
 
    const body = new CANNON.Body({ mass: 0, material: matFisParet });
    body.addShape(new CANNON.Box(new CANNON.Vec3(llarg / 2 + GRUIX_PARET / 2, h / 2, GRUIX_PARET / 2)));
    body.position.set(centre.x, centre.y, centre.z);
    body.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), -angle);
    world.addBody(body);
    cossosHabitacio.push(body);
  }
 
  // Terra visible (polígon). Shape en XY i rotat: (x, y) -> (x, 0, -y)
  const forma = new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, -p.z)));
  const terra = new THREE.Mesh(new THREE.ShapeGeometry(forma).rotateX(-Math.PI / 2), matTerra);
  terra.position.y = y0 + 0.002;
  grupHabitacio.add(terra);
 
  // Terra i sostre físics (plans infinits)
  const terraFis = new CANNON.Body({ mass: 0, material: matFisParet, shape: new CANNON.Plane() });
  terraFis.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), -Math.PI / 2);
  terraFis.position.set(0, y0, 0);
  const sostreFis = new CANNON.Body({ mass: 0, material: matFisParet, shape: new CANNON.Plane() });
  sostreFis.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), Math.PI / 2);
  sostreFis.position.set(0, y0 + h, 0);
  world.addBody(terraFis);
  world.addBody(sostreFis);
  cossosHabitacio.push(terraFis, sostreFis);
}
 
function canviarAlcada(delta) {
  estat.alcada = THREE.MathUtils.clamp(Math.round((estat.alcada + delta) * 10) / 10, 1, 6);
  if (estat.mode === 'jugar') construirParets();
  actualitzarUI();
}
 
function reiniciar() {
  netejarPilotes();
  netejarParets();
  for (const c of [...grupHabitacio.children]) grupHabitacio.remove(c);
  estat.cantonades = [];
  estat.mode = 'cantonades';
  if (!estat.simulacio) estat.terraY = null;
  actualitzarUI();
}
 
// ---------- Pilota ----------
function llancarPilota(origen, direccio) {
  if (pilotes.length >= MAX_PILOTES) treurePilota(pilotes[0]);
  const mesh = new THREE.Mesh(geoPilota, matPilota);
  scene.add(mesh);
  const body = new CANNON.Body({
    mass: 0.3, material: matFisPilota, shape: new CANNON.Sphere(RADI_PILOTA),
    linearDamping: 0.05, angularDamping: 0.2,
  });
  const inici = origen.clone().addScaledVector(direccio, 0.25);
  body.position.set(inici.x, inici.y, inici.z);
  body.velocity.set(direccio.x * VELOCITAT_LLANCAMENT, direccio.y * VELOCITAT_LLANCAMENT, direccio.z * VELOCITAT_LLANCAMENT);
  world.addBody(body);
  pilotes.push({ mesh, body });
}
 
function treurePilota(p) {
  scene.remove(p.mesh);
  world.removeBody(p.body);
  pilotes.splice(pilotes.indexOf(p), 1);
}
 
function netejarPilotes() {
  while (pilotes.length) treurePilota(pilotes[0]);
}
 
// ---------- Interfície ----------
function fmt(n, dec = 2) { return n.toFixed(dec).replace('.', ','); }
 
function perimetreIArea(pts) {
  let per = 0, area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    per += Math.hypot(b.x - a.x, b.z - a.z);
    area += a.x * b.z - b.x * a.z;
  }
  return { per, area: Math.abs(area) / 2 };
}
 
function actualitzarUI() {
  const n = estat.cantonades.length;
  ui.alcada.textContent = `Alçada: ${fmt(estat.alcada)} m`;
  ui.btnTancar.disabled = !(estat.mode === 'cantonades' && n >= 3);
  ui.btnDesfer.disabled = estat.mode === 'cantonades' && n === 0;
 
  if (estat.mode === 'jugar') {
    const { per, area } = perimetreIArea(estat.cantonades);
    ui.info.textContent = `Habitació creada: ${n} parets, perímetre ${fmt(per)} m, àrea ${fmt(area)} m². ` +
      `Toca la pantalla per llançar la pilota.`;
  } else if (!estat.hitActual && !estat.simulacio) {
    ui.info.textContent = n === 0
      ? "Apunta al terra i mou el mòbil a poc a poc fins que aparegui l'anella."
      : `Cantonades: ${n}. Busca el terra per marcar la següent.`;
  } else if (n === 0) {
    ui.info.textContent = 'Toca la pantalla per marcar la primera cantonada.';
  } else {
    const ultim = estat.cantonades[n - 1], penult = estat.cantonades[n - 2];
    const llarg = penult ? ` Última paret: ${fmt(ultim.distanceTo(penult))} m.` : '';
    ui.info.textContent = `Cantonades: ${n}.${llarg} ` +
      (n >= 3 ? 'Marca la següent o toca «Tancar habitació».' : 'Marca la següent cantonada.');
  }
}
 
function actualitzarLiniaGuia() {
  const pts = estat.cantonades.slice();
  if (estat.mode === 'cantonades' && estat.hitActual && pts.length) {
    pts.push(new THREE.Vector3(estat.hitActual.x, estat.terraY, estat.hitActual.z));
  }
  liniaGuia.visible = estat.mode === 'cantonades' && pts.length >= 2;
  if (liniaGuia.visible) {
    liniaGuia.geometry.dispose();
    liniaGuia.geometry = new THREE.BufferGeometry().setFromPoints(pts);
  }
}
 
function vibrar() { navigator.vibrate?.(30); }
 
// Evita que tocar un botó també compti com a toc a l'escena
for (const b of ui.overlay.querySelectorAll('button')) {
  b.addEventListener('pointerdown', () => { ultimToqueUI = performance.now(); });
  b.addEventListener('touchstart', () => { ultimToqueUI = performance.now(); }, { passive: true });
}
ui.overlay.addEventListener('beforexrselect', (e) => e.preventDefault());
const tocUIRecent = () => performance.now() - ultimToqueUI < 600;
 
ui.btnDesfer.addEventListener('click', desfer);
ui.btnTancar.addEventListener('click', tancarHabitacio);
ui.btnMenys.addEventListener('click', () => canviarAlcada(-0.1));
ui.btnMes.addEventListener('click', () => canviarAlcada(0.1));
ui.btnNetejar.addEventListener('click', netejarPilotes);
ui.btnReiniciar.addEventListener('click', reiniciar);
ui.btnSortir.addEventListener('click', () => {
  if (renderer.xr.isPresenting) renderer.xr.getSession().end();
  else sortirSimulacio();
});
 
// ---------- Sessió RA (WebXR) ----------
let hitTestSource = null;
let ultimHitValid = 0;
const tmpMat = new THREE.Matrix4();
 
async function iniciarRA() {
  let session;
  try {
    session = await navigator.xr.requestSession('immersive-ar', {
      requiredFeatures: ['local', 'hit-test'],
      optionalFeatures: ['dom-overlay'],
      domOverlay: { root: ui.overlay },
    });
  } catch (err) {
    ui.estat.textContent = "No s'ha pogut iniciar la RA: " + err.message;
    return;
  }
  estat.simulacio = false;
  reiniciar();
  // La càmera de l'iPhone es veu darrere la pàgina: cal fons transparent
  document.documentElement.classList.add('en-ra');
  ui.inici.hidden = true;
  ui.overlay.hidden = false;
  renderer.domElement.style.visibility = 'visible';
  scene.background = null;
 
  await renderer.xr.setSession(session);
  const viewerSpace = await session.requestReferenceSpace('viewer');
  hitTestSource = await session.requestHitTestSource({ space: viewerSpace });
 
  session.addEventListener('select', onSelectXR);
  session.addEventListener('end', () => {
    hitTestSource = null;
    reticle.visible = false;
    // Variant Launch pot deixar l'últim fotograma a la pantalla: amaguem i netegem el canvas
    renderer.domElement.style.visibility = 'hidden';
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    document.documentElement.classList.remove('en-ra');
    ui.overlay.hidden = true;
    ui.inici.hidden = false;
  });
  actualitzarUI();
}
 
function onSelectXR(event) {
  if (tocUIRecent()) return;
  if (estat.mode === 'cantonades') {
    if (estat.hitActual) afegirCantonada(estat.hitActual);
    return;
  }
  // Mode jugar: llança cap on s'ha tocat (raig del toc) o, si no, cap endavant
  const refSpace = renderer.xr.getReferenceSpace();
  let pose = null;
  try { pose = event.frame?.getPose(event.inputSource.targetRaySpace, refSpace); } catch {}
  const xrCam = renderer.xr.getCamera();
  const origen = new THREE.Vector3().setFromMatrixPosition(xrCam.matrixWorld);
  const dir = new THREE.Vector3(0, 0, -1);
  if (pose) {
    const q = pose.transform.orientation;
    dir.applyQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w));
  } else {
    dir.applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(xrCam.matrixWorld));
  }
  dir.y += 0.1; // una mica de paràbola
  llancarPilota(origen, dir.normalize());
}
 
function processarHitTest(frame) {
  if (!hitTestSource) return;
  const refSpace = renderer.xr.getReferenceSpace();
  const resultats = frame.getHitTestResults(hitTestSource);
  const camY = new THREE.Vector3().setFromMatrixPosition(renderer.xr.getCamera().matrixWorld).y;
  let trobat = null;
 
  for (const r of resultats) {
    const pose = r.getPose(refSpace);
    if (!pose) continue;
    tmpMat.fromArray(pose.transform.matrix);
    // L'eix Y de la pose és la normal de la superfície
    const normalY = tmpMat.elements[5];
    const p = new THREE.Vector3().setFromMatrixPosition(tmpMat);
    const horitzontal = normalY > COS_HORITZONTAL;
    const sotaCamera = p.y < camY - 0.3;
    // Un cop fixat el terra, ignorem superfícies que no hi siguin a prop (taules, etc.)
    const alTerra = estat.terraY === null || Math.abs(p.y - estat.terraY) < 0.25;
    if (horitzontal && sotaCamera && alTerra) { trobat = p; break; }
  }
 
  const now = performance.now();
  if (trobat) {
    ultimHitValid = now;
    estat.hitActual = trobat;
    const y = estat.terraY ?? trobat.y;
    reticle.matrix.makeTranslation(trobat.x, y, trobat.z);
    reticle.visible = estat.mode === 'cantonades';
  } else if (now - ultimHitValid > 250) {
    // Una mica de marge per evitar parpelleig
    estat.hitActual = null;
    reticle.visible = false;
  }
}
 
// Esdeveniment de Variant Launch sobre la qualitat del seguiment
window.addEventListener('vlaunch-ar-tracking', (e) => {
  const s = e.detail?.status;
  ui.avis.hidden = !s || s === 'normal';
  ui.avis.textContent = 'Seguiment limitat: mou el mòbil a poc a poc i apunta a zones amb textura i llum.';
}, true);
 
// ---------- Mode simulació (ordinador) ----------
let controls = null;
let ajudesSim = null;
const raycaster = new THREE.Raycaster();
const plaTerra = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let pointerInici = null;
 
function iniciarSimulacio() {
  estat.simulacio = true;
  estat.terraY = 0;
  reiniciar();
  ui.inici.hidden = true;
  ui.overlay.hidden = false;
  renderer.domElement.style.visibility = 'visible';
  scene.background = new THREE.Color(0x1b2430);
  camera.position.set(0, 4, 6);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0, 0);
  controls.update();
  ajudesSim = new THREE.GridHelper(20, 40, 0x445566, 0x2a3442);
  scene.add(ajudesSim);
  renderer.domElement.addEventListener('pointerdown', onPointerDownSim);
  renderer.domElement.addEventListener('pointermove', onPointerMoveSim);
  renderer.domElement.addEventListener('pointerup', onPointerUpSim);
  actualitzarUI();
}
 
function sortirSimulacio() {
  reiniciar();
  controls?.dispose(); controls = null;
  if (ajudesSim) scene.remove(ajudesSim);
  renderer.domElement.removeEventListener('pointerdown', onPointerDownSim);
  renderer.domElement.removeEventListener('pointermove', onPointerMoveSim);
  renderer.domElement.removeEventListener('pointerup', onPointerUpSim);
  renderer.domElement.style.visibility = 'hidden';
  reticle.visible = false;
  estat.simulacio = false;
  ui.overlay.hidden = true;
  ui.inici.hidden = false;
}
 
function raigDesDe(e) {
  const ndc = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  return raycaster.ray;
}
function onPointerDownSim(e) { pointerInici = { x: e.clientX, y: e.clientY }; }
function onPointerMoveSim(e) {
  const p = raigDesDe(e).intersectPlane(plaTerra, new THREE.Vector3());
  estat.hitActual = p;
  if (p) reticle.matrix.makeTranslation(p.x, 0, p.z);
  reticle.visible = !!p && estat.mode === 'cantonades';
}
function onPointerUpSim(e) {
  if (!pointerInici) return;
  const mogut = Math.hypot(e.clientX - pointerInici.x, e.clientY - pointerInici.y);
  pointerInici = null;
  if (mogut > 6) return; // era un arrossegament de càmera
  const raig = raigDesDe(e);
  if (estat.mode === 'cantonades') {
    const p = raig.intersectPlane(plaTerra, new THREE.Vector3());
    if (p) afegirCantonada(p);
  } else {
    const dir = raig.direction.clone();
    dir.y += 0.1;
    llancarPilota(camera.position.clone(), dir.normalize());
  }
}
 
// ---------- Bucle principal ----------
let tempsAnterior = performance.now();
renderer.setAnimationLoop((t, frame) => {
  const ara = performance.now();
  const dt = Math.min((ara - tempsAnterior) / 1000, 0.05);
  tempsAnterior = ara;
 
  if (frame) {
    const teniaHit = !!estat.hitActual;
    processarHitTest(frame);
    if (teniaHit !== !!estat.hitActual) actualitzarUI();
  }
 
  world.step(1 / 60, dt, 5);
  const limitY = (estat.terraY ?? 0) - 5;
  for (const p of [...pilotes]) {
    if (p.body.position.y < limitY) { treurePilota(p); continue; }
    p.mesh.position.copy(p.body.position);
    p.mesh.quaternion.copy(p.body.quaternion);
  }
 
  actualitzarLiniaGuia();
  renderer.render(scene, camera);
});
 
// ---------- Detecció del dispositiu ----------
function esperarVariantLaunch(ms) {
  return new Promise((resolve) => {
    if (window.__vlaunch) return resolve(window.__vlaunch);
    if (!window.VLaunch) return resolve(null);
    const t = setTimeout(() => resolve(null), ms);
    window.addEventListener('vlaunch-initialized', (e) => { clearTimeout(t); resolve(e.detail); }, { once: true });
  });
}
 
async function preparar() {
  ui.btnSim.addEventListener('click', iniciarSimulacio);
  const vl = await esperarVariantLaunch(4000);
 
  if (vl?.launchRequired) {
    ui.btnRA.textContent = 'Obrir en RA';
    ui.btnRA.disabled = false;
    ui.estat.textContent = vl.platform === 'ios' && vl.browser && !/safari/i.test(vl.browser)
      ? "A l'iPhone, millor obre aquesta pàgina amb Safari."
      : "S'obrirà el visor de Variant Launch (App Clip). Accepta el permís de càmera.";
    ui.btnRA.onclick = () => window.VLaunch.launch(location.href);
    return;
  }
 
  let suportat = false;
  try { suportat = !!navigator.xr && await navigator.xr.isSessionSupported('immersive-ar'); } catch {}
  if (suportat) {
    ui.btnRA.textContent = 'Iniciar RA';
    ui.btnRA.disabled = false;
    ui.btnRA.onclick = iniciarRA;
    ui.estat.textContent = 'Dispositiu compatible amb WebXR.';
  } else {
    ui.btnRA.textContent = 'RA no disponible aquí';
    ui.estat.textContent = !window.VLaunch
      ? "No s'ha carregat Variant Launch (revisa la clau SDK i el domini autoritzat). Pots provar el mode simulació."
      : "Aquest navegador no admet RA. Obre la pàgina a l'iPhone (Safari) o a Android (Chrome), o fes servir el mode simulació.";
  }
}
 
actualitzarUI();
preparar();
 
