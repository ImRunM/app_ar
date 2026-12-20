// RA Parets · Beta 2
// Marca les cantonades d'una habitació sobre el terra, aixeca parets virtuals
// i llança pilotes que hi reboten.
//   seguiment.js  càmera i seguiment RA (8th Wall): iPhone i Android, sense instal·lar res
//   habitacio.js  geometria i física
//   app.js        escena, interfície i mode simulació

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { iniciarSeguiment, ErrorSeguiment } from './seguiment.js';
import {
  GRUIX_PARET, RADI_PILOTA, mesures, esDins, esCreua, calcularParets,
  crearMon, crearCossosHabitacio, crearCosPilota,
} from './habitacio.js';

// ---------- Paràmetres ----------
const ALCADA_INICIAL = 2.5;      // m
const VELOCITAT_LLANCAMENT = 6;  // m/s
const MAX_PILOTES = 15;
const DIST_TANCAR = 0.3;         // m: marcar a prop de la 1a cantonada tanca l'habitació
const DIST_MAX_TERRA = 8;        // m: més lluny, apuntar és massa imprecís
const params = new URLSearchParams(location.search);

// ---------- Elements de la pàgina ----------
const $ = (id) => document.getElementById(id);
const ui = {
  inici: $('inici'), overlay: $('overlay'), info: $('info'), avis: $('avis'),
  btnRA: $('btnRA'), btnSim: $('btnSim'), estat: $('estatDispositiu'),
  btnDesfer: $('btnDesfer'), btnTancar: $('btnTancar'),
  btnMenys: $('btnMenys'), btnMes: $('btnMes'), alcada: $('alcada'),
  btnNetejar: $('btnNetejar'), btnReiniciar: $('btnReiniciar'), btnSortir: $('btnSortir'),
  canvasRA: $('canvasRA'), canvasSim: $('canvasSim'),
};

// ---------- Contingut virtual (compartit per la RA i la simulació) ----------
const contingut = new THREE.Group();
contingut.add(new THREE.HemisphereLight(0xffffff, 0x445566, 2.2));
const llum = new THREE.DirectionalLight(0xffffff, 1.2);
llum.position.set(1, 3, 2);
contingut.add(llum);

// Anella que indica on toca el terra
const anella = new THREE.Mesh(
  new THREE.RingGeometry(0.07, 0.1, 32).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0xffffff }),
);
anella.visible = false;
contingut.add(anella);

const grupCantonades = new THREE.Group();
const grupParets = new THREE.Group();
contingut.add(grupCantonades, grupParets);

const liniaGuia = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xf59e0b }));
liniaGuia.frustumCulled = false;
contingut.add(liniaGuia);

const geoCantonada = new THREE.SphereGeometry(0.035, 16, 12);
const matCantonada = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
const matParet = new THREE.MeshStandardMaterial({
  color: 0x60a5fa, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false,
});
const matVora = new THREE.LineBasicMaterial({ color: 0x93c5fd });
const matTerra = new THREE.MeshBasicMaterial({
  color: 0x22c55e, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false,
});
const geoPilota = new THREE.SphereGeometry(RADI_PILOTA, 24, 16);
const matPilota = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });

// ---------- Estat ----------
const mon = crearMon();
let cossosHabitacio = [];
const pilotes = []; // { mesh, cos }
const estat = {
  mode: 'preparant',   // 'preparant' | 'cantonades' | 'jugar'
  cantonades: [],      // THREE.Vector3 amb y = 0
  alcada: ALCADA_INICIAL,
  punter: null,        // punt del terra on s'apunta (THREE.Vector3) o null
  alcadaMobil: null,   // m, només en RA
};

// ---------- Habitació ----------
function afegirCantonada(p) {
  const pts = estat.cantonades;
  if (pts.length >= 3 && p.distanceTo(pts[0]) < DIST_TANCAR) { tancarHabitacio(); return; }
  pts.push(p.clone());
  const bola = new THREE.Mesh(geoCantonada, matCantonada);
  bola.position.copy(p);
  grupCantonades.add(bola);
  ui.avis.hidden = true;
  vibrar();
  actualitzarUI();
}

function desfer() {
  if (estat.mode === 'jugar') { // torna a marcar, mantenint els punts
    netejarPilotes();
    netejarParets();
    estat.mode = 'cantonades';
  } else if (estat.cantonades.length) {
    estat.cantonades.pop();
    grupCantonades.remove(grupCantonades.children.at(-1));
  }
  ui.avis.hidden = true;
  actualitzarUI();
}

function tancarHabitacio() {
  if (estat.mode !== 'cantonades' || estat.cantonades.length < 3) return;
  if (esCreua(estat.cantonades)) {
    avisar("Les parets es creuen. Desfés i marca les cantonades en ordre, seguint el perímetre.");
    return;
  }
  estat.mode = 'jugar';
  construirParets();
  vibrar();
  actualitzarUI();
}

function netejarParets() {
  for (const m of [...grupParets.children]) {
    m.traverse((o) => o.geometry?.dispose());
    grupParets.remove(m);
  }
  for (const c of cossosHabitacio) mon.removeBody(c);
  cossosHabitacio = [];
}

function construirParets() {
  netejarParets();
  const pts = estat.cantonades;
  const h = estat.alcada;
  for (const p of calcularParets(pts)) {
    const geo = new THREE.BoxGeometry(p.llarg, h, GRUIX_PARET);
    const paret = new THREE.Mesh(geo, matParet);
    paret.position.set(p.x, h / 2, p.z);
    paret.rotation.y = p.angle;
    paret.renderOrder = 1;
    paret.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), matVora));
    grupParets.add(paret);
  }
  // Terra: Shape en XY i rotat, (x, y) -> (x, 0, -y)
  const forma = new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, -p.z)));
  const terra = new THREE.Mesh(new THREE.ShapeGeometry(forma).rotateX(-Math.PI / 2), matTerra);
  terra.position.y = 0.002;
  grupParets.add(terra);

  cossosHabitacio = crearCossosHabitacio(pts, h);
  for (const c of cossosHabitacio) mon.addBody(c);
}

function canviarAlcada(delta) {
  estat.alcada = THREE.MathUtils.clamp(Math.round((estat.alcada + delta) * 10) / 10, 1, 6);
  if (estat.mode === 'jugar') construirParets();
  actualitzarUI();
}

function reiniciar() {
  netejarPilotes();
  netejarParets();
  grupCantonades.clear();
  estat.cantonades = [];
  if (estat.mode === 'jugar') estat.mode = 'cantonades';
  ui.avis.hidden = true;
  actualitzarUI();
}

// ---------- Pilotes ----------
function llancarPilota(raig) {
  if (pilotes.length >= MAX_PILOTES) treurePilota(pilotes[0]);
  const dir = raig.direction.clone();
  dir.y += 0.1; // una mica de paràbola
  dir.normalize();
  const cos = crearCosPilota(raig.origin, dir, VELOCITAT_LLANCAMENT, estat.cantonades);
  const mesh = new THREE.Mesh(geoPilota, matPilota);
  mesh.position.copy(cos.position);
  contingut.add(mesh);
  mon.addBody(cos);
  pilotes.push({ mesh, cos });
}

function treurePilota(p) {
  contingut.remove(p.mesh);
  mon.removeBody(p.cos);
  pilotes.splice(pilotes.indexOf(p), 1);
}

function netejarPilotes() { while (pilotes.length) treurePilota(pilotes[0]); }

// ---------- Interfície ----------
const fmt = (n, dec = 2) => n.toFixed(dec).replace('.', ',');
function vibrar() { navigator.vibrate?.(30); } // l'iPhone no ho admet; no passa res
function avisar(text) { ui.avis.textContent = text; ui.avis.hidden = false; }

function textInfo() {
  const n = estat.cantonades.length;
  if (estat.mode === 'preparant') {
    return 'Apunta al terra i mou el mòbil endavant i enrere, a poc a poc, fins que aparegui l\'anella.';
  }
  if (estat.mode === 'jugar') {
    const { perimetre, area } = mesures(estat.cantonades);
    return `Habitació creada: ${n} parets, perímetre ${fmt(perimetre)} m, àrea ${fmt(area)} m². ` +
      'Toca la pantalla per llançar la pilota.';
  }
  if (n === 0) {
    const alcada = estat.alcadaMobil === null ? '' : ` El mòbil és a ${fmt(estat.alcadaMobil)} m del terra.`;
    return (estat.punter ? "Posa l'anella a una cantonada i toca la pantalla." : 'Apunta al terra.') + alcada;
  }
  const llarg = n > 1 ? ` Última paret: ${fmt(estat.cantonades[n - 1].distanceTo(estat.cantonades[n - 2]))} m.` : '';
  return `Cantonades: ${n}.${llarg} ` +
    (!estat.punter ? 'Apunta al terra.'
      : n >= 3 ? 'Marca la següent o toca «Tancar habitació».' : 'Marca la següent cantonada.');
}

function actualitzarUI() {
  const n = estat.cantonades.length;
  const text = textInfo();
  if (ui.info.textContent !== text) ui.info.textContent = text;
  ui.alcada.textContent = `Alçada: ${fmt(estat.alcada)} m`;
  ui.btnTancar.disabled = !(estat.mode === 'cantonades' && n >= 3);
  ui.btnDesfer.disabled = estat.mode !== 'jugar' && n === 0;
}

function actualitzarGuies() {
  const marcant = estat.mode === 'cantonades';
  anella.visible = marcant && !!estat.punter;
  if (anella.visible) anella.position.copy(estat.punter).setY(0.003);

  const pts = estat.cantonades.slice();
  if (marcant && estat.punter && pts.length) pts.push(estat.punter);
  liniaGuia.visible = marcant && pts.length >= 2;
  if (liniaGuia.visible) {
    liniaGuia.geometry.dispose();
    liniaGuia.geometry = new THREE.BufferGeometry().setFromPoints(pts);
  }
}

ui.btnDesfer.addEventListener('click', desfer);
ui.btnTancar.addEventListener('click', tancarHabitacio);
ui.btnMenys.addEventListener('click', () => canviarAlcada(-0.1));
ui.btnMes.addEventListener('click', () => canviarAlcada(0.1));
ui.btnNetejar.addEventListener('click', netejarPilotes);
ui.btnReiniciar.addEventListener('click', reiniciar);

// ---------- Apuntar i tocar ----------
const raycaster = new THREE.Raycaster();
const plaTerra = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

function raigPantalla(camera, x, y) {
  raycaster.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
  return raycaster.ray;
}

function puntDelTerra(raig, distMax = Infinity) {
  const p = raig.intersectPlane(plaTerra, new THREE.Vector3());
  return p && p.distanceTo(raig.origin) <= distMax ? p.setY(0) : null;
}

// Crida enToc(x, y) quan es toca el canvas sense arrossegar.
function escoltarTocs(canvas, enToc) {
  let inici = null;
  canvas.addEventListener('pointerdown', (e) => { if (e.isPrimary) inici = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointercancel', () => { inici = null; });
  canvas.addEventListener('pointerup', (e) => {
    if (!inici || !e.isPrimary) return;
    const mogut = Math.hypot(e.clientX - inici.x, e.clientY - inici.y);
    inici = null;
    if (mogut <= 12) enToc(e.clientX, e.clientY);
  });
}

// ---------- Pas de temps comú ----------
let tempsAnterior = performance.now();
function avancar() {
  const ara = performance.now();
  const dt = Math.min((ara - tempsAnterior) / 1000, 0.05);
  tempsAnterior = ara;
  mon.step(1 / 60, dt, 5);
  for (const p of [...pilotes]) {
    if (p.cos.position.y < -5) { treurePilota(p); continue; }
    p.mesh.position.copy(p.cos.position);
    p.mesh.quaternion.copy(p.cos.quaternion);
  }
  actualitzarGuies();
}

// ---------- Mode RA ----------
async function iniciarRA() {
  ui.btnRA.disabled = true;
  ui.btnSim.disabled = true;
  let cameraRA = null;
  let darreraUI = 0;

  const mostrarError = (text) => {
    ui.overlay.hidden = true;
    ui.canvasRA.hidden = true;
    ui.inici.hidden = false;
    ui.btnRA.textContent = 'Torna-ho a provar';
    ui.btnRA.disabled = false;
    ui.btnRA.onclick = () => location.reload();
    ui.estat.textContent = text;
  };

  try {
    const aturar = await iniciarSeguiment({
      canvas: ui.canvasRA,
      contingut,
      escala: params.get('escala') === 'responsive' ? 'responsive' : 'absolute',
      enProgres: (text) => { ui.estat.textContent = text; },
      enLlest: () => { estat.mode = 'cantonades'; actualitzarUI(); },
      enSeguiment: (bo) => {
        if (bo) ui.avis.hidden = true;
        else avisar('Seguiment limitat: mou el mòbil a poc a poc i apunta a zones amb textura i llum.');
      },
      enError: mostrarError,
      enFotograma: (camera) => {
        if (!cameraRA) { // primer fotograma: ja es veu la càmera
          ui.inici.hidden = true;
          ui.overlay.hidden = false;
        }
        cameraRA = camera;
        estat.alcadaMobil = camera.position.y;
        estat.punter = puntDelTerra(raigPantalla(camera, innerWidth / 2, innerHeight / 2), DIST_MAX_TERRA);
        avancar();
        const ara = performance.now();
        if (ara - darreraUI > 250) { darreraUI = ara; actualitzarUI(); }
      },
    });
    ui.canvasRA.hidden = false;
    escoltarTocs(ui.canvasRA, (x, y) => {
      if (!cameraRA) return;
      if (estat.mode === 'cantonades' && estat.punter) afegirCantonada(estat.punter);
      else if (estat.mode === 'jugar') llancarPilota(raigPantalla(cameraRA, x, y));
    });
    // Recarregar és la manera més segura d'alliberar la càmera i la memòria del motor
    ui.btnSortir.onclick = () => { aturar(); location.reload(); };
  } catch (err) {
    console.error(err);
    mostrarError(err instanceof ErrorSeguiment ? err.message : `No s'ha pogut iniciar la RA: ${err.message}`);
  }
}

// ---------- Mode simulació (ordinador) ----------
function iniciarSimulacio() {
  const canvas = ui.canvasSim;
  canvas.hidden = false;
  ui.inici.hidden = true;
  ui.overlay.hidden = false;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const escena = new THREE.Scene();
  escena.background = new THREE.Color(0x1b2430);
  escena.add(contingut, new THREE.GridHelper(20, 40, 0x445566, 0x2a3442));
  const camera = new THREE.PerspectiveCamera(70, 1, 0.01, 50);
  camera.position.set(0, 4, 6);
  const controls = new OrbitControls(camera, canvas);
  const redimensionar = () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  };
  redimensionar();
  window.addEventListener('resize', redimensionar);
  controls.update();

  canvas.addEventListener('pointermove', (e) => {
    estat.punter = puntDelTerra(raigPantalla(camera, e.clientX, e.clientY));
  });
  escoltarTocs(canvas, (x, y) => {
    const raig = raigPantalla(camera, x, y);
    const p = puntDelTerra(raig);
    if (!p) return;
    if (estat.mode !== 'jugar') { afegirCantonada(p); return; }
    // Aquí la càmera mira l'habitació des de fora: la pilota surt de sobre el punt tocat
    if (!esDins(p, estat.cantonades)) { avisar("Toca el terra de dins de l'habitació."); return; }
    ui.avis.hidden = true;
    const dir = raig.direction.clone().setY(0).normalize();
    llancarPilota(new THREE.Ray(p.setY(estat.alcada / 2), dir));
  });
  ui.btnSortir.onclick = () => location.reload();
  estat.mode = 'cantonades';
  actualitzarUI();
  renderer.setAnimationLoop(() => { avancar(); renderer.render(escena, camera); });
}

// ---------- Arrencada ----------
// ?debug afegeix una consola dins de la pàgina (útil a l'iPhone, on des de Linux no hi ha inspector)
if (params.has('debug')) {
  const s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/eruda@3.4.3/eruda.js';
  s.onload = () => window.eruda.init();
  document.head.appendChild(s);
  window.raParets = { estat, pilotes, mon, contingut };
}
ui.btnRA.onclick = iniciarRA;
ui.btnSim.onclick = iniciarSimulacio;
ui.btnRA.disabled = false;
actualitzarUI();
