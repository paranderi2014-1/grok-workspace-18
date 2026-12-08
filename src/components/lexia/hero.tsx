import { useRef, type MouseEvent } from "react";
import { ArrowUpRight } from "lucide-react";
import { navigateToWorkspaceTab } from "@/lib/workspace-events";

export function Hero() {
  const ref = useRef<HTMLElement>(null);

  function onMove(e: MouseEvent<HTMLElement>) {
    const el = ref.current;
    if (!el || window.matchMedia("(pointer: coarse)").matches) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--px", x.toFixed(4));
    el.style.setProperty("--py", y.toFixed(4));
    el.style.setProperty("--sx", `${((x + 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty("--sy", `${((y + 0.5) * 100).toFixed(1)}%`);
  }

  function onLeave() {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--px", "0");
    el.style.setProperty("--py", "0");
    el.style.setProperty("--sx", "50%");
    el.style.setProperty("--sy", "36%");
  }

  return (
    <section id="top" className="hero" ref={ref} onMouseMove={onMove} onMouseLeave={onLeave}>
      <video className="hero-video" autoPlay muted loop playsInline preload="metadata" aria-hidden="true">
        <source src="/hero.mp4" type="video/mp4" />
      </video>
      <div className="hero-shade" />
      <div className="hero-spot" />
      <div className="hero-grid" aria-hidden="true" />

      <div className="hero-copy">
        <div className="kicker">
          <i />
          Tecnología jurídica premium · Paraguay
        </div>
        <h1>
          <span className="hero-line">El ecosistema</span>
          <span className="film-gradient">LegalTech</span>
          <span className="hero-place">del Paraguay</span>
        </h1>
        <p className="hero-lead">
          Automatización, inteligencia artificial, gestión documental, expedientes, contratos y
          productividad jurídica en una sola plataforma. Criterio humano al final de cada resultado.
        </p>
        <div className="hero-actions">
          <button
            type="button"
            className="btn btn-gold"
            onClick={() => navigateToWorkspaceTab("ia")}
          >
            Consultar IA jurídica
            <ArrowUpRight size={18} />
          </button>
          <a href="#apps" className="btn btn-ghost">
            Ver aplicaciones
          </a>
        </div>
      </div>

      <div className="spatial">
        <button
          type="button"
          className="visor visor-a text-left transition hover:border-[var(--gold)]/60"
          onClick={() => navigateToWorkspaceTab("casos", "DEMO-1842")}
        >
          <span>Expediente activo</span>
          <strong>DEMO-1842</strong>
          <p>Cobro de guaraníes · contestación en 6 días hábiles. Art. 148 CPC.</p>
        </button>
        <button
          type="button"
          className="visor visor-b text-left transition hover:border-[var(--gold)]/60"
          onClick={() => navigateToWorkspaceTab("ia")}
        >
          <span>IA jurídica</span>
          <strong>Fuentes oficiales</strong>
          <p>BACN, Corte Suprema y Poder Judicial. Simulación de apoyo, no un dictamen.</p>
        </button>
        <button
          type="button"
          className="visor visor-c text-left transition hover:border-[var(--gold)]/60"
          onClick={() => navigateToWorkspaceTab("docs")}
        >
          <span>Reserva</span>
          <strong>Privado por defecto</strong>
          <p>El expediente lo ve quien lo creó. Se comparte solo con autorización expresa.</p>
        </button>
      </div>
    </section>
  );
}
