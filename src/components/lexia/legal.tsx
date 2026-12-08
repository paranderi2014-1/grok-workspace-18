import { ChevronDown } from "lucide-react";

export function Legal() {
  return (
    <section id="marco-legal" className="section">
      <div className="wrap">
        <article className="legal-hero reveal">
          <p className="eyebrow">Marco legal integral</p>
          <h2 className="display">Privacidad, aviso de IA y condiciones</h2>
          <p className="lede">
            Política de Privacidad, Aviso Legal de Inteligencia Artificial y Términos y Condiciones de
            Uso. Última actualización: 3 de diciembre de 2026.
          </p>
          <div className="toc">
            <a href="#legal-i">I. Titular</a>
            <a href="#legal-ii">II. Privacidad</a>
            <a href="#legal-iii">III. Aviso de IA</a>
            <a href="#legal-iv">IV. Condiciones</a>
            <a href="#legal-v">V. Aceptación</a>
          </div>
        </article>

        <article className="legal-card reveal" style={{ marginTop: "0.8rem" }}>
          <p className="meta">Titular y responsable</p>
          <h3 className="display" style={{ fontSize: "1.7rem" }}>
            Abg. Cristhian Paranderi
          </h3>
          <p className="fine">C.I. 4.556.546 · RUC 4556546-5</p>
          <p style={{ marginTop: "0.7rem" }}>
            Félix Trujillo, Barrio Zeballos Cué, Asunción, República del Paraguay
            <br />
            <a href="mailto:abgparanderi1@gmail.com">abgparanderi1@gmail.com</a>
            {" · "}
            <a href="https://wa.me/595983649896">+595 983 649 896</a>
          </p>
        </article>

        <details className="acc reveal" id="legal-i" open>
          <summary>
            I. Identificación del titular y responsable
            <ChevronDown size={18} />
          </summary>
          <div className="acc-body">
            <p>
              La aplicación y plataforma web LexIA Paraguay, accesible en www.lexiapy.com y en
              https://asistente-juridico-paraguayo-lexiapy.base44.app/, es titularidad y responsabilidad
              del Abg. Cristhian Paranderi (C.I. 4.556.546, RUC 4556546-5), con domicilio en Félix
              Trujillo, Barrio Zeballos Cué, Asunción, teléfono +595 983 649 896 y correo
              abgparanderi1@gmail.com.
            </p>
            <p>
              El registro, acceso o utilización atribuye la condición de Usuario e implica la lectura y
              aceptación de este marco. Si no está de acuerdo, debe abstenerse de usar la Plataforma.
            </p>
          </div>
        </details>

        <details className="acc reveal" id="legal-ii">
          <summary>
            II. Política de privacidad y protección de datos
            <ChevronDown size={18} />
          </summary>
          <div className="acc-body">
            <h4>Objeto</h4>
            <p>
              Esta política regula la recopilación, el almacenamiento, el uso y la protección de los
              datos ingresados por profesionales del derecho, escribanos, estudiantes y operadores
              jurídicos al usar la asistencia de LexIA Paraguay.
            </p>
            <h4>Datos que podemos tratar</h4>
            <ul>
              <li>
                <strong>Cuenta:</strong> nombre, correo, teléfono, matrícula si se pide, credenciales
                cifradas y datos de facturación (razón social, RUC o cédula).
              </li>
              <li>
                <strong>Técnicos:</strong> IP, dispositivo, sistema, navegador, logs, fecha de acceso e
                identificadores de sesión.
              </li>
              <li>
                <strong>Consultas y archivos:</strong> textos, borradores, contratos y documentos que el
                Usuario carga para procesarlos con las herramientas de IA.
              </li>
            </ul>
            <h4>Secreto profesional</h4>
            <ul>
              <li>El Usuario conserva la titularidad de lo que ingresa y de los resultados derivados.</li>
              <li>
                Esos textos no se usan para entrenar modelos públicos ni se comercializan a terceros.
              </li>
              <li>
                El Usuario debe anonimizar datos identificatorios, datos sensibles y secretos de terceros
                antes de cargar un caso real.
              </li>
            </ul>
            <h4>Inteligencia artificial</h4>
            <p>
              Las respuestas son probabilísticas. El contenido viaja cifrado hacia proveedores de
              infraestructura de IA, obligados por contrato a no incorporar esas consultas al
              entrenamiento de sus modelos fundacionales. LexIA no adopta decisiones automatizadas con
              efectos jurídicos. Todo resultado exige revisión humana.
            </p>
            <h4>Finalidad y base legal</h4>
            <p>
              Operar el servicio, autenticar, dar soporte, facturar ante la DNIT, cuidar la seguridad y
              enviar avisos de la cuenta. La base es el consentimiento, el contrato de servicio y las
              normas paraguayas aplicables, incluidos los artículos 33 y 135 de la Constitución y la Ley
              N.° 6534/2020 en lo pertinente.
            </p>
            <h4>Encargados, conservación y derechos</h4>
            <p>
              La operación usa infraestructura de terceros (incluido alojamiento en la nube). Esos
              servidores pueden estar fuera del Paraguay, bajo estándares adecuados de protección. Los
              datos se conservan mientras la cuenta esté activa y el tiempo que exijan deberes legales o
              tributarios. Hay cifrado en tránsito y controles de acceso; ningún sistema en Internet es
              infalible.
            </p>
            <p>
              Acceso, rectificación, cancelación y oposición: escriba a abgparanderi1@gmail.com o al +595
              983 649 896, con nombre, cédula y el pedido. Plazo de respuesta: diez días hábiles. La
              Plataforma usa cookies técnicas de sesión. Bloquearlas puede afectar algunas herramientas.
            </p>
          </div>
        </details>

        <details className="acc reveal" id="legal-iii">
          <summary>
            III. Aviso legal y descargo de la IA
            <ChevronDown size={18} />
          </summary>
          <div className="acc-body">
            <p>
              LexIA Paraguay es una herramienta de apoyo. Los borradores, análisis y resúmenes son
              orientativos. No son asesoramiento jurídico ni crean relación abogado-cliente entre el Abg.
              Cristhian Paranderi y el Usuario o terceros.
            </p>
            <p>
              La IA puede omitir, desactualizar o inventar citas. El abogado usuario es el único
              responsable de contrastar Gaceta Oficial, Digesto, acordadas y jurisprudencia de la Corte
              antes de presentar un escrito o aconsejar a un cliente.
            </p>
            <p>
              El titular no responde por pérdida de plazos, caducidad, rechazos o perjuicios derivados de
              confiar en un resultado sin auditoría humana.
            </p>
          </div>
        </details>

        <details className="acc reveal" id="legal-iv">
          <summary>
            IV. Términos y condiciones de uso
            <ChevronDown size={18} />
          </summary>
          <div className="acc-body">
            <p>
              La Plataforma se dirige a abogados matriculados, escribanos, procuradores, docentes y
              estudiantes mayores de edad, con capacidad según el Código Civil. El Usuario responde por
              la actividad de su cuenta.
            </p>
            <p>Queda prohibido:</p>
            <ul>
              <li>Usarla para fines ilícitos o contrarios al orden público.</li>
              <li>Cargar expedientes reservados o datos sensibles sin anonimizar.</li>
              <li>Descompilar, extraer el código, hacer scraping o vulnerar la seguridad.</li>
              <li>Revender o compartir cuentas personales.</li>
              <li>Atribuir al titular la autoría de escritos presentados en sede judicial.</li>
            </ul>
            <p>
              El incumplimiento puede cancelar la cuenta sin reembolso. En la medida que permite la ley
              paraguaya, el titular no responde por lucro cesante, sanciones o fallas de proveedores
              externos de nube e IA.
            </p>
            <p>
              La marca, el diseño y los contenidos propios pertenecen al Abg. Cristhian Paranderi (Ley N.°
              1328/98). El Usuario conserva sus textos y puede usar los borradores generados a partir de
              sus instrucciones.
            </p>
            <p>
              Puede haber planes gratuitos con límites y planes pagos, facturados conforme a la DNIT. La
              renovación se cancela antes del período siguiente; lo ya facturado del período en curso no
              se reembolsa, salvo falla técnica grave imputable solo al titular.
            </p>
            <p>
              El servicio puede interrumpirse por mantenimiento. Este marco puede actualizarse desde su
              publicación. Se rige por las leyes de la República del Paraguay. Las controversias se
              someten a los juzgados y tribunales ordinarios de Asunción.
            </p>
          </div>
        </details>

        <details className="acc reveal" id="legal-v">
          <summary>
            V. Textos de aceptación en la interfaz
            <ChevronDown size={18} />
          </summary>
          <div className="acc-body">
            <h4>Al crear la cuenta</h4>
            <p>
              He leído y acepto la Política de Privacidad, el Aviso Legal de IA y los Términos y
              Condiciones de Uso de LexIA Paraguay.
            </p>
            <h4>Aviso breve en el chat</h4>
            <p>
              Aviso de IA: LexIA Paraguay utiliza inteligencia artificial y puede cometer errores o citar
              normativa desactualizada. Sus respuestas son orientativas, no constituyen asesoramiento
              legal y requieren verificación obligatoria por un abogado matriculado. No ingrese datos
              sensibles sin anonimizar.
            </p>
            <p>
              Para ejercer derechos sobre sus datos:{" "}
              <a href="mailto:abgparanderi1@gmail.com">abgparanderi1@gmail.com</a>.
            </p>
          </div>
        </details>
      </div>
    </section>
  );
}
