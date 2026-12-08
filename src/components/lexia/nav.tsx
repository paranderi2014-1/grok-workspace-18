import { useEffect, useState } from "react";
import { LogIn, LogOut, Menu, Moon, Scale, Sun, X } from "lucide-react";
import { useFirebaseAuth } from "@/lib/firebase-context";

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
  const { user, authReady, authBusy, signInWithGoogle, signOutUser } = useFirebaseAuth();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const shortName = user?.displayName?.split(" ")[0] || user?.email?.split("@")[0] || "Cuenta";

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
          {authReady &&
            (user ? (
              <button
                type="button"
                className="btn btn-ghost only-desk"
                disabled={authBusy}
                onClick={() => void signOutUser()}
                title={user.email ?? undefined}
              >
                <LogOut size={15} />
                {shortName}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-ghost only-desk"
                disabled={authBusy}
                onClick={() => void signInWithGoogle()}
              >
                <LogIn size={15} />
                Acceder
              </button>
            ))}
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
        {authReady &&
          (user ? (
            <button
              type="button"
              className="btn btn-ghost"
              disabled={authBusy}
              onClick={() => {
                setOpen(false);
                void signOutUser();
              }}
            >
              <LogOut size={15} />
              Cerrar sesión ({shortName})
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-ghost"
              disabled={authBusy}
              onClick={() => {
                setOpen(false);
                void signInWithGoogle();
              }}
            >
              <LogIn size={15} />
              Iniciar sesión con Google
            </button>
          ))}
        <a href="#contacto" className="btn btn-gold" onClick={() => setOpen(false)}>
          Solicitar demo
        </a>
      </div>
    </header>
  );
}
