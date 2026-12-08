export type Caso = {
  id: string;
  materia: string;
  titulo: string;
  sede: string;
  estado: string;
  plazo: string;
  vence: string;
  riesgo: "Alto" | "Medio" | "Bajo";
  avance: number;
  ia: string;
  hitos: { t: string; d: string }[];
};

export const CASOS: Caso[] = [
  {
    id: "DEMO-1842",
    materia: "Civil",
    titulo: "Cobro de guaraníes",
    sede: "1ª Instancia Civil · Asunción",
    estado: "En traslado",
    plazo: "6 días hábiles",
    vence: "12 dic 2026",
    riesgo: "Alto",
    avance: 62,
    ia: "El traslado se cuenta en días hábiles según el artículo 148 del Código Procesal Civil. El calendario de feriados de la Corte Suprema excluye el 8 de diciembre: la contestación vence el 12. Esto es una simulación, no un cómputo oficial.",
    hitos: [
      { t: "02 dic", d: "Proveído de la demanda" },
      { t: "04 dic", d: "Cédula librada" },
      { t: "12 dic", d: "Vence la contestación" },
    ],
  },
  {
    id: "DEMO-9031",
    materia: "Laboral",
    titulo: "Despido e indemnización",
    sede: "Juzgado Laboral · Ciudad del Este",
    estado: "Audiencia",
    plazo: "48 horas",
    vence: "09 dic 2026",
    riesgo: "Alto",
    avance: 41,
    ia: "La audiencia está fijada. Conviene preparar liquidación, antigüedad y recibos antes de las 48 horas. LexIA no reemplaza el criterio del abogado ni corre un plazo por usted.",
    hitos: [
      { t: "18 nov", d: "Demanda ingresada" },
      { t: "01 dic", d: "Traslado contestado" },
      { t: "09 dic", d: "Audiencia preliminar" },
    ],
  },
  {
    id: "DEMO-0440",
    materia: "Comercial",
    titulo: "Contrato de distribución",
    sede: "Mesa contractual · estudio",
    estado: "En revisión",
    plazo: "Sin vencimiento judicial",
    vence: "Borrador 3",
    riesgo: "Medio",
    avance: 78,
    ia: "El borrador marca exclusividad, fuero de Asunción y una cláusula penal sin tope. Se sugiere acotar la penal y citar la ley aplicable antes de circular el texto al cliente.",
    hitos: [
      { t: "v1", d: "Minuta base" },
      { t: "v2", d: "Observaciones del cliente" },
      { t: "v3", d: "Cláusulas de salida" },
    ],
  },
  {
    id: "DEMO-7712",
    materia: "Admin.",
    titulo: "Recurso de reconsideración",
    sede: "Vía administrativa",
    estado: "En plazo",
    plazo: "10 días hábiles",
    vence: "18 dic 2026",
    riesgo: "Bajo",
    avance: 28,
    ia: "Quedan días hábiles de margen si se excluyen sábados, domingos y feriados de la Corte. Verifique el acto impugnado en la fuente oficial antes de presentar.",
    hitos: [
      { t: "28 nov", d: "Notificación del acto" },
      { t: "03 dic", d: "Análisis de agravios" },
      { t: "18 dic", d: "Tope sugerido" },
    ],
  },
];

export const APPS = [
  {
    tone: "gold",
    name: "Corporate Gold",
    role: "IA Jurídica",
    blurb: "Investigación, análisis normativo y borradores con cita a fuentes oficiales.",
    chips: ["BACN", "CSJ", "Doctrina"],
  },
  {
    tone: "navy",
    name: "Navy Executive",
    role: "Gestión de expedientes",
    blurb: "Seguimiento de procesos judiciales y administrativos en una sola mesa.",
    chips: ["Plazos", "Hitos", "Alertas"],
  },
  {
    tone: "black",
    name: "Midnight Black",
    role: "Contratos inteligentes",
    blurb: "Ciclo contractual: minuta, versiones, riesgos y cierre.",
    chips: ["Minuta", "Riesgo", "Versiones"],
  },
  {
    tone: "platinum",
    name: "Platinum White",
    role: "CRM jurídico",
    blurb: "Clientes, encargos y oportunidades con la sobriedad de un estudio.",
    chips: ["Clientes", "Encargos", "Seguimiento"],
  },
  {
    tone: "violet",
    name: "Royal Purple Tech",
    role: "IA generativa",
    blurb: "Escritos, informes y síntesis. Siempre con revisión humana.",
    chips: ["Escritos", "Informes", "Síntesis"],
  },
  {
    tone: "copper",
    name: "Black & Copper",
    role: "Dashboard ejecutivo",
    blurb: "Indicadores del estudio: carga, plazos y producción.",
    chips: ["KPIs", "Carga", "Dirección"],
  },
] as const;

export const QUOTES = [
  {
    initials: "AV",
    name: "Ana V.",
    role: "Socia directora · Asunción",
    text: "La plataforma redujo nuestro tiempo operativo en un 70%.",
  },
  {
    initials: "RM",
    name: "Rodrigo M.",
    role: "Procuración · Ciudad del Este",
    text: "El cómputo de plazos con el calendario de la Corte nos sacó de la planilla.",
  },
  {
    initials: "LF",
    name: "Lucía F.",
    role: "Escribanía · Encarnación",
    text: "Las minutas salen ordenadas y el expediente queda en la cuenta, no en el chat.",
  },
];
