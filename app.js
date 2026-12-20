// Mostrari de materials · Fase 1
//   materials.js   dades i fonts            acustica.js   càlculs
//   seguiment.js   càmera i targetes        mostra3d.js   escena i ones
//   textures.js    dibuix de les targetes   targetes.html generar i imprimir targetes

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MATERIALS } from './materials.js';
import { calcular } from './acustica.js';
import { crearMostra, percentatge, fmt, COLORS } from './mostra3d.js';
import { iniciarSeguiment, ErrorSeguiment } from './seguiment.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const mostres = MATERIALS.map((m) => {
  const resultat = calcular(m);
  return { material: m, resultat, ...crearMostra(m, resultat) };
});
const segons = () => performance.now() / 1000;

// ---------- Fitxa ----------
function fila(nom, valor) {
  const dt = document.createElement('dt');
  const dd = document.createElement('dd');
  dt.textContent = nom;
  dd.textContent = valor;
  return [dt, dd];
}

function barra(nom, fraccio, color) {
  const div = document.createElement('div');
  div.className = 'barra';
  const text = document.createElement('span');
  text.textContent = `${nom}: ${percentatge(fraccio)}`;
  const fons = document.createElement('div');
  const ple = document.createElement('i');
  ple.style.width = `${fraccio * 100}%`;
  ple.style.background = color;
  fons.append(ple);
  div.append(text, fons);
  return div;
}

function mostrarFitxa({ material: m, resultat: r }) {
  $('nom').textContent = m.nom;
  $('resum').textContent = `Paret de ${fmt(m.gruix * 100)} cm: de ${fmt(r.nivellEmes)} dB a ${fmt(r.nivellRere)} dB`;
  $('energia').replaceChildren(
    barra('Rebota', r.reflecteix, COLORS.reflecteix),
    barra("S'absorbeix", r.absorbeix, COLORS.absorbeix),
    barra('Travessa', r.travessa, COLORS.travessa),
  );
  $('propietats').replaceChildren(
    ...fila('Aïllament acústic (RA)', `${fmt(r.aillament)} dBA`),
    ...fila('Absorció acústica (α)', fmt(m.absorcio, 2)),
    ...fila('Densitat', `${fmt(m.densitat)} kg/m³`),
    ...fila('Massa de la paret', `${fmt(r.massa)} kg/m²`),
    ...fila('Conductivitat tèrmica (λ)', `${fmt(m.conductivitat, 2)} W/(m·K)`),
    ...fila('Resistència tèrmica (R)', `${fmt(r.resistenciaTermica, 2)} m²·K/W`),
  );
  $('idea').textContent = m.idea;
  $('fonts').replaceChildren('Fonts: ', ...m.fonts.flatMap((f, i) => {
    const a = document.createElement('a');
    a.href = f.url;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = f.text;
    return i ? ['; ', a] : [a];
  }));
  $('fitxa').hidden = false;
}

function avis(text) {
  $('avis').textContent = text;
  $('avis').hidden = !text;
}

function obrirVisor() {
  $('inici').hidden = true;
  $('visor').hidden = false;
}

$('btnSortir').onclick = () => location.reload(); // allibera la càmera i la memòria
$('btnDetalls').onclick = () => {
  const obert = $('fitxa').classList.toggle('oberta');
  $('btnDetalls').textContent = obert ? 'Menys' : 'Més';
  $('btnDetalls').setAttribute('aria-expanded', obert);
};

// ---------- Mode RA ----------
async function iniciarRA() {
  $('btnRA').disabled = $('btn3D').disabled = true;
  try {
    let actives = [];
    const { ancores } = await iniciarSeguiment({
      contenidor: $('escena'),
      fitxer: 'targetes/targetes.mind',
      nombre: MATERIALS.length,
      altaResolucio: params.has('hd'),
      enProgres: (text) => { $('estat').textContent = text; },
      enTrobada: (i) => {
        if (!mostres[i]) return;
        actives.push(mostres[i]);
        avis('');
        mostrarFitxa(mostres[i]);
      },
      enPerduda: (i) => {
        actives = actives.filter((m) => m !== mostres[i]);
        if (!actives.length) avis('Enfoca una targeta');
      },
      enFotograma: () => { for (const m of actives) m.animar(segons()); },
    });
    ancores.forEach((a, i) => mostres[i] && a.add(mostres[i].grup));
    obrirVisor();
    window.dispatchEvent(new Event('resize')); // el contenidor ara ja té mida
    avis('Enfoca una targeta');
  } catch (err) {
    console.error(err);
    $('estat').textContent = err instanceof ErrorSeguiment ? err.message : `Hi ha hagut un error: ${err.message}`;
    $('btnRA').disabled = $('btn3D').disabled = false;
  }
}

// ---------- Mode 3D, sense càmera ni targeta ----------
function iniciar3D() {
  obrirVisor();
  const contenidor = $('escena');
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.localClippingEnabled = true;
  contenidor.append(renderer.domElement);

  const escena = new THREE.Scene();
  escena.background = new THREE.Color(0x1b2430);
  escena.add(new THREE.HemisphereLight(0xffffff, 0x555555, 2.4));
  const llum = new THREE.DirectionalLight(0xffffff, 1.6);
  llum.position.set(-1, 2, 3);
  escena.add(llum);

  const mostra = mostres[0];
  const textura = new THREE.TextureLoader().load(`targetes/${mostra.material.id}.png`);
  textura.colorSpace = THREE.SRGBColorSpace;
  const targeta = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.7), new THREE.MeshBasicMaterial({ map: textura }));
  escena.add(targeta, mostra.grup);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 50);
  camera.up.set(0, 0, 1);
  const controls = new OrbitControls(camera, renderer.domElement);
  const mida = () => {
    const w = contenidor.clientWidth, h = contenidor.clientHeight;
    camera.aspect = w / h;
    const d = w < h ? 3.5 : 1.8; // en vertical cal allunyar-se perquè hi càpiga tot
    camera.position.set(0, -0.75, 0.65).multiplyScalar(d);
    controls.target.set(0, 0, w < h ? -0.15 : 0.12);
    controls.update();
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  mida();
  window.addEventListener('resize', mida);
  mostrarFitxa(mostra);
  renderer.setAnimationLoop(() => { mostra.animar(segons()); controls.update(); renderer.render(escena, camera); });
}

// ---------- Arrencada ----------
// ?debug: consola dins de la pàgina (des de Linux no es pot inspeccionar el Safari de l'iPhone)
if (params.has('debug')) {
  const s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/eruda@3.4.3/eruda.js';
  s.onload = () => window.eruda.init();
  document.head.append(s);
}
$('btnRA').onclick = iniciarRA;
$('btn3D').onclick = iniciar3D;
$('btnRA').disabled = $('btn3D').disabled = false;
