import { useEffect, useState } from "react";
import { Menu, Moon, Scale, Sun, X } from "lucide-react";

const LINKS = [
  { href: "#plataforma", label: "Plataforma" },
  { href: "#apps", label: "Aplicaciones" },
  { href: "#about", label: "Criterio" },
  { href: "#marco-legal", label: "Marco legal" },
  { href: "#contacto", label: "Contacto" },
];

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
  const next = current === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  try {
    localStorage.setItem("lexia-theme", next);
  } catch {
    /* ignore */
  }
}

export function Nav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={scrolled ? "nav-bar nav-scrolled" : "nav-bar"}>
      <div className="nav-inner">
        <a href="#top" className="brand" onClick={() => setOpen(false)}>
          <span className="brand-mark" aria-hidden="true">
            <Scale size={18} strokeWidth={1.6} />
          </span>
          <span>
            <span className="brand-name">LEXIA PY</span>
            <span className="brand-kicker">Inteligencia jurídica</span>
          </span>
        </a>

        <nav className="nav-links" aria-label="Secciones">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href}>
              {l.label}
            </a>
          ))}
        </nav>

        <div className="nav-actions">
          <button type="button" className="icon-btn" aria-label="Cambiar tema" onClick={toggleTheme}>
            <Sun className="icon-sun" size={18} />
            <Moon className="icon-moon" size={18} />
          </button>
          <a href="#contacto" className="btn btn-gold only-desk">
            Solicitar demo
          </a>
          <button
            type="button"
            className="icon-btn menu-btn"
            aria-label={open ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>
      <div className={open ? "mobile-panel open" : "mobile-panel"}>
        {LINKS.map((l) => (
          <a key={l.href} href={l.href} onClick={() => setOpen(false)}>
            {l.label}
          </a>
        ))}
        <a href="#contacto" className="btn btn-gold" onClick={() => setOpen(false)}>
          Solicitar demo
        </a>
      </div>
    </header>
  );
}
