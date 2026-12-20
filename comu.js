// Utilitats compartides pels dos motors de seguiment i pel mode simulació.

import * as THREE from 'three';

// Error amb un missatge pensat perquè el llegeixi l'alumne.
export class ErrorSeguiment extends Error {}

const raycaster = new THREE.Raycaster();

// Raig que surt de la càmera i passa per un punt de la pantalla (en píxels).
export function raigPantalla(camera, x, y) {
  raycaster.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
  return raycaster.ray.clone();
}

// Crida enToc(x, y) quan es toca l'element sense arrossegar.
export function escoltarTocs(element, enToc) {
  let inici = null;
  element.addEventListener('pointerdown', (e) => { if (e.isPrimary) inici = { x: e.clientX, y: e.clientY }; });
  element.addEventListener('pointercancel', () => { inici = null; });
  element.addEventListener('pointerup', (e) => {
    if (!inici || !e.isPrimary) return;
    const mogut = Math.hypot(e.clientX - inici.x, e.clientY - inici.y);
    inici = null;
    if (mogut <= 12) enToc(e.clientX, e.clientY);
  });
}
