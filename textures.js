// Dibuixos fets per codi: la cara de cada targeta i la textura de la paret 3D.
// Són deterministes (mateixa llavor, mateix dibuix), però les lletres depenen del navegador:
// la targeta impresa i targetes.mind han de sortir sempre de la mateixa generació.

export const MIDA_TARGETA = { amplada: 1200, alcada: 840 }; // píxels. Impresa: 15 x 10,5 cm

function atzar(text) { // generador pseudoaleatori amb llavor
  let a = 2166136261;
  for (const c of text) a = Math.imul(a ^ c.codePointAt(0), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pedra irregular (àrid) de radi r
function pedra(ctx, rnd, x, y, r, color) {
  const n = 5 + Math.floor(rnd() * 4);
  const gir = rnd() * Math.PI * 2;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = gir + (i / n) * Math.PI * 2;
    const d = r * (0.65 + rnd() * 0.45);
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

// Reparteix pedres sense que se solapin, de grans a petites
function arids(ctx, rnd, w, h, mides, tons) {
  const posades = [];
  for (const [r, quantes] of mides) {
    for (let i = 0, intents = 0; i < quantes && intents < quantes * 30; intents++) {
      const x = rnd() * w, y = rnd() * h;
      const mida = r * (0.75 + rnd() * 0.5);
      if (posades.some((p) => Math.hypot(p.x - x, p.y - y) < (p.r + mida) * 0.98)) continue;
      posades.push({ x, y, r: mida });
      pedra(ctx, rnd, x, y, mida, tons[Math.floor(rnd() * tons.length)]);
      i++;
    }
  }
}

const PATRONS = {
  // Secció de formigó: pasta grisa amb graves de moltes mides
  formigo(ctx, rnd, w, h) {
    ctx.fillStyle = '#b9b8b2';
    ctx.fillRect(0, 0, w, h);
    arids(ctx, rnd, w, h, [[74, 14], [46, 34], [27, 90], [14, 240], [7, 420]],
      ['#2f3133', '#4d4f50', '#6d6a64', '#8a7f6f', '#e9e6dd', '#fbfaf6', '#3d3a36']);
  },
};

// Dibuixa la targeta d'un material i retorna el canvas.
export function dibuixarTargeta(material) {
  const { amplada: w, alcada: h } = MIDA_TARGETA;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  PATRONS[material.id](ctx, atzar(`targeta-${material.id}`), w, h);

  // Etiqueta amb el nom
  ctx.fillStyle = '#14181d';
  ctx.beginPath();
  ctx.roundRect(48, h - 218, 660, 170, 18);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 92px Inter, Arial, sans-serif';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(material.nom, 84, h - 118, 590);
  ctx.font = '500 32px Inter, Arial, sans-serif';
  ctx.fillStyle = '#ffc857';
  ctx.fillText('Mostrari de materials', 86, h - 72, 590);
  return canvas;
}

// Textura de la cara de la paret 3D.
export function dibuixarParet(material) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const rnd = atzar(`paret-${material.id}`);
  ctx.fillStyle = material.color;
  ctx.fillRect(0, 0, 512, 512);
  // Gra fi i taques suaus
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.12)';
    ctx.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 3, 1 + rnd() * 3);
  }
  if (material.id === 'formigo') { // juntes i forats de l'encofrat
    ctx.strokeStyle = 'rgba(0,0,0,.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, 512, 512);
    ctx.strokeRect(0, 256, 512, 256);
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    for (const x of [96, 416]) for (const y of [64, 192, 320, 448]) {
      ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
    }
  }
  return canvas;
}
