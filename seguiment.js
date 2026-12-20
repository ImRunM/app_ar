// Tria el motor de seguiment RA. app.js només coneix aquest fitxer.
//
//  - WebXR: l'ofereixen Chrome a Android (ARCore) i Needle Go a l'iPhone (ARKit). És el més estable.
//  - 8th Wall: per a Safari a l'iPhone, que no té WebXR. Menys estable.
//
// Els dos motors reben els mateixos paràmetres:
//   canvas, overlay    elements de la pàgina
//   contingut          THREE.Group que es veu sobre la càmera (el terra és y = 0, en metres)
//   terraFixat()       true quan ja s'ha marcat algun punt i el terra no s'ha de moure
//   enProgres(text)    què s'està carregant
//   enLlest()          ja es pot marcar
//   enFotograma(cam)   un cop per fotograma, amb la càmera en coordenades del contingut
//   enToc(raig)        l'usuari ha tocat l'escena
//   enSeguiment(bo)    qualitat del seguiment
//   enError(text)      error després d'haver començat
// i retornen { nom, aturar }.

import { iniciar8thWall } from './seguiment-8thwall.js';
import { iniciarWebXR } from './seguiment-webxr.js';

export async function teWebXR() {
  try { return !!(await navigator.xr?.isSessionSupported('immersive-ar')); } catch { return false; }
}

export const esIPhone = /iPhone|iPad|iPod/.test(navigator.userAgent);

// Obre aquesta mateixa pàgina dins de Needle Go, un App Clip que hi afegeix WebXR amb ARKit.
export function enllacNeedle() {
  return `https://appclip.needle.tools/ar?url=${encodeURIComponent(location.origin + location.pathname + location.search)}`;
}

// IMPORTANT: s'ha de cridar directament des d'un clic (permisos d'iOS).
export function iniciarSeguiment({ webxr, ...opcions }) {
  return webxr ? iniciarWebXR(opcions) : iniciar8thWall(opcions);
}
