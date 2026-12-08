import { useEffect, useRef, useState } from "react";

function useCount(target: number) {
  const ref = useRef<HTMLElement>(null);
  const [value, setValue] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setValue(target);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        io.disconnect();
        const start = performance.now();
        const duration = 1600;
        const tick = (now: number) => {
          const p = Math.min(1, (now - start) / duration);
          const ease = 1 - (1 - p) ** 3;
          setValue(Math.round(ease * target));
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [target]);

  return { ref, value };
}

function Stat({
  target,
  prefix = "",
  suffix = "",
  label,
  delay,
}: {
  target: number;
  prefix?: string;
  suffix?: string;
  label: string;
  delay: string;
}) {
  const { ref, value } = useCount(target);
  return (
    <article className={`stat reveal ${delay}`} ref={ref}>
      <strong>
        {prefix}
        {value.toLocaleString("es-PY")}
        {suffix}
      </strong>
      <span>{label}</span>
    </article>
  );
}

const RIBBON = [
  "BACN",
  "Corte Suprema de Justicia",
  "Poder Judicial",
  "Digesto Legislativo",
  "Gaceta Oficial",
  "Art. 148 CPC",
];

export function Stats() {
  const loop = [...RIBBON, ...RIBBON];
  return (
    <section className="section metrics" aria-label="Cifras">
      <div className="ribbon" aria-label="Fuentes oficiales de referencia">
        <div className="ticker-track">
          {loop.map((item, i) => (
            <span key={`${item}-${i}`}>{item}</span>
          ))}
        </div>
      </div>
      <div className="wrap stats">
        <Stat delay="reveal-d1" prefix="+" target={10000} label="Documentos generados" />
        <Stat delay="reveal-d2" target={98} suffix="%" label="Ahorro de tiempo" />
        <article className="stat reveal reveal-d3">
          <strong>24/7</strong>
          <span>Inteligencia artificial</span>
        </article>
        <Stat delay="reveal-d4" target={100} suffix="%" label="Acceso seguro" />
      </div>
    </section>
  );
}
