import type { Caso } from "@/lib/lexia-data";
import type { RagDocumentHit } from "@/lib/legal-sources";

interface RagEntry {
  id: string;
  title: string;
  source: string;
  category: string;
  keywords: string[];
  excerpt: string;
}

export const LEGAL_RAG_CORPUS: RagEntry[] = [
  {
    id: "RAG-CPC-148",
    title: "Artículo 148 · Código Procesal Civil (Ley N.° 1337/88)",
    source: "Repositorio RAG LexIA · Referencia procesal civil",
    category: "Civil",
    keywords: ["148", "plazo", "plazos", "dias", "habiles", "cpc", "traslado", "contestacion", "feriado"],
    excerpt:
      "Los plazos judiciales corren en días hábiles, excluyendo sábados, domingos y feriados declarados por la Corte Suprema de Justicia o por ley, salvo habilitación expresa de días y horas inhábiles.",
  },
  {
    id: "RAG-CC-1989",
    title: "Prescripción adquisitiva · Código Civil Paraguayo (Ley N.° 1183/85)",
    source: "Repositorio RAG LexIA · Referencia civil patrimonial",
    category: "Civil",
    keywords: ["prescripcion", "adquisitiva", "usucapion", "1989", "civil", "posesion"],
    excerpt:
      "Referencia interna sobre posesión continua, pública e inequívoca y plazos de prescripción ordinaria y extraordinaria en el Código Civil. Requiere contraste de vigencia y concordancias en BACN.",
  },
  {
    id: "RAG-LEY-6534",
    title: "Ley N.° 6534/2020 · Protección de Datos Personales Crediticios",
    source: "Repositorio RAG LexIA · Privacidad y datos",
    category: "Admin.",
    keywords: ["6534", "datos", "privacidad", "personales", "consentimiento", "proteccion", "informconf"],
    excerpt:
      "Establece principios de consentimiento, finalidad, actualización y derecho de acceso/rectificación/cancelación sobre datos personales crediticios en la República del Paraguay.",
  },
  {
    id: "RAG-LEY-1328",
    title: "Ley N.° 1328/98 · Derecho de Autor y Derechos Conexos",
    source: "Repositorio RAG LexIA · Propiedad intelectual",
    category: "Comercial",
    keywords: ["1328", "autor", "propiedad", "intelectual", "copyright", "contrato"],
    excerpt:
      "Regula la titularidad moral y patrimonial de obras literarias, jurídicas, digitales y bases de datos en Paraguay.",
  },
  {
    id: "RAG-CN-33-135",
    title: "Constitución Nacional · Arts. 33 (Intimidad) y 135 (Habeas Data)",
    source: "Repositorio RAG LexIA · Marco constitucional",
    category: "Constitucional",
    keywords: ["constitucion", "33", "135", "habeas", "intimidad", "privacidad", "garantia"],
    excerpt:
      "El Art. 33 garantiza la intimidad personal y familiar; el Art. 135 consagra el Habeas Data para acceder y rectificar información en registros públicos o privados.",
  },
  {
    id: "RAG-CSJ-ACORDADA",
    title: "Calendario de feriados y plazos judiciales CSJ",
    source: "Repositorio RAG LexIA · Referencia orientativa CSJ",
    category: "Laboral",
    keywords: ["acordada", "csj", "corte", "feriado", "audiencia", "laboral", "poder judicial", "suspension"],
    excerpt:
      "Las suspensiones de plazos y asuetos judiciales se rigen por Acordadas de la Excma. Corte Suprema de Justicia publicadas en pj.gov.py y csj.gov.py. Debe verificarse cada fecha oficial antes de computar vencimientos.",
  },
];

// Feriados nacionales / judiciales referenciales 2026 (requiere contraste oficial CSJ)
const REFERENTIAL_HOLIDAYS_2026 = new Set([
  "2026-01-01",
  "2026-03-01",
  "2026-04-02",
  "2026-04-03",
  "2026-05-01",
  "2026-05-14",
  "2026-05-15",
  "2026-06-12",
  "2026-08-15",
  "2026-09-29",
  "2026-12-08",
  "2026-12-25",
]);

function normalizeTerm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function buscarRepositorioRAG(queryText: string, materia?: string): RagDocumentHit[] {
  const normalizedQuery = normalizeTerm(queryText);
  const tokens = normalizedQuery.split(/[^a-z0-9]+/).filter((t) => t.length >= 2);
  const normalizedMateria = materia ? normalizeTerm(materia) : "";

  const scored = LEGAL_RAG_CORPUS.map((entry) => {
    let score = 0;
    const haystack = normalizeTerm(`${entry.title} ${entry.excerpt} ${entry.keywords.join(" ")}`);
    for (const token of tokens) {
      if (haystack.includes(token)) score += 2;
      if (entry.keywords.some((k) => normalizeTerm(k) === token)) score += 3;
    }
    if (normalizedMateria && normalizeTerm(entry.category) === normalizedMateria) {
      score += 2;
    }
    return { entry, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  return scored.map(({ entry }) => ({
    id: entry.id,
    title: entry.title,
    source: entry.source,
    category: entry.category,
    excerpt: entry.excerpt,
    origin: "rag_internal" as const,
  }));
}

export function calcularPlazoProcesal(diasHabiles: number, fechaInicioIso?: string): {
  diasHabiles: number;
  fechaInicio: string;
  fechaVencimientoEstimada: string;
  feriadosExcluidos: string[];
  nota: string;
} {
  const safeDays = Math.max(1, Math.min(90, Math.round(Number.isFinite(diasHabiles) ? diasHabiles : 5)));
  const start = fechaInicioIso ? new Date(`${fechaInicioIso}T12:00:00Z`) : new Date();
  const validStart = Number.isNaN(start.getTime()) ? new Date() : start;
  const cursor = new Date(validStart);
  const skippedHolidays: string[] = [];
  let counted = 0;

  while (counted < safeDays) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const day = cursor.getUTCDay();
    const iso = cursor.toISOString().slice(0, 10);
    if (day === 0 || day === 6) continue;
    if (REFERENTIAL_HOLIDAYS_2026.has(iso)) {
      skippedHolidays.push(iso);
      continue;
    }
    counted += 1;
  }

  return {
    diasHabiles: safeDays,
    fechaInicio: validStart.toISOString().slice(0, 10),
    fechaVencimientoEstimada: cursor.toISOString().slice(0, 10),
    feriadosExcluidos: skippedHolidays,
    nota: "Cálculo orientativo según Art. 148 CPC. Verifique asuetos y acordadas vigentes de la CSJ.",
  };
}

export function consultarExpedienteMesa(activeCase?: Caso | null) {
  if (!activeCase) {
    return {
      disponible: false,
      resumen: "No hay un expediente activo seleccionado en la mesa.",
    };
  }
  return {
    disponible: true,
    id: activeCase.id,
    materia: activeCase.materia,
    titulo: activeCase.titulo,
    sede: activeCase.sede,
    estado: activeCase.estado,
    plazo: activeCase.plazo,
    vence: activeCase.vence,
    riesgo: activeCase.riesgo,
    avance: activeCase.avance,
  };
}
