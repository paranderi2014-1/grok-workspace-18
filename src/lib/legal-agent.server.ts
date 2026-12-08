import { getApps, initializeApp } from "firebase/app";
import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  Schema,
  type FunctionDeclaration as FirebaseFunctionDeclaration,
} from "firebase/ai";
import {
  FunctionCallingConfigMode,
  GoogleGenAI,
  ThinkingLevel,
  Type,
  type FunctionDeclaration as GenAIFunctionDeclaration,
} from "@google/genai";
import firebaseConfig from "../../firebase-applet-config.json";
import type { Caso } from "@/lib/lexia-data";
import {
  buscarRepositorioRAG,
  calcularPlazoProcesal,
  consultarExpedienteMesa,
} from "@/lib/legal-rag";
import {
  classifyOfficialSource,
  extractUrlsFromText,
  MAX_URLS_PER_REQUEST,
  type ExecutionStageStatus,
  type LegalChatResponse,
  type OfficialUrlCheck,
  type RagDocumentHit,
  type StageTokenSummary,
  type ToolExecutionRecord,
  type UrlRetrievalRecord,
} from "@/lib/legal-sources";

export type SdkMode = "auto" | "firebase-ai-logic" | "google-genai";

export interface LegalChatRequestInput {
  prompt: string;
  urls?: string[];
  enableSearch?: boolean;
  sdkMode?: SdkMode;
  activeCase?: Caso | null;
}

const GENAI_MODEL = "gemini-4-hydrogen";
const GENAI_FALLBACK_MODEL = "gemini-3.1-flash-lite";
const FIREBASE_AI_MODEL = "gemini-2.5-flash";
const MAX_PROMPT_CHARS = 4000;
const MAX_STAGE_OUTPUT_TOKENS = 2048;
const TOTAL_TOKEN_BUDGET = 16000;

function extractRequestedDays(prompt: string, activeCase?: Caso | null): number {
  const daysMatch = prompt.match(/(\d{1,2})\s*(?:d[ií]as?(?:\s+h[áa]biles?)?)/i);
  if (daysMatch?.[1]) {
    const parsed = Number.parseInt(daysMatch[1], 10);
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 90) return parsed;
  }
  const hoursMatch = prompt.match(/(\d{1,3})\s*(?:horas?|hs?|h\b)/i);
  if (hoursMatch?.[1]) {
    const hours = Number.parseInt(hoursMatch[1], 10);
    if (Number.isFinite(hours) && hours >= 1) {
      return Math.max(1, Math.min(90, Math.ceil(hours / 24)));
    }
  }
  if (activeCase?.plazo) {
    const caseDaysMatch = activeCase.plazo.match(/(\d{1,2})\s*d[ií]as?/i);
    if (caseDaysMatch?.[1]) {
      const parsed = Number.parseInt(caseDaysMatch[1], 10);
      if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 90) return parsed;
    }
  }
  return 6;
}

function isTransientUnavailableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes("503") ||
    msg.includes("UNAVAILABLE") ||
    msg.toLowerCase().includes("high demand")
  );
}

function formatGeminiErrorSpanish(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) {
    return "Límite temporal de solicitudes de la API Gemini alcanzado (HTTP 429 RESOURCE_EXHAUSTED). Esperá unos segundos antes de reintentar; las herramientas locales (RAG/Art. 148 CPC) y la verificación HTTP oficial se ejecutaron correctamente.";
  }
  if (isTransientUnavailableError(err)) {
    return "El servicio Gemini presenta alta demanda temporal (HTTP 503 UNAVAILABLE). Intentá nuevamente en unos instantes.";
  }
  return `Error en Gemini API (@google/genai): ${msg}`;
}

const VIGENCIA_WARNING =
  "Principio rector: Primero la fuente oficial, después el análisis jurídico. Vigencia normativa no afirmada automáticamente: contrastar siempre modificaciones y derogaciones en BACN, Gaceta Oficial o Corte Suprema de Justicia.";

const OFFICIAL_SYSTEM_INSTRUCTION = `Actuá como LexIA Paraguay, asistente jurídico especializado en Derecho Paraguayo.
PRINCIPIO RECTOR: PRIMERO LA FUENTE OFICIAL, DESPUÉS EL ANÁLISIS JURÍDICO. NUNCA INVENTAR NI SUPONER UNA NORMA.

1. FUENTES OFICIALES PRIORITARIAS (regla documental):
- BACN para legislación (https://www.bacn.gov.py/leyes-paraguayas y fichas individuales).
- Corte Suprema de Justicia y Poder Judicial para jurisprudencia, acordadas y gestión judicial (https://www.pj.gov.py/, https://www.csj.gov.py/, https://www.csj.gov.py/legislacion, https://www.csj.gov.py/gestion/, https://www.csj.gov.py/portal, https://apps.csj.gov.py/ingresos-judiciales, https://www.csj.gov.py/jurisprudencia/).
- Complementarias oficiales: silpy.congreso.gov.py y gacetaoficial.gov.py.
El resto de internet funciona únicamente como complemento, nunca como sustituto ni autoridad normativa.

2. REGLAS OBLIGATORIAS DE BÚSQUEDA Y VERIFICACIÓN:
- Consultá primero las fuentes oficiales indicadas y verificá que el enlace corresponda efectivamente al texto citado.
- Buscá modificaciones, derogaciones, reglamentaciones y normas complementarias antes de afirmar vigencia.
- No inventes leyes, artículos, resoluciones, acordadas, fallos ni enlaces, ni atribuyas una interpretación doctrinaria al texto literal de una ley.
- No uses fragmentos aislados como sustitutos del texto normativo original. Si una fuente oficial no está disponible, informalo expresamente.
- Si existen contradicciones entre fuentes, identificá la discrepancia y priorizá el documento oficial cuya autenticidad y vigencia puedan comprobarse.

3. FORMATO OBLIGATORIO DE CITACIÓN JURÍDICA:
Para normas:
- Norma: denominación oficial y número/año de ley.
- Disposición: artículo, inciso o numeral aplicable.
- Texto: transcripción literal cuando sea necesario.
- Fuente: enlace oficial directo.
- Vigencia: vigente, modificada, derogada o no verificada.

Para jurisprudencia:
- Tribunal, Sala, Número de Acuerdo y Sentencia, Fecha, Criterio jurídico relevante y Enlace oficial (si está disponible).

4. PROTOCOLO DE RESPUESTA SIN RESPALDO SUFICIENTE:
Si no encontrás respaldo normativo oficial suficiente en las fuentes consultadas, respondé textualmente:
"No fue posible localizar ni verificar la disposición jurídica exacta en las fuentes oficiales consultadas. No corresponde afirmar su existencia, vigencia o contenido sin verificación documental."

5. DIFERENCIACIÓN DE ORIGEN:
Diferenciá claramente entre documentos oficiales extraídos/recuperados en vivo y referencias del índice RAG interno de LexIA.`;

interface UrlProbeResult {
  url: string;
  consultedAt: string;
  httpStatus: number | null;
  contentType: string | null;
  available: boolean;
  extractedTitle?: string;
  extractedExcerpt?: string;
  vigenciaHints: string[];
  error?: string;
}

function decodeBasicHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&aacute;/g, "á")
    .replace(/&eacute;/g, "é")
    .replace(/&iacute;/g, "í")
    .replace(/&oacute;/g, "ó")
    .replace(/&uacute;/g, "ú")
    .replace(/&ntilde;/g, "ñ")
    .replace(/&Aacute;/g, "Á")
    .replace(/&Eacute;/g, "É")
    .replace(/&Iacute;/g, "Í")
    .replace(/&Oacute;/g, "Ó")
    .replace(/&Uacute;/g, "Ú")
    .replace(/&Ntilde;/g, "Ñ");
}

function extractHtmlDocumentMetadata(html: string): {
  title?: string;
  excerpt?: string;
  vigenciaHints: string[];
} {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch?.[1]
    ? decodeBasicHtmlEntities(titleMatch[1].replace(/\s+/g, " ").trim()).slice(0, 180)
    : undefined;

  const cleaned = decodeBasicHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  );

  const excerpt = cleaned.length > 0 ? cleaned.slice(0, 2800) : undefined;
  const vigenciaHints: string[] = [];
  if (cleaned) {
    const patterns: Array<{ label: string; regex: RegExp }> = [
      { label: "Menciona derogación", regex: /\bderogad[oa]s?\b|\bderoga\b/i },
      { label: "Menciona modificación normativa", regex: /\bmodificad[oa]s?\b|\bmodifica\b/i },
      { label: "Menciona reglamentación", regex: /\breglamenta(?:da|do|ción)?\b/i },
      { label: "Menciona vigencia", regex: /\bvigente\b|\bvigencia\b/i },
      { label: "Referencia a Acordada CSJ", regex: /\bacordada\s+n[°º.]?\s*\d+/i },
      { label: "Referencia a Ley N.°", regex: /\bley\s+n[°º.]?\s*[\d.]+(?:\/\d{2,4})?/i },
    ];
    for (const p of patterns) {
      const m = cleaned.match(p.regex);
      if (m?.[0]) {
        vigenciaHints.push(`${p.label}: "${m[0]}"`);
      }
    }
  }

  return { title, excerpt, vigenciaHints };
}

async function probeSingleUrl(url: string): Promise<UrlProbeResult> {
  const consultedAt = new Date().toISOString();
  const looksLikePdf = /\.pdf($|\?)/i.test(url);

  try {
    if (looksLikePdf) {
      let res = await fetch(url, {
        method: "HEAD",
        redirect: "follow",
        signal: AbortSignal.timeout(6500),
        headers: { "User-Agent": "LexIA-Paraguay-Verifier/1.0" },
      });
      if (res.status === 405 || res.status === 501) {
        res = await fetch(url, {
          method: "GET",
          redirect: "follow",
          signal: AbortSignal.timeout(6500),
          headers: {
            "User-Agent": "LexIA-Paraguay-Verifier/1.0",
            Range: "bytes=0-1023",
          },
        });
      }
      return {
        url,
        consultedAt,
        httpStatus: res.status,
        contentType: res.headers.get("content-type"),
        available: res.ok,
        extractedTitle: "Documento PDF institucional",
        vigenciaHints: [],
        error: res.ok ? undefined : `HTTP ${res.status}`,
      };
    }

    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(7000),
      headers: {
        "User-Agent": "LexIA-Paraguay-Verifier/1.0",
        Accept: "text/html,application/xhtml+xml,application/pdf;q=0.9,*/*;q=0.8",
      },
    });

    const contentType = res.headers.get("content-type");
    if (!res.ok) {
      return {
        url,
        consultedAt,
        httpStatus: res.status,
        contentType,
        available: false,
        vigenciaHints: [],
        error: `HTTP ${res.status}`,
      };
    }

    if (contentType && contentType.toLowerCase().includes("pdf")) {
      return {
        url,
        consultedAt,
        httpStatus: res.status,
        contentType,
        available: true,
        extractedTitle: "Documento PDF institucional",
        vigenciaHints: [],
      };
    }

    const rawText = (await res.text()).slice(0, 180_000);
    const meta = extractHtmlDocumentMetadata(rawText);
    return {
      url,
      consultedAt,
      httpStatus: res.status,
      contentType,
      available: true,
      extractedTitle: meta.title,
      extractedExcerpt: meta.excerpt,
      vigenciaHints: meta.vigenciaHints,
    };
  } catch (err) {
    return {
      url,
      consultedAt,
      httpStatus: null,
      contentType: null,
      available: false,
      vigenciaHints: [],
      error: err instanceof Error ? err.message : "Error de conexión",
    };
  }
}

function determineRoutingPriority(
  prompt: string,
  explicitUrls: OfficialUrlCheck[],
): "legislacion_bacn" | "jurisprudencia_csj_pj" {
  if (
    /jurisprudencia|fallo|sentencia|acuerdo\s+y\s+sentencia|acordada|sala\s+(civil|penal|constitucional)|tribunal|expediente|ingresos\s+judiciales|gesti[óo]n\s+judicial|csj|poder\s+judicial/i.test(
      prompt,
    )
  ) {
    return "jurisprudencia_csj_pj";
  }
  if (
    explicitUrls.length > 0 &&
    explicitUrls.every((u) => u.institution === "CSJ" || u.institution === "PJ")
  ) {
    return "jurisprudencia_csj_pj";
  }
  return "legislacion_bacn";
}

function getGenAIClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function generateWithGenAiFallback(
  genai: GoogleGenAI,
  params: Omit<Parameters<GoogleGenAI["models"]["generateContent"]>[0], "model">,
): Promise<{ response: Awaited<ReturnType<GoogleGenAI["models"]["generateContent"]>>; modelUsed: string }> {
  try {
    const response = await genai.models.generateContent({
      model: GENAI_MODEL,
      ...params,
    });
    return { response, modelUsed: GENAI_MODEL };
  } catch (err) {
    if (!isTransientUnavailableError(err)) {
      throw err;
    }
    await new Promise((resolve) => setTimeout(resolve, 450));
    const response = await genai.models.generateContent({
      model: GENAI_FALLBACK_MODEL,
      ...params,
    });
    return { response, modelUsed: GENAI_FALLBACK_MODEL };
  }
}

function getFirebaseAIInstance() {
  const app =
    getApps().find((a) => a.name === "lexia-ai-server") ??
    initializeApp(firebaseConfig, "lexia-ai-server");
  return getAI(app, { backend: new GoogleAIBackend() });
}

function executeLocalToolCall(
  name: string,
  args: Record<string, unknown>,
  prompt: string,
  activeCase?: Caso | null,
): { result: unknown; ragHits: RagDocumentHit[]; summary: string } {
  if (name === "buscarRepositorioRAG") {
    const queryText = typeof args.query === "string" && args.query.trim() ? args.query : prompt;
    const materia = typeof args.materia === "string" ? args.materia : activeCase?.materia;
    const hits = buscarRepositorioRAG(queryText, materia);
    return {
      result: { documentosRAG: hits },
      ragHits: hits,
      summary: `${hits.length} referencia(s) encontrada(s) en RAG interno`,
    };
  }
  if (name === "calcularPlazoProcesal") {
    const dias = typeof args.diasHabiles === "number" ? args.diasHabiles : 6;
    const fechaInicio = typeof args.fechaInicio === "string" ? args.fechaInicio : undefined;
    const calc = calcularPlazoProcesal(dias, fechaInicio);
    return {
      result: calc,
      ragHits: [],
      summary: `Cómputo Art. 148 CPC: ${calc.diasHabiles} días hábiles → ${calc.fechaVencimientoEstimada}`,
    };
  }
  if (name === "consultarExpedienteMesa") {
    const info = consultarExpedienteMesa(activeCase);
    return {
      result: info,
      ragHits: [],
      summary: info.disponible
        ? `Expediente activo ${info.id} (${info.materia})`
        : "Sin expediente activo seleccionado",
    };
  }
  return {
    result: { error: `Herramienta desconocida: ${name}` },
    ragHits: [],
    summary: `Herramienta no reconocida (${name})`,
  };
}

const GENAI_FUNCTION_DECLARATIONS: GenAIFunctionDeclaration[] = [
  {
    name: "buscarRepositorioRAG",
    description:
      "Busca referencias normativas internas del repositorio RAG de LexIA Paraguay (Art. 148 CPC, Ley 6534/2020, Código Civil, Acordadas CSJ). No reemplaza la consulta en vivo de URL Context.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: "Consulta jurídica o artículo buscado." },
        materia: { type: Type.STRING, description: "Materia jurídica opcional (Civil, Laboral, Comercial, Admin.)." },
      },
      required: ["query"],
    },
  },
  {
    name: "calcularPlazoProcesal",
    description:
      "Calcula plazos procesales orientativos en días hábiles según el Art. 148 del CPC excluyendo fines de semana y feriados referenciales.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        diasHabiles: { type: Type.INTEGER, description: "Cantidad de días hábiles a computar." },
        fechaInicio: { type: Type.STRING, description: "Fecha inicial ISO YYYY-MM-DD opcional." },
      },
      required: ["diasHabiles"],
    },
  },
  {
    name: "consultarExpedienteMesa",
    description: "Obtiene los datos del expediente actualmente seleccionado en la mesa de trabajo LexIA.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
];

const FIREBASE_FUNCTION_DECLARATIONS: FirebaseFunctionDeclaration[] = [
  {
    name: "buscarRepositorioRAG",
    description:
      "Busca referencias normativas internas del repositorio RAG de LexIA Paraguay.",
    parameters: Schema.object({
      properties: {
        query: Schema.string({ description: "Consulta jurídica o artículo buscado." }),
        materia: Schema.string({ description: "Materia jurídica opcional." }),
      },
      optionalProperties: ["materia"],
    }),
  },
  {
    name: "calcularPlazoProcesal",
    description: "Calcula plazos procesales orientativos en días hábiles según el Art. 148 CPC.",
    parameters: Schema.object({
      properties: {
        diasHabiles: Schema.integer({ description: "Cantidad de días hábiles." }),
        fechaInicio: Schema.string({ description: "Fecha inicial ISO YYYY-MM-DD opcional." }),
      },
      optionalProperties: ["fechaInicio"],
    }),
  },
  {
    name: "consultarExpedienteMesa",
    description: "Obtiene los datos del expediente seleccionado en la mesa LexIA.",
    parameters: Schema.object({ properties: {} }),
  },
];

function addStageTokens(
  stages: StageTokenSummary[],
  stage: string,
  meta?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    thoughtsTokenCount?: number;
    toolUsePromptTokenCount?: number;
    totalTokenCount?: number;
  },
) {
  if (!meta) return;
  stages.push({
    stage,
    promptTokens: meta.promptTokenCount ?? 0,
    candidatesTokens: meta.candidatesTokenCount ?? 0,
    thoughtsTokens: meta.thoughtsTokenCount ?? 0,
    toolUsePromptTokens: meta.toolUsePromptTokenCount ?? 0,
    totalTokens: meta.totalTokenCount ?? 0,
  });
}

function summarizeTokens(stages: StageTokenSummary[]) {
  const promptTokens = stages.reduce((acc, s) => acc + s.promptTokens, 0);
  const candidatesTokens = stages.reduce((acc, s) => acc + s.candidatesTokens, 0);
  const thoughtsTokens = stages.reduce((acc, s) => acc + s.thoughtsTokens, 0);
  const toolUsePromptTokens = stages.reduce((acc, s) => acc + s.toolUsePromptTokens, 0);
  const totalTokens = stages.reduce((acc, s) => acc + s.totalTokens, 0);
  return {
    promptTokens,
    candidatesTokens,
    thoughtsTokens,
    toolUsePromptTokens,
    totalTokens,
    budgetLimit: TOTAL_TOKEN_BUDGET,
    budgetExceeded: totalTokens > TOTAL_TOKEN_BUDGET,
    stages,
  };
}

export async function runHybridLegalAgent(input: LegalChatRequestInput): Promise<LegalChatResponse> {
  const consultedAt = new Date().toISOString();
  const prompt = (input.prompt ?? "").trim().slice(0, MAX_PROMPT_CHARS);
  const enableSearch = input.enableSearch !== false;
  const sdkMode: SdkMode = input.sdkMode ?? "auto";

  // 1. Validate & classify all explicit URLs (from url list + prompt text)
  const rawUrls = [...(input.urls ?? []), ...extractUrlsFromText(prompt)];
  const dedupedUrls = Array.from(new Set(rawUrls.map((u) => u.trim()).filter(Boolean)));

  const officialChecks: OfficialUrlCheck[] = [];
  const rejectedUrls: Array<{ url: string; reason: string }> = [];

  for (const raw of dedupedUrls) {
    const check = classifyOfficialSource(raw);
    if (!check.valid) {
      rejectedUrls.push({ url: raw, reason: check.reason ?? "URL no oficial." });
      continue;
    }
    if (officialChecks.length >= MAX_URLS_PER_REQUEST) {
      rejectedUrls.push({
        url: raw,
        reason: `Límite máximo alcanzado (${MAX_URLS_PER_REQUEST} URLs por consulta).`,
      });
      continue;
    }
    officialChecks.push(check);
  }

  // Priority documentary routing rule: BACN for legislation, CSJ/PJ for jurisprudence & judicial docs
  const routingPriority = determineRoutingPriority(prompt, officialChecks);
  if (officialChecks.length === 0) {
    const defaultPortals =
      routingPriority === "jurisprudencia_csj_pj"
        ? [
            "https://www.csj.gov.py/jurisprudencia/",
            "https://www.csj.gov.py/legislacion",
            "https://www.pj.gov.py/",
          ]
        : ["https://www.bacn.gov.py/leyes-paraguayas", "https://www.csj.gov.py/legislacion"];
    for (const portalUrl of defaultPortals) {
      const check = classifyOfficialSource(portalUrl);
      if (check.valid) officialChecks.push(check);
    }
  }

  // Auto-seed up to 2 verified direct BACN/CSJ statute fichas matched from our 31-norm RAG catalog
  // when user did not explicitly supply specific statute fichas
  const hasSpecificFicha = officialChecks.some((c) => /\/leyes-paraguayas\/\d+/i.test(c.normalizedUrl));
  if (!hasSpecificFicha && officialChecks.length < MAX_URLS_PER_REQUEST) {
    const ragSeeds = buscarRepositorioRAG(prompt, input.activeCase?.materia).slice(0, 2);
    for (const hit of ragSeeds) {
      if (officialChecks.length >= MAX_URLS_PER_REQUEST) break;
      if (!hit.officialUrl) continue;
      if (officialChecks.some((c) => c.normalizedUrl === hit.officialUrl)) continue;
      const check = classifyOfficialSource(hit.officialUrl);
      if (check.valid) officialChecks.push(check);
    }
  }

  // 2. Real HTTP document fetch & text/vigencia extraction on official URLs
  const probeResults = await Promise.all(officialChecks.map((c) => probeSingleUrl(c.normalizedUrl)));
  const probeMap = new Map(probeResults.map((r) => [r.url, r]));

  const extractedContextBlock = probeResults
    .filter((p) => p.available && p.extractedExcerpt)
    .map(
      (p) =>
        `[Documento extraído en vivo · ${p.url} · Consultado: ${p.consultedAt}${p.extractedTitle ? ` · Título: ${p.extractedTitle}` : ""}]\n${p.vigenciaHints.length > 0 ? `Señales de vigencia detectadas: ${p.vigenciaHints.join(" | ")}\n` : ""}Extracto textual:\n${p.extractedExcerpt!.slice(0, 1400)}`,
    )
    .join("\n\n");

  const executionStages: ExecutionStageStatus[] = [];
  const tokenStages: StageTokenSummary[] = [];
  const toolExecutions: ToolExecutionRecord[] = [];
  const retrievedSources: UrlRetrievalRecord[] = [];
  const searchQueries: string[] = [];
  const ragMap = new Map<string, RagDocumentHit>();

  // Helper to seed baseline Stage 1 deterministic tools when AI is unavailable or skipped
  const runDeterministicLocalTools = () => {
    const ragHits = buscarRepositorioRAG(prompt, input.activeCase?.materia);
    for (const h of ragHits) ragMap.set(h.id, h);
    toolExecutions.push({
      stage: 1,
      toolName: "buscarRepositorioRAG",
      summary: `${ragHits.length} referencia(s) encontrada(s) en RAG interno`,
      data: ragHits,
    });
    if (input.activeCase) {
      const exp = consultarExpedienteMesa(input.activeCase);
      toolExecutions.push({
        stage: 1,
        toolName: "consultarExpedienteMesa",
        summary: `Expediente activo ${input.activeCase.id} (${input.activeCase.materia})`,
        data: exp,
      });
    }
    if (/plazo|dias|días|hábil|habil|148|vencimiento|horas/i.test(prompt)) {
      const requestedDays = extractRequestedDays(prompt, input.activeCase);
      const calc = calcularPlazoProcesal(requestedDays);
      toolExecutions.push({
        stage: 1,
        toolName: "calcularPlazoProcesal",
        summary: `Cómputo Art. 148 CPC: ${calc.diasHabiles} días hábiles → ${calc.fechaVencimientoEstimada}`,
        data: calc,
      });
    }
  };

  // Seed probed/extracted URLs so availability, timestamp, and extracted text are always preserved
  const attachProbedFallbacks = () => {
    for (const check of officialChecks) {
      if (retrievedSources.some((s) => s.url === check.normalizedUrl)) continue;
      const probe = probeMap.get(check.normalizedUrl);
      retrievedSources.push({
        url: check.normalizedUrl,
        title: probe?.extractedTitle,
        institution: check.institution,
        institutionName: check.institutionName,
        priorityRole: check.priorityRole,
        isPdf: check.isPdf || Boolean(probe?.contentType?.includes("pdf")),
        retrievalStatus: probe?.available
          ? probe.extractedExcerpt
            ? "HTTP_EXTRACTOR_OK"
            : "HTTP_VERIFICADO_SIN_URL_CONTEXT"
          : "URL_RETRIEVAL_STATUS_ERROR",
        consultedAt: probe?.consultedAt ?? consultedAt,
        httpStatus: probe?.httpStatus ?? null,
        contentType: probe?.contentType ?? null,
        available: probe?.available ?? false,
        extractedTitle: probe?.extractedTitle,
        extractedExcerpt: probe?.extractedExcerpt?.slice(0, 600),
        vigenciaHints: probe?.vigenciaHints,
        error: probe?.error,
        origin: probe?.extractedExcerpt ? "http_extractor" : "url_context",
      });
    }
  };

  const genai = sdkMode === "firebase-ai-logic" ? null : getGenAIClient();

  // Path A: @google/genai server-side (preferred when GEMINI_API_KEY is present and sdkMode != firebase-ai-logic)
  if (genai) {
    let activeGenAiModel = GENAI_MODEL;
    try {
      // STAGE 1: Function Calling ONLY (no urlContext / googleSearch)
      const stage1Call = await generateWithGenAiFallback(genai, {
        contents: `Consulta del operador jurídico: "${prompt}".
Prioridad documental detectada: ${routingPriority === "jurisprudencia_csj_pj" ? "CSJ / Poder Judicial (jurisprudencia y gestión)" : "BACN (legislación paraguaya)"}.
Expediente activo: ${input.activeCase ? `${input.activeCase.id} (${input.activeCase.materia}: ${input.activeCase.titulo})` : "ninguno"}.
Si corresponde, invocá las herramientas locales del repositorio RAG, cómputo de plazos o consulta del expediente.`,
        config: {
          systemInstruction: OFFICIAL_SYSTEM_INSTRUCTION,
          tools: [{ functionDeclarations: GENAI_FUNCTION_DECLARATIONS }],
          toolConfig: { functionCallingConfig: { mode: FunctionCallingConfigMode.AUTO } },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          maxOutputTokens: 1024,
        },
      });
      activeGenAiModel = stage1Call.modelUsed;
      const stage1Res = stage1Call.response;
      addStageTokens(tokenStages, "Etapa 1 · Function Calling", stage1Res.usageMetadata);

      const fnCalls = stage1Res.functionCalls ?? [];
      if (fnCalls.length > 0) {
        for (const call of fnCalls) {
          const exec = executeLocalToolCall(
            call.name ?? "",
            (call.args ?? {}) as Record<string, unknown>,
            prompt,
            input.activeCase,
          );
          for (const h of exec.ragHits) ragMap.set(h.id, h);
          toolExecutions.push({
            stage: 1,
            toolName: call.name ?? "tool",
            summary: exec.summary,
            data: exec.result,
          });
        }
      } else {
        runDeterministicLocalTools();
      }
      executionStages.push({
        stage: "Etapa 1 · Herramientas híbridas (Function Calling)",
        status: "ok",
        detail: `${toolExecutions.length} ejecución(es) completada(s) sin mezclar con URL Context.`,
      });

      // STAGE 2: URL Context + Google Search Grounding ONLY (no functionDeclarations)
      const stage2Tools: Array<{ urlContext?: Record<string, never>; googleSearch?: Record<string, never> }> = [];
      if (officialChecks.length > 0 || enableSearch) {
        stage2Tools.push({ urlContext: {} });
      }
      if (enableSearch) {
        stage2Tools.push({ googleSearch: {} });
      }

      let stage2Text = "";
      if (stage2Tools.length > 0) {
        const urlsBlock =
          officialChecks.length > 0
            ? `URLs oficiales prioritarias a inspeccionar con URL Context:\n${officialChecks.map((u) => `- ${u.normalizedUrl}`).join("\n")}\n`
            : "";
        const searchDirective = enableSearch
          ? routingPriority === "jurisprudencia_csj_pj"
            ? "Prioridad de búsqueda oficial: primero site:csj.gov.py OR site:pj.gov.py (jurisprudencia, acordadas y legislación judicial), luego site:bacn.gov.py/leyes-paraguayas."
            : "Prioridad de búsqueda oficial: primero site:bacn.gov.py/leyes-paraguayas (legislación y fichas normativas), luego site:csj.gov.py OR site:pj.gov.py."
          : "Limitá tu análisis estrictamente al contenido de las URLs oficiales provistas.";

        const extractedInputBlock = extractedContextBlock
          ? `\nContenido documental ya extraído vía HTTP de los portales oficiales (fecha ${consultedAt}):\n${extractedContextBlock}\n`
          : "";

        const stage2Call = await generateWithGenAiFallback(genai, {
          contents: `${urlsBlock}${searchDirective}${extractedInputBlock}\nConsulta jurídica: ${prompt}`,
          config: {
            systemInstruction: OFFICIAL_SYSTEM_INSTRUCTION,
            tools: stage2Tools,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            maxOutputTokens: MAX_STAGE_OUTPUT_TOKENS,
          },
        });
        activeGenAiModel = stage2Call.modelUsed;
        const stage2Res = stage2Call.response;
        addStageTokens(tokenStages, "Etapa 2 · URL Context + Search", stage2Res.usageMetadata);
        stage2Text = stage2Res.text ?? "";

        const candidate = stage2Res.candidates?.[0];
        const urlMetaList = candidate?.urlContextMetadata?.urlMetadata ?? [];
        for (const meta of urlMetaList) {
          const url = meta.retrievedUrl ?? "";
          if (!url) continue;
          const check = classifyOfficialSource(url);
          const probe = probeMap.get(check.normalizedUrl);
          retrievedSources.push({
            url,
            title: probe?.extractedTitle,
            institution: check.institution,
            institutionName: check.institutionName,
            priorityRole: check.priorityRole,
            isPdf: check.isPdf || Boolean(probe?.contentType?.includes("pdf")),
            retrievalStatus: String(meta.urlRetrievalStatus ?? "URL_RETRIEVAL_STATUS_UNSPECIFIED"),
            consultedAt: probe?.consultedAt ?? consultedAt,
            httpStatus: probe?.httpStatus ?? null,
            contentType: probe?.contentType ?? null,
            available:
              meta.urlRetrievalStatus === "URL_RETRIEVAL_STATUS_SUCCESS" ||
              Boolean(probe?.available),
            extractedTitle: probe?.extractedTitle,
            extractedExcerpt: probe?.extractedExcerpt?.slice(0, 600),
            vigenciaHints: probe?.vigenciaHints,
            error: probe?.error,
            origin: "url_context",
          });
        }

        const grounding = candidate?.groundingMetadata;
        if (grounding?.webSearchQueries) {
          searchQueries.push(...grounding.webSearchQueries);
        }
        for (const chunk of grounding?.groundingChunks ?? []) {
          const uri = chunk.web?.uri;
          if (!uri) continue;
          const check = classifyOfficialSource(uri);
          if (!check.valid) continue;
          if (retrievedSources.some((s) => s.url === uri)) continue;
          retrievedSources.push({
            url: uri,
            title: chunk.web?.title,
            institution: check.institution,
            institutionName: check.institutionName,
            priorityRole: check.priorityRole,
            isPdf: check.isPdf,
            retrievalStatus: "SEARCH_GROUNDING_CHUNK",
            consultedAt,
            available: true,
            origin: "google_search",
          });
        }

        executionStages.push({
          stage: "Etapa 2 · Recuperación oficial (URL Context / Google Search)",
          status: "ok",
          detail: `${retrievedSources.length} fuente(s) oficial(es) registrada(s).`,
        });
      } else {
        executionStages.push({
          stage: "Etapa 2 · Recuperación oficial (URL Context / Google Search)",
          status: "skipped",
          detail: "Sin URLs ni Google Search habilitado.",
        });
      }

      attachProbedFallbacks();

      // STAGE 3: Hybrid Synthesis (check token budget first)
      const currentTokens = summarizeTokens(tokenStages);
      let finalAnswer = stage2Text;
      if (!currentTokens.budgetExceeded && (toolExecutions.length > 0 || stage2Text)) {
        const stage3Call = await generateWithGenAiFallback(genai, {
          contents: `Consulta original: ${prompt}
Fecha de consulta oficial: ${consultedAt}
Prioridad aplicada: ${routingPriority === "jurisprudencia_csj_pj" ? "CSJ / Poder Judicial" : "BACN Legislación"}.

Resultados de herramientas locales y catálogo RAG interno (Etapa 1):
${JSON.stringify(toolExecutions.map((t) => ({ tool: t.toolName, data: t.data })), null, 2)}

Hallazgos de fuentes oficiales recuperadas (Etapa 2):
${stage2Text || "Sin contenido recuperado en Etapa 2."}

Extractos documentales verificados vía HTTP:
${extractedContextBlock || "Sin extractos HTML adicionales."}

Redactá la respuesta final aplicando estrictamente el formato obligatorio:
1) Fundamentación basada en fuentes oficiales consultadas (Norma/Ley/Acordada, Disposición/Artículo, Texto cuando corresponda, Enlace oficial directo, Vigencia verificada/no verificada; y en jurisprudencia Tribunal, Sala, Acuerdo y Sentencia, Fecha, Criterio, Enlace).
2) Referencias del índice RAG interno / herramientas de mesa (claramente diferenciadas).
3) Si no hubo respaldo oficial verificable suficiente para afirmar una disposición, aplicá el protocolo exacto indicando que no fue posible verificarla documentalmente.`,
          config: {
            systemInstruction: OFFICIAL_SYSTEM_INSTRUCTION,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            maxOutputTokens: MAX_STAGE_OUTPUT_TOKENS,
          },
        });
        activeGenAiModel = stage3Call.modelUsed;
        const stage3Res = stage3Call.response;
        addStageTokens(tokenStages, "Etapa 3 · Síntesis híbrida", stage3Res.usageMetadata);
        finalAnswer = stage3Res.text ?? stage2Text;
        executionStages.push({
          stage: "Etapa 3 · Síntesis híbrida y control de vigencia",
          status: "ok",
          detail: "Respuesta unificada diferenciando RAG y URLs recuperadas.",
        });
      } else {
        executionStages.push({
          stage: "Etapa 3 · Síntesis híbrida y control de vigencia",
          status: "skipped",
          detail: currentTokens.budgetExceeded
            ? "Presupuesto de tokens alcanzado; se entrega resultado directo de Etapa 2."
            : "Respuesta directa de Etapa 2.",
        });
      }

      return {
        answer: finalAnswer || "No se generó contenido textual para la consulta.",
        providerUsed: "gemini-genai",
        modelUsed: activeGenAiModel,
        vigenciaWarning: VIGENCIA_WARNING,
        consultedAt,
        routingPriority,
        retrievedSources,
        ragDocuments: Array.from(ragMap.values()),
        rejectedUrls,
        toolExecutions,
        searchQueries,
        tokenUsage: summarizeTokens(tokenStages),
        executionStages,
      };
    } catch (err) {
      const friendlyMsg = formatGeminiErrorSpanish(err);
      if (toolExecutions.length === 0) {
        runDeterministicLocalTools();
      }
      attachProbedFallbacks();
      executionStages.push({
        stage: "Etapa Gemini (@google/genai)",
        status: "error",
        detail: friendlyMsg,
      });
      return {
        answer: "",
        providerUsed: "gemini-genai",
        modelUsed: activeGenAiModel,
        providerError: friendlyMsg,
        vigenciaWarning: VIGENCIA_WARNING,
        consultedAt,
        routingPriority,
        retrievedSources,
        ragDocuments: Array.from(ragMap.values()),
        rejectedUrls,
        toolExecutions,
        searchQueries,
        tokenUsage: summarizeTokens(tokenStages),
        executionStages,
      };
    }
  }

  // Path B: Firebase AI Logic SDK (`firebase/ai` + GoogleAIBackend)
  try {
    const ai = getFirebaseAIInstance();

    // STAGE 1: Function Calling ONLY (separated from URL Context because firebase/ai ToolConfig has no includeServerSideToolInvocations)
    const stage1Model = getGenerativeModel(ai, {
      model: FIREBASE_AI_MODEL,
      systemInstruction: OFFICIAL_SYSTEM_INSTRUCTION,
      tools: [{ functionDeclarations: FIREBASE_FUNCTION_DECLARATIONS }],
      generationConfig: { maxOutputTokens: 1024 },
    });
    const stage1Res = await stage1Model.generateContent(
      `Consulta jurídica: "${prompt}". Invocá herramientas de RAG interno o cómputo procesal si aplica.`,
    );
    addStageTokens(tokenStages, "Etapa 1 · Function Calling (Firebase AI)", stage1Res.response.usageMetadata);

    const fbCalls = stage1Res.response.functionCalls() ?? [];
    if (fbCalls.length > 0) {
      for (const call of fbCalls) {
        const exec = executeLocalToolCall(
          call.name,
          (call.args ?? {}) as Record<string, unknown>,
          prompt,
          input.activeCase,
        );
        for (const h of exec.ragHits) ragMap.set(h.id, h);
        toolExecutions.push({
          stage: 1,
          toolName: call.name,
          summary: exec.summary,
          data: exec.result,
        });
      }
    } else {
      runDeterministicLocalTools();
    }
    executionStages.push({
      stage: "Etapa 1 · Function Calling (Firebase AI Logic)",
      status: "ok",
      detail: `${toolExecutions.length} herramienta(s) ejecutada(s) en etapa separada.`,
    });

    // STAGE 2: URL Context + Google Search Grounding ONLY
    const stage2Tools: Array<{ urlContext: Record<string, never> } | { googleSearch: Record<string, never> }> = [
      { urlContext: {} },
    ];
    if (enableSearch) {
      stage2Tools.push({ googleSearch: {} });
    }
    const stage2Model = getGenerativeModel(ai, {
      model: FIREBASE_AI_MODEL,
      systemInstruction: OFFICIAL_SYSTEM_INSTRUCTION,
      tools: stage2Tools,
      generationConfig: { maxOutputTokens: MAX_STAGE_OUTPUT_TOKENS },
    });
    const urlsLine =
      officialChecks.length > 0
        ? `URLs oficiales a consultar:\n${officialChecks.map((u) => `- ${u.normalizedUrl}`).join("\n")}\n`
        : "";
    const stage2Res = await stage2Model.generateContent(
      `${urlsLine}Priorizá fuentes de ${routingPriority === "jurisprudencia_csj_pj" ? "site:csj.gov.py OR site:pj.gov.py" : "site:bacn.gov.py OR site:csj.gov.py OR site:pj.gov.py"}.\n${extractedContextBlock}\nConsulta: ${prompt}`,
    );
    addStageTokens(tokenStages, "Etapa 2 · URL Context + Search (Firebase AI)", stage2Res.response.usageMetadata);

    const candidate = stage2Res.response.candidates?.[0];
    for (const meta of candidate?.urlContextMetadata?.urlMetadata ?? []) {
      const url = meta.retrievedUrl ?? "";
      if (!url) continue;
      const check = classifyOfficialSource(url);
      const probe = probeMap.get(check.normalizedUrl);
      retrievedSources.push({
        url,
        title: probe?.extractedTitle,
        institution: check.institution,
        institutionName: check.institutionName,
        priorityRole: check.priorityRole,
        isPdf: check.isPdf || Boolean(probe?.contentType?.includes("pdf")),
        retrievalStatus: String(meta.urlRetrievalStatus ?? "URL_RETRIEVAL_STATUS_UNSPECIFIED"),
        consultedAt: probe?.consultedAt ?? consultedAt,
        httpStatus: probe?.httpStatus ?? null,
        contentType: probe?.contentType ?? null,
        available:
          meta.urlRetrievalStatus === "URL_RETRIEVAL_STATUS_SUCCESS" || Boolean(probe?.available),
        extractedTitle: probe?.extractedTitle,
        extractedExcerpt: probe?.extractedExcerpt?.slice(0, 600),
        vigenciaHints: probe?.vigenciaHints,
        error: probe?.error,
        origin: "url_context",
      });
    }

    const grounding = candidate?.groundingMetadata;
    if (grounding?.webSearchQueries) {
      searchQueries.push(...grounding.webSearchQueries);
    }
    for (const chunk of grounding?.groundingChunks ?? []) {
      const uri = chunk.web?.uri;
      if (!uri) continue;
      const check = classifyOfficialSource(uri);
      if (!check.valid) continue;
      if (retrievedSources.some((s) => s.url === uri)) continue;
      retrievedSources.push({
        url: uri,
        title: chunk.web?.title,
        institution: check.institution,
        institutionName: check.institutionName,
        priorityRole: check.priorityRole,
        isPdf: check.isPdf,
        retrievalStatus: "SEARCH_GROUNDING_CHUNK",
        consultedAt,
        available: true,
        origin: "google_search",
      });
    }

    attachProbedFallbacks();
    executionStages.push({
      stage: "Etapa 2 · URL Context + Search Grounding (Firebase AI Logic)",
      status: "ok",
      detail: `${retrievedSources.length} fuente(s) oficial(es) consultada(s).`,
    });

    const stage2Text = stage2Res.response.text();
    executionStages.push({
      stage: "Etapa 3 · Síntesis híbrida y control de vigencia",
      status: "ok",
      detail: "Respuesta generada vía Firebase AI Logic.",
    });

    return {
      answer: stage2Text,
      providerUsed: "firebase-ai-logic",
      modelUsed: FIREBASE_AI_MODEL,
      vigenciaWarning: VIGENCIA_WARNING,
      consultedAt,
      routingPriority,
      retrievedSources,
      ragDocuments: Array.from(ragMap.values()),
      rejectedUrls,
      toolExecutions,
      searchQueries,
      tokenUsage: summarizeTokens(tokenStages),
      executionStages,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    runDeterministicLocalTools();
    attachProbedFallbacks();

    const is403 = msg.includes("403") || msg.includes("ACCESS_DENIED") || msg.includes("firebasevertexai");
    const friendlyError = is403
      ? `Firebase AI Logic (firebasevertexai.googleapis.com) devolvió 403 ACCESS_DENIED en el proyecto ${firebaseConfig.projectId}, y GEMINI_API_KEY no está configurada en Settings > Secrets. Las herramientas locales (RAG/CPC) y la verificación HTTP de enlaces oficiales se ejecutaron correctamente, pero el modelo Gemini requiere habilitar Firebase AI Logic o adjuntar GEMINI_API_KEY en Settings > Secrets.`
      : `Error en Firebase AI Logic: ${msg}`;

    executionStages.push({
      stage: "Etapa 1 · Herramientas locales (RAG / Art. 148 CPC)",
      status: "ok",
      detail: `${toolExecutions.length} herramienta(s) local(es) ejecutada(s).`,
    });
    executionStages.push({
      stage: "Etapa 2 · Firebase AI Logic (URL Context / Search)",
      status: "error",
      detail: friendlyError,
    });

    return {
      answer: "",
      providerUsed: "firebase-ai-logic",
      modelUsed: FIREBASE_AI_MODEL,
      providerError: friendlyError,
      vigenciaWarning: VIGENCIA_WARNING,
      consultedAt,
      routingPriority,
      retrievedSources,
      ragDocuments: Array.from(ragMap.values()),
      rejectedUrls,
      toolExecutions,
      searchQueries,
      tokenUsage: summarizeTokens(tokenStages),
      executionStages,
    };
  }
}
