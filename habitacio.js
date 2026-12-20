// Geometria i física de l'habitació. No depèn de la RA ni de la pàgina.
// Els punts són {x, z} en metres, en ordre al voltant de l'habitació.

import * as CANNON from 'cannon-es';

export const GRUIX_PARET = 0.2; // m, sempre cap ENFORA de la línia marcada
export const RADI_PILOTA = 0.1; // m
const SEPARACIO_INICIAL = 0.25; // m entre el mòbil i la pilota en llançar-la

function areaAmbSigne(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    a += p.x * q.z - q.x * p.z;
  }
  return a / 2;
}

export function mesures(pts) {
  let perimetre = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    perimetre += Math.hypot(q.x - p.x, q.z - p.z);
  }
  return { perimetre, area: Math.abs(areaAmbSigne(pts)) };
}

export function esDins(p, pts) {
  let dins = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a.z > p.z) !== (b.z > p.z) &&
        p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) dins = !dins;
  }
  return dins;
}

// Els costats es creuen? Passa si les cantonades no s'han marcat en ordre.
export function esCreua(pts) {
  const n = pts.length;
  const gir = (a, b, c) => Math.sign((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x));
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue; // costats veïns
      const a = pts[i], b = pts[i + 1], c = pts[j], d = pts[(j + 1) % n];
      if (gir(a, b, c) !== gir(a, b, d) && gir(c, d, a) !== gir(c, d, b)) return true;
    }
  }
  return false;
}

// Una caixa per paret. La cara interior coincideix amb la línia marcada per l'alumne.
export function calcularParets(pts) {
  const n = pts.length;
  const sentit = Math.sign(areaAmbSigne(pts)) || 1;
  // A les cantonades sortints cal allargar la caixa per no deixar forat;
  // a les entrants (habitació en L) no, perquè envairia l'habitació.
  const sortint = (i) => {
    const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n];
    return ((b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x)) * sentit > 0;
  };
  const parets = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const dx = b.x - a.x, dz = b.z - a.z;
    const llarg = Math.hypot(dx, dz);
    if (llarg < 0.05) continue;
    const ux = dx / llarg, uz = dz / llarg;
    const foraX = uz * sentit, foraZ = -ux * sentit;
    const extraA = sortint(i) ? GRUIX_PARET : 0;
    const extraB = sortint((i + 1) % n) ? GRUIX_PARET : 0;
    const desp = (extraB - extraA) / 2;
    parets.push({
      llarg: llarg + extraA + extraB,
      angle: -Math.atan2(dz, dx),
      x: (a.x + b.x) / 2 + ux * desp + (foraX * GRUIX_PARET) / 2,
      z: (a.z + b.z) / 2 + uz * desp + (foraZ * GRUIX_PARET) / 2,
    });
  }
  return parets;
}

// De quin costat de la línia a-b és el punt p? (1, -1 o 0)
const costat = (p, a, b) => Math.sign((b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x));

// Mode d'una sola paret: el gruix va cap al costat contrari d'on és l'alumne.
export function calcularParetUnica([a, b], alumne) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const llarg = Math.hypot(dx, dz);
  const s = costat(alumne, a, b) || 1;
  return [{
    llarg,
    angle: -Math.atan2(dz, dx),
    x: (a.x + b.x) / 2 + (dz / llarg) * s * (GRUIX_PARET / 2),
    z: (a.z + b.z) / 2 - (dx / llarg) * s * (GRUIX_PARET / 2),
  }];
}

export const davantParet = ([a, b], alumne) => {
  const s = costat(alumne, a, b);
  return (p) => costat(p, a, b) === s;
};

// ---------- Física ----------
const matParet = new CANNON.Material('paret');
const matPilota = new CANNON.Material('pilota');

export function crearMon() {
  const mon = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) });
  mon.addContactMaterial(new CANNON.ContactMaterial(matParet, matPilota, { restitution: 0.75, friction: 0.3 }));
  return mon;
}

// Amb una sola paret no hi ha sostre: la pilota pot passar per sobre, com en una paret real sense sostre.
export function crearCossos(parets, alcada, ambSostre) {
  const cossos = parets.map((p) => {
    const cos = new CANNON.Body({ mass: 0, material: matParet });
    cos.addShape(new CANNON.Box(new CANNON.Vec3(p.llarg / 2, alcada / 2, GRUIX_PARET / 2)));
    cos.position.set(p.x, alcada / 2, p.z);
    cos.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), p.angle);
    return cos;
  });
  const pla = (y, gir) => {
    const cos = new CANNON.Body({ mass: 0, material: matParet, shape: new CANNON.Plane() });
    cos.quaternion.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), gir);
    cos.position.set(0, y, 0);
    return cos;
  };
  cossos.push(pla(0, -Math.PI / 2));
  if (ambSostre) cossos.push(pla(alcada, Math.PI / 2));
  return cossos;
}

// Evita que la pilota aparegui a l'altra banda d'una paret que tens a tocar.
// mateixaBanda(p) diu si p és a la mateixa banda de les parets que l'alumne.
function separacioSegura(origen, dir, mateixaBanda) {
  if (!mateixaBanda(origen)) return SEPARACIO_INICIAL;
  for (let d = SEPARACIO_INICIAL; d > 0; d -= 0.05) {
    const marge = d + RADI_PILOTA;
    if (mateixaBanda({ x: origen.x + dir.x * marge, z: origen.z + dir.z * marge })) return d;
  }
  return 0;
}

export function crearCosPilota(origen, dir, velocitat, mateixaBanda) {
  const d = separacioSegura(origen, dir, mateixaBanda);
  const cos = new CANNON.Body({
    mass: 0.3, material: matPilota, shape: new CANNON.Sphere(RADI_PILOTA),
    linearDamping: 0.05, angularDamping: 0.2,
  });
  cos.position.set(origen.x + dir.x * d, origen.y + dir.y * d, origen.z + dir.z * d);
  cos.velocity.set(dir.x * velocitat, dir.y * velocitat, dir.z * velocitat);
  return cos;
}
