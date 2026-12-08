import type { Caso } from "@/lib/lexia-data";
import type { RagDocumentHit } from "@/lib/legal-sources";

interface RagEntry {
  id: string;
  title: string;
  officialName: string;
  lawNumberYear: string;
  applicableArticles: string;
  officialUrl: string;
  vigenciaStatus: string;
  modificationsNote: string;
  source: string;
  category: string;
  keywords: string[];
  excerpt: string;
}

export const LEGAL_RAG_CORPUS: RagEntry[] = [
  // =========================================================================
  // BASE TRANSVERSAL
  // =========================================================================
  {
    id: "RAG-CN-1992",
    title: "Constitución Nacional de la República del Paraguay (1992) · Amparo y Garantías",
    officialName: "Constitución de la República del Paraguay",
    lawNumberYear: "Constitución Nacional / 1992",
    applicableArticles: "Arts. 16, 17, 33, 47, 132 (Inconstitucionalidad), 134 (Amparo), 135 (Habeas Data), 137 y 256",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/9580/constitucion-nacional-de-1992",
    vigenciaStatus: "Vigente — contrastar ficha BACN",
    modificationsNote:
      "Enmienda Constitucional N.° 1/2011 (Art. 120, sufragio en el exterior). Nota de corrección: el enlace anterior ID 2430 correspondía en BACN a la Ley 846; el enlace verificado es ID 9580. Acción de Amparo regida por Art. 134 CN en concordancia con el CPC y Ley 609/95.",
    source: "Índice RAG LexIA · Base Transversal / Constitucional (BACN)",
    category: "Constitucional",
    keywords: [
      "constitucion",
      "nacional",
      "1992",
      "amparo",
      "accion",
      "habeas",
      "data",
      "corpus",
      "inconstitucionalidad",
      "33",
      "132",
      "134",
      "135",
      "137",
      "defensa",
      "garantias",
    ],
    excerpt:
      "Consagra la supremacía constitucional (Art. 137), el debido proceso y defensa en juicio (Arts. 16-17), la Acción de Amparo ante actos u omisiones ilegítimos urgentes (Art. 134), el Habeas Data (Art. 135) y el control de constitucionalidad ante la CSJ (Art. 132).",
  },
  {
    id: "RAG-COJ-879",
    title: "Código de Organización Judicial · Ley N.° 879/1981",
    officialName: "Ley N.° 879/1981 — Código de Organización Judicial",
    lawNumberYear: "Ley N.° 879 / 1981",
    applicableArticles: "Organización de tribunales, juzgados, competencia por fuero/cuantía, auxiliares de justicia",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/2321/codigo-de-organizacion-judicial",
    vigenciaStatus: "Modificada parcialmente — verificar reformas en BACN",
    modificationsNote:
      "Modificado por leyes posteriores (ej. Ley 903/96, Ley 1838/01, Ley 1839/01, Ley 4133/10 y Ley 609/95). Nota: ID 3020 en BACN apuntaba a Ley 5299; ID verificado es 2321.",
    source: "Índice RAG LexIA · Base Transversal (BACN)",
    category: "Base Transversal",
    keywords: [
      "879",
      "coj",
      "organizacion",
      "judicial",
      "competencia",
      "juzgados",
      "tribunales",
      "fuero",
      "jurisdiccion",
      "auxiliares",
    ],
    excerpt:
      "Estructura el Poder Judicial, la competencia material, territorial y por cuantía de juzgados y tribunales, así como el régimen disciplinario y de auxiliares de justicia.",
  },
  {
    id: "RAG-CC-1183",
    title: "Código Civil Paraguayo · Ley N.° 1183/1985",
    officialName: "Ley N.° 1183/1985 — Código Civil",
    lawNumberYear: "Ley N.° 1183 / 1985",
    applicableArticles: "Obligaciones, contratos, derechos reales, prescripción (Art. 1989 y ss.), responsabilidad civil",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/5293/codigo-civil",
    vigenciaStatus: "Modificada parcialmente — verificar reformas en BACN",
    modificationsNote:
      "Modificado por Ley 1/1992, Ley 45/1991 (divorcio) y Ley 2169/2003 (mayoría de edad). Nota: ID 3133 en BACN apuntaba a Ley 780; ficha verificada Libro I en ID 5293 (y Libros II–V en 5299, 522, 524, 528).",
    source: "Índice RAG LexIA · Materia Civil (BACN)",
    category: "Civil",
    keywords: [
      "codigo",
      "civil",
      "1183",
      "prescripcion",
      "adquisitiva",
      "usucapion",
      "1989",
      "obligaciones",
      "contratos",
      "danos",
      "posesion",
      "sucesiones",
    ],
    excerpt:
      "Regula las personas, hechos y actos jurídicos, obligaciones, contratos civiles, derechos reales (incluyendo prescripción adquisitiva ordinaria y extraordinaria) y sucesiones en la República del Paraguay.",
  },
  {
    id: "RAG-TASAS-669",
    title: "Ley de Tasas Judiciales · Ley N.° 669/1995",
    officialName: "Ley N.° 669/1995 — Modifica los gravámenes de la Ley N.° 284/71 de Tasas Judiciales",
    lawNumberYear: "Ley N.° 669 / 1995",
    applicableArticles: "Base imponible, alícuotas, exenciones y momento de pago de tasas judiciales",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/2342/tasas-judiciales",
    vigenciaStatus: "Verificar modificaciones y acordadas de liquidación en BACN / CSJ",
    modificationsNote:
      "Modifica la Ley N.° 284/1971 y se complementa con reglamentaciones de ingresos judiciales de la CSJ. Nota: ID 2931 apuntaba a Ley 178; ID verificado es 2342.",
    source: "Índice RAG LexIA · Base Transversal (BACN)",
    category: "Base Transversal",
    keywords: [
      "669",
      "284",
      "tasas",
      "judiciales",
      "tasa",
      "liquidacion",
      "ingresos",
      "exencion",
      "juicio",
    ],
    excerpt:
      "Establece los gravámenes y alícuotas aplicables a las actuaciones judiciales ante los distintos fueros del Poder Judicial, así como los supuestos de exención.",
  },
  {
    id: "RAG-CONF-6822",
    title: "Servicios de Confianza y Firma Digital · Ley N.° 6822/2021",
    officialName:
      "Ley N.° 6822/2021 — De los Servicios de Confianza para las Transacciones Electrónicas, del Documento Electrónico y los Documentos Transmisibles Electrónicos",
    lawNumberYear: "Ley N.° 6822 / 2021",
    applicableArticles: "Firma electrónica cualificada/avanzada, documento electrónico, sello de tiempo y validez probatoria",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/10318/servicios-de-confianza",
    vigenciaStatus: "Vigente — contrastar reglamentación vigente en BACN",
    modificationsNote:
      "Sustituye el marco anterior de la Ley 4017/2010 sobre firma digital. Nota: ID 9651 apuntaba a Ley 6796; ID verificado es 10318.",
    source: "Índice RAG LexIA · Base Transversal (BACN)",
    category: "Base Transversal",
    keywords: [
      "6822",
      "firma",
      "digital",
      "electronica",
      "servicios",
      "confianza",
      "documento",
      "electronico",
      "cualificada",
      "certificado",
    ],
    excerpt:
      "Regula los servicios de confianza, la firma electrónica cualificada, el sello de tiempo electrónico y la equivalencia funcional y valor probatorio del documento electrónico.",
  },

  // =========================================================================
  // CIVIL, COMERCIAL Y CONTENCIOSO ADMINISTRATIVO
  // =========================================================================
  {
    id: "RAG-CPC-1337",
    title: "Código Procesal Civil · Ley N.° 1337/1988 (Art. 148 y plazos)",
    officialName: "Ley N.° 1337/1988 — Código Procesal Civil",
    lawNumberYear: "Ley N.° 1337 / 1988",
    applicableArticles: "Art. 145–150 (plazos procesales), Art. 222–235 (contestación), recursos y ejecución",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/3038/codigo-procesal-civil",
    vigenciaStatus: "Modificada parcialmente — verificar reformas en BACN y acordadas CSJ",
    modificationsNote:
      "Reformado parcialmente por leyes posteriores (ej. Ley 4419/11, Ley 4867/13, Ley 6979/22 y expediente electrónico CSJ). Nota: ID 3134 apuntaba a Ley 4721; ID verificado es 3038.",
    source: "Índice RAG LexIA · Materia Procesal Civil (BACN)",
    category: "Procesal Civil",
    keywords: [
      "1337",
      "148",
      "cpc",
      "procesal",
      "civil",
      "plazo",
      "plazos",
      "dias",
      "habiles",
      "traslado",
      "contestacion",
      "demanda",
      "apelacion",
      "feriado",
    ],
    excerpt:
      "Los plazos procesales civiles se computan en días hábiles judiciales (Art. 148 CPC), excluyendo sábados, domingos y feriados o asuetos declarados por la CSJ o por ley.",
  },
  {
    id: "RAG-COM-1034",
    title: "Ley del Comerciante · Ley N.° 1034/1983",
    officialName: "Ley N.° 1034/1983 — Del Comerciante",
    lawNumberYear: "Ley N.° 1034 / 1983",
    applicableArticles: "Estatuto del comerciante, actos de comercio, libros y obligaciones mercantiles",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/2538/del-comerciante",
    vigenciaStatus: "Modificada/complementada — contrastar con leyes societarias especiales en BACN",
    modificationsNote:
      "Complementada por Ley 388/1994 (S.A.), Ley 6480/2020 (EAS) y Ley 194/1993 (distribución). Nota: ID 3044 apuntaba a Ley 5340; ID verificado es 2538.",
    source: "Índice RAG LexIA · Materia Comercial (BACN)",
    category: "Comercial",
    keywords: [
      "comercial",
      "comerciante",
      "1034",
      "sociedades",
      "distribucion",
      "mercantil",
      "empresa",
      "libros",
      "contrato",
    ],
    excerpt:
      "Define los actos de comercio, el estatuto profesional del comerciante, la matrícula mercantil y las obligaciones de contabilidad en sede comercial.",
  },
  {
    id: "RAG-QUIEB-154",
    title: "Ley de Quiebras · Ley N.° 154/1969",
    officialName: "Ley N.° 154/1969 — Que sanciona la Ley de Quiebras",
    lawNumberYear: "Ley N.° 154 / 1969",
    applicableArticles: "Convocación de acreedores, declaración de quiebra, verificación de créditos, sindicatura",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/976/de-quiebras",
    vigenciaStatus: "Modificada parcialmente — verificar reformas en BACN",
    modificationsNote:
      "Modificada en artículos puntuales (ej. Ley 5025/2013 sobre Arts. 138 y 139). Nota: ID 3364 apuntaba a Ley 3313; ID verificado es 976.",
    source: "Índice RAG LexIA · Materia Comercial (BACN)",
    category: "Comercial",
    keywords: [
      "154",
      "quiebras",
      "quiebra",
      "convocacion",
      "acreedores",
      "sindicatura",
      "insolvencia",
      "concurso",
      "creditos",
    ],
    excerpt:
      "Regula el juicio universal de convocación de acreedores y quiebra, la verificación de créditos, la masa concursal y el orden de privilegios.",
  },
  {
    id: "RAG-CONS-1334",
    title: "Defensa del Consumidor y del Usuario · Ley N.° 1334/1998",
    officialName: "Ley N.° 1334/1998 — De Defensa del Consumidor y del Usuario",
    lawNumberYear: "Ley N.° 1334 / 1998",
    applicableArticles: "Derechos básicos del consumidor, deber de información, cláusulas abusivas, garantías",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/897/de-defensa-del-consumidor",
    vigenciaStatus: "Complementada por normativa SEDECO — verificar reformas en BACN",
    modificationsNote:
      "Complementada por Ley 4974/2013 (crea SEDECO). Nota: ID 2753 apuntaba a Ley 4781; ID verificado es 897.",
    source: "Índice RAG LexIA · Civil / Comercial (BACN)",
    category: "Comercial",
    keywords: [
      "1334",
      "consumidor",
      "usuario",
      "sedeco",
      "clausula",
      "abusiva",
      "garantia",
      "proveedor",
      "adhesion",
    ],
    excerpt:
      "Protege los derechos e intereses de consumidores y usuarios, prohíbe cláusulas abusivas en contratos de adhesión y establece la responsabilidad solidaria de proveedores.",
  },
  {
    id: "RAG-ARAN-1376",
    title: "Arancel de Honorarios de Abogados y Procuradores · Ley N.° 1376/1988",
    officialName: "Ley N.° 1376/1988 — Arancel de Honorarios de Abogados y Procuradores",
    lawNumberYear: "Ley N.° 1376 / 1988",
    applicableArticles: "Regulación judicial de honorarios, escalas porcentuales, etapas procesales y pacto de cuota litis",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/2444/arancel-de-abogados",
    vigenciaStatus: "Verificar eventuales modificaciones en BACN",
    modificationsNote:
      "Referencia principal para regulación judicial de honorarios profesionales en todos los fueros. Nota: ID 3166 apuntaba a Ley 4814; ID verificado es 2444.",
    source: "Índice RAG LexIA · Civil / Procesal Civil (BACN)",
    category: "Procesal Civil",
    keywords: [
      "1376",
      "arancel",
      "honorarios",
      "abogados",
      "procuradores",
      "regulacion",
      "cuota",
      "litis",
      "costas",
    ],
    excerpt:
      "Fija las escalas y criterios legales para la regulación judicial de honorarios profesionales de abogados y procuradores según cuantía, instancia y naturaleza del proceso.",
  },
  {
    id: "RAG-PROP-677",
    title: "Propiedad por Pisos y por Departamentos (Propiedad Horizontal) · Ley N.° 677/1960",
    officialName: "Ley N.° 677/1960 — Sobre Propiedad por Pisos y por Departamentos",
    lawNumberYear: "Ley N.° 677 / 1960",
    applicableArticles: "Unidades exclusivas, partes comunes, reglamento de copropiedad y expensas",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/980/propiedad-por-pisos",
    vigenciaStatus: "Concordar con el Libro IV del Código Civil (Ley 1183/85) en BACN",
    modificationsNote:
      "Articulada con el régimen de propiedad por pisos y departamentos del Código Civil Paraguayo. Nota: ID 3305 apuntaba a Ley 3257; ID verificado es 980.",
    source: "Índice RAG LexIA · Materia Civil (BACN)",
    category: "Civil",
    keywords: [
      "677",
      "propiedad",
      "horizontal",
      "pisos",
      "departamentos",
      "condominio",
      "copropiedad",
      "expensas",
      "consorcio",
    ],
    excerpt:
      "Regula el dominio exclusivo sobre pisos o departamentos y el condominio indivisible sobre bienes y espacios comunes, así como el reglamento de copropiedad y administración.",
  },
  {
    id: "RAG-CONT-1462",
    title: "Procedimiento Contencioso Administrativo · Ley N.° 1462/1935",
    officialName: "Ley N.° 1462/1935 — Que establece el Procedimiento para lo Contencioso Administrativo",
    lawNumberYear: "Ley N.° 1462 / 1935",
    applicableArticles: "Demanda contencioso-administrativa, plazos de interposición y agotamiento de vía",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/157/procedimiento-contencioso-administrativo",
    vigenciaStatus: "Modificada parcialmente (Ley 4046/10) — armonizar con Ley 6715/2021 en BACN",
    modificationsNote:
      "Armonizada con la Ley N.° 6715/2021 de Procedimientos Administrativos y Ley N.° 4046/2010.",
    source: "Índice RAG LexIA · Materia Contencioso Administrativo (BACN / CSJ)",
    category: "Contencioso Administrativo",
    keywords: [
      "contencioso",
      "administrativo",
      "1462",
      "6715",
      "recurso",
      "reconsideracion",
      "tribunal",
      "cuentas",
      "acto",
    ],
    excerpt:
      "Establece los presupuestos de admisibilidad y trámite de la acción contencioso-administrativa contra resoluciones definitivas de la Administración Pública ante el Tribunal de Cuentas.",
  },

  // =========================================================================
  // PENAL Y PROCESAL PENAL
  // =========================================================================
  {
    id: "RAG-CP-1160",
    title: "Código Penal · Ley N.° 1160/1997 (y Ley N.° 3440/2008)",
    officialName: "Ley N.° 1160/1997 — Código Penal de la República del Paraguay",
    lawNumberYear: "Ley N.° 1160 / 1997 (modif. Ley N.° 3440 / 2008)",
    applicableArticles: "Parte general (hechos punibles, tipicidad, penas) y Parte especial",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/3497/codigo-penal",
    vigenciaStatus: "Modificada por Ley 3440/2008 y leyes penales posteriores — verificar en BACN",
    modificationsNote: "Reformas relevantes en Ley 3440/2008, Ley 4439/2011 (delitos informáticos) y posteriores.",
    source: "Índice RAG LexIA · Materia Penal (BACN)",
    category: "Penal",
    keywords: [
      "penal",
      "1160",
      "3440",
      "delito",
      "crimen",
      "hecho",
      "punible",
      "pena",
      "lesion",
      "estafa",
    ],
    excerpt:
      "Tipifica los hechos punibles (crímenes y delitos), los presupuestos de la punibilidad, las causas de justificación y las sanciones penales en Paraguay.",
  },
  {
    id: "RAG-CPP-1286",
    title: "Código Procesal Penal · Ley N.° 1286/1998",
    officialName: "Ley N.° 1286/1998 — Código Procesal Penal",
    lawNumberYear: "Ley N.° 1286 / 1998",
    applicableArticles: "Etapas preparatoria, intermedia, juicio oral y medidas cautelares",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/203/codigo-procesal-penal",
    vigenciaStatus: "Modificada parcialmente — verificar reformas en BACN",
    modificationsNote:
      "Modificaciones parciales (ej. Ley 2341/2003, Ley 4431/2011, Ley 6350/2019). Nota: ID 2679 apuntaba a Ley 2506; ID verificado es 203.",
    source: "Índice RAG LexIA · Materia Procesal Penal (BACN)",
    category: "Procesal Penal",
    keywords: [
      "procesal",
      "penal",
      "1286",
      "cpp",
      "imputacion",
      "prision",
      "preventiva",
      "acusacion",
      "juicio",
      "oral",
      "fiscalia",
      "sobreseimiento",
    ],
    excerpt:
      "Instituye el sistema penal acusatorio oral y público, las garantías procesales, la acción penal y los plazos de la etapa preparatoria e intermedia.",
  },
  {
    id: "RAG-EJEC-5162",
    title: "Código de Ejecución Penal · Ley N.° 5162/2014",
    officialName: "Ley N.° 5162/2014 — Código de Ejecución Penal para la República del Paraguay",
    lawNumberYear: "Ley N.° 5162 / 2014",
    applicableArticles: "Control jurisdiccional de ejecución de penas, libertad condicional, salidas transitorias y redención",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/3876/codigo-de-ejecucion-penal",
    vigenciaStatus: "Verificar modificaciones posteriores en BACN",
    modificationsNote: "Nota: ID 2361 apuntaba a Ley 325; ID verificado es 3876.",
    source: "Índice RAG LexIA · Materia Penal (BACN)",
    category: "Penal",
    keywords: [
      "5162",
      "ejecucion",
      "penal",
      "condena",
      "libertad",
      "condicional",
      "redencion",
      "penitenciaria",
      "juzgado",
    ],
    excerpt:
      "Regula la ejecución de penas privativas de libertad y medidas de seguridad, los derechos de las personas privadas de libertad y los incidentes ante el Juez de Ejecución.",
  },
  {
    id: "RAG-DROG-1340",
    title: "Ley de Estupefacientes y Drogas Peligrosas · Ley N.° 1340/1988",
    officialName:
      "Ley N.° 1340/1988 — Que modifica, adiciona y actualiza la Ley N.° 357/72 que reprime el tráfico ilícito de estupefacientes",
    lawNumberYear: "Ley N.° 1340 / 1988",
    applicableArticles: "Tenencia, tráfico ilícito, comercialización, incautación y medidas de prevención",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/2562/ley-1340-estupefacientes",
    vigenciaStatus: "Modificada parcialmente (Ley 1881/02, Ley 5434/15, Ley 6902/22) — verificar en BACN",
    modificationsNote: "Nota: ID 3153 apuntaba a Ley 4783; ID verificado es 2562.",
    source: "Índice RAG LexIA · Materia Penal (BACN)",
    category: "Penal",
    keywords: [
      "1340",
      "drogas",
      "estupefacientes",
      "narcotrafico",
      "trafico",
      "tenencia",
      "senad",
      "sustancias",
    ],
    excerpt:
      "Tipifica y reprime las conductas vinculadas al tráfico ilícito, posesión y suministro de estupefacientes y drogas peligrosas, junto con su régimen procesal especial.",
  },
  {
    id: "RAG-MUJ-5777",
    title: "Protección Integral a las Mujeres contra toda forma de Violencia · Ley N.° 5777/2016",
    officialName: "Ley N.° 5777/2016 — De Protección Integral a las Mujeres, contra toda forma de Violencia",
    lawNumberYear: "Ley N.° 5777 / 2016",
    applicableArticles: "Tipos de violencia, medidas urgentes de protección, feminicidio y deberes institucionales",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/8356/proteccion-integral-a-las-mujeres",
    vigenciaStatus: "Vigente — contrastar reglamentación y acordadas CSJ en BACN",
    modificationsNote: "Nota: ID 5280 arrojaba error en BACN ('no existe'); ID verificado es 8356.",
    source: "Índice RAG LexIA · Materia Penal / Protección (BACN)",
    category: "Penal",
    keywords: [
      "5777",
      "mujeres",
      "violencia",
      "proteccion",
      "integral",
      "feminicidio",
      "medidas",
      "restriccion",
      "genero",
    ],
    excerpt:
      "Establece políticas de prevención, sanción y erradicación de la violencia contra las mujeres, medidas urgentes de protección ante juzgados de paz y tipifica el feminicidio.",
  },
  {
    id: "RAG-LAV-1015",
    title: "Prevención y Represión del Lavado de Dinero o Bienes · Ley N.° 1015/1997",
    officialName:
      "Ley N.° 1015/1997 — Que previene y reprime los actos ilícitos destinados a la legitimación de dinero o bienes",
    lawNumberYear: "Ley N.° 1015 / 1997",
    applicableArticles: "Sujetos obligados, debida diligencia, SEPRELAD, reportes de operaciones sospechosas y sanciones",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/988/ley-1015-legitimacion-de-dinero",
    vigenciaStatus: "Modificada por Ley 3783/2009 y leyes antilavado posteriores — verificar en BACN",
    modificationsNote:
      "Modificada por Ley 3783/2009 y concordante con Art. 196 CP (Ley 3440/08) y Ley 6446/19. Nota: ID 2800 apuntaba a Ley 4365; ID verificado es 988.",
    source: "Índice RAG LexIA · Materia Penal / Financiero (BACN)",
    category: "Penal",
    keywords: [
      "1015",
      "lavado",
      "activos",
      "dinero",
      "legitimacion",
      "seprelad",
      "sujetos",
      "obligados",
      "ros",
    ],
    excerpt:
      "Instituye el sistema administrativo de prevención del lavado de dinero o bienes (SEPRELAD), las obligaciones de debida diligencia y el reporte de operaciones sospechosas.",
  },

  // =========================================================================
  // LABORAL
  // =========================================================================
  {
    id: "RAG-LAB-213",
    title: "Código del Trabajo · Ley N.° 213/1993 y Código Procesal del Trabajo · Ley N.° 742/1961",
    officialName: "Ley N.° 213/1993 — Establece el Código del Trabajo (y Ley N.° 742/1961 CPT)",
    lawNumberYear: "Ley N.° 213 / 1993 (modif. Ley N.° 496/1995) y Ley N.° 742 / 1961",
    applicableArticles: "Contrato de trabajo, despido, indemnización, preaviso, estabilidad y audiencia laboral",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/2608/codigo-del-trabajo",
    vigenciaStatus: "Modificada (Ley 496/1995 y leyes complementarias) — verificar en BACN",
    modificationsNote:
      "Complementada por normativa de IPS y salario mínimo vigente. Nota: ID 2328 apuntaba a texto doctrinario; ID verificado del Código del Trabajo es 2608.",
    source: "Índice RAG LexIA · Materia Laboral (BACN)",
    category: "Laboral",
    keywords: [
      "laboral",
      "trabajo",
      "213",
      "496",
      "742",
      "despido",
      "indemnizacion",
      "preaviso",
      "aguinaldo",
      "audiencia",
      "salario",
      "estabilidad",
    ],
    excerpt:
      "Regula las relaciones individuales y colectivas de trabajo, las causales de terminación, el cálculo de preaviso e indemnización por despido injustificado y el fuero laboral.",
  },
  {
    id: "RAG-TEL-6738",
    title: "Modalidad del Teletrabajo en Relación de Dependencia · Ley N.° 6738/2021",
    officialName: "Ley N.° 6738/2021 — Que establece la modalidad del Teletrabajo en relación de dependencia",
    lawNumberYear: "Ley N.° 6738 / 2021",
    applicableArticles: "Contrato de teletrabajo, desconexión digital, provisión de equipos y riesgos laborales",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/9582/teletrabajo",
    vigenciaStatus: "Vigente — verificar reglamentación MTESS en BACN",
    modificationsNote: "Nota: ID 9560 apuntaba a Ley 6722; ID verificado en BACN es 9582.",
    source: "Índice RAG LexIA · Materia Laboral (BACN)",
    category: "Laboral",
    keywords: [
      "6738",
      "teletrabajo",
      "remoto",
      "desconexion",
      "digital",
      "dependencia",
      "mtess",
      "laboral",
    ],
    excerpt:
      "Regula el teletrabajo en relación de dependencia en el sector público y privado, garantizando igualdad de trato, derecho a la desconexión y seguridad ocupacional.",
  },
  {
    id: "RAG-DOM-5407",
    title: "Trabajo Doméstico · Ley N.° 5407/2015",
    officialName: "Ley N.° 5407/2015 — Del Trabajo Doméstico",
    lawNumberYear: "Ley N.° 5407 / 2015",
    applicableArticles: "Jornada, salario mínimo legal (modif. Ley 6338/19), IPS, vacaciones, aguinaldo e indemnización",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/4392/trabajo-domestico",
    vigenciaStatus: "Modificada en salario mínimo (Ley 6338/2019) — verificar en BACN",
    modificationsNote:
      "El Art. 10 sobre salario fue equiparado al 100% del salario mínimo legal por Ley N.° 6338/2019. Nota: ID 3750 apuntaba a Ley 4381; ID verificado es 4392.",
    source: "Índice RAG LexIA · Materia Laboral (BACN)",
    category: "Laboral",
    keywords: [
      "5407",
      "6338",
      "domestico",
      "empleo",
      "trabajo",
      "salario",
      "ips",
      "jornada",
      "laboral",
    ],
    excerpt:
      "Regula el contrato de trabajo doméstico, derechos laborales, seguridad social ante el IPS, jornada máxima, descansos e indemnización por terminación.",
  },

  // =========================================================================
  // NIÑEZ Y ADOLESCENCIA
  // =========================================================================
  {
    id: "RAG-NA-1680",
    title: "Código de la Niñez y la Adolescencia · Ley N.° 1680/2001",
    officialName: "Ley N.° 1680/2001 — Código de la Niñez y la Adolescencia",
    lawNumberYear: "Ley N.° 1680 / 2001",
    applicableArticles: "Interés superior del niño, asistencia alimentaria, convivencia y justicia penal adolescente",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/5261/codigo-de-la-ninez-y-la-adolescencia",
    vigenciaStatus: "Modificada parcialmente — verificar reformas en BACN",
    modificationsNote:
      "Concordante con Ley 6083/2018 (asistencia alimenticia) y Ley 6486/2020. Nota: ID 2610 apuntaba a texto distinto en BACN; ficha verificada del Código en ID 5261.",
    source: "Índice RAG LexIA · Materia Niñez y Adolescencia (BACN)",
    category: "Niñez y Adolescencia",
    keywords: [
      "ninez",
      "niñez",
      "adolescencia",
      "1680",
      "alimentos",
      "asistencia",
      "alimentaria",
      "convivencia",
      "patria",
      "potestad",
      "menor",
    ],
    excerpt:
      "Consagra el principio del interés superior del niño y adolescente, la protección integral, el régimen de asistencia alimentaria, convivencia y jurisdicción especializada.",
  },
  {
    id: "RAG-ADOP-6486",
    title: "Derecho a Vivir en Familia y Adopción · Ley N.° 6486/2020",
    officialName:
      "Ley N.° 6486/2020 — De Promoción y Protección del Derecho de Niños, Niñas y Adolescentes a Vivir en Familia, que regula las medidas de cuidados alternativos y la adopción",
    lawNumberYear: "Ley N.° 6486 / 2020",
    applicableArticles: "Cuidados alternativos, acogimiento familiar, adopción nacional e internacional y plazos judiciales",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/9165/ley-6486-adopcion",
    vigenciaStatus: "Vigente — derogó la Ley 1136/1997 de Adopciones (verificar en BACN)",
    modificationsNote: "Nota: ID 9202 apuntaba a otro texto; ID verificado en BACN es 9165.",
    source: "Índice RAG LexIA · Materia Niñez y Adolescencia (BACN)",
    category: "Niñez y Adolescencia",
    keywords: [
      "6486",
      "adopcion",
      "adopciones",
      "familia",
      "acogimiento",
      "cuidados",
      "alternativos",
      "minna",
      "ninez",
    ],
    excerpt:
      "Establece el régimen jurídico de las medidas de cuidados alternativos, la desinstitucionalización progresiva y el procedimiento judicial de adopción.",
  },
  {
    id: "RAG-MAY-2169",
    title: "Mayoría de Edad · Ley N.° 2169/2003",
    officialName: "Ley N.° 2169/2003 — Que establece la Mayoría de Edad",
    lawNumberYear: "Ley N.° 2169 / 2003",
    applicableArticles: "Adquisición de mayoría de edad a los 18 años cumplidos y modificación del Código Civil",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/4845/mayoria-de-edad",
    vigenciaStatus: "Vigente — verificar concordancias en BACN",
    modificationsNote:
      "Modificó el Art. 36 del Código Civil y normas concordantes. Nota: ID 2221 apuntaba a Ley 2364; ID verificado es 4845.",
    source: "Índice RAG LexIA · Niñez y Adolescencia / Civil (BACN)",
    category: "Niñez y Adolescencia",
    keywords: ["2169", "mayoria", "edad", "18", "capacidad", "emancipacion", "civil", "ninez"],
    excerpt:
      "Fija en dieciocho años cumplidos la mayoría de edad en la República del Paraguay, otorgando plena capacidad para los actos de la vida civil.",
  },

  // =========================================================================
  // ELECTORAL Y CONSTITUCIONAL / ORGANIZACIÓN CSJ
  // =========================================================================
  {
    id: "RAG-ELEC-834",
    title: "Código Electoral Paraguayo · Ley N.° 834/1996",
    officialName: "Ley N.° 834/1996 — Que establece el Código Electoral Paraguayo",
    lawNumberYear: "Ley N.° 834 / 1996",
    applicableArticles: "Derechos políticos, partidos, elecciones, escrutinio y justicia electoral",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/2346/codigo-electoral-paraguayo",
    vigenciaStatus: "Modificada por leyes de desbloqueo de listas y financiamiento político — verificar en BACN",
    modificationsNote:
      "Complementada por Ley 6318/2019 (voto preferencial) y Ley 6501/2020. Nota: ID 2995 apuntaba a Ley 5251; ID verificado del Código Electoral es 2346.",
    source: "Índice RAG LexIA · Materia Electoral (BACN)",
    category: "Electoral",
    keywords: [
      "electoral",
      "834",
      "elecciones",
      "sufragio",
      "partidos",
      "tsje",
      "escrutinio",
      "candidaturas",
    ],
    excerpt:
      "Regula el ejercicio del sufragio, la organización de partidos y movimientos políticos, las campañas electorales y los procesos ante la Justicia Electoral.",
  },
  {
    id: "RAG-CSJ-609",
    title: "Organización de la Corte Suprema de Justicia · Ley N.° 609/1995",
    officialName: "Ley N.° 609/1995 — Que organiza la Corte Suprema de Justicia",
    lawNumberYear: "Ley N.° 609 / 1995",
    applicableArticles: "Salas Constitucional, Civil/Comercial y Penal; plazos, recurso de casación y acción de inconstitucionalidad",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/2333/organiza-la-corte-suprema-de-justicia",
    vigenciaStatus: "Modificada parcialmente (Ley 3986/10, Ley 4542/11, Ley 7058/23) — verificar en BACN",
    modificationsNote: "Nota: ID 2946 apuntaba a Ley 1081; ID verificado es 2333.",
    source: "Índice RAG LexIA · Electoral y Constitucional (BACN)",
    category: "Constitucional",
    keywords: [
      "609",
      "corte",
      "suprema",
      "salas",
      "constitucional",
      "amparo",
      "inconstitucionalidad",
      "casacion",
      "csj",
    ],
    excerpt:
      "Regula la integración, competencias y funcionamiento del pleno y de las tres Salas (Constitucional, Civil y Comercial, Penal) de la Corte Suprema de Justicia.",
  },

  // =========================================================================
  // MULTI-FUEROS INDISPENSABLES Y LEYES ESPECIALES
  // =========================================================================
  {
    id: "RAG-DIV-45",
    title: "Divorcio Vincular del Matrimonio · Ley N.° 45/1991",
    officialName: "Ley N.° 45/1991 — Que establece el Divorcio Vincular del Matrimonio",
    lawNumberYear: "Ley N.° 45 / 1991",
    applicableArticles: "Causales, divorcio por mutuo consentimiento (modif. Ley 5422/15), disolución de vínculo y efectos",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/689/divorcio-vincular",
    vigenciaStatus: "Modificada parcialmente por Ley 5422/2015 — verificar en BACN",
    modificationsNote:
      "La Ley N.° 5422/2015 modificó los Arts. 4°, 5°, 6°, 7° y 13 (plazos y mutuo consentimiento). Nota: ID 3282 apuntaba a Ley 3235; ID verificado es 689.",
    source: "Índice RAG LexIA · Multi-fueros / Civil Familia (BACN)",
    category: "Civil",
    keywords: [
      "45",
      "5422",
      "divorcio",
      "vincular",
      "matrimonio",
      "familia",
      "conyugal",
      "filiacion",
      "disolucion",
    ],
    excerpt:
      "Instituye el divorcio vincular que disuelve el vínculo matrimonial, regulando el divorcio contencioso y por mutuo consentimiento.",
  },
  {
    id: "RAG-AUTO-608",
    title: "Registro Único del Automotor · Ley N.° 608/1995",
    officialName: "Ley N.° 608/1995 — Que crea el Sistema de Matriculación y la Cédula del Automotor",
    lawNumberYear: "Ley N.° 608 / 1995",
    applicableArticles: "Inscripción obligatoria, título de dominio automotor, cédula verde y transferencia registral",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/2357/registro-unico-del-automotor",
    vigenciaStatus: "Modificada parcialmente (Ley 1685/01, 1794/01, 2257/03, 5236/14) — verificar en BACN",
    modificationsNote: "Nota: ID 2947 apuntaba a Ley 140; ID verificado es 2357.",
    source: "Índice RAG LexIA · Multi-fueros / Registral (BACN)",
    category: "Civil",
    keywords: [
      "608",
      "automotor",
      "rua",
      "registro",
      "matriculacion",
      "cedula",
      "vehiculo",
      "chapa",
      "transferencia",
    ],
    excerpt:
      "Crea el sistema único de matriculación, la Cédula del Automotor y las exigencias registrales para la constitución y transferencia de dominio sobre automotores.",
  },
  {
    id: "RAG-EAS-6480",
    title: "Empresa por Acciones Simplificadas (EAS) · Ley N.° 6480/2020",
    officialName: "Ley N.° 6480/2020 — Que crea la Empresa por Acciones Simplificadas (EAS)",
    lawNumberYear: "Ley N.° 6480 / 2020",
    applicableArticles: "Constitución simplificada unipersonal o pluripersonal, capital social y responsabilidad limitada",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/9100/empresa-por-acciones-simplificadas-eas",
    vigenciaStatus: "Vigente — verificar reglamentación del MIC/SUACE en BACN",
    modificationsNote:
      "Corrección de catálogo: en la lista recibida se atribuyó 'Ley 6480/19 de Garantías Mobiliarias' al ID 9201 (que en BACN corresponde a Ley 6448 PGN). La Ley N.° 6480/2020 en BACN corresponde a la Empresa por Acciones Simplificadas (EAS), ID verificado 9100.",
    source: "Índice RAG LexIA · Multi-fueros / Comercial (BACN)",
    category: "Comercial",
    keywords: [
      "6480",
      "eas",
      "acciones",
      "simplificadas",
      "sociedad",
      "garantias",
      "mobiliarias",
      "empresa",
      "suace",
    ],
    excerpt:
      "Crea el tipo societario de Empresa por Acciones Simplificadas (EAS), permitiendo su constitución ágil por vía digital con responsabilidad limitada al capital aportado.",
  },
  {
    id: "RAG-MARC-1294",
    title: "Ley de Marcas · Ley N.° 1294/1998",
    officialName: "Ley N.° 1294/1998 — De Marcas",
    lawNumberYear: "Ley N.° 1294 / 1998",
    applicableArticles: "Registro marcario, signos distintivos, oposición, nulidad, uso obligatorio y acciones civiles/penales",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/862/de-marcas",
    vigenciaStatus: "Verificar reglamentaciones y reformas ante DINAPI / BACN",
    modificationsNote:
      "Armonizada con la Ley 4798/2012 (crea la DINAPI). Nota: ID 2704 apuntaba a Ley 4599; ID verificado es 862.",
    source: "Índice RAG LexIA · Multi-fueros / Propiedad Intelectual (BACN)",
    category: "Comercial",
    keywords: [
      "1294",
      "marcas",
      "dinapi",
      "propiedad",
      "intelectual",
      "industrial",
      "signo",
      "distintivo",
      "oposicion",
      "nulidad",
    ],
    excerpt:
      "Regula la adquisición, registro, vigencia decenal, licenciamiento, caducidad por falta de uso y protección civil y penal de las marcas en Paraguay.",
  },
  {
    id: "RAG-ESP-6534",
    title: "Leyes Especiales · Protección de Datos Personales Crediticios (Ley N.° 6534/2020)",
    officialName: "Ley N.° 6534/2020 — De Protección de Datos Personales Crediticios",
    lawNumberYear: "Ley N.° 6534 / 2020",
    applicableArticles: "Consentimiento, finalidad, actualización, rectificación y cancelación de datos",
    officialUrl: "https://www.bacn.gov.py/leyes-paraguayas/9417/proteccion-de-datos-personales-crediticios",
    vigenciaStatus: "Vigente — contrastar reglamentación BCP/SEDECO en BACN",
    modificationsNote: "Se integra con Arts. 33 y 135 de la Constitución Nacional. ID verificado en BACN: 9417.",
    source: "Índice RAG LexIA · Leyes Especiales (BACN)",
    category: "Leyes Especiales",
    keywords: ["6534", "datos", "privacidad", "personales", "consentimiento", "proteccion", "informconf"],
    excerpt:
      "Regula el tratamiento de datos personales crediticios, consentimiento informado, plazo de conservación y derechos de acceso, rectificación y supresión.",
  },

  // =========================================================================
  // JURISPRUDENCIA Y LEGISLACIÓN CSJ / PODER JUDICIAL
  // =========================================================================
  {
    id: "RAG-CSJ-ACORDADA",
    title: "CSJ · Acordadas, Legislación Judicial y Jurisprudencia",
    officialName: "Acordadas y Resoluciones de la Excma. Corte Suprema de Justicia",
    lawNumberYear: "Acordadas CSJ / Poder Judicial",
    applicableArticles: "Calendario de feriados judiciales, asuetos, gestión e ingresos judiciales y fallos de Salas",
    officialUrl: "https://www.csj.gov.py/legislacion",
    vigenciaStatus: "Dinámica — verificar cada acordada en csj.gov.py/legislacion y jurisprudencia/",
    modificationsNote:
      "Las suspensiones de plazos y acordadas reglamentarias se actualizan periódicamente en csj.gov.py/legislacion y pj.gov.py.",
    source: "Índice RAG LexIA · Jurisprudencia y Gestión Judicial (CSJ / PJ)",
    category: "Jurisprudencia CSJ",
    keywords: [
      "acordada",
      "csj",
      "corte",
      "suprema",
      "jurisprudencia",
      "fallo",
      "sentencia",
      "acuerdo",
      "sala",
      "feriado",
      "poder",
      "judicial",
      "suspension",
      "gestion",
      "ingresos",
    ],
    excerpt:
      "Repositorio institucional de acordadas, legislación judicial, gestión de despachos y fallos de las Salas de la Corte Suprema de Justicia (csj.gov.py/legislacion y csj.gov.py/jurisprudencia/).",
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
    const haystack = normalizeTerm(
      `${entry.title} ${entry.officialName} ${entry.lawNumberYear} ${entry.category} ${entry.excerpt} ${entry.keywords.join(" ")}`,
    );
    const lawNumNorm = normalizeTerm(entry.lawNumberYear);
    for (const token of tokens) {
      if (haystack.includes(token)) score += 2;
      if (entry.keywords.some((k) => normalizeTerm(k) === token)) score += 3;
      if (/^\d{2,5}$/.test(token) && lawNumNorm.includes(token)) score += 8;
    }
    if (normalizedMateria && normalizeTerm(entry.category).includes(normalizedMateria)) {
      score += 2;
    }
    return { entry, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);

  return scored.map(({ entry }) => ({
    id: entry.id,
    title: entry.title,
    officialName: entry.officialName,
    lawNumberYear: entry.lawNumberYear,
    applicableArticles: entry.applicableArticles,
    officialUrl: entry.officialUrl,
    vigenciaStatus: entry.vigenciaStatus,
    modificationsNote: entry.modificationsNote,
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
