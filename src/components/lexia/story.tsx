import { useEffect, useState, type FormEvent } from "react";
import { LogIn, Mail, MapPin, MessageCircle, Phone, Shield } from "lucide-react";
import { QUOTES } from "@/lib/lexia-data";
import { useFirebaseAuth } from "@/lib/firebase-context";
import {
  createDemoRequest,
  listUserDemoRequests,
  type SavedDemoRequest,
} from "@/lib/lexia-firestore";
import { navigateToWorkspaceTab } from "@/lib/workspace-events";

export function About() {
  return (
    <section id="about" className="section">
      <div className="wrap">
        <p className="eyebrow reveal">Acerca de</p>
        <h2 className="display reveal reveal-d1">LexIA Paraguay</h2>
        <p className="lede reveal reveal-d2">
          Tecnología forense e inteligencia jurídica para operadores del derecho en la República del
          Paraguay.
        </p>
        <div className="split">
          <article className="panel reveal">
            <p>
              LexIA Paraguay reúne lo que un operador del derecho usa cada día: un asistente que
              responde citando fuentes oficiales, una calculadora de plazos basada en el artículo 148
              del Código Procesal Civil y en el calendario de feriados de la Corte Suprema de Justicia,
              un visor de expedientes, un redactor con plantillas, una biblioteca de legislación vigente
              y un diccionario jurídico.
            </p>
            <p>
              Está pensada para abogados matriculados, escribanos, procuradores, docentes, estudiantes y
              quien necesita una orientación inicial. Cada expediente y cada consulta es privado por
              defecto: solo lo ve la cuenta que lo creó.
            </p>
            <p>
              La plataforma es desarrollada y mantenida por el <strong>Abg. Cristhian Paranderi</strong>,
              abogado matriculado ante la Excma. Corte Suprema de Justicia, con domicilio profesional en
              Asunción. Cada función nace de un problema real del trabajo forense paraguayo.
            </p>
            <div className="pills">
              <button type="button" className="pill" onClick={() => navigateToWorkspaceTab("ia")}>
                Chat IA
              </button>
              <button type="button" className="pill" onClick={() => navigateToWorkspaceTab("alertas")}>
                Calculadora de plazos
              </button>
              <button type="button" className="pill" onClick={() => navigateToWorkspaceTab("casos")}>
                Visor de expedientes
              </button>
              <button type="button" className="pill" onClick={() => navigateToWorkspaceTab("docs")}>
                Redactor judicial
              </button>
            </div>
            <a href="#contacto" className="btn btn-ink">
              Contacto
            </a>
          </article>
          <aside className="panel reveal reveal-d2">
            <div className="shield-label">
              <Shield size={16} />
              Criterio profesional
            </div>
            <p style={{ marginTop: "0.9rem" }}>
              LexIA Paraguay no reemplaza el criterio del abogado. Es una herramienta de apoyo para
              consultar, organizar y redactar con más rapidez y precisión.
            </p>
            <ul className="list">
              <li>Fuentes oficiales: BACN, CSJ y Poder Judicial.</li>
              <li>Expedientes privados por defecto.</li>
              <li>Revisión humana obligatoria de cada resultado.</li>
            </ul>
          </aside>
        </div>
      </div>
    </section>
  );
}

export function Testimonials() {
  return (
    <section className="section" style={{ paddingTop: 0 }}>
      <div className="wrap">
        <p className="eyebrow reveal">Estudios</p>
        <h2 className="display reveal reveal-d1">Voces de quien ya opera distinto</h2>
        <div className="quotes">
          {QUOTES.map((q, i) => (
            <figure key={q.name} className={`quote reveal reveal-d${i + 1}`}>
              <figcaption className="who">
                <span className="avatar" aria-hidden="true">
                  {q.initials}
                </span>
                <span>
                  <strong>{q.name}</strong>
                  <span className="sub">{q.role}</span>
                </span>
                <span className="rec">Recomendación</span>
              </figcaption>
              <q>{q.text}</q>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Contact() {
  const { user, authReady, authBusy, signInWithGoogle } = useFirebaseAuth();
  const [whatsappUrl, setWhatsappUrl] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [savedRequests, setSavedRequests] = useState<SavedDemoRequest[]>([]);

  useEffect(() => {
    if (!authReady || !user) {
      setSavedRequests([]);
      return;
    }
    let active = true;
    void listUserDemoRequests(user.uid)
      .then((items) => {
        if (active) setSavedRequests(items);
      })
      .catch((err) => {
        console.error("Failed to fetch demo requests:", err);
      });
    return () => {
      active = false;
    };
  }, [authReady, user]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const nombre = String(data.get("nombre") ?? "").trim();
    const estudio = String(data.get("estudio") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const mensaje = String(data.get("mensaje") ?? "").trim();

    setSubmitting(true);
    setSavedNotice(null);
    if (user) {
      try {
        const created = await createDemoRequest(user, { nombre, estudio, email, mensaje });
        setSavedRequests((prev) => [created, ...prev.slice(0, 9)]);
        setSavedNotice("Solicitud guardada en su cuenta privada.");
      } catch {
        setSavedNotice("No se pudo guardar en su cuenta, pero puede enviarla por WhatsApp.");
      }
    }

    const text = `Hola, soy ${nombre} (${estudio}). Quiero una demo privada de LexIA Paraguay.\nEmail: ${email}\n${mensaje}`;
    const url = `https://wa.me/595983649896?text=${encodeURIComponent(text)}`;
    setWhatsappUrl(url);
    setSubmitting(false);
  }

  return (
    <section id="contacto" className="section">
      <div className="wrap contact-grid">
        <div className="reveal">
          <p className="eyebrow">Contacto</p>
          <h2 className="display">Hablemos del estudio</h2>
          <p className="lede">Consultas sobre LexIA Paraguay, demos privadas y el marco de uso.</p>
          <div className="contact-line">
            <Phone size={18} />
            <div>
              <span>Responsable</span>
              Abg. Cristhian Paranderi
            </div>
          </div>
          <div className="contact-line">
            <MessageCircle size={18} />
            <div>
              <span>WhatsApp</span>
              <a href="https://wa.me/595983649896" target="_blank" rel="noreferrer">
                +595 983 649 896
              </a>
            </div>
          </div>
          <div className="contact-line">
            <Mail size={18} />
            <div>
              <span>Email</span>
              <a href="mailto:abgparanderi1@gmail.com">abgparanderi1@gmail.com</a>
            </div>
          </div>
          <div className="contact-line">
            <MapPin size={18} />
            <div>
              <span>Estudio</span>
              Félix Trujillo, Barrio Zeballos Cué, Asunción
            </div>
          </div>
          <p className="fine">Lunes a viernes, 07:00 a 20:00. Respuesta a la brevedad.</p>
        </div>

        <form className="panel form reveal reveal-d2" onSubmit={onSubmit}>
          <div className="form-row">
            <label>
              <span className="meta">Nombre</span>
              <input
                className="field"
                name="nombre"
                required
                maxLength={120}
                autoComplete="name"
                defaultValue={user?.displayName ?? ""}
                style={{ marginTop: 6 }}
              />
            </label>
            <label>
              <span className="meta">Estudio o cargo</span>
              <input className="field" name="estudio" required maxLength={140} style={{ marginTop: 6 }} />
            </label>
          </div>
          <label>
            <span className="meta">Email</span>
            <input
              className="field"
              type="email"
              name="email"
              required
              maxLength={180}
              autoComplete="email"
              defaultValue={user?.email ?? ""}
              style={{ marginTop: 6 }}
            />
          </label>
          <label>
            <span className="meta">Qué necesita el estudio</span>
            <textarea className="area" name="mensaje" required maxLength={1500} style={{ marginTop: 6 }} />
          </label>
          <button type="submit" className="btn btn-gold" disabled={submitting}>
            {submitting ? "Preparando..." : "Solicitar demo privada"}
          </button>
          <a
            className="btn btn-wa"
            href={whatsappUrl ?? "https://wa.me/595983649896"}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle size={18} />
            {whatsappUrl ? "Enviar solicitud preparada por WhatsApp" : "Escribir por WhatsApp"}
          </a>
          {!user && authReady ? (
            <button
              type="button"
              className="btn btn-ghost"
              disabled={authBusy}
              onClick={() => void signInWithGoogle()}
            >
              <LogIn size={16} />
              Iniciar sesión con Google para guardar en su cuenta
            </button>
          ) : null}
          {savedNotice ? (
            <p className="fine" role="status">
              {savedNotice}
            </p>
          ) : null}
          {whatsappUrl ? (
            <p className="fine" role="status">
              Su mensaje quedó preparado en el botón verde de WhatsApp para enviarlo con un toque.
            </p>
          ) : (
            <p className="fine">
              {user
                ? "La solicitud se guarda en su cuenta privada y prepara el envío por WhatsApp."
                : "La solicitud prepara el mensaje directo por WhatsApp al responsable de la plataforma."}
            </p>
          )}
          {savedRequests.length > 0 ? (
            <div style={{ marginTop: "0.75rem", paddingTop: "0.75rem", borderTop: "1px solid var(--line)" }}>
              <span className="meta">Sus solicitudes guardadas ({savedRequests.length})</span>
              <ul className="list" style={{ marginTop: "0.5rem" }}>
                {savedRequests.slice(0, 3).map((req) => (
                  <li key={req.id}>
                    <strong>{req.estudio}</strong> — {req.status}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </form>
      </div>
    </section>
  );
}
