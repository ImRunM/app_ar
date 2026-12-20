// Càlculs acústics simplificats per a 3r d'ESO. No depèn de la RA ni de la pàgina.

// Aïllament d'una paret simple (RA, en dBA) a partir de la seva massa per m².
// És la «llei de massa» del DB-HR del Codi Tècnic de l'Edificació, annex A (A.16 i A.17).
// Va bé per a parets massisses (formigó, maó). Per a materials lleugers és només orientativa:
// si hi ha una dada mesurada, posa-la a materials.js com a «aillament».
export function lleiDeMassa(massa) {
  return massa <= 150 ? 16.6 * Math.log10(massa) + 5 : 36.5 * Math.log10(massa) - 38.5;
}

// Resum acústic i tèrmic d'una paret feta d'un sol material.
export function calcular(material, nivellEmes = 80) {
  const massa = material.densitat * material.gruix;              // kg/m²
  const aillament = material.aillament ?? lleiDeMassa(massa);    // dBA
  // Repartiment de l'energia que arriba a la paret (suma 1):
  const travessa = 10 ** (-aillament / 10);
  const reflecteix = 1 - material.absorcio;                      // absorcio = coeficient α
  const absorbeix = Math.max(0, 1 - reflecteix - travessa);      // es converteix en calor
  return {
    massa, aillament, reflecteix, absorbeix, travessa,
    nivellEmes,
    nivellReflectit: nivellEmes + 10 * Math.log10(reflecteix),
    nivellRere: Math.max(0, nivellEmes - aillament),
    resistenciaTermica: material.gruix / material.conductivitat, // m²·K/W
  };
}
