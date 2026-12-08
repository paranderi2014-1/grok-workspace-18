import { useCallback, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Cpu,
  ExternalLink,
  FileText,
  Globe,
  Layers,
  Loader2,
  Mic,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
  XCircle,
} from "lucide-react";
import type { Caso } from "@/lib/lexia-data";
import {
  formatRetrievalStatusLabel,
  INSTITUTIONAL_SAMPLE_URLS,
  MAX_URLS_PER_REQUEST,
  type LegalChatResponse,
  type SourcePriorityRole,
} from "@/lib/legal-sources";
import { useVoiceSearch } from "@/lib/use-voice-search";

function formatPriorityRoleLabel(role?: SourcePriorityRole): string {
  switch (role) {
    case "legislacion_primaria":
      return "Legislación primaria";
    case "jurisprudencia_judicial":
      return "Jurisprudencia y fallos";
    case "gestion_oficial":
      return "Gestión judicial oficial";
    case "complementaria":
      return "Referencia complementaria";
    default:
      return "Fuente oficial";
  }
}

function formatRoutingPriorityLabel(
  routingPriority: LegalChatResponse["routingPriority"],
): string {
  return routingPriority === "jurisprudencia_csj_pj"
    ? "Prioridad: CSJ / PJ Jurisprudencia"
    : "Prioridad: BACN Legislación";
}

function formatConsultedAt(iso?: string): string {
  if (!iso) return "Sin registro";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("es-PY", {
    timeZone: "America/Asuncion",
    dateStyle: "short",
    timeStyle: "medium",
  }).format(d);
}

type SdkMode = "auto" | "firebase-ai-logic" | "google-genai";

interface ChatTurn {
  id: string;
  prompt: string;
  urls: string[];
  enableSearch: boolean;
  sdkMode: SdkMode;
  activeCaseId?: string;
  response?: LegalChatResponse;
  requestError?: string;
}

export function LegalChatPanel({
  activeCase,
  onQueryCompleted,
}: {
  activeCase: Caso;
  onQueryCompleted?: () => void;
}) {
  const [prompt, setPrompt] = useState("");
  const [urlsInput, setUrlsInput] = useState(
    "https://www.bacn.gov.py/leyes-paraguayas",
  );
  const [enableSearch, setEnableSearch] = useState(true);
  const [sdkMode, setSdkMode] = useState<SdkMode>("auto");
  const [loading, setLoading] = useState(false);
  const [turns, setTurns] = useState<ChatTurn[]>([]);

  const [autoSendVoice, setAutoSendVoice] = useState(true);

  const parsedUrls = urlsInput
    .split(/[\n,\s]+/)
    .map((u) => u.trim())
    .filter(Boolean);

  function toggleSampleUrl(sampleUrl: string) {
    const exists = parsedUrls.includes(sampleUrl);
    if (exists) {
      setUrlsInput(parsedUrls.filter((u) => u !== sampleUrl).join("\n"));
    } else if (parsedUrls.length < MAX_URLS_PER_REQUEST) {
      setUrlsInput([...parsedUrls, sampleUrl].join("\n"));
    }
  }

  function applySamplePrompt(text: string, urls: string[]) {
    setPrompt(text);
    setUrlsInput(urls.join("\n"));
  }

  const submitQueryText = useCallback(
    async (rawQuery: string) => {
      const cleanPrompt = rawQuery.trim();
      if (!cleanPrompt || loading) return;

      const turnId = `turn-${Date.now()}`;
      const newTurn: ChatTurn = {
        id: turnId,
        prompt: cleanPrompt,
        urls: parsedUrls,
        enableSearch,
        sdkMode,
        activeCaseId: activeCase.id,
      };

      setTurns((prev) => [newTurn, ...prev]);
      setLoading(true);

      try {
        const res = await fetch("/api/legal-chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt: cleanPrompt,
            urls: parsedUrls,
            enableSearch,
            sdkMode,
            activeCase,
          }),
        });

        const data = (await res.json()) as LegalChatResponse & { error?: string };
        if (!res.ok) {
          setTurns((prev) =>
            prev.map((t) =>
              t.id === turnId
                ? { ...t, requestError: data.error || `Error HTTP ${res.status}` }
                : t,
            ),
          );
        } else {
          setTurns((prev) =>
            prev.map((t) => (t.id === turnId ? { ...t, response: data } : t)),
          );
          onQueryCompleted?.();
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "No se pudo conectar con el servidor.";
        setTurns((prev) =>
          prev.map((t) => (t.id === turnId ? { ...t, requestError: msg } : t)),
        );
      } finally {
        setLoading(false);
      }
    },
    [activeCase, enableSearch, loading, onQueryCompleted, parsedUrls, sdkMode],
  );

  const {
    isListening,
    isTranscribing,
    interimText,
    elapsedSeconds,
    voiceError,
    startListening,
    stopListening,
    clearVoiceError,
  } = useVoiceSearch({
    onTranscriptUpdate: useCallback((text: string) => {
      setPrompt(text);
    }, []),
    onAutoSubmit: useCallback(
      (finalText: string) => {
        void submitQueryText(finalText);
      },
      [submitQueryText],
    ),
  });

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isListening) {
      stopListening(false);
    }
    await submitQueryText(prompt);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
        <div>
          <div className="ia-head">
            <Sparkles size={14} />
            Agente Híbrido · BACN + CSJ / PJ + RAG Jurídico
          </div>
          <p className="meta mt-1">
            Expediente en contexto: <strong className="text-[var(--fg)]">{activeCase.id}</strong> ·{" "}
            {activeCase.materia} · {activeCase.titulo}
          </p>
        </div>
        <span className="tag tag-medio">Primero fuente oficial · .gov.py</span>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="block">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <span className="meta">Consulta jurídica o dictado por voz en audiencia</span>
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-[var(--muted)]">
              <input
                type="checkbox"
                checked={autoSendVoice}
                onChange={(e) => setAutoSendVoice(e.target.checked)}
                className="accent-[var(--gold)]"
              />
              Consultar al detener dictado
            </label>
          </div>
          <div className="relative">
            <textarea
              className="area"
              style={{ minHeight: "4.8rem", paddingRight: "3.5rem" }}
              value={prompt}
              onChange={(e) => {
                setPrompt(e.target.value);
                if (voiceError) clearVoiceError();
              }}
              placeholder="Escribí o dictá por micrófono: ej. «Artículo 148 del Código Procesal Civil sobre plazos»..."
              maxLength={4000}
              required
            />
            <button
              type="button"
              onClick={() => {
                if (isListening) {
                  stopListening(autoSendVoice);
                } else {
                  void startListening(prompt, autoSendVoice);
                }
              }}
              disabled={isTranscribing || loading}
              aria-label={isListening ? "Detener dictado por voz" : "Dictar consulta por micrófono"}
              title={isListening ? "Detener dictado" : "Dictado por voz (es-PY)"}
              className="absolute right-2.5 bottom-2.5 flex h-9 w-9 items-center justify-center rounded-full border transition"
              style={{
                borderColor: isListening ? "var(--danger)" : "var(--gold)",
                background: isListening
                  ? "color-mix(in srgb, var(--danger) 22%, var(--surface))"
                  : "color-mix(in srgb, var(--gold) 14%, var(--surface))",
                color: isListening ? "var(--danger)" : "var(--gold-soft)",
              }}
            >
              {isTranscribing ? (
                <Loader2 size={16} className="animate-spin" />
              ) : isListening ? (
                <Square size={14} />
              ) : (
                <Mic size={16} />
              )}
            </button>
          </div>

          {isListening || isTranscribing ? (
            <div
              role="status"
              className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--gold)]/45 bg-[var(--gold)]/10 px-3 py-1.5 text-xs"
            >
              <span className="flex items-center gap-2 font-semibold text-[var(--gold-soft)]">
                <span
                  className="inline-block h-2 w-2 animate-pulse rounded-full bg-[var(--danger)]"
                  aria-hidden="true"
                />
                {isTranscribing
                  ? "Transcribiendo dictado..."
                  : `Escuchando micrófono (${String(Math.floor(elapsedSeconds / 60)).padStart(2, "0")}:${String(elapsedSeconds % 60).padStart(2, "0")})`}
                {interimText ? (
                  <em className="font-normal text-[var(--soft)]">· {interimText}</em>
                ) : null}
              </span>
              {isListening ? (
                <button
                  type="button"
                  onClick={() => stopListening(autoSendVoice)}
                  className="font-bold text-[var(--fg)] underline"
                >
                  {autoSendVoice ? "Detener y buscar" : "Detener"}
                </button>
              ) : null}
            </div>
          ) : null}

          {voiceError ? (
            <p role="alert" className="mt-1.5 text-xs text-[var(--danger)]">
              {voiceError}
            </p>
          ) : null}
        </div>

        <label className="block">
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="meta">
              Enlaces institucionales / PDFs públicos ({parsedUrls.length}/{MAX_URLS_PER_REQUEST})
            </span>
            {parsedUrls.length > 0 ? (
              <button
                type="button"
                className="text-xs font-semibold text-[var(--muted)] hover:text-[var(--fg)]"
                onClick={() => setUrlsInput("")}
              >
                Limpiar enlaces
              </button>
            ) : null}
          </div>
          <textarea
            className="area"
            style={{ minHeight: "3.4rem", fontSize: "0.84rem" }}
            value={urlsInput}
            onChange={(e) => setUrlsInput(e.target.value)}
            placeholder="Pegá uno o más enlaces de bacn.gov.py, csj.gov.py, pj.gov.py (incluidos .pdf)"
          />
        </label>

        <div className="flex flex-wrap gap-1.5">
          {INSTITUTIONAL_SAMPLE_URLS.map((sample) => {
            const active = parsedUrls.includes(sample.url);
            return (
              <button
                key={sample.url}
                type="button"
                onClick={() => toggleSampleUrl(sample.url)}
                className="rounded-full border px-2.5 py-1 text-xs font-semibold transition"
                style={{
                  borderColor: active ? "var(--gold)" : "var(--line-strong)",
                  background: active
                    ? "color-mix(in srgb, var(--gold) 15%, transparent)"
                    : "var(--glass)",
                  color: active ? "var(--gold-soft)" : "var(--soft)",
                }}
              >
                {active ? "✓ " : "+ "}
                {sample.label}
                {sample.isPdf ? " · PDF" : ""}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--soft)]">
              <input
                type="checkbox"
                checked={enableSearch}
                onChange={(e) => setEnableSearch(e.target.checked)}
                className="accent-[var(--gold)]"
              />
              <Search size={13} />
              Google Search Grounding (.gov.py)
            </label>

            <label className="flex items-center gap-2 text-xs font-semibold text-[var(--soft)]">
              <Cpu size={13} />
              Motor:
              <select
                value={sdkMode}
                onChange={(e) => setSdkMode(e.target.value as SdkMode)}
                className="rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--fg)]"
              >
                <option value="auto">Auto (Gemini API / Firebase AI)</option>
                <option value="firebase-ai-logic">Firebase AI Logic (firebase/ai)</option>
                <option value="google-genai">Gemini SDK (@google/genai)</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn btn-ghost"
              style={{ minHeight: "2.25rem", padding: "0.35rem 0.85rem", fontSize: "0.78rem" }}
              onClick={() =>
                applySamplePrompt(
                  "Compará los criterios sobre cómputo de plazos procesales (Art. 148 CPC) con el portal legislativo de la BACN y la Guía de Orientación Judicial 2026 del Poder Judicial.",
                  [
                    "https://www.bacn.gov.py/leyes-paraguayas/3038/codigo-procesal-civil",
                    "https://www.pj.gov.py/descargas/guia-de-orientacion-judicial-2026.pdf",
                  ],
                )
              }
            >
              Ejemplo BACN + PDF PJ
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ minHeight: "2.25rem", padding: "0.35rem 0.85rem", fontSize: "0.78rem" }}
              onClick={() =>
                applySamplePrompt(
                  "Verificá los repositorios oficiales de la Corte Suprema de Justicia y del Poder Judicial sobre jurisprudencia, acordadas e ingresos judiciales.",
                  [
                    "https://www.csj.gov.py/jurisprudencia/",
                    "https://www.csj.gov.py/legislacion",
                    "https://www.pj.gov.py/",
                  ],
                )
              }
            >
              Ejemplo Jurisprudencia CSJ
            </button>
            <button
              type="submit"
              className="btn btn-gold"
              disabled={loading || !prompt.trim()}
              style={{ minHeight: "2.25rem", padding: "0.35rem 1rem", fontSize: "0.82rem" }}
            >
              {loading ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
              {loading ? "Consultando..." : "Consultar fuentes"}
            </button>
          </div>
        </div>
      </form>

      {turns.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--line-strong)] p-4 text-xs text-[var(--muted)]">
          <p className="font-semibold text-[var(--soft)]">
            Principio rector: primero la fuente oficial (BACN para legislación; CSJ y Poder Judicial
            para jurisprudencia), después el análisis jurídico.
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-4">
            <li>
              <strong>Etapa 1 (Function Calling &amp; RAG 11 materias):</strong> índice normativo
              estructurado (<code>buscarRepositorioRAG</code>, <code>calcularPlazoProcesal</code>,{" "}
              <code>consultarExpedienteMesa</code>) con denominación, ley/año, artículos y vigencia.
            </li>
            <li>
              <strong>Etapa 2 (Extracción documental + URL Context + Search Grounding):</strong>{" "}
              consulta directa a BACN, CSJ y Poder Judicial con sello de fecha/hora y detección de
              señales de modificación o derogación.
            </li>
            <li>
              <strong>Etapa 3 (Citación obligatoria y control):</strong> diferencia documentos
              recuperados en vivo del RAG interno y bloquea suposiciones si no hay verificación.
            </li>
          </ul>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {turns.map((turn) => (
            <article
              key={turn.id}
              className="rounded-xl border border-[var(--line-strong)] bg-[var(--bg)] p-3.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--line)] pb-2.5">
                <div>
                  <span className="meta">
                    Consulta · {turn.activeCaseId ?? "General"} ·{" "}
                    {turn.enableSearch ? "Search ON" : "Solo URLs"}
                  </span>
                  <p className="mt-1 text-sm font-semibold text-[var(--fg)]">{turn.prompt}</p>
                </div>
                {turn.response ? (
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    <span className="tag tag-medio">
                      {formatRoutingPriorityLabel(turn.response.routingPriority)}
                    </span>
                    <span className="tag tag-bajo">
                      {turn.response.providerUsed} · {turn.response.modelUsed}
                    </span>
                  </div>
                ) : null}
              </div>

              {turn.requestError ? (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-lg border border-[var(--danger)]/40 bg-[var(--danger)]/10 p-3 text-xs text-[var(--danger)]"
                >
                  <XCircle size={16} className="mt-0.5 shrink-0" />
                  <span>{turn.requestError}</span>
                </div>
              ) : null}

              {turn.response ? (
                <div className="mt-3 flex flex-col gap-3">
                  {turn.response.providerError ? (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-lg border border-[var(--danger)]/45 bg-[var(--danger)]/10 p-3 text-xs text-[var(--fg)]"
                    >
                      <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[var(--danger)]" />
                      <div>
                        <strong className="block text-[var(--danger)]">
                          Servicio de inferencia Gemini no disponible en este entorno
                        </strong>
                        <p className="mt-1 text-[var(--soft)]">{turn.response.providerError}</p>
                      </div>
                    </div>
                  ) : null}

                  {turn.response.answer ? (
                    <div className="whitespace-pre-wrap rounded-lg border border-[var(--line)] bg-[var(--surface)] p-3 text-sm leading-relaxed text-[var(--fg)]">
                      {turn.response.answer}
                    </div>
                  ) : null}

                  <div className="flex items-start gap-2 rounded-lg border border-[var(--gold)]/35 bg-[var(--gold)]/10 p-2.5 text-xs text-[var(--soft)]">
                    <ShieldAlert size={15} className="mt-0.5 shrink-0 text-[var(--gold)]" />
                    <span>{turn.response.vigenciaWarning}</span>
                  </div>

                  {/* Fuentes recuperadas en vivo (URL Context / Google Search / Extractor HTTP) */}
                  <section className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--navy)]">
                        <Globe size={14} />
                        Fuentes institucionales consultadas ({turn.response.retrievedSources.length})
                      </span>
                      <span className="text-[11px] text-[var(--muted)]">
                        Consulta: {formatConsultedAt(turn.response.consultedAt)} (PYT)
                      </span>
                    </div>

                    {turn.response.retrievedSources.length === 0 ? (
                      <p className="mt-2 text-xs text-[var(--muted)]">
                        No se registraron URLs recuperadas en esta consulta.
                      </p>
                    ) : (
                      <ul className="mt-2 flex flex-col gap-2">
                        {turn.response.retrievedSources.map((src) => (
                          <li
                            key={`${src.origin}-${src.url}`}
                            className="flex flex-col gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2.5 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="tag">{src.institution}</span>
                                <span className="tag">{formatPriorityRoleLabel(src.priorityRole)}</span>
                                <span className="tag">
                                  {src.origin === "google_search"
                                    ? "Google Search"
                                    : src.origin === "http_extractor"
                                      ? "Extractor Oficial"
                                      : "URL Context"}
                                </span>
                                {src.isPdf ? (
                                  <span className="tag tag-medio">
                                    <FileText size={10} className="mr-1 inline" />
                                    PDF
                                  </span>
                                ) : null}
                              </div>
                              <span
                                className={`flex items-center gap-1 font-semibold ${
                                  src.available ? "text-[var(--ok)]" : "text-[var(--danger)]"
                                }`}
                              >
                                {src.available ? (
                                  <CheckCircle2 size={13} />
                                ) : (
                                  <XCircle size={13} />
                                )}
                                {formatRetrievalStatusLabel(src.retrievalStatus)}
                              </span>
                            </div>

                            {src.extractedTitle || src.title ? (
                              <strong className="text-[var(--fg)]">
                                {src.extractedTitle || src.title}
                              </strong>
                            ) : null}

                            <a
                              href={src.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 break-all text-[var(--navy)] underline-offset-2 hover:underline"
                            >
                              {src.url}
                              <ExternalLink size={11} className="shrink-0" />
                            </a>

                            <div className="flex flex-wrap gap-3 text-[11px] text-[var(--muted)]">
                              <span>{src.institutionName}</span>
                              <span>Verificado: {formatConsultedAt(src.consultedAt)}</span>
                              {src.httpStatus ? <span>HTTP {src.httpStatus}</span> : null}
                              {src.contentType ? <span>{src.contentType}</span> : null}
                              {src.error ? (
                                <span className="text-[var(--danger)]">{src.error}</span>
                              ) : null}
                            </div>

                            {src.vigenciaHints && src.vigenciaHints.length > 0 ? (
                              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--gold)]">
                                  Señales de vigencia:
                                </span>
                                {src.vigenciaHints.map((hint, idx) => (
                                  <span key={`${src.url}-hint-${idx}`} className="tag tag-medio">
                                    {hint}
                                  </span>
                                ))}
                              </div>
                            ) : null}

                            {src.extractedExcerpt ? (
                              <details className="rounded border border-[var(--line)] bg-[var(--surface)] px-2 py-1.5 text-[11px] text-[var(--soft)]">
                                <summary className="cursor-pointer font-semibold text-[var(--fg)]">
                                  Ver extracto documental recuperado
                                </summary>
                                <p className="mt-1 leading-relaxed">{src.extractedExcerpt}</p>
                              </details>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    )}

                    {turn.response.rejectedUrls.length > 0 ? (
                      <div className="mt-2.5 rounded-lg border border-[var(--danger)]/35 bg-[var(--danger)]/5 p-2.5 text-xs">
                        <strong className="text-[var(--danger)]">
                          Enlaces rechazados (fuera de dominios oficiales):
                        </strong>
                        <ul className="mt-1 space-y-1 text-[var(--soft)]">
                          {turn.response.rejectedUrls.map((rej) => (
                            <li key={rej.url} className="break-all">
                              <code>{rej.url}</code> — {rej.reason}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </section>

                  {/* Repositorio RAG interno diferenciado (Índice 11 materias) */}
                  <section className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--violet)]">
                        <BookOpen size={14} />
                        Catálogo Normativo RAG LexIA ({turn.response.ragDocuments.length})
                      </span>
                      <span className="text-[11px] text-[var(--muted)]">
                        Índice base · No reemplaza verificación en vivo
                      </span>
                    </div>

                    {turn.response.ragDocuments.length === 0 ? (
                      <p className="mt-2 text-xs text-[var(--muted)]">
                        No se invocaron documentos del repositorio interno para esta consulta.
                      </p>
                    ) : (
                      <ul className="mt-2 flex flex-col gap-2">
                        {turn.response.ragDocuments.map((doc) => (
                          <li
                            key={doc.id}
                            className="rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2.5 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <strong className="text-[var(--fg)]">
                                {doc.officialName || doc.title} ({doc.lawNumberYear})
                              </strong>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="tag">Materia · {doc.category}</span>
                                <span className="tag tag-medio">{doc.vigenciaStatus}</span>
                              </div>
                            </div>
                            {doc.applicableArticles ? (
                              <p className="mt-1 text-[11px] font-semibold text-[var(--gold-soft)]">
                                Disposiciones clave: {doc.applicableArticles}
                              </p>
                            ) : null}
                            <p className="mt-1 text-[var(--soft)]">{doc.excerpt}</p>
                            {doc.modificationsNote ? (
                              <p className="mt-1 text-[11px] text-[var(--muted)]">
                                Vigencia / Modificaciones: {doc.modificationsNote}
                              </p>
                            ) : null}
                            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--muted)]">
                              <span>Referencia: {doc.source}</span>
                              {doc.officialUrl ? (
                                <a
                                  href={doc.officialUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-[var(--navy)] hover:underline"
                                >
                                  Fuente oficial
                                  <ExternalLink size={10} />
                                </a>
                              ) : null}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  {/* Etapas separadas + herramientas + control de tokens */}
                  <details className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-3 text-xs">
                    <summary className="flex cursor-pointer items-center justify-between font-semibold text-[var(--soft)]">
                      <span className="flex items-center gap-1.5">
                        <Layers size={14} />
                        Etapas de ejecución, herramientas híbridas y tokens (
                        {turn.response.tokenUsage.totalTokens} /{" "}
                        {turn.response.tokenUsage.budgetLimit})
                      </span>
                      <span className="text-[11px] text-[var(--muted)]">Ver detalle</span>
                    </summary>

                    <div className="mt-3 flex flex-col gap-3">
                      <div>
                        <span className="meta mb-1">Etapas ejecutadas</span>
                        <ul className="space-y-1">
                          {turn.response.executionStages.map((st, idx) => (
                            <li
                              key={`${st.stage}-${idx}`}
                              className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1.5"
                            >
                              <span className="font-semibold text-[var(--fg)]">{st.stage}</span>
                              <span
                                className={
                                  st.status === "ok"
                                    ? "text-[var(--ok)]"
                                    : st.status === "error"
                                      ? "text-[var(--danger)]"
                                      : "text-[var(--muted)]"
                                }
                              >
                                {st.status.toUpperCase()} · {st.detail}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {turn.response.toolExecutions.length > 0 ? (
                        <div>
                          <span className="meta mb-1">
                            Herramientas de Etapa 1 (Function Calling / Mesa)
                          </span>
                          <ul className="space-y-1">
                            {turn.response.toolExecutions.map((tool, idx) => (
                              <li
                                key={`${tool.toolName}-${idx}`}
                                className="rounded border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1.5"
                              >
                                <code>{tool.toolName}</code> — {tool.summary}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      {turn.response.searchQueries.length > 0 ? (
                        <div>
                          <span className="meta mb-1">Consultas Google Search generadas</span>
                          <p className="text-[var(--soft)]">
                            {turn.response.searchQueries.join(" · ")}
                          </p>
                        </div>
                      ) : null}

                      <div className="rounded border border-[var(--line)] bg-[var(--bg)] px-2.5 py-2">
                        <span className="meta mb-1">Consumo y presupuesto de tokens</span>
                        <p className="text-[var(--soft)]">
                          Prompt: <strong>{turn.response.tokenUsage.promptTokens}</strong> ·
                          Respuesta: <strong>{turn.response.tokenUsage.candidatesTokens}</strong> ·
                          Razonamiento: <strong>{turn.response.tokenUsage.thoughtsTokens}</strong> ·
                          Total:{" "}
                          <strong>
                            {turn.response.tokenUsage.totalTokens} /{" "}
                            {turn.response.tokenUsage.budgetLimit}
                          </strong>
                          {turn.response.tokenUsage.budgetExceeded ? " (Límite excedido)" : ""}
                        </p>
                      </div>
                    </div>
                  </details>
                </div>
              ) : (
                <div className="mt-3 flex items-center gap-2 text-xs text-[var(--muted)]">
                  <Loader2 size={14} className="animate-spin" />
                  Ejecutando etapas separadas y verificando enlaces oficiales...
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
