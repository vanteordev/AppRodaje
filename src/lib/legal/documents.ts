/**
 * Política de privacidad y condiciones de uso de Rodaje. Textos puros → __tests__/legal-test.ts.
 * Se muestran en la app (`app/legal/[doc].tsx`) y se pueden pasar a Markdown (`legalToMarkdown`)
 * para publicarlos en una web, como piden Apple y Google.
 *
 * Adaptados de los de Basket Stats y Aligera (RGPD, LOPDGDD, LSSI, TRLGDCU, requisitos de Apple y
 * Google). Lo propio de esta app:
 * - Todo en el dispositivo, sin anuncios ni analítica.
 * - Excepción opcional: la previsión del tiempo de MET Norway (ubicación aproximada e IP).
 * - OCR del permiso de circulación y del cuentakilómetros en el propio móvil.
 * - Información orientativa: normativa (ITV, distintivo, carné) e intervalos de mantenimiento.
 */
import { APP_NAME, LEGAL_UPDATED, OWNER, ownerField } from './owner';

export type LegalLink = { label: string; url: string };
export type LegalBlock = { p: string } | { list: string[] } | { table: [string, string][] } | { links: LegalLink[] };
export type LegalSection = { heading: string; blocks: LegalBlock[] };
export type LegalDocId = 'privacidad' | 'condiciones';
export type LegalDoc = { id: LegalDocId; title: string; updated: string; intro: string; sections: LegalSection[] };

export const LEGAL_LINKS = {
  metPrivacy: { label: 'Condiciones y privacidad de MET Norway', url: 'https://docs.api.met.no/doc/TermsOfService' },
  aepd: { label: 'Agencia Española de Protección de Datos', url: 'https://www.aepd.es' },
  appleRefund: { label: 'Solicitar un reembolso a Apple', url: 'https://reportaproblem.apple.com' },
  appleSubscriptions: { label: 'Gestionar suscripciones en Apple', url: 'https://apps.apple.com/account/subscriptions' },
  googleSubscriptions: { label: 'Gestionar suscripciones en Google Play', url: 'https://play.google.com/store/account/subscriptions' },
  googlePlayTerms: { label: 'Condiciones de servicio de Google Play', url: 'https://play.google.com/about/play-terms/' },
  appleEula: { label: 'Contrato de licencia estándar de Apple', url: 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/' },
} as const;

type Owner = typeof OWNER;

const ownerBlock = (o: Owner): LegalBlock => ({
  table: [
    ['Titular', ownerField('name', o)],
    ['NIF', ownerField('nif', o)],
    ['Domicilio', ownerField('address', o)],
    ['Correo electrónico', ownerField('email', o)],
  ],
});

export function privacyPolicy(o: Owner = OWNER): LegalDoc {
  const email = ownerField('email', o);
  return {
    id: 'privacidad',
    title: 'Política de privacidad',
    updated: LEGAL_UPDATED,
    intro: `Aquí te explicamos qué datos maneja ${APP_NAME}, dónde se guardan y quién puede verlos. Lo más importante: tus vehículos, matrículas, bastidores, kilómetros, gastos, facturas y documentos se guardan solo en tu dispositivo. La app no tiene cuentas, servidores propios, anuncios ni analítica. La única excepción es la previsión del tiempo, que es opcional y está desactivada hasta que tú la activas (apartado 4).`,
    sections: [
      {
        heading: 'Información básica',
        blocks: [
          {
            table: [
              ['Responsable', `${ownerField('name', o)} (${email})`],
              ['Datos que tratamos nosotros', 'Solo los que nos envíes si nos escribes y, en su caso, los datos de pedidos que nos facilitan Apple o Google. Lo que guardas en la app no lo recibimos.'],
              ['Previsión del tiempo (opcional)', 'Si la activas, la app pide la previsión a MET Norway con una ubicación aproximada. MET Norway recibe esa ubicación y la dirección IP de tu conexión.'],
              ['Finalidad', 'Responder a tus consultas y gestionar la suscripción.'],
              ['Legitimación', 'Tu consentimiento; la ejecución del contrato de suscripción; nuestro interés legítimo en atenderte; obligaciones legales.'],
              ['Destinatarios', 'Nadie, salvo MET Norway si activas el tiempo, y salvo obligación legal.'],
              ['Derechos', 'Acceso, rectificación, supresión, oposición, limitación y portabilidad, y reclamar ante la Agencia Española de Protección de Datos.'],
            ],
          },
        ],
      },
      { heading: '1. Quién es el responsable', blocks: [ownerBlock(o), { p: `Para cualquier cuestión sobre privacidad, escríbenos a ${email}.` }] },
      {
        heading: '2. Lo que guardas se queda en tu dispositivo',
        blocks: [
          { p: `${APP_NAME} guarda en el espacio privado de la app en tu dispositivo:` },
          {
            list: [
              'Tus vehículos: matrícula, marca, modelo, bastidor, fechas, kilómetros, plan de mantenimiento, ITV, seguro y otras fechas.',
              'Tus registros: mantenimientos, gastos, repostajes, talleres y conductores con la caducidad de su carné.',
              'Las fotos y PDF que añades: facturas, permiso de circulación, póliza, informes de la ITV.',
            ],
          },
          { p: 'Nosotros no lo recibimos, no lo vemos y no podemos recuperarlo. No hay analítica, seguimiento ni venta de datos.' },
          { p: 'El titular del vehículo que figura en el permiso de circulación no se guarda: la app solo usa los datos técnicos del vehículo.' },
        ],
      },
      {
        heading: '3. Fotos y lectura de texto en el dispositivo',
        blocks: [
          { p: 'Cuando haces una foto del permiso de circulación o del cuentakilómetros, el texto se reconoce en tu propio dispositivo (Apple Vision en iPhone y Google ML Kit en Android, que funcionan sin conexión). La foto no se envía a ningún sitio. Si no decides guardarla, se descarta.' },
        ],
      },
      {
        heading: '4. Previsión del tiempo (opcional)',
        blocks: [
          { p: 'Si activas los consejos según el tiempo (por ejemplo, engrasar la cadena de la moto después de la lluvia), la app descarga la previsión del Instituto Meteorológico de Noruega (MET Norway), que ofrece datos meteorológicos de todo el mundo con una licencia abierta.' },
          {
            list: [
              'Qué se envía: una ubicación aproximada (la capital de provincia que elijas o tu ubicación redondeada a unos 1 km, que se pide una sola vez) y el nombre de la app. Por la propia conexión, MET Norway recibe también tu dirección IP.',
              'Cuándo: solo con la app abierta, y como mucho cada pocas horas.',
              'Qué no se envía: nada de tus vehículos ni de tus datos.',
              'Base: tu consentimiento al activarlo (art. 6.1 a del RGPD). Lo puedes desactivar cuando quieras en Ajustes, Tiempo, y la previsión guardada se borra.',
              'Datos de MET Norway con licencia CC BY 4.0.',
            ],
          },
          { links: [LEGAL_LINKS.metPrivacy] },
        ],
      },
      {
        heading: '5. Permisos del dispositivo',
        blocks: [
          {
            list: [
              'Cámara y fotos: para fotografiar el permiso, el cuentakilómetros, las facturas y tus vehículos.',
              'Avisos: para recordarte el mantenimiento, la ITV, el seguro y los km. Son avisos locales: se programan en tu dispositivo.',
              'Ubicación (solo si eliges "Usar mi ubicación" en el tiempo): se usa una vez, de forma aproximada.',
              'Todos son opcionales y se pueden retirar en los Ajustes del dispositivo.',
            ],
          },
        ],
      },
      {
        heading: '6. Cuándo más salen datos de tu dispositivo',
        blocks: [
          { p: 'Solo cuando tú lo haces:' },
          {
            list: [
              'Compartir: al compartir un PDF o la copia de seguridad, tú eliges el destino en el menú Compartir del sistema.',
              'Enlaces: al abrir una consulta de la DGT, del BOE o del fabricante, se abre el navegador.',
              'Llamar o escribir a un taller o a la asistencia en carretera: se abre la app del teléfono o de WhatsApp.',
              'Contactar: abre tu correo con la versión de la app y del sistema, que puedes borrar antes de enviar.',
              'Compras: las gestionan Apple o Google. Nunca vemos tu tarjeta.',
              'Copia de seguridad del sistema: iCloud o Google pueden incluir los datos de la app según sus condiciones.',
            ],
          },
        ],
      },
      {
        heading: '7. Datos que sí podemos llegar a tratar nosotros',
        blocks: [
          {
            list: [
              'Si nos escribes: tu correo, tu nombre si lo incluyes y el mensaje. Los usamos para responderte y los conservamos el tiempo necesario y, después, hasta un año.',
              'Si compras premium: Apple y Google nos facilitan informes de ventas, normalmente agregados, para gestionar la suscripción y nuestras obligaciones contables y fiscales.',
              'No elaboramos perfiles ni tomamos decisiones automatizadas sobre ti.',
            ],
          },
        ],
      },
      { heading: '8. Transferencias internacionales', blocks: [{ p: 'MET Norway está en Noruega, país del Espacio Económico Europeo, donde se aplica el RGPD. Apple y Google pueden transferir datos fuera del EEE con las garantías que describen en sus políticas.' }] },
      { heading: '9. Cuánto tiempo se conservan', blocks: [{ p: 'En tu dispositivo, hasta que los borres: en Ajustes, Privacidad, "Borrar todos los datos". Al desinstalar la app, el sistema borra sus datos, salvo los que estén en copias de seguridad.' }] },
      {
        heading: '10. Tus derechos',
        blocks: [
          { p: `Puedes pedirnos acceso, rectificación, supresión, oposición, limitación y portabilidad de los datos que tratamos nosotros, y retirar tu consentimiento en cualquier momento, escribiendo a ${email}. Te responderemos en el plazo de un mes. Si no estás conforme, puedes reclamar ante la Agencia Española de Protección de Datos (www.aepd.es).` },
          { links: [LEGAL_LINKS.aepd] },
        ],
      },
      { heading: '11. Menores', blocks: [{ p: 'La app no está dirigida a menores de 14 años.' }] },
      { heading: '12. Cambios en esta política', blocks: [{ p: 'Si cambiamos esta política, lo verás en la app con la nueva fecha. Si un cambio afecta a cómo se tratan tus datos, te lo explicaremos antes de que se aplique.' }] },
      { heading: '13. Normativa', blocks: [{ p: 'Reglamento (UE) 2016/679 (RGPD); Ley Orgánica 3/2018 (LOPDGDD); y Ley 34/2002 (LSSI).' }] },
    ],
  };
}

export function termsOfUse(o: Owner = OWNER): LegalDoc {
  const email = ownerField('email', o);
  return {
    id: 'condiciones',
    title: 'Condiciones de uso',
    updated: LEGAL_UPDATED,
    intro: `Estas condiciones regulan el uso de ${APP_NAME} y de su versión premium. Al descargar o usar la app, las aceptas. Si algo no está claro, escríbenos a ${email}.`,
    sections: [
      { heading: '1. Quién ofrece la app', blocks: [ownerBlock(o)] },
      {
        heading: '2. Qué hace la app y qué no',
        blocks: [
          { p: `${APP_NAME} te ayuda a llevar el mantenimiento de tus vehículos: plan de mantenimiento, kilómetros, ITV, seguro y otras fechas, gastos, repostajes, documentos y avisos.` },
          { p: 'La información es orientativa. Los intervalos de mantenimiento son habituales del mercado y los del manual de tu vehículo mandan. Las fechas de la ITV, el distintivo ambiental y demás normativa se calculan con las normas vigentes en la fecha indicada en la app y con los datos que tú introduces: la fecha que figura en tu tarjeta ITV, en la DGT o en tus documentos es la que vale. La app no sustituye la revisión de un taller ni el asesoramiento de un profesional.' },
        ],
      },
      { heading: '3. Licencia de uso', blocks: [{ p: 'Te damos una licencia personal, no exclusiva, intransferible y revocable para usar la app en los dispositivos que tengas o controles, según las normas de la tienda. No puedes copiarla, modificarla, descompilarla, venderla, eludir sus límites ni usarla para fines ilícitos.' }] },
      {
        heading: '4. Versión gratuita y premium',
        blocks: [
          {
            list: [
              'Gratis: un vehículo con su plan de mantenimiento, ITV, seguro, avisos, kilómetros, historial, gastos y lectura del permiso de circulación, y la copia de seguridad.',
              'Premium: vehículos sin límite, informes y estadísticas, PDF del historial, consejos según el tiempo y todas las listas de comprobación.',
              'Planes: suscripción mensual o anual que se renueva automáticamente, o un pago único para siempre. El precio es el que muestra la tienda antes de comprar, con impuestos incluidos.',
              'Si hay prueba gratuita, se indica antes de comprar cuánto dura y cuánto se cobra al terminar. Si cancelas durante la prueba, no se te cobra nada.',
              'Para que una suscripción no se renueve, cancélala al menos 24 horas antes de que termine el periodo en curso, desde los ajustes de suscripciones de tu cuenta de Apple o de Google.',
              'Sin premium puedes seguir viendo y exportando todos tus datos.',
              'Premium va con tu cuenta de la tienda y no se comparte entre iPhone y Android. En otro dispositivo, usa "Restaurar compras".',
            ],
          },
          { links: [LEGAL_LINKS.appleSubscriptions, LEGAL_LINKS.googleSubscriptions] },
        ],
      },
      {
        heading: '5. Desistimiento y reembolsos',
        blocks: [
          { p: 'Como consumidor tienes, en general, 14 días naturales para desistir de un contrato a distancia (artículos 102 y siguientes del Texto Refundido de la Ley General para la Defensa de los Consumidores y Usuarios). Las compras se hacen a través de Apple o de Google, que gestionan cobros, desistimientos y reembolsos. Nada de lo anterior limita tus derechos legales.' },
          { links: [LEGAL_LINKS.appleRefund] },
        ],
      },
      { heading: '6. Tus datos y las copias', blocks: [{ p: 'Como no tenemos acceso a tus datos, no podemos recuperarlos si se pierden con el dispositivo. Haz copias de seguridad desde la app y mantén activada la copia del sistema.' }] },
      { heading: '7. Servicios de terceros', blocks: [{ p: 'La previsión del tiempo (MET Norway), las páginas oficiales que se abren en el navegador, las tiendas, el menú Compartir, el teléfono y WhatsApp se rigen por sus propias condiciones. No controlamos esos servicios ni respondemos de su disponibilidad.' }] },
      { heading: '8. Propiedad intelectual', blocks: [{ p: 'La app, su código, su diseño y sus textos pertenecen al titular. Las marcas de vehículos y de terceros que se mencionan son de sus titulares; mencionarlas no implica relación con ellos.' }] },
      { heading: '9. Actualizaciones y garantía legal', blocks: [{ p: 'Respondemos de que la app y premium sean conformes con lo que se ofrece, en los términos de los artículos 114 y siguientes de la Ley General para la Defensa de los Consumidores y Usuarios. Actualizaremos la normativa que usa la app cuando cambie, pero puede pasar un tiempo hasta que llegue la actualización.' }] },
      { heading: '10. Responsabilidad', blocks: [{ p: 'Respondemos de los daños que causemos por dolo o negligencia, conforme a la ley. No respondemos de averías, multas o sanciones derivadas de fechas o intervalos que no se hayan comprobado con el manual, la tarjeta ITV o la DGT, de la pérdida de datos por causas ajenas a nosotros ni de los servicios de terceros. Estas limitaciones no se aplican cuando la ley no lo permite.' }] },
      { heading: '11. Cambios en estas condiciones', blocks: [{ p: 'Si cambiamos estas condiciones, lo verás en la app con la nueva fecha. Si el cambio es importante, te lo indicaremos de forma destacada.' }] },
      {
        heading: '12. Condiciones adicionales para iPhone y iPad (App Store)',
        blocks: [
          {
            list: [
              'Este contrato es entre tú y el titular, no con Apple. El titular, y no Apple, es el único responsable de la app y de su contenido.',
              'La licencia te permite usar la app en productos de la marca Apple que tengas o controles, según las Normas de uso de las condiciones de la App Store.',
              'Apple no tiene ninguna obligación de dar mantenimiento ni asistencia de la app.',
              'Si la app no cumple alguna garantía aplicable, puedes comunicárselo a Apple, que te devolverá el precio pagado. En la medida máxima que permita la ley, Apple no tendrá ninguna otra obligación de garantía.',
              'El titular, y no Apple, es responsable de atender cualquier reclamación relacionada con la app y las de propiedad intelectual de terceros.',
              'Declaras que no estás en un país sometido a embargo por el Gobierno de Estados Unidos ni en ninguna lista de personas sancionadas de ese Gobierno.',
              'Apple y sus filiales son terceros beneficiarios de este contrato y pueden exigir su cumplimiento.',
            ],
          },
          { links: [LEGAL_LINKS.appleEula] },
        ],
      },
      { heading: '13. Condiciones adicionales para Android (Google Play)', blocks: [{ p: 'Si descargas la app desde Google Play, la compra y la suscripción se rigen también por las Condiciones de servicio de Google Play. Google no es parte de este contrato.' }, { links: [LEGAL_LINKS.googlePlayTerms] }] },
      { heading: '14. Ley aplicable y tribunales', blocks: [{ p: `Estas condiciones se rigen por la ley española, sin perjuicio de las normas de protección de los consumidores de tu país de residencia. Si tienes una queja, escríbenos primero a ${email}. Si eres consumidor, son competentes los juzgados y tribunales de tu domicilio.` }] },
    ],
  };
}

export const legalDoc = (id: LegalDocId, o: Owner = OWNER) => (id === 'privacidad' ? privacyPolicy(o) : termsOfUse(o));

/** El documento en Markdown, para publicarlo en una web (las tiendas piden una URL pública) */
export function legalToMarkdown(doc: LegalDoc): string {
  const out: string[] = [`# ${doc.title}`, '', `*Última actualización: ${doc.updated}*`, '', doc.intro, ''];
  for (const s of doc.sections) {
    out.push(`## ${s.heading}`, '');
    for (const b of s.blocks) {
      if ('p' in b) out.push(b.p, '');
      else if ('list' in b) out.push(...b.list.map((i) => `- ${i}`), '');
      else if ('table' in b) out.push('| | |', '|---|---|', ...b.table.map(([k, v]) => `| ${k} | ${v} |`), '');
      else out.push(...b.links.map((l) => `- [${l.label}](${l.url})`), '');
    }
  }
  return out.join('\n');
}
