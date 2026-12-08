export function Cta() {
  return (
    <section className="cta" aria-label="Solicitar demo">
      <video className="cta-video" autoPlay muted loop playsInline preload="metadata" aria-hidden="true">
        <source src="/hero.mp4" type="video/mp4" />
      </video>
      <div className="cta-shade" />
      <div className="cta-inner">
        <h2>Transforme su estudio jurídico con tecnología de clase mundial.</h2>
        <p>Únase a la nueva generación de abogados que trabajan con inteligencia artificial y criterio propio.</p>
        <a href="#contacto" className="btn btn-gold">
          Solicitar demo privada
        </a>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap footer-row">
        <p>© 2026 LexIA Paraguay · Inteligencia jurídica</p>
        <nav className="footer-links" aria-label="Pie">
          <a href="#about">Acerca de</a>
          <a href="#apps">Aplicaciones</a>
          <a href="#marco-legal">Marco legal</a>
          <a href="#contacto">Contacto</a>
        </nav>
      </div>
    </footer>
  );
}
