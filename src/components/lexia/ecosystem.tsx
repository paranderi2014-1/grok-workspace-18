import { type MouseEvent } from "react";
import { ArrowUpRight } from "lucide-react";
import { APPS } from "@/lib/lexia-data";
import { navigateToWorkspaceTab, type DashboardTab } from "@/lib/workspace-events";

const TONE_TO_TAB: Record<string, DashboardTab> = {
  gold: "ia",
  navy: "casos",
  black: "docs",
  platinum: "forms",
  violet: "ia",
  copper: "finanzas",
};

function onMove(e: MouseEvent<HTMLElement>) {
  if (window.matchMedia("(pointer: coarse)").matches) return;
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width - 0.5;
  const y = (e.clientY - r.top) / r.height - 0.5;
  el.style.setProperty("--ry", `${(x * -14).toFixed(2)}deg`);
  el.style.setProperty("--rx", `${(y * 10).toFixed(2)}deg`);
}

function onLeave(e: MouseEvent<HTMLElement>) {
  e.currentTarget.style.setProperty("--ry", "0deg");
  e.currentTarget.style.setProperty("--rx", "0deg");
}

function Face({ tone }: { tone: string }) {
  if (tone === "gold") {
    return (
      <div className="face" aria-hidden="true">
        <div className="searchline">prescripción adquisitiva</div>
        <div className="cite">
          <b>Art. 1989</b>
          <span>Código Civil</span>
        </div>
        <div className="cite">
          <b>CSJ</b>
          <span>Calendario de feriados</span>
        </div>
      </div>
    );
  }
  if (tone === "navy") {
    return (
      <div className="face" aria-hidden="true">
        <div className="pipe">
          <span className="on">Ingreso</span>
          <span className="on">Traslado</span>
          <span>Audiencia</span>
          <span>Fallo</span>
        </div>
        <div className="cite">
          <b>DEMO-1842</b>
          <span>6 días hábiles</span>
        </div>
        <div className="cite">
          <b>DEMO-9031</b>
          <span>Audiencia 48 h</span>
        </div>
      </div>
    );
  }
  if (tone === "black") {
    return (
      <div className="face face-doc" aria-hidden="true">
        <div className="doc-kicker">Minuta · v3</div>
        <strong>Distribución exclusiva</strong>
        <p>Cláusula 7. Penal sin tope. Fuero propuesto: Asunción.</p>
        <em>Riesgo marcado · revisión humana</em>
      </div>
    );
  }
  if (tone === "platinum") {
    return (
      <div className="face" aria-hidden="true">
        <div className="crm">
          <i>AV</i>
          <div>
            <b>Estudio del cliente</b>
            <span>Encargo societario</span>
          </div>
        </div>
        <div className="crm">
          <i>RM</i>
          <div>
            <b>Seguimiento</b>
            <span>Propuesta enviada</span>
          </div>
        </div>
      </div>
    );
  }
  if (tone === "violet") {
    return (
      <div className="face face-chat" aria-hidden="true">
        <p className="bubble me">Redactá la contestación, con el plazo.</p>
        <p className="bubble ai">Borrador orientativo. Art. 148 CPC. Verificar antes de presentar.</p>
      </div>
    );
  }
  return (
    <div className="face" aria-hidden="true">
      <div className="meter">
        <span>Carga</span>
        <i>
          <b style={{ width: "72%" }} />
        </i>
      </div>
      <div className="meter">
        <span>Plazos</span>
        <i>
          <b style={{ width: "84%" }} />
        </i>
      </div>
      <div className="meter">
        <span>Producción</span>
        <i>
          <b style={{ width: "61%" }} />
        </i>
      </div>
    </div>
  );
}

export function Ecosystem() {
  return (
    <section id="apps" className="section">
      <div className="wrap">
        <p className="eyebrow reveal">Ecosistema</p>
        <h2 className="display reveal reveal-d1">Seis productos. Un estudio.</h2>
        <p className="lede reveal reveal-d2">
          Cada aplicación se presenta como un SaaS propio: investigación, expedientes, contratos,
          clientes, redacción y dirección. Misma reserva. Mismo criterio.
        </p>
        <div className="cards">
          {APPS.map((app, i) => {
            const targetTab = TONE_TO_TAB[app.tone] ?? "casos";
            return (
              <article
                key={app.name}
                className={`tilt reveal reveal-d${(i % 3) + 1}`}
                onMouseMove={onMove}
                onMouseLeave={onLeave}
              >
                <div className={`product tone-${app.tone}`}>
                  <header>
                    <div className="role">{app.role}</div>
                    <h3>{app.name}</h3>
                  </header>
                  <Face tone={app.tone} />
                  <p className="blurb">{app.blurb}</p>
                  <button
                    type="button"
                    onClick={() => navigateToWorkspaceTab(targetTab)}
                    className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-full border border-current/25 px-3 py-1 text-xs font-bold opacity-90 transition hover:opacity-100"
                  >
                    Abrir en mesa
                    <ArrowUpRight size={13} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
