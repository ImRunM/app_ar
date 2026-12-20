// Dades dels materials. L'ORDRE IMPORTA: ha de ser el mateix que a targetes/targetes.mind.
// Si afegeixes o reordenes materials, torna a generar les targetes amb targetes.html.
//
//   gruix          m        gruix de la paret de la mostra
//   densitat       kg/m³
//   absorcio       0 a 1    coeficient d'absorció acústica mitjà (α)
//   conductivitat  W/(m·K)  conductivitat tèrmica (λ)
//   aillament      dBA      opcional: valor mesurat. Si no hi és, es calcula amb la llei de massa

const CEC = {
  text: "Catálogo de Elementos Constructivos del CTE (Instituto Eduardo Torroja)",
  url: 'https://www.codigotecnico.org/Programas/CatalogoElementosConstructivos.html',
};
const DBHR = {
  text: 'CTE, Documento Básico HR Protección frente al ruido, annex A',
  url: 'https://boe.es/boe/dias/2007/10/23/pdfs/A42992-43045.pdf',
};

export const MATERIALS = [
  {
    id: 'formigo',
    nom: 'Formigó',
    gruix: 0.15,
    densitat: 2400,       // CEC: formigó armat, 2300 < ρ ≤ 2500
    absorcio: 0.04,       // CEC: «hormigón visto», α mitjà
    conductivitat: 2.3,   // CEC: formigó armat, 2300 < ρ ≤ 2500
    color: '#9a9a96',
    idea: "Pesa molt i per això aïlla bé del soroll del veí. Però és dur i llis: el so hi rebota i l'habitació fa eco. A més, deixa passar la calor amb facilitat.",
    fonts: [CEC, DBHR],
  },
];
