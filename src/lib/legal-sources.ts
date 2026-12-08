export type InstitutionCode = "BACN" | "CSJ" | "PJ" | "CONGRESO" | "GACETA" | "OTRA";

export interface OfficialUrlCheck {
  valid: boolean;
  normalizedUrl: string;
  host: string;
  institution: InstitutionCode;
  institutionName: string;
  isPdf: boolean;
  reason?: string;
}

export interface UrlRetrievalRecord {
  url: string;
  title?: string;
  institution: InstitutionCode;
  institutionName: string;
  isPdf: boolean;
  retrievalStatus: string;
  httpStatus?: number | null;
  contentType?: string | null;
  available?: boolean;
  error?: string;
  origin: "url_context" | "google_search";
}

export interface RagDocumentHit {
  id: string;
  title: string;
  source: string;
  category: string;
  excerpt: string;
  origin: "rag_internal";
}

export interface ToolExecutionRecord {
  stage: number;
  toolName: string;
  summary: string;
  data?: unknown;
}

export interface StageTokenSummary {
  stage: string;
  promptTokens: number;
  candidatesTokens: number;
  thoughtsTokens: number;
  toolUsePromptTokens: number;
  totalTokens: number;
}

export interface TokenUsageSummary {
  promptTokens: number;
  candidatesTokens: number;
  thoughtsTokens: number;
  toolUsePromptTokens: number;
  totalTokens: number;
  budgetLimit: number;
  budgetExceeded: boolean;
  stages: StageTokenSummary[];
}

export interface ExecutionStageStatus {
  stage: string;
  status: "ok" | "skipped" | "error";
  detail: string;
}

export interface LegalChatResponse {
  answer: string;
  providerUsed: "gemini-genai" | "firebase-ai-logic" | "none";
  modelUsed: string;
  providerError?: string;
  vigenciaWarning: string;
  retrievedSources: UrlRetrievalRecord[];
  ragDocuments: RagDocumentHit[];
  rejectedUrls: Array<{ url: string; reason: string }>;
  toolExecutions: ToolExecutionRecord[];
  searchQueries: string[];
  tokenUsage: TokenUsageSummary;
  executionStages: ExecutionStageStatus[];
}

export const OFFICIAL_INSTITUTIONS: Array<{
  domains: string[];
  code: InstitutionCode;
  name: string;
}> = [
  {
    domains: ["bacn.gov.py"],
    code: "BACN",
    name: "Biblioteca y Archivo Central del Congreso de la Nación (BACN)",
  },
  {
    domains: ["csj.gov.py"],
    code: "CSJ",
    name: "Corte Suprema de Justicia (CSJ)",
  },
  {
    domains: ["pj.gov.py"],
    code: "PJ",
    name: "Poder Judicial del Paraguay",
  },
  {
    domains: ["silpy.congreso.gov.py", "congreso.gov.py"],
    code: "CONGRESO",
    name: "Congreso Nacional del Paraguay",
  },
  {
    domains: ["gacetaoficial.gov.py"],
    code: "GACETA",
    name: "Gaceta Oficial del Paraguay",
  },
];

export const INSTITUTIONAL_SAMPLE_URLS: Array<{
  label: string;
  institution: InstitutionCode;
  url: string;
  isPdf?: boolean;
}> = [
  {
    label: "BACN · Portal legislativo",
    institution: "BACN",
    url: "https://www.bacn.gov.py/",
  },
  {
    label: "BACN · Ley 1337/88 (CPC)",
    institution: "BACN",
    url: "https://www.bacn.gov.py/leyes-paraguayas/2359/ley-n-1337-codigo-procesal-civil",
  },
  {
    label: "CSJ · Portal institucional",
    institution: "CSJ",
    url: "https://www.csj.gov.py/",
  },
  {
    label: "Poder Judicial · Portal oficial",
    institution: "PJ",
    url: "https://www.pj.gov.py/",
  },
  {
    label: "Poder Judicial · Guía PDF (2026)",
    institution: "PJ",
    url: "https://www.pj.gov.py/descargas/guia-de-orientacion-judicial-2026.pdf",
    isPdf: true,
  },
];

export const MAX_URLS_PER_REQUEST = 20;

export function classifyOfficialSource(rawUrl: string): OfficialUrlCheck {
  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      normalizedUrl: trimmed,
      host: "",
      institution: "OTRA",
      institutionName: "URL inválida",
      isPdf: false,
      reason: "Formato de URL inválido.",
    };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return {
      valid: false,
      normalizedUrl: parsed.toString(),
      host: parsed.hostname.toLowerCase(),
      institution: "OTRA",
      institutionName: "Protocolo no admitido",
      isPdf: false,
      reason: "Solo se admiten enlaces HTTP/HTTPS.",
    };
  }

  const host = parsed.hostname.toLowerCase();
  const isPdf = /\.pdf($|\?)/i.test(parsed.pathname + parsed.search);

  for (const inst of OFFICIAL_INSTITUTIONS) {
    const matched = inst.domains.some((d) => host === d || host.endsWith(`.${d}`));
    if (matched) {
      return {
        valid: true,
        normalizedUrl: parsed.toString(),
        host,
        institution: inst.code,
        institutionName: inst.name,
        isPdf,
      };
    }
  }

  return {
    valid: false,
    normalizedUrl: parsed.toString(),
    host,
    institution: "OTRA",
    institutionName: "Fuente externa no oficial",
    isPdf,
    reason: `Dominio no autorizado (${host}). LexIA prioriza exclusivamente fuentes oficiales (bacn.gov.py, csj.gov.py, pj.gov.py, congreso.gov.py, gacetaoficial.gov.py).`,
  };
}

export function extractUrlsFromText(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s<>"')\]]+/gi) ?? [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of matches) {
    const clean = raw.replace(/[.,;:]+$/, "");
    if (!seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

export function formatRetrievalStatusLabel(status: string): string {
  switch (status) {
    case "URL_RETRIEVAL_STATUS_SUCCESS":
      return "Recuperado (OK)";
    case "URL_RETRIEVAL_STATUS_ERROR":
      return "Error de recuperación";
    case "URL_RETRIEVAL_STATUS_PAYWALL":
      return "Bloqueado / Paywall";
    case "URL_RETRIEVAL_STATUS_UNSAFE":
      return "Contenido restringido";
    case "URL_RETRIEVAL_STATUS_UNSPECIFIED":
      return "Estado no especificado";
    case "SEARCH_GROUNDING_CHUNK":
      return "Hallado vía Google Search";
    default:
      return status || "Desconocido";
  }
}
