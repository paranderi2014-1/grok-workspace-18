import { useEffect, useMemo, useState } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip } from "recharts";
import { CASOS, type Caso } from "@/lib/lexia-data";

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
  const [tab, setTab] = useState<Tab>("casos");
  const [activeId, setActiveId] = useState(CASOS[0].id);
  const [clock, setClock] = useState("Asunción");
  const caso = useMemo(() => CASOS.find((c) => c.id === activeId) ?? CASOS[0], [activeId]);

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

  return (
    <section id="plataforma" className="deck wrap">
      <div className="terminal">
        <div className="terminal-top">
          <div className="dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <span className="meta">LexIA · mesa de trabajo · simulación</span>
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
            <span className="meta">Activos · {CASOS.length} en vista</span>
            <div className="case-list">
              {CASOS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="case-btn"
                  aria-pressed={c.id === caso.id}
                  onClick={() => {
                    setActiveId(c.id);
                    setTab("casos");
                  }}
                >
                  <small>
                    <i className={`pip pip-${c.riesgo.toLowerCase()}`} />
                    {c.id} · {c.materia}
                  </small>
                  <strong>{c.titulo}</strong>
                </button>
              ))}
            </div>
          </aside>

          <div className={tab === "ia" ? "pane only-desk" : "pane"}>
            {tab === "alertas" ? <Alertas /> : null}
            {tab === "finanzas" ? <Finanzas /> : null}
            {tab !== "alertas" && tab !== "finanzas" ? <Detalle caso={caso} /> : null}
          </div>

          <aside className={tab === "ia" ? "pane" : "pane only-desk"}>
            <div className="ia-head">IA jurídica trabajando</div>
            <p className="ia-body">{caso.ia}</p>
            <ul className="source-list">
              <li>BACN</li>
              <li>Corte Suprema</li>
              <li>Poder Judicial</li>
            </ul>
            <p className="fine">Orientativo. Revisión obligatoria por un abogado matriculado.</p>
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

function Detalle({ caso }: { caso: Caso }) {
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
          <div key={h.t}>
            <span className="meta">{h.t}</span>
            <span>{h.d}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Alertas() {
  return (
    <div>
      <span className="meta">Bandeja de plazos · demostración</span>
      {CASOS.map((c) => (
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
