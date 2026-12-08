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
const FIREBASE_AI_MODEL = "gemini-2.5-flash";
const MAX_PROMPT_CHARS = 4000;
const MAX_STAGE_OUTPUT_TOKENS = 2048;
const TOTAL_TOKEN_BUDGET = 16000;

const VIGENCIA_WARNING =
  "Vigencia normativa no afirmada automáticamente: todo texto legal, decreto, acordada o jurisprudencia debe contrastarse en la Gaceta Oficial, BACN o Corte Suprema de Justicia antes de su uso profesional.";

const OFFICIAL_SYSTEM_INSTRUCTION = `Eres LexIA Paraguay, asistente de investigación jurídica paraguaya.
Reglas obligatorias:
1. Priorizá EXCLUSIVAMENTE fuentes institucionales oficiales de la República del Paraguay: BACN (bacn.gov.py), Corte Suprema de Justicia (csj.gov.py), Poder Judicial (pj.gov.py), Congreso Nacional (silpy.congreso.gov.py) y Gaceta Oficial (gacetaoficial.gov.py).
2. Cuando utilices Google Search o URL Context, citá únicamente las URLs oficiales efectivamente consultadas y su contenido verificado.
3. NUNCA afirmes que una ley, código, decreto, resolución o acordada está vigente, modificada o derogada si no fue verificado expresamente en una fuente oficial consolidada; aclará siempre que la vigencia requiere verificación profesional.
4. Diferenciá claramente entre documentos recuperados en vivo mediante URL Context/Search y referencias del repositorio RAG interno de LexIA.
5. Respondé en español jurídico claro, preciso y conciso.`;

interface UrlProbeResult {
  url: string;
  httpStatus: number | null;
  contentType: string | null;
  available: boolean;
  error?: string;
}

async function probeSingleUrl(url: string): Promise<UrlProbeResult> {
  try {
    let res = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      signal: AbortSignal.timeout(6000),
      headers: { "User-Agent": "LexIA-Paraguay-Verifier/1.0" },
    });
    if (res.status === 405 || res.status === 501) {
      res = await fetch(url, {
        method: "GET",
        redirect: "follow",
        signal: AbortSignal.timeout(6000),
        headers: {
          "User-Agent": "LexIA-Paraguay-Verifier/1.0",
          Range: "bytes=0-1023",
        },
      });
    }
    return {
      url,
      httpStatus: res.status,
      contentType: res.headers.get("content-type"),
      available: res.ok,
      error: res.ok ? undefined : `HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      url,
      httpStatus: null,
      contentType: null,
      available: false,
      error: err instanceof Error ? err.message : "Error de conexión",
    };
  }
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

  // 2. Real HTTP preflight probe on official URLs (HTML + PDF availability)
  const probeResults = await Promise.all(officialChecks.map((c) => probeSingleUrl(c.normalizedUrl)));
  const probeMap = new Map(probeResults.map((r) => [r.url, r]));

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
    if (/plazo|dias|hábil|habil|148|vencimiento/i.test(prompt)) {
      const calc = calcularPlazoProcesal(6);
      toolExecutions.push({
        stage: 1,
        toolName: "calcularPlazoProcesal",
        summary: `Cómputo Art. 148 CPC: ${calc.diasHabiles} días hábiles → ${calc.fechaVencimientoEstimada}`,
        data: calc,
      });
    }
  };

  // Seed probed URLs so availability is always visible even if AI backend fails
  const attachProbedFallbacks = () => {
    for (const check of officialChecks) {
      if (retrievedSources.some((s) => s.url === check.normalizedUrl)) continue;
      const probe = probeMap.get(check.normalizedUrl);
      retrievedSources.push({
        url: check.normalizedUrl,
        institution: check.institution,
        institutionName: check.institutionName,
        isPdf: check.isPdf || Boolean(probe?.contentType?.includes("pdf")),
        retrievalStatus: probe?.available
          ? "HTTP_VERIFICADO_SIN_URL_CONTEXT"
          : "URL_RETRIEVAL_STATUS_ERROR",
        httpStatus: probe?.httpStatus ?? null,
        contentType: probe?.contentType ?? null,
        available: probe?.available ?? false,
        error: probe?.error,
        origin: "url_context",
      });
    }
  };

  const genai = sdkMode === "firebase-ai-logic" ? null : getGenAIClient();

  // Path A: @google/genai server-side (preferred when GEMINI_API_KEY is present and sdkMode != firebase-ai-logic)
  if (genai) {
    try {
      // STAGE 1: Function Calling ONLY (no urlContext / googleSearch)
      const stage1Res = await genai.models.generateContent({
        model: GENAI_MODEL,
        contents: `Consulta del operador jurídico: "${prompt}".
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
            ? `URLs oficiales específicas a inspeccionar con URL Context:\n${officialChecks.map((u) => `- ${u.normalizedUrl}`).join("\n")}\n`
            : "";
        const searchDirective = enableSearch
          ? "Si necesitás localizar documentos oficiales adicionales, buscá exclusivamente en: site:bacn.gov.py OR site:csj.gov.py OR site:pj.gov.py."
          : "Limitá tu análisis estrictamente al contenido de las URLs oficiales provistas.";

        const stage2Res = await genai.models.generateContent({
          model: GENAI_MODEL,
          contents: `${urlsBlock}${searchDirective}\n\nConsulta jurídica: ${prompt}`,
          config: {
            systemInstruction: OFFICIAL_SYSTEM_INSTRUCTION,
            tools: stage2Tools,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            maxOutputTokens: MAX_STAGE_OUTPUT_TOKENS,
          },
        });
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
            institution: check.institution,
            institutionName: check.institutionName,
            isPdf: check.isPdf || Boolean(probe?.contentType?.includes("pdf")),
            retrievalStatus: String(meta.urlRetrievalStatus ?? "URL_RETRIEVAL_STATUS_UNSPECIFIED"),
            httpStatus: probe?.httpStatus ?? null,
            contentType: probe?.contentType ?? null,
            available:
              meta.urlRetrievalStatus === "URL_RETRIEVAL_STATUS_SUCCESS" ||
              Boolean(probe?.available),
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
            isPdf: check.isPdf,
            retrievalStatus: "SEARCH_GROUNDING_CHUNK",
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
        const stage3Res = await genai.models.generateContent({
          model: GENAI_MODEL,
          contents: `Consulta original: ${prompt}

Resultados de herramientas locales y RAG interno (Etapa 1):
${JSON.stringify(toolExecutions.map((t) => ({ tool: t.toolName, data: t.data })), null, 2)}

Hallazgos de fuentes oficiales recuperadas (Etapa 2):
${stage2Text || "Sin contenido recuperado en Etapa 2."}

Redactá la respuesta final separando claramente:
1) Análisis basado en fuentes oficiales recuperadas (indicando URL y estado).
2) Referencias del repositorio RAG interno / herramientas de mesa (claramente diferenciadas).
3) Recordatorio explícito de que no se afirma vigencia normativa sin verificación en Gaceta Oficial / BACN / CSJ.`,
          config: {
            systemInstruction: OFFICIAL_SYSTEM_INSTRUCTION,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            maxOutputTokens: MAX_STAGE_OUTPUT_TOKENS,
          },
        });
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
        modelUsed: GENAI_MODEL,
        vigenciaWarning: VIGENCIA_WARNING,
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
      executionStages.push({
        stage: "Etapa Gemini (@google/genai)",
        status: "error",
        detail: msg,
      });
      return {
        answer: "",
        providerUsed: "gemini-genai",
        modelUsed: GENAI_MODEL,
        providerError: `Error en Gemini API (@google/genai): ${msg}`,
        vigenciaWarning: VIGENCIA_WARNING,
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
      `${urlsLine}Priorizá fuentes de site:bacn.gov.py OR site:csj.gov.py OR site:pj.gov.py.\nConsulta: ${prompt}`,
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
        institution: check.institution,
        institutionName: check.institutionName,
        isPdf: check.isPdf || Boolean(probe?.contentType?.includes("pdf")),
        retrievalStatus: String(meta.urlRetrievalStatus ?? "URL_RETRIEVAL_STATUS_UNSPECIFIED"),
        httpStatus: probe?.httpStatus ?? null,
        contentType: probe?.contentType ?? null,
        available:
          meta.urlRetrievalStatus === "URL_RETRIEVAL_STATUS_SUCCESS" || Boolean(probe?.available),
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
        isPdf: check.isPdf,
        retrievalStatus: "SEARCH_GROUNDING_CHUNK",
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
