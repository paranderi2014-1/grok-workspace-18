import { useState, type FormEvent } from "react";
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
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  XCircle,
} from "lucide-react";
import type { Caso } from "@/lib/lexia-data";
import {
  formatRetrievalStatusLabel,
  INSTITUTIONAL_SAMPLE_URLS,
  MAX_URLS_PER_REQUEST,
  type LegalChatResponse,
} from "@/lib/legal-sources";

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

export function LegalChatPanel({ activeCase }: { activeCase: Caso }) {
  const [prompt, setPrompt] = useState("");
  const [urlsInput, setUrlsInput] = useState(
    "https://www.bacn.gov.py/leyes-paraguayas/2359/ley-n-1337-codigo-procesal-civil",
  );
  const [enableSearch, setEnableSearch] = useState(true);
  const [sdkMode, setSdkMode] = useState<SdkMode>("auto");
  const [loading, setLoading] = useState(false);
  const [turns, setTurns] = useState<ChatTurn[]>([]);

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

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleanPrompt = prompt.trim();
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
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "No se pudo conectar con el servidor.";
      setTurns((prev) =>
        prev.map((t) => (t.id === turnId ? { ...t, requestError: msg } : t)),
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
        <div>
          <div className="ia-head">
            <Sparkles size={14} />
            Agente Híbrido · URL Context + Search + RAG
          </div>
          <p className="meta mt-1">
            Expediente en contexto: <strong className="text-[var(--fg)]">{activeCase.id}</strong> ·{" "}
            {activeCase.materia} · {activeCase.titulo}
          </p>
        </div>
        <span className="tag tag-medio">Solo fuentes oficiales .gov.py</span>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <label className="block">
          <span className="meta mb-1">Consulta jurídica o comparativa normativa</span>
          <textarea
            className="area"
            style={{ minHeight: "4.6rem" }}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ej.: Analizá el Art. 148 del Código Procesal Civil en la BACN sobre cómputo de plazos y verificá guías publicadas por el Poder Judicial."
            maxLength={4000}
            required
          />
        </label>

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
                    "https://www.bacn.gov.py/leyes-paraguayas/2359/ley-n-1337-codigo-procesal-civil",
                    "https://www.pj.gov.py/descargas/guia-de-orientacion-judicial-2026.pdf",
                  ],
                )
              }
            >
              Ejemplo BACN + PDF PJ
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
            Arquitectura de ejecución separada (sin mezcla de herramientas incompatibles)
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-4">
            <li>
              <strong>Etapa 1 (Function Calling):</strong> herramientas locales del estudio (
              <code>buscarRepositorioRAG</code>, <code>calcularPlazoProcesal</code>,{" "}
              <code>consultarExpedienteMesa</code>).
            </li>
            <li>
              <strong>Etapa 2 (URL Context + Search Grounding):</strong> lectura de URLs y PDFs
              oficiales en BACN, CSJ, Poder Judicial, Congreso y Gaceta Oficial.
            </li>
            <li>
              <strong>Etapa 3 (Síntesis y control):</strong> diferencia documentos recuperados en
              vivo de fragmentos del repositorio RAG y controla el presupuesto de tokens.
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
                  <span className="tag tag-bajo">
                    {turn.response.providerUsed} · {turn.response.modelUsed}
                  </span>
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

                  {/* Fuentes recuperadas en vivo (URL Context / Google Search) */}
                  <section className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--navy)]">
                        <Globe size={14} />
                        Fuentes institucionales consultadas ({turn.response.retrievedSources.length})
                      </span>
                      <span className="text-[11px] text-[var(--muted)]">
                        URL Context / Search Grounding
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
                            className="flex flex-col gap-1 rounded-lg border border-[var(--line)] bg-[var(--bg)] p-2.5 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="tag">{src.institution}</span>
                                <span className="tag">
                                  {src.origin === "google_search" ? "Google Search" : "URL Context"}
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

                            {src.title ? (
                              <strong className="text-[var(--fg)]">{src.title}</strong>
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
                              {src.httpStatus ? <span>HTTP {src.httpStatus}</span> : null}
                              {src.contentType ? <span>{src.contentType}</span> : null}
                              {src.error ? (
                                <span className="text-[var(--danger)]">{src.error}</span>
                              ) : null}
                            </div>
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

                  {/* Repositorio RAG interno diferenciado */}
                  <section className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--violet)]">
                        <BookOpen size={14} />
                        Repositorio RAG interno LexIA ({turn.response.ragDocuments.length})
                      </span>
                      <span className="text-[11px] text-[var(--muted)]">
                        Base interna · No reemplaza verificación en vivo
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
                              <strong className="text-[var(--fg)]">{doc.title}</strong>
                              <span className="tag">RAG Interno · {doc.category}</span>
                            </div>
                            <p className="mt-1 text-[var(--soft)]">{doc.excerpt}</p>
                            <span className="mt-1 block text-[11px] text-[var(--muted)]">
                              Referencia: {doc.source}
                            </span>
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
