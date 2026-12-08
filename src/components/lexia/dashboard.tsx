import { useEffect, useMemo, useState, type FormEvent } from "react";
import { LogIn, Plus, Trash2 } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip } from "recharts";
import { CASOS, type Caso } from "@/lib/lexia-data";
import { useFirebaseAuth } from "@/lib/firebase-context";
import {
  createUserCase,
  deleteUserCase,
  subscribeUserCases,
  updateUserCaseProgress,
} from "@/lib/lexia-firestore";
import { LegalChatPanel } from "@/components/lexia/legal-chat";

const TABS = [
  { id: "casos", label: "Expedientes" },
  { id: "ia", label: "IA jurídica" },
  { id: "alertas", label: "Alertas" },
  { id: "finanzas", label: "Indicadores" },
] as const;

type Tab = (typeof TABS)[number]["id"];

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

export function Dashboard() {
  const { user, authReady, authBusy, signInWithGoogle } = useFirebaseAuth();
  const [tab, setTab] = useState<Tab>("casos");
  const [userCases, setUserCases] = useState<Caso[]>([]);
  const [activeId, setActiveId] = useState(CASOS[0].id);
  const [clock, setClock] = useState("Asunción");
  const [showNewForm, setShowNewForm] = useState(false);
  const [savingCase, setSavingCase] = useState(false);
  const [caseError, setCaseError] = useState<string | null>(null);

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

  useEffect(() => {
    const tick = () => {
      setClock(
        new Date().toLocaleTimeString("es-PY", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "America/Asuncion",
        }),
      );
    };
    tick();
    const id = window.setInterval(tick, 30_000);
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
          <span className="terminal-clock">{clock}</span>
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
              onClick={() => setTab(t.id)}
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
                    setTab("casos");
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
                {tab === "ia" ? <LegalChatPanel activeCase={caso} /> : null}
                {tab === "alertas" ? <Alertas casos={allCases} /> : null}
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
            {tab !== "ia" ? (
              <button
                type="button"
                className="btn btn-gold"
                style={{
                  width: "100%",
                  marginTop: "1rem",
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
            <p className="fine">
              Vigencia normativa no afirmada sin verificación oficial. Revisión obligatoria por
              abogado matriculado.
            </p>
          </aside>
        </div>

        <div className="kpi-row">
          <Kpi label="Expedientes activos" value="1.248" bars={[40, 52, 48, 70, 66, 90, 84]} />
          <Kpi label="Documentos IA" value="8.521" bars={[30, 44, 41, 60, 72, 68, 88]} />
          <Kpi label="Alertas legales" value="84" bars={[80, 62, 70, 54, 48, 40, 36]} />
          <Kpi label="Productividad" value="+98%" bars={[22, 28, 40, 48, 61, 74, 98]} />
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

function Alertas({ casos }: { casos: Caso[] }) {
  return (
    <div>
      <span className="meta">Bandeja de plazos · mesa activa</span>
      {casos.map((c) => (
        <div className="alert-row" key={c.id}>
          <div>
            <strong>{c.titulo}</strong>
            <span className="meta">
              {c.id} · {c.plazo} · {c.vence}
            </span>
          </div>
          <span className={`tag tag-${c.riesgo.toLowerCase()}`}>{c.riesgo}</span>
        </div>
      ))}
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
