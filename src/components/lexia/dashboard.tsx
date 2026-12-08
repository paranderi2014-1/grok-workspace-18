import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Calculator, LogIn, Plus, Trash2 } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip } from "recharts";
import { CASOS, type Caso } from "@/lib/lexia-data";
import { useFirebaseAuth } from "@/lib/firebase-context";
import {
  createUserCase,
  deleteUserCase,
  subscribeUserCases,
  updateUserCaseProgress,
} from "@/lib/lexia-firestore";
import { calcularPlazoProcesal } from "@/lib/legal-rag";
import {
  LEXIA_NAVIGATE_EVENT,
  type DashboardTab,
  type NavigateTabDetail,
} from "@/lib/workspace-events";
import { LegalChatPanel } from "@/components/lexia/legal-chat";
import { GoogleDocsPanel } from "@/components/lexia/google-docs-panel";
import {
  GoogleCalendarPanel,
  GoogleFormsPanel,
  GoogleTasksPanel,
} from "@/components/lexia/google-workspace-panels";

const TABS: ReadonlyArray<{ id: DashboardTab; label: string }> = [
  { id: "casos", label: "Expedientes" },
  { id: "ia", label: "IA jurídica" },
  { id: "docs", label: "Google Docs" },
  { id: "calendar", label: "Calendario" },
  { id: "tasks", label: "Tareas" },
  { id: "forms", label: "Formularios" },
  { id: "alertas", label: "Alertas y plazos" },
  { id: "finanzas", label: "Indicadores" },
];

type Tab = DashboardTab;

const SERIES = [
  { w: "S1", v: 42 },
  { w: "S2", v: 48 },
  { w: "S3", v: 45 },
  { w: "S4", v: 61 },
  { w: "S5", v: 58 },
  { w: "S6", v: 72 },
  { w: "S7", v: 69 },
  { w: "S8", v: 80 },
  { w: "S9", v: 76 },
  { w: "S10", v: 88 },
  { w: "S11", v: 91 },
  { w: "S12", v: 96 },
];

const TICKER = [
  "DEMO-1842 · Civil · contestación 12 dic",
  "DEMO-9031 · Laboral · audiencia en 48 h",
  "DEMO-0440 · Comercial · cláusula penal sin tope",
  "DEMO-7712 · Admin. · recurso al 18 dic",
  "Art. 148 CPC · días hábiles · feriados CSJ",
  "Simulación de mesa · no es un expediente real",
];

function getAsuncionDateIso(): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Asuncion",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function Dashboard() {
  const { user, authReady, authBusy, signInWithGoogle } = useFirebaseAuth();
  const [tab, setTab] = useState<Tab>("casos");
  const [userCases, setUserCases] = useState<Caso[]>([]);
  const [activeId, setActiveId] = useState(CASOS[0].id);
  const [clock, setClock] = useState("Asunción");
  const [showNewForm, setShowNewForm] = useState(false);
  const [savingCase, setSavingCase] = useState(false);
  const [caseError, setCaseError] = useState<string | null>(null);
  const [iaSessionCount, setIaSessionCount] = useState(0);

  useEffect(() => {
    const onNavigateTab = (ev: Event) => {
      const custom = ev as CustomEvent<NavigateTabDetail>;
      if (!custom.detail?.tab) return;
      setShowNewForm(false);
      setTab(custom.detail.tab);
      if (custom.detail.caseId) {
        setActiveId(custom.detail.caseId);
      }
    };
    window.addEventListener(LEXIA_NAVIGATE_EVENT, onNavigateTab);
    return () => window.removeEventListener(LEXIA_NAVIGATE_EVENT, onNavigateTab);
  }, []);

  useEffect(() => {
    if (!authReady || !user) {
      setUserCases([]);
      return;
    }
    const unsubscribe = subscribeUserCases(
      user.uid,
      (items) => {
        setUserCases(items);
        setCaseError(null);
      },
      () => {
        setCaseError("No se pudieron cargar sus expedientes privados.");
      },
    );
    return unsubscribe;
  }, [authReady, user]);

  const userCaseIds = useMemo(() => new Set(userCases.map((c) => c.id)), [userCases]);
  const allCases = useMemo(() => [...userCases, ...CASOS], [userCases]);
  const caso = useMemo(() => allCases.find((c) => c.id === activeId) ?? allCases[0], [allCases, activeId]);
  const isCustomCase = userCaseIds.has(caso.id);

  const highRiskCount = useMemo(
    () => allCases.filter((c) => c.riesgo === "Alto").length,
    [allCases],
  );
  const avgProgress = useMemo(() => {
    if (allCases.length === 0) return 0;
    const sum = allCases.reduce((acc, c) => acc + c.avance, 0);
    return Math.round(sum / allCases.length);
  }, [allCases]);

  useEffect(() => {
    const tick = () => {
      setClock(
        new Date().toLocaleTimeString("es-PY", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          timeZone: "America/Asuncion",
        }),
      );
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  async function handleCreateCase(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!user) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    const titulo = String(data.get("titulo") ?? "").trim();
    const materia = String(data.get("materia") ?? "Civil").trim();
    const sede = String(data.get("sede") ?? "1ª Instancia · Asunción").trim();
    const plazo = String(data.get("plazo") ?? "6 días hábiles").trim();
    const vence = String(data.get("vence") ?? "Próximo hábil").trim();
    const riesgoRaw = String(data.get("riesgo") ?? "Medio");
    const riesgo: "Alto" | "Medio" | "Bajo" =
      riesgoRaw === "Alto" || riesgoRaw === "Bajo" ? riesgoRaw : "Medio";
    const ia = String(data.get("ia") ?? "").trim();

    setSavingCase(true);
    setCaseError(null);
    try {
      const newId = await createUserCase(user, {
        materia,
        titulo,
        sede,
        estado: "En trámite",
        plazo,
        vence,
        riesgo,
        avance: 20,
        ia:
          ia ||
          "Expediente guardado en su cuenta privada. Verifique plazos conforme al Art. 148 CPC.",
      });
      form.reset();
      setShowNewForm(false);
      setActiveId(newId);
      setTab("casos");
    } catch {
      setCaseError("No se pudo guardar el expediente. Intente nuevamente.");
    } finally {
      setSavingCase(false);
    }
  }

  async function handleAdvanceCase(target: Caso) {
    if (!user || !userCaseIds.has(target.id)) return;
    const nextAvance = target.avance >= 100 ? 100 : Math.min(100, target.avance + 20);
    const nextEstado = nextAvance >= 100 ? "Concluido" : "En seguimiento";
    try {
      await updateUserCaseProgress(user.uid, target.id, nextEstado, nextAvance);
    } catch {
      setCaseError("No se pudo actualizar el avance del expediente.");
    }
  }

  async function handleDeleteCase(targetId: string) {
    if (!user || !userCaseIds.has(targetId)) return;
    try {
      await deleteUserCase(user.uid, targetId);
      if (activeId === targetId) {
        setActiveId(CASOS[0].id);
      }
    } catch {
      setCaseError("No se pudo eliminar el expediente.");
    }
  }

  return (
    <section id="plataforma" className="deck wrap">
      <div className="terminal">
        <div className="terminal-top">
          <div className="dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <span className="meta">
            LexIA · mesa de trabajo · {user ? "cuenta privada" : "simulación"}
          </span>
          <span className="terminal-clock">{clock} PY</span>
          <span className="live">
            <i />
            IA en línea
          </span>
        </div>

        <div className="ticker" aria-hidden="true">
          <div className="ticker-track">
            {[...TICKER, ...TICKER].map((item, i) => (
              <span key={`${item}-${i}`}>{item}</span>
            ))}
          </div>
        </div>

        <div className="tabs" role="tablist" aria-label="Vistas de la mesa">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className="tab"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => {
                setShowNewForm(false);
                setTab(t.id);
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="terminal-body">
          <aside className={tab === "casos" ? "pane" : "pane only-desk"}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
              <span className="meta">Activos · {allCases.length} en vista</span>
              {user ? (
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ minHeight: "2rem", padding: "0.25rem 0.65rem", fontSize: "0.75rem" }}
                  onClick={() => setShowNewForm((v) => !v)}
                >
                  <Plus size={14} />
                  {showNewForm ? "Cerrar" : "Nuevo"}
                </button>
              ) : (
                authReady && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ minHeight: "2rem", padding: "0.25rem 0.65rem", fontSize: "0.75rem" }}
                    disabled={authBusy}
                    onClick={() => void signInWithGoogle()}
                  >
                    <LogIn size={14} />
                    Guardar
                  </button>
                )
              )}
            </div>
            {caseError ? (
              <p className="fine" role="alert" style={{ color: "var(--danger)", marginTop: "0.5rem" }}>
                {caseError}
              </p>
            ) : null}
            <div className="case-list">
              {allCases.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="case-btn"
                  aria-pressed={c.id === caso.id}
                  onClick={() => {
                    setActiveId(c.id);
                    setShowNewForm(false);
                    if (tab === "casos") setTab("casos");
                  }}
                >
                  <small>
                    <i className={`pip pip-${c.riesgo.toLowerCase()}`} />
                    {c.id} · {c.materia}
                    {userCaseIds.has(c.id) ? " · Privado" : ""}
                  </small>
                  <strong>{c.titulo}</strong>
                </button>
              ))}
            </div>
          </aside>

          <div className="pane">
            {tab !== "casos" && !showNewForm ? (
              <div className="only-mob mb-3 flex items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-2">
                <label className="flex w-full items-center justify-between gap-2 text-xs">
                  <span className="meta shrink-0">Expediente:</span>
                  <select
                    aria-label="Seleccionar expediente activo"
                    className="field"
                    style={{ padding: "0.35rem 0.6rem", fontSize: "0.8rem" }}
                    value={caso.id}
                    onChange={(e) => setActiveId(e.target.value)}
                  >
                    {allCases.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.id} · {c.titulo}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ) : null}

            {showNewForm && user ? (
              <form className="form" onSubmit={handleCreateCase} style={{ gap: "0.75rem" }}>
                <span className="meta">Nuevo expediente privado</span>
                <div className="form-row">
                  <label>
                    <span className="meta">Carátula / Título</span>
                    <input className="field" name="titulo" required maxLength={140} placeholder="Ej. Cobro ejecutivo" style={{ marginTop: 4 }} />
                  </label>
                  <label>
                    <span className="meta">Materia</span>
                    <select className="field" name="materia" defaultValue="Civil" style={{ marginTop: 4 }}>
                      <option value="Civil">Civil</option>
                      <option value="Laboral">Laboral</option>
                      <option value="Comercial">Comercial</option>
                      <option value="Penal">Penal</option>
                      <option value="Admin.">Admin.</option>
                    </select>
                  </label>
                </div>
                <div className="form-row">
                  <label>
                    <span className="meta">Sede / Juzgado</span>
                    <input className="field" name="sede" required maxLength={140} defaultValue="1ª Instancia Civil · Asunción" style={{ marginTop: 4 }} />
                  </label>
                  <label>
                    <span className="meta">Riesgo</span>
                    <select className="field" name="riesgo" defaultValue="Medio" style={{ marginTop: 4 }}>
                      <option value="Alto">Alto</option>
                      <option value="Medio">Medio</option>
                      <option value="Bajo">Bajo</option>
                    </select>
                  </label>
                </div>
                <div className="form-row">
                  <label>
                    <span className="meta">Plazo procesal</span>
                    <input className="field" name="plazo" required maxLength={60} defaultValue="6 días hábiles" style={{ marginTop: 4 }} />
                  </label>
                  <label>
                    <span className="meta">Vencimiento</span>
                    <input className="field" name="vence" required maxLength={40} defaultValue="18 dic 2026" style={{ marginTop: 4 }} />
                  </label>
                </div>
                <label>
                  <span className="meta">Nota de estrategia / síntesis</span>
                  <textarea className="area" name="ia" maxLength={1000} placeholder="Observaciones del expediente..." style={{ marginTop: 4, minHeight: "4.5rem" }} />
                </label>
                <button type="submit" className="btn btn-gold" disabled={savingCase}>
                  {savingCase ? "Guardando..." : "Guardar en mi cuenta"}
                </button>
              </form>
            ) : (
              <>
                {tab === "ia" ? (
                  <LegalChatPanel
                    activeCase={caso}
                    onQueryCompleted={() => setIaSessionCount((n) => n + 1)}
                  />
                ) : null}
                {tab === "docs" ? <GoogleDocsPanel activeCase={caso} /> : null}
                {tab === "calendar" ? <GoogleCalendarPanel activeCase={caso} /> : null}
                {tab === "tasks" ? <GoogleTasksPanel activeCase={caso} /> : null}
                {tab === "forms" ? <GoogleFormsPanel activeCase={caso} /> : null}
                {tab === "alertas" ? (
                  <Alertas
                    casos={allCases}
                    activeCase={caso}
                    onSelectCase={(id) => {
                      setActiveId(id);
                      setTab("casos");
                    }}
                  />
                ) : null}
                {tab === "finanzas" ? <Finanzas /> : null}
                {tab === "casos" ? (
                  <Detalle
                    caso={caso}
                    isCustom={isCustomCase}
                    onAdvance={() => void handleAdvanceCase(caso)}
                    onDelete={() => void handleDeleteCase(caso.id)}
                  />
                ) : null}
              </>
            )}
          </div>

          <aside className="pane only-desk">
            <div className="ia-head">IA jurídica · Fuentes oficiales</div>
            <p className="ia-body">{caso.ia}</p>
            <ul className="source-list">
              <li>BACN</li>
              <li>Corte Suprema</li>
              <li>Poder Judicial</li>
              <li>Congreso</li>
              <li>Gaceta Oficial</li>
            </ul>
            <div style={{ display: "grid", gap: "0.5rem", marginTop: "1rem" }}>
              {tab !== "ia" ? (
                <button
                  type="button"
                  className="btn btn-gold"
                  style={{
                    width: "100%",
                    minHeight: "2.3rem",
                    padding: "0.45rem 0.9rem",
                    fontSize: "0.8rem",
                  }}
                  onClick={() => {
                    setShowNewForm(false);
                    setTab("ia");
                  }}
                >
                  Consultar fuentes oficiales
                </button>
              ) : null}
              {tab !== "alertas" ? (
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{
                    width: "100%",
                    minHeight: "2.2rem",
                    padding: "0.4rem 0.85rem",
                    fontSize: "0.78rem",
                  }}
                  onClick={() => {
                    setShowNewForm(false);
                    setTab("alertas");
                  }}
                >
                  <Calculator size={14} />
                  Calculadora Art. 148 CPC
                </button>
              ) : null}
            </div>
            <p className="fine">
              Vigencia normativa no afirmada sin verificación oficial. Revisión obligatoria por
              abogado matriculado.
            </p>
          </aside>
        </div>

        <div className="kpi-row">
          <Kpi
            label="Expedientes en mesa"
            value={String(allCases.length)}
            bars={[40, 52, 48, 70, 66, 90, Math.min(100, allCases.length * 15)]}
          />
          <Kpi
            label="Consultas IA (sesión)"
            value={String(iaSessionCount)}
            bars={[24, 34, 42, 56, 68, 78, Math.min(100, 30 + iaSessionCount * 14)]}
          />
          <Kpi
            label="Riesgo alto activo"
            value={String(highRiskCount)}
            bars={[80, 62, 70, 54, 48, 40, Math.min(100, highRiskCount * 30)]}
          />
          <Kpi
            label="Avance promedio"
            value={`${avgProgress}%`}
            bars={[22, 28, 40, 48, 61, 74, avgProgress]}
          />
        </div>
      </div>
    </section>
  );
}

function Kpi({ label, value, bars }: { label: string; value: string; bars: number[] }) {
  return (
    <div className="kpi">
      <span>{label}</span>
      <strong>{value}</strong>
      <span className="micro" aria-hidden="true">
        {bars.map((v, i) => (
          <i key={i} style={{ height: `${v}%` }} />
        ))}
      </span>
    </div>
  );
}

function Detalle({
  caso,
  isCustom,
  onAdvance,
  onDelete,
}: {
  caso: Caso;
  isCustom: boolean;
  onAdvance: () => void;
  onDelete: () => void;
}) {
  return (
    <div>
      <span className="meta">{caso.sede}</span>
      <h3 className="pane-title">{caso.titulo}</h3>
      <div className="meta-grid">
        <div>
          <span className="meta">Estado</span>
          <b>{caso.estado}</b>
        </div>
        <div>
          <span className="meta">Plazo</span>
          <b>{caso.plazo}</b>
        </div>
        <div>
          <span className="meta">Vence</span>
          <b>{caso.vence}</b>
        </div>
        <div>
          <span className="meta">Riesgo</span>
          <b className={`risk-${caso.riesgo.toLowerCase()}`}>{caso.riesgo}</b>
        </div>
      </div>
      <div className="bar" aria-hidden="true">
        <span style={{ width: `${caso.avance}%` }} />
      </div>
      <div className="timeline">
        {caso.hitos.map((h) => (
          <div key={`${h.t}-${h.d}`}>
            <span className="meta">{h.t}</span>
            <span>{h.d}</span>
          </div>
        ))}
      </div>
      {isCustom ? (
        <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem", flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-gold"
            style={{ minHeight: "2.25rem", padding: "0.4rem 0.9rem", fontSize: "0.8rem" }}
            onClick={onAdvance}
          >
            Avanzar etapa ({caso.avance}%)
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ minHeight: "2.25rem", padding: "0.4rem 0.9rem", fontSize: "0.8rem" }}
            onClick={onDelete}
          >
            <Trash2 size={14} />
            Eliminar
          </button>
        </div>
      ) : null}
    </div>
  );
}

function Alertas({
  casos,
  activeCase,
  onSelectCase,
}: {
  casos: Caso[];
  activeCase: Caso;
  onSelectCase: (id: string) => void;
}) {
  const [fechaInicio, setFechaInicio] = useState<string>(() => getAsuncionDateIso());
  const [diasHabiles, setDiasHabiles] = useState<number>(6);

  const calculo = useMemo(
    () => calcularPlazoProcesal(diasHabiles, fechaInicio),
    [diasHabiles, fechaInicio],
  );

  const formattedVencimiento = useMemo(() => {
    const dt = new Date(`${calculo.fechaVencimientoEstimada}T12:00:00Z`);
    if (Number.isNaN(dt.getTime())) return calculo.fechaVencimientoEstimada;
    return dt.toLocaleDateString("es-PY", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  }, [calculo.fechaVencimientoEstimada]);

  function loadDaysFromActiveCase() {
    const matchDays = activeCase.plazo.match(/(\d{1,2})\s*d[ií]as?/i);
    if (matchDays?.[1]) {
      setDiasHabiles(Number.parseInt(matchDays[1], 10));
      return;
    }
    const matchHours = activeCase.plazo.match(/(\d{1,3})\s*h/i);
    if (matchHours?.[1]) {
      setDiasHabiles(Math.max(1, Math.ceil(Number.parseInt(matchHours[1], 10) / 24)));
      return;
    }
    setDiasHabiles(5);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border border-[var(--line-strong)] bg-[var(--bg)] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-2.5">
          <div className="ia-head">
            <Calculator size={14} />
            Calculadora de plazos · Art. 148 CPC
          </div>
          <button
            type="button"
            className="text-xs font-semibold text-[var(--gold)] hover:underline"
            onClick={loadDaysFromActiveCase}
          >
            Usar plazo de {activeCase.id} ({activeCase.plazo})
          </button>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="meta">Fecha de notificación / cédula</span>
            <input
              type="date"
              className="field mt-1"
              style={{ padding: "0.5rem 0.75rem", fontSize: "0.86rem" }}
              value={fechaInicio}
              onChange={(e) => setFechaInicio(e.target.value)}
            />
          </label>
          <label className="block">
            <span className="meta">Días hábiles a computar (1–90)</span>
            <input
              type="number"
              min={1}
              max={90}
              className="field mt-1"
              style={{ padding: "0.5rem 0.75rem", fontSize: "0.86rem" }}
              value={diasHabiles}
              onChange={(e) => {
                const n = Number.parseInt(e.target.value, 10);
                setDiasHabiles(Number.isFinite(n) ? Math.max(1, Math.min(90, n)) : 1);
              }}
            />
          </label>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {[3, 5, 6, 9, 10, 18].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDiasHabiles(d)}
              className="rounded-full border px-2.5 py-0.5 text-xs font-semibold transition"
              style={{
                borderColor: diasHabiles === d ? "var(--gold)" : "var(--line-strong)",
                background:
                  diasHabiles === d
                    ? "color-mix(in srgb, var(--gold) 16%, transparent)"
                    : "var(--surface)",
                color: diasHabiles === d ? "var(--gold-soft)" : "var(--soft)",
              }}
            >
              {d} días hábiles
            </button>
          ))}
        </div>

        <div className="mt-3 rounded-lg border border-[var(--gold)]/40 bg-[var(--surface)] p-3">
          <span className="meta">Vencimiento orientativo calculado</span>
          <strong className="mt-1 block text-base capitalize text-[var(--gold-soft)]">
            {formattedVencimiento} ({calculo.fechaVencimientoEstimada})
          </strong>
          <p className="mt-1 text-xs text-[var(--soft)]">
            Feriados CSJ excluidos en el rango:{" "}
            {calculo.feriadosExcluidos.length > 0
              ? calculo.feriadosExcluidos.join(", ")
              : "ninguno en el tramo"}
          </p>
          <p className="mt-1 text-[11px] text-[var(--muted)]">{calculo.nota}</p>
        </div>
      </div>

      <div>
        <span className="meta">Bandeja de plazos · mesa activa</span>
        {casos.map((c) => (
          <div className="alert-row" key={c.id}>
            <div>
              <button
                type="button"
                className="text-left font-bold text-[var(--fg)] hover:text-[var(--gold)]"
                onClick={() => onSelectCase(c.id)}
              >
                {c.titulo}
              </button>
              <span className="meta">
                {c.id} · {c.plazo} · {c.vence}
              </span>
            </div>
            <span className={`tag tag-${c.riesgo.toLowerCase()}`}>{c.riesgo}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Finanzas() {
  return (
    <div>
      <span className="meta">Producción del estudio · cifras ilustrativas</span>
      <div className="fin-head">
        <div>
          <h3 className="pane-title">₲ 186 M</h3>
          <p className="fine">Honorarios en cartera. No es un estado contable.</p>
        </div>
        <div className="fin-pills">
          <span>Cobranza 64%</span>
          <span>Horas IA 312</span>
        </div>
      </div>
      <div className="chart-box">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={SERIES} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="goldFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--gold)" stopOpacity={0.38} />
                <stop offset="100%" stopColor="var(--gold)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <Tooltip
              cursor={{ stroke: "var(--line-strong)" }}
              contentStyle={{
                background: "var(--surface)",
                border: "1px solid var(--line)",
                borderRadius: 12,
                color: "var(--fg)",
                fontSize: 12,
              }}
              formatter={(value) => [`${value}`, "Índice"]}
              labelFormatter={(label) => `Semana ${String(label).replace("S", "")}`}
            />
            <Area
              type="monotone"
              dataKey="v"
              stroke="var(--gold)"
              strokeWidth={2.2}
              fill="url(#goldFill)"
              dot={false}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

