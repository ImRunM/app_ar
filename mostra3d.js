// La mostra que surt sobre la targeta: altaveu, paret, sonòmetre i ones.
// Unitats: 1 = amplada de la targeta. El so viatja d'esquerra a dreta (eix x); z surt de la targeta.

import * as THREE from 'three';
import { dibuixarParet } from './textures.js';

export const COLORS = { arriba: '#38bdf8', reflecteix: '#fb923c', absorbeix: '#f43f5e', travessa: '#4ade80' };

const X_ALTAVEU = -0.4;
const X_SONOMETRE = 0.42;
const FONDARIA = 0.66;   // llargada de la paret (eix y)
const ALCADA = 0.4;      // alçada de la paret (eix z)
const Z_ONA = 0.2;       // alçada on viatja el so
const OBERTURA = 0.75;   // rad, cap a cada costat
const VELOCITAT = 0.36;  // unitats per segon
const CRESTES = 3;       // ones per ràfega
const SEPARACIO = 0.07;
const CICLE = 4.2;       // s entre ràfegues

export const fmt = (n, dec = 0) => n.toLocaleString('ca-ES', { maximumFractionDigits: dec, minimumFractionDigits: dec });

export function percentatge(x) {
  const p = x * 100;
  if (p >= 1) return `${fmt(p)} %`;
  return p >= 0.01 ? `${fmt(p, 2)} %` : 'menys del 0,01 %';
}

// Rètol que sempre mira a càmera
function retol(text, color, [x, y, z], mida = 0.075) {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  const font = '700 56px -apple-system, Roboto, Inter, Arial, sans-serif';
  ctx.font = font;
  c.width = Math.ceil(ctx.measureText(text).width) + 48;
  c.height = 88;
  ctx.font = font;
  ctx.fillStyle = 'rgba(12,16,22,.86)';
  ctx.beginPath(); ctx.roundRect(0, 0, c.width, c.height, 22); ctx.fill();
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 24, c.height / 2 + 3);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, transparent: true }));
  s.scale.set((mida * c.width) / c.height, mida, 1);
  s.position.set(x, y, z);
  s.renderOrder = 10;
  return s;
}

function caixa(w, d, h, material, x) { // recolzada a la targeta
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, d, h), material);
  m.position.set(x, 0, h / 2);
  return m;
}

function crearAltaveu() {
  const g = new THREE.Group();
  g.add(caixa(0.1, 0.16, 0.3, new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6 }), X_ALTAVEU - 0.05));
  for (const [z, r] of [[0.11, 0.06], [0.23, 0.035]]) {
    const con = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r * 0.8, 0.012, 32).rotateZ(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.4 }),
    );
    con.position.set(X_ALTAVEU + 0.004, 0, z);
    g.add(con);
  }
  return g;
}

function crearSonometre() {
  const g = new THREE.Group();
  const groc = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
  g.add(caixa(0.045, 0.1, 0.17, groc, X_SONOMETRE));
  const tija = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.05, 16).rotateX(Math.PI / 2), groc);
  tija.position.set(X_SONOMETRE, 0, 0.19);
  const micro = new THREE.Mesh(new THREE.SphereGeometry(0.024, 20, 14), new THREE.MeshStandardMaterial({ color: 0x111827 }));
  micro.position.set(X_SONOMETRE, 0, 0.225);
  g.add(tija, micro);
  return g;
}

// Front d'ona: un arc pla (es veu des de dalt) i una làmina corba (es veu des del costat), de radi 1.
function geometriesFront() {
  const arc = new THREE.RingGeometry(0.975, 1.025, 48, 1, -OBERTURA, OBERTURA * 2);
  const lamina = new THREE.CylinderGeometry(1, 1, 0.2, 48, 1, true, Math.PI / 2 - OBERTURA, OBERTURA * 2);
  lamina.rotateX(Math.PI / 2); // l'eix del cilindre passa a ser z
  return { arc, lamina };
}

export function crearMostra(material, resultat) {
  const grup = new THREE.Group();
  const mig = 0.03 + material.gruix * 0.3; // meitat del gruix dibuixat (exagera els materials prims)

  // Paret
  const textura = new THREE.CanvasTexture(dibuixarParet(material));
  textura.colorSpace = THREE.SRGBColorSpace;
  const matParet = new THREE.MeshStandardMaterial({
    map: textura, roughness: 0.9, emissive: new THREE.Color(COLORS.absorbeix), emissiveIntensity: 0,
  });
  grup.add(caixa(mig * 2, FONDARIA, ALCADA, matParet, 0), crearAltaveu(), crearSonometre());

  // Terra fosc, perquè les ones destaquin sobre el dibuix de la targeta
  const terra = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 0.7),
    new THREE.MeshBasicMaterial({ color: 0x0c1016, transparent: true, opacity: 0.72, depthWrite: false }),
  );
  terra.position.z = 0.004;
  grup.add(terra);

  // Rètols
  const r = resultat;
  grup.add(
    retol(`${fmt(r.nivellEmes)} dB`, COLORS.arriba, [X_ALTAVEU - 0.03, 0, 0.4], 0.085),
    retol(`Rebota ${percentatge(r.reflecteix)}`, COLORS.reflecteix, [-0.24, 0.4, 0.25]),
    retol(`S'absorbeix ${percentatge(r.absorbeix)}`, COLORS.absorbeix, [0, 0.52, ALCADA + 0.05]),
    retol(`${fmt(r.nivellRere)} dB`, COLORS.travessa, [X_SONOMETRE, 0, 0.36], 0.085),
  );

  // Ones. Cada família es retalla perquè només es vegi a la seva banda de la paret.
  const geo = geometriesFront();
  const families = [];
  function familia(color, nivell, centreX, sentit, limits) {
    const plansLocals = limits.map(([nx, ny, d]) => new THREE.Plane(new THREE.Vector3(nx, ny, 0), d));
    const plans = plansLocals.map((p) => p.clone());
    const opacitat = THREE.MathUtils.clamp(nivell / r.nivellEmes, 0, 1); // proporcional als dB, no a l'energia
    const crestes = [];
    for (let i = 0; i < CRESTES; i++) {
      const front = new THREE.Group();
      front.position.set(centreX, 0, Z_ONA);
      front.rotation.z = sentit > 0 ? 0 : Math.PI;
      const opcions = { color, transparent: true, side: THREE.DoubleSide, depthWrite: false, clippingPlanes: plans };
      const arc = new THREE.Mesh(geo.arc, new THREE.MeshBasicMaterial(opcions));
      const lamina = new THREE.Mesh(geo.lamina, new THREE.MeshBasicMaterial(opcions));
      arc.renderOrder = lamina.renderOrder = 2;
      front.add(arc, lamina);
      grup.add(front);
      crestes.push({ front, arc, lamina });
    }
    families.push({ crestes, plansLocals, plans, opacitat });
  }
  const costats = [[0, 1, 0.34], [0, -1, 0.34]];
  const abans = [-1, 0, -mig];   // x < -mig
  const despres = [1, 0, -mig];  // x > +mig
  familia(COLORS.arriba, r.nivellEmes, X_ALTAVEU, 1, [abans, ...costats]);
  // L'ona reflectida sembla venir d'un altaveu «mirall» situat a l'altra banda de la paret
  familia(COLORS.reflecteix, r.nivellReflectit, -2 * mig - X_ALTAVEU, -1, [abans, [1, 0, 0.5], ...costats]);
  familia(COLORS.travessa, r.nivellRere, X_ALTAVEU, 1, [despres, [-1, 0, 0.5], ...costats]);

  const finsParet = -mig - X_ALTAVEU;
  const RADI_MAX = 1.05;

  function animar(segons) {
    grup.updateWorldMatrix(true, false);
    const t = segons % CICLE;
    for (const f of families) {
      f.plans.forEach((p, i) => p.copy(f.plansLocals[i]).applyMatrix4(grup.matrixWorld));
      f.crestes.forEach(({ front, arc, lamina }, i) => {
        const radi = t * VELOCITAT - i * SEPARACIO;
        front.visible = radi > 0.02 && radi < RADI_MAX;
        if (!front.visible) return;
        front.scale.set(radi, radi, 1);
        const esvair = Math.min(1, (RADI_MAX - radi) / 0.2);
        arc.material.opacity = 0.95 * f.opacitat * esvair;
        lamina.material.opacity = 0.4 * f.opacitat * esvair;
      });
    }
    // La paret s'il·lumina en rebre el so, segons l'energia que absorbeix
    const impacte = (t * VELOCITAT - finsParet) / (CRESTES * SEPARACIO);
    const pols = impacte > 0 ? Math.max(0, Math.sin(Math.min(impacte / 1.6, 1) * Math.PI)) : 0;
    matParet.emissiveIntensity = pols * r.absorbeix ** 0.7 * 0.8;
  }

  return { grup, animar };
}
