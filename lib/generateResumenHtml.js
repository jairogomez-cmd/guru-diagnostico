// ══════════════════════════════════════════════════════════════
// lib/generateResumenHtml.js — v1 (2026-12)
// "Diagnóstico de tu negocio actual": resumen de 2 páginas A4 para el CLIENTE.
// Recibe EXACTAMENTE el mismo JSON que generateReportHtml (payload de N18):
// no necesita ningún dato ni llamada nueva.
//
// Reglas de este archivo:
//  - Nunca afirmar algo que los datos no respaldan. Si un dato falta o una
//    IA no se pudo consultar ese día, se dice así (o se oculta el bloque).
//  - Lenguaje de dueño de pyme, sin siglas ni jerga técnica.
//  - Todo ícono es SVG inline (Chromium de Vercel no tiene fuentes de símbolos).
//  - Cada página es una hoja A4 fija; los textos largos se recortan con CSS.
// ══════════════════════════════════════════════════════════════

const { LOGO_GURU } = require('./resumenAssets');
const { FONT_FACES } = require('./resumenFonts');

// ─── utilidades ───────────────────────────────────────────────
function esc(str) {
  if (str === null || str === undefined) return '';
  // Se quitan emojis y símbolos que vienen en los datos (ej. nombres de negocios con 🍕):
  // el Chromium de Vercel no tiene fuente para ellos y saldrían como cuadrados.
  return String(str).replace(/[\p{Extended_Pictographic}\u2190-\u21FF\u2300-\u27BF\uFE0F\u200D]/gu, '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function num(n) {
  const v = Number(n);
  return Number.isFinite(v) ? v.toLocaleString('es-AR') : '—';
}
function dec1(n) {
  const v = Number(n);
  return Number.isFinite(v) ? v.toFixed(1).replace('.', ',') : '—';
}
function normalizar(t) {
  return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\b(s\.?a\.?s?\.?|s\.?r\.?l\.?|ltda\.?|inc\.?|corp\.?)\b/g, '')
    .replace(/[^a-z0-9]/g, '');
}
function unir(arr) {
  const a = arr.filter(Boolean);
  if (a.length <= 1) return a[0] || '';
  return a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1];
}
function capitalizar(s) {
  const t = String(s || '').trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}
function minusculaInicial(s) {
  const t = String(s || '').trim();
  return t ? t.charAt(0).toLowerCase() + t.slice(1) : t;
}

// Tú / vos según país (Argentina, Uruguay y Paraguay usan voseo).
function crearVoz(pais) {
  const vos = ['AR', 'UY', 'PY'].includes(String(pais || '').toUpperCase());
  return (tu, voseo) => (vos ? voseo : tu);
}

// ─── colores (mismos del informe completo) ────────────────────
const C = {
  navy: '#1A1A2E', navy2: '#262650', purple: '#6C63FF', purpleSoft: '#EEEDFF',
  teal: '#0F9B8E', tealSoft: '#E3F5F2', gold: '#F5A623', goldSoft: '#FEF3DF',
  orange: '#E08A3C', red: '#E94560', redSoft: '#FDE8EC',
  text: '#1A1A2E', text2: '#5B6475', muted: '#94A3B8', border: '#E6E8F0', bg: '#F7F8FC',
};
function tier(score) {
  if (score === null || score === undefined || !Number.isFinite(Number(score))) return { hex: C.muted, label: 'Sin datos' };
  if (score >= 80) return { hex: C.teal, label: 'Excelente' };
  if (score >= 60) return { hex: C.gold, label: 'Bueno' };
  if (score >= 40) return { hex: C.orange, label: 'Mejorable' };
  return { hex: C.red, label: 'Crítico' };
}
function globalTierLabel(score) {
  if (score >= 80) return 'Excelente presencia digital';
  if (score >= 60) return 'Bueno, con oportunidades';
  if (score >= 40) return 'Necesita atención';
  return 'Requiere acción urgente';
}

// ─── íconos SVG ───────────────────────────────────────────────
const I = {
  check: (hex) => `<svg width="16" height="16" viewBox="0 0 20 20" class="ic"><circle cx="10" cy="10" r="10" fill="${hex}22"/><path d="M5.5 10.3l2.8 2.8 6-6" stroke="${hex}" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  cross: (hex) => `<svg width="16" height="16" viewBox="0 0 20 20" class="ic"><circle cx="10" cy="10" r="10" fill="${hex}22"/><path d="M7 7l6 6M13 7l-6 6" stroke="${hex}" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  warn: (hex) => `<svg width="16" height="16" viewBox="0 0 20 20" class="ic"><circle cx="10" cy="10" r="10" fill="${hex}22"/><path d="M10 5.8v5.2" stroke="${hex}" stroke-width="2.2" stroke-linecap="round"/><circle cx="10" cy="14.2" r="1.2" fill="${hex}"/></svg>`,
  dash: (hex) => `<svg width="16" height="16" viewBox="0 0 20 20" class="ic"><circle cx="10" cy="10" r="10" fill="${hex}22"/><path d="M6.5 10h7" stroke="${hex}" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  star: (fill) => `<svg width="13" height="13" viewBox="0 0 24 24" class="ic"><path d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3-5.8 3 1.1-6.5-4.7-4.6 6.5-.9z" fill="${fill || C.gold}"/></svg>`,
  sparkle: (hex) => `<svg width="18" height="18" viewBox="0 0 24 24" class="ic"><path d="M12 2l1.8 5.6 5.6 1.8-5.6 1.8L12 17l-1.8-5.8-5.6-1.8 5.6-1.8z" fill="${hex}"/><path d="M19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2-2.2-.8 2.2-.8z" fill="${hex}" opacity=".6"/></svg>`,
  chat: (hex) => `<svg width="16" height="16" viewBox="0 0 24 24" class="ic"><path d="M4 5h16v11H9l-5 4V5z" fill="none" stroke="${hex}" stroke-width="1.9" stroke-linejoin="round"/></svg>`,
  mail: (hex) => `<svg width="16" height="16" viewBox="0 0 24 24" class="ic"><rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="${hex}" stroke-width="1.9"/><path d="M4 7l8 6 8-6" fill="none" stroke="${hex}" stroke-width="1.9" stroke-linejoin="round"/></svg>`,
  arrow: (hex) => `<svg width="14" height="14" viewBox="0 0 24 24" class="ic"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="${hex}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  pin: (hex) => `<svg width="18" height="18" viewBox="0 0 24 24" class="ic"><path fill="${hex}" d="M12 3C8.1 3 5 6.1 5 10c0 5.3 7 12.5 7 12.5S19 15.3 19 10c0-3.9-3.1-7-7-7zm0 9.6a2.6 2.6 0 110-5.2 2.6 2.6 0 010 5.2z"/></svg>`,
  megaphone: (hex) => `<svg width="18" height="18" viewBox="0 0 24 24" class="ic"><path fill="${hex}" d="M4 10.5v3h3.2l5.3 3.7V6.8L7.2 10.5H4z"/><path fill="none" stroke="${hex}" stroke-width="1.8" stroke-linecap="round" d="M15.3 9.6a2.9 2.9 0 010 4.8"/><path fill="none" stroke="${hex}" stroke-width="1.8" stroke-linecap="round" opacity=".55" d="M17.6 7.2a6.1 6.1 0 010 9.6"/></svg>`,
  trophy: (hex) => `<svg width="18" height="18" viewBox="0 0 24 24" class="ic"><path d="M7 4h10v4a5 5 0 01-10 0V4z" fill="none" stroke="${hex}" stroke-width="1.9"/><path d="M7 6H4v1.5A3.5 3.5 0 007.5 11M17 6h3v1.5a3.5 3.5 0 01-3.5 3.5M12 13v4M8 20h8" fill="none" stroke="${hex}" stroke-width="1.9" stroke-linecap="round"/></svg>`,
  chart: (hex) => `<svg width="18" height="18" viewBox="0 0 24 24" class="ic"><path d="M4 20V10M10 20V5M16 20v-7M22 20H2" fill="none" stroke="${hex}" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  network: (hex) => `<svg width="18" height="18" viewBox="0 0 24 24" class="ic"><circle cx="6.5" cy="6.5" r="2.4" fill="${hex}"/><circle cx="6.5" cy="17.5" r="2.4" fill="${hex}"/><circle cx="18" cy="12" r="2.4" fill="${hex}"/><path d="M8.6 7.6l7.1 3.3M8.6 16.4l7.1-3.3" stroke="${hex}" stroke-width="1.6"/></svg>`,
  rocket: (hex) => `<svg width="18" height="18" viewBox="0 0 24 24" class="ic"><path d="M14 4c3-1 5-1 6 0 1 1 1 3 0 6l-6 6-4-4 4-8z" fill="none" stroke="${hex}" stroke-width="1.9" stroke-linejoin="round"/><circle cx="15.5" cy="8.5" r="1.6" fill="${hex}"/><path d="M8 12l-4 1 3 3M12 16l-1 4-3-3" fill="none" stroke="${hex}" stroke-width="1.9" stroke-linejoin="round"/></svg>`,
};

// ─── semáforo de 7 módulos en lenguaje de dueño ───────────────
const MODULOS = [
  { key: 'seoLocal', label: 'Google Maps y tu ficha' },
  { key: 'posicionamiento', label: 'Visibilidad en Google' },
  { key: 'construccion', label: 'Tu sitio web' },
  { key: 'aiso', label: 'Inteligencia artificial' },
  { key: 'publicidad', label: 'Anuncios pagos' },
  { key: 'conversion', label: 'Contacto y ventas web' },
  { key: 'redes', label: 'Redes sociales' },
];

// ─── estadísticas (todas 2025-2026, con su fuente) ────────────
// Son estudios con consumidores de EE. UU.: el PDF lo aclara en el pie.
const STATS = {
  iaUso: { n: '45%', t: 'de los consumidores ya pide a una IA que le recomiende negocios locales (un año antes era 6%)', s: 'BrightLocal, 2026' },
  chatgpt12: { n: '1,2%', t: 'de los negocios locales es recomendado por ChatGPT, frente a 35,9% que aparece en el top 3 de Google Maps', s: 'SOCi, 2026' },
  estrellas43: { n: '4,3', estrella: true, t: 'es la calificación promedio de los negocios que ChatGPT recomienda', s: 'SOCi, 2026' },
  tresOMenos: { n: '72%', t: 'de las personas compara 3 negocios o menos antes de decidir', s: 'BrightLocal, 2026' },
  rechazoResenas: { n: '65%', t: 'de quienes descartaron un negocio lo hizo por sus reseñas (malas, pocas o viejas)', s: 'BrightLocal, 2026' },
  leenResenas: { n: '97%', t: 'de los consumidores lee reseñas antes de elegir un negocio local', s: 'BrightLocal, 2026' },
  celular: { n: '73%', t: 'de las búsquedas de negocios locales empieza en el celular', s: 'BrightLocal, 2026' },
};
const SECTORES = [
  {
    id: 'restaurantes', nombre: 'restaurantes y comida',
    re: /restaurante|pizz|comida|cafe|cafeteria|panaderia|pasteleria|heladeria|hamburgues|asadero|parrilla|sushi|bar\b|bares|gastro|cocina|food|bakery|marisqueria|cevicheria|taqueria|empanada|pollo|arepa|burger/,
    stats: [
      { n: '22%', t: 'de los consumidores ya usó una IA como ChatGPT o Gemini para elegir dónde comer', s: 'DoorDash, 2026' },
      { n: '41%', t: 'de los comensales ignora las reseñas con más de un mes: necesitan ver reseñas recientes', s: 'Reputation y Nielsen, 2026' },
    ],
  },
  {
    id: 'salud', nombre: 'salud',
    re: /medic|clinica|odontolog|dentist|dental|hospital|salud|fisioterap|psicolog|nutricion|optic|oftalmo|dermatolog|pediatr|ginecolog|laboratorio|consultorio|terapia|ortodonc|quiropract|cardiolog|veterinari/,
    stats: [
      { n: '47%', t: 'de los pacientes ya usó una IA para buscar un médico o profesional de la salud', s: 'rater8, 2026' },
      { n: '55%', t: 'canceló o evitó una cita por lo que leyó en las reseñas', s: 'rater8, 2026' },
      { n: '3 de 4', t: 'pacientes no reservan con un profesional de menos de 4 estrellas', s: 'rater8, 2026' },
    ],
  },
  {
    id: 'belleza', nombre: 'belleza y bienestar',
    re: /belleza|peluquer|barber|salon de|spa\b|spa |estetica|unas|manicur|maquillaj|depilac|cosmet|masaje|gimnasio|gym|yoga|pilates|wellness|bienestar/,
    stats: [
      { n: '78%', t: 'de los clientes de salones y spas revisa las reseñas antes de reservar', s: 'Zenoti, 2024' },
      { n: '69%', t: 'dejó de reservar porque fue difícil comunicarse o agendar en línea', s: 'Zenoti, 2025' },
    ],
  },
  {
    id: 'automotriz', nombre: 'automotriz',
    re: /concesionari|automo|autos|vehicul|carro|taller|mecanic|repuesto|llanta|neumatic|motos|car dealer|lubricentro|lavadero de autos|autolavado/,
    stats: [
      { n: '1 de 4', t: 'compradores de auto nuevo usó herramientas de IA para investigar antes de comprar', s: 'Cox Automotive, 2026' },
      { n: '44%', t: 'dedica más tiempo a investigar en internet antes de contactar al concesionario', s: 'Urban Science y Harris Poll, 2026' },
    ],
  },
  {
    id: 'turismo', nombre: 'turismo y hotelería',
    re: /hotel|hostal|hostel|alojamiento|posada|resort|turism|viaje|agencia de viajes|cabana|glamping|apartahotel|motel|tour/,
    stats: [
      { n: '+50%', t: 'de los viajeros ya usa IA para planear, reservar o moverse en sus viajes', s: 'Phocuswright, 2026' },
      { n: '33%', t: 'investiga sus viajes con ChatGPT o Gemini, casi lo mismo que con buscadores (35%)', s: 'Phocuswright, 2026' },
    ],
  },
  {
    id: 'inmobiliaria', nombre: 'inmobiliario',
    re: /inmobiliari|bienes raices|real estate|finca raiz|arriendo|alquiler de|propiedad|constructora/,
    stats: [
      { n: '52%', t: 'de los compradores encontró la vivienda que compró buscando en internet', s: 'NAR, 2025' },
    ],
  },
  {
    id: 'hogar', nombre: 'servicios para el hogar',
    re: /plomer|fontaner|electricist|cerrajer|pintor|remodel|contratist|construccion|aire acondicionado|refrigeracion|fumigac|limpieza|mudanza|jardin|techad|carpinter|vidrier|herrer|abertura|ventana|puerta|cortina|piso|ceramic|sanitari|impermeabiliz|toldo/,
    stats: [
      { n: '83%', t: 'de los propietarios empieza en internet la búsqueda de un proveedor', s: 'Scorpion, 2026' },
      { n: '87%', t: 'no contrata a una empresa con menos de 4 estrellas', s: 'Scorpion, 2026' },
      { n: '22%', t: 'ya usa IA como ChatGPT para buscar quién le haga el trabajo', s: 'Scorpion, 2026' },
    ],
  },
  {
    id: 'comercio', nombre: 'comercio',
    re: /tienda|almacen|boutique|ferreteri|supermercad|minimercad|libreri|jugueter|zapater|ropa|muebl|electrodomest|joyeri|floristeri|papeleri|farmacia|drogueria|distribuidor|mayorista|shop|store/,
    stats: [
      { n: '45%', t: 'de las marcas que lideran en Google también son las más recomendadas por la IA: estar bien en Google ya no alcanza', s: 'SOCi, 2026' },
    ],
  },
];
function detectarSector(categoria) {
  const c = String(categoria || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  return SECTORES.find((s) => s.re.test(c)) || null;
}

// ─── lectura defensiva del payload ────────────────────────────
function prepararDatos(raw) {
  let d = raw;
  if (Array.isArray(d)) d = d[0] || {};
  if (d && d.data && !d.scores && !d.gbp) d = d.data;
  d = d || {};
  const gbp = d.gbp || {};
  const scores = d.scores || {};
  // Rubro real (lo define N-RUBRO3 en n8n); si no viene, la categoría de Google como antes
  const categoria = (d.rubroInfo && d.rubroInfo.rubro) || (Array.isArray(gbp.categorias) && gbp.categorias[0]) || '';
  const sitioLegible = !(d.sitioWeb && d.sitioWeb.legible === false);
  const rating = Number.isFinite(Number(gbp.rating)) && Number(gbp.rating) > 0 ? Number(gbp.rating) : null;
  const resenas = Number(gbp.resenas) || 0;
  const competidores = (Array.isArray(d.competidores) ? d.competidores : [])
    .filter((c) => c && c.nombre)
    .slice(0, 3);
  return { d, gbp, scores, categoria, sitioLegible, rating, resenas, competidores };
}

// Resultado de cada IA. "consultada:false" = ese día no se pudo consultar en vivo
// (el flujo usó una estimación): en el resumen al cliente NO se presenta como hecho.
// Se conserva la lista COMPLETA de cada IA en su orden real; las entradas que son el
// propio negocio se marcan (no se borran), así la numeración coincide con el puesto.
// Algunas respuestas de IA traen subtítulos ("Dónde buscar opciones…", "Cómo evaluar…")
// en lugar de nombres de negocios: esos no se muestran como "recomendados".
function pareceNegocio(n) {
  const t = String(n || '').trim();
  if (!t || /\?/.test(t) || /:$/.test(t)) return false;
  const l = t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/^(como|donde|que|cual|cuales|cuanto|cuando|por que|para que|tips?|consejos?|opciones|recomendaci|pasos?|guia|factores|aspectos|preguntas|resumen|conclusi|nota|importante|ten en cuenta|alternativas|otras?|busca|buscar|evalua|compara|considera)\b/.test(l)) return false;
  if (t.split(/\s+/).length > 8) return false;
  return true;
}
function esDominio(n) { return /^[a-z0-9.-]+\.[a-z]{2,}(\.[a-z]{2})?\/?$/i.test(String(n || '').trim()); }

function estadoIA(a, clave, nombre, empresaNorm) {
  const est = (a.esEstimacionPorProveedor || {})[clave];
  const aparece = a[`${clave}_aparece`];
  const posicion = Number(a[`${clave}_posicion`]) || null;
  const consultada = (est === false || (est === undefined && a.esEstimacion === false)) && typeof aparece === 'boolean';
  const lista = (Array.isArray(a[`${clave}_top3`]) ? a[`${clave}_top3`] : []).filter(pareceNegocio).slice(0, 3).map((n) => {
    const nn = normalizar(n);
    const esCliente = !!(empresaNorm && nn && (nn === empresaNorm || nn.includes(empresaNorm)));
    // Mismo nombre de marca pero sin la sede (ej. "Domino's Pizza" para "Domino's Pizza Lago")
    const esMarca = !esCliente && !!(empresaNorm && nn.length >= 6 && empresaNorm.startsWith(nn));
    // Si la IA SÍ te nombró (N14b detecta nombres parciales, ej. "Aberturas Godoy" para
    // "Aberturas Godoy Oscar"), ese ítem eres tú: se marca "vos", no "marca".
    if (esMarca && aparece === true) return { nombre: n, esCliente: true, esMarca: false };
    return { nombre: n, esCliente, esMarca };
  });
  const apareceReal = aparece === true;
  return {
    clave, nombre, consultada,
    aparece: apareceReal,
    recomienda: apareceReal && !!posicion,
    posicion,
    lista,
    soloMarca: consultada && !apareceReal && lista.some((x) => x.esMarca),
  };
}

// Directorios que en realidad son IA: se muestran en la sección de IA, no como "directorio faltante",
// para no contradecir lo que la propia IA respondió.
const ES_DIR_IA = /openai|chatgpt|alexa|\bdola\b/i;
const NOMBRE_DIR = { 'Google Business Profile': 'Google Maps' };

function hayWeb(ctx) {
  const { d, gbp, sitioLegible } = ctx;
  // N4 inventa una URL (www.nombre.com) cuando ni el formulario ni Google traen web:
  // si además no se pudo leer, no hay evidencia de que el sitio exista.
  if (gbp.urlAutoGenerada === true && !sitioLegible) return false;
  if (!d.siteUrl && !d.website) return null; // dato desconocido: no se afirma nada
  return true;
}

// ─── fortalezas y brechas (todo derivado de datos reales) ─────
function construirHallazgos(ctx, voz) {
  const { d, gbp, scores, sitioLegible, rating, resenas, competidores, ias } = ctx;
  const fuertes = [];
  const brechas = [];
  const maxResenasComp = competidores.reduce((m, c) => Math.max(m, Number(c.resenas) || 0), 0);
  const ps = d.pagespeed || {};
  const conv = d.conversion || {};
  const ha = d.htmlAnalysis || {};
  const yx = d.yextScan || {};
  const pubReal = (d.publicidad && d.publicidad.publicidadReal) || d.publicidadReal || null;
  const web = hayWeb(ctx);
  const iasConsultadas = ias.filter((x) => x.consultada);
  const iasQueNombran = iasConsultadas.filter((x) => x.aparece);
  const nombresIA = unir(iasQueNombran.map((x) => x.nombre));

  // Fortalezas, en orden de impacto para el cliente
  if (rating !== null && rating >= 4.3) fuertes.push(`Calificación de ${dec1(rating)} estrellas: igual o mejor que el promedio de los negocios que ChatGPT recomienda (4,3)`);
  if (resenas >= 50) {
    if (competidores.length && resenas > maxResenasComp) fuertes.push(`${num(resenas)} reseñas en Google: más que tu competencia directa`);
    else fuertes.push(`${num(resenas)} reseñas en Google: una base sólida de confianza`);
  }
  if (iasQueNombran.length) fuertes.push(`${nombresIA} ya ${iasQueNombran.length > 1 ? 'te incluyen' : 'te incluye'} en sus respuestas`);
  if (gbp.encontrado && gbp.reclamado) fuertes.push('Ficha de Google verificada por el negocio');
  if (pubReal && ((pubReal.google && pubReal.google.tieneAdsActivos) || (pubReal.meta && pubReal.meta.tieneAdsActivos))) {
    fuertes.push(`Anuncios activos en ${unir([(pubReal.google && pubReal.google.tieneAdsActivos) ? 'Google' : null, (pubReal.meta && pubReal.meta.tieneAdsActivos) ? 'Facebook e Instagram' : null])}`);
  }
  if (web && sitioLegible && ps.disponible && Number(ps.scorePerformance) >= 70) fuertes.push('Tu web carga rápido en el celular');
  if (yx.disponible && Number(yx.scorePrioritarios) >= 70) fuertes.push(`Presente en ${num(yx.prioritariosPresentes)} de ${num(yx.prioritariosTotal)} directorios clave`);
  if ((Number(scores.redes) || 0) >= 70) fuertes.push('Buena presencia en redes sociales');
  if (web && sitioLegible && (conv.whatsappDetectado || conv.chatDetectado)) fuertes.push('Los clientes te pueden escribir al instante desde tu web');
  if (d.dominio && Number(d.dominio.antiguedadAnios) >= 5) fuertes.push(`Dominio web con ${num(d.dominio.antiguedadAnios)} años de trayectoria`);
  if (gbp.encontrado && fuertes.length < 3) fuertes.push(`Tu negocio ya aparece en Google Maps${resenas > 0 && resenas < 50 ? ` con ${num(resenas)} reseña${resenas === 1 ? '' : 's'}` : ''}`);
  if (web && sitioLegible && ((d.construccion && d.construccion.ssl) || String(d.siteUrl || d.website || '').startsWith('https://'))) fuertes.push('Sitio web seguro (con candado)');

  // Brechas: qué le está costando clientes, con su consecuencia. Cada una lleva un id
  // que decide el "próximo paso" (nunca se deduce del texto).
  if (iasConsultadas.length && !iasQueNombran.length) {
    const soloMarca = iasConsultadas.some((x) => x.soloMarca);
    brechas.push(soloMarca
      ? { id: 'ia', t: 'Ninguna IA recomienda esta sede', c: 'Como mucho nombran la marca en general, no esta ubicación' }
      : { id: 'ia', t: 'Ninguna IA te nombra hoy', c: 'Cuando alguien pide una recomendación, nombran a otros negocios' });
  }
  if (web === false) brechas.push({ id: 'web', t: 'No encontramos un sitio web de tu negocio', c: 'Las IA y Google tienen menos información para recomendarte' });
  if (rating !== null && rating < 4.3) {
    brechas.push({ id: 'resenas', t: `Calificación de ${dec1(rating)} estrellas, debajo de 4,3`, c: 'Los negocios que ChatGPT recomienda tienen en promedio 4,3 estrellas' });
  }
  const lider = competidores.reduce((a, b) => ((Number(b.resenas) || 0) > (Number(a && a.resenas) || 0) ? b : a), null);
  if (lider && (Number(lider.resenas) || 0) > resenas * 1.2) {
    const veces = resenas > 0 ? (Number(lider.resenas) / resenas) : null;
    brechas.push({ id: 'resenas', t: `${lider.nombre} tiene ${veces && veces >= 2 ? `${veces >= 10 ? num(Math.round(veces)) : dec1(veces)} veces` : `${num(Number(lider.resenas) - resenas)}`} más reseñas`, c: 'Más reseñas significa más confianza para Google y para las IA' });
  }
  if (web && sitioLegible && conv && (conv.whatsappDetectado === false || conv.chatDetectado === false) && !(conv.whatsappDetectado || conv.chatDetectado)) {
    brechas.push({ id: 'chat', t: 'Tu web no tiene WhatsApp ni chat', c: 'Quien te visita no tiene cómo escribirte en el momento' });
  }
  if (web && sitioLegible && ps.disponible && Number(ps.scorePerformance) < 50) {
    brechas.push({ id: 'velocidad', t: 'Tu web carga lento en el celular', c: '73% de las búsquedas locales empiezan en el celular' });
  }
  if (pubReal && pubReal.google && pubReal.meta && pubReal.google.tieneAdsActivos === false && pubReal.meta.tieneAdsActivos === false) {
    brechas.push({ id: 'ads', t: 'Sin anuncios activos en Google, Facebook ni Instagram', c: `Quien busca hoy lo que ${voz('vendes', 'vendés')} puede terminar con tu competencia` });
  }
  if (yx.disponible) {
    const faltan = (Array.isArray(yx.ausentes) ? yx.ausentes : [])
      .filter((x) => x && x.prioridad === 'alta' && !ES_DIR_IA.test(x.nombre || ''))
      .map((x) => NOMBRE_DIR[x.nombre] || x.nombre).slice(0, 2);
    if (faltan.length) brechas.push({ id: 'directorios', t: `No ${voz('apareces', 'aparecés')} en ${unir(faltan)}`, c: 'Son directorios de los que se alimentan los mapas y los asistentes' });
  }
  const noEnl = (d.redes && Array.isArray(d.redes.noEnlazadas)) ? d.redes.noEnlazadas : [];
  if (noEnl.length) brechas.push({ id: 'redes', t: `${unir(noEnl.slice(0, 2))} sin enlazar desde tu web ni tu ficha`, c: 'Quien te encuentra en Google no llega a tus redes' });
  if (web && sitioLegible && ha.schemaLB === false) {
    brechas.push({ id: 'ia', t: 'Tu web no tiene la "ficha técnica" que leen las IA', c: `Sin ella, las IA tienen que adivinar qué ${voz('vendes', 'vendés')} y dónde ${voz('estás', 'estás')}` });
  }

  return { fuertes: fuertes.slice(0, 3), brechas, iasConsultadas, iasQueNombran, lider, web };
}

// ─── piezas visuales ──────────────────────────────────────────
function anilloScore(score, size) {
  const sinDato = !Number.isFinite(Number(score)) || score === null || score === undefined;
  const t = tier(sinDato ? null : score);
  const r = 44, circ = 2 * Math.PI * r;
  const pct = sinDato ? 0 : Math.max(0, Math.min(100, Number(score)));
  return `<svg width="${size}" height="${size}" viewBox="0 0 110 110">
    <circle cx="55" cy="55" r="${r}" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="11"/>
    ${sinDato ? '' : `<circle cx="55" cy="55" r="${r}" fill="none" stroke="${t.hex}" stroke-width="11" stroke-linecap="round"
      stroke-dasharray="${(pct / 100) * circ} ${circ}" transform="rotate(-90 55 55)"/>`}
    <text x="55" y="59" text-anchor="middle" font-size="31" font-weight="800" fill="#fff" font-family="Plus Jakarta Sans,sans-serif">${sinDato ? '—' : esc(pct)}</text>
    <text x="55" y="76" text-anchor="middle" font-size="10" fill="rgba(255,255,255,.7)" font-family="DM Sans,sans-serif">de 100</text>
  </svg>`;
}
function estrellas(rating) {
  if (rating === null) return '';
  return [1, 2, 3, 4, 5].map((i) => {
    const f = Math.max(0, Math.min(1, rating - (i - 1)));
    return `<svg width="13" height="13" viewBox="0 0 24 24" class="ic"><defs><clipPath id="rs${i}"><rect width="${f * 24}" height="24"/></clipPath></defs>
      <path d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3-5.8 3 1.1-6.5-4.7-4.6 6.5-.9z" fill="rgba(255,255,255,.25)"/>
      <path d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3-5.8 3 1.1-6.5-4.7-4.6 6.5-.9z" fill="${C.gold}" clip-path="url(#rs${i})"/></svg>`;
  }).join('');
}
function fotoCliente(img, empresa) {
  const src = (img && (img.foto_gbp || img.og_image || img.logo_cliente)) || null;
  const inicial = esc(String(empresa || '?').trim().charAt(0).toUpperCase());
  if (!src) return `<div class="foto foto-vacia">${inicial}</div>`;
  return `<div class="foto"><img src="${esc(src)}" alt="" onerror="this.parentNode.classList.add('foto-vacia');this.parentNode.innerHTML='${inicial}'"/></div>`;
}
function seccionTitulo(num_, titulo, icono) {
  return `<div class="sec-head"><span class="sec-num">${num_}</span><span class="sec-title">${titulo}</span>${icono ? `<span class="sec-ico">${icono}</span>` : ''}</div>`;
}
function statTile(s, oscuro) {
  return `<div class="stat ${oscuro ? 'stat-dark' : ''}"><div class="stat-n">${esc(s.n)}${s.estrella ? `<svg width="20" height="20" viewBox="0 0 24 24" style="margin-left:3px;vertical-align:-1px"><path d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3-5.8 3 1.1-6.5-4.7-4.6 6.5-.9z" fill="${oscuro ? '#FFD27A' : C.purple}"/></svg>` : ''}</div><div class="stat-t">${esc(s.t)}</div><div class="stat-s">${esc(s.s)}</div></div>`;
}

// ─── PÁGINA 1 ─────────────────────────────────────────────────
function pagina1(ctx, voz) {
  const { d, scores, categoria, rating, resenas, ias, hall } = ctx;
  const gRaw = scores.global;
  const tieneGlobal = gRaw !== null && gRaw !== undefined && Number.isFinite(Number(gRaw));
  const global = tieneGlobal ? Number(gRaw) : null;
  const gT = tier(global);
  const fecha = d.fechaGeneracion || new Date().toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });

  const barras = MODULOS.map((m) => {
    const v = scores[m.key];
    const val = (v !== null && v !== undefined && Number.isFinite(Number(v))) ? Math.max(0, Math.min(100, Number(v))) : null;
    const t = tier(val);
    return `<div class="mod">
      <div class="mod-l">${esc(m.label)}</div>
      <div class="mod-track"><div class="mod-fill" style="width:${val === null ? 0 : Math.max(val, 3)}%;background:${t.hex}"></div></div>
      <div class="mod-v" style="color:${t.hex}">${val === null ? '—' : val}</div>
    </div>`;
  }).join('');

  const fuertesHtml = hall.fuertes.length
    ? hall.fuertes.map((f) => `<li>${I.check(C.teal)}<span>${esc(f)}</span></li>`).join('')
    : `<li>${I.dash(C.muted)}<span>Todavía no hay fortalezas claras: es el mejor momento para construirlas</span></li>`;
  const brechasHtml = hall.brechas.length
    ? hall.brechas.slice(0, 3).map((b) => `<li>${I.cross(C.red)}<span><strong>${esc(b.t)}</strong><em>${esc(b.c)}</em></span></li>`).join('')
    : tieneGlobal
      ? `<li>${I.check(C.teal)}<span><strong>No encontramos brechas importantes</strong><em>El reto es mantener la ventaja</em></span></li>`
      : `<li>${I.dash(C.muted)}<span><strong>Faltan datos para evaluarlo</strong><em>Lo revisamos juntos en la reunión</em></span></li>`;

  // Bloque IA: "te nombra" = aparece en la respuesta; "te recomienda · puesto N" = aparece en la lista
  const consultadas = hall.iasConsultadas;
  const nombran = hall.iasQueNombran;
  let tituloIA;
  let claseIA;
  if (!consultadas.length) { tituloIA = 'Hoy no pudimos consultar a las IA en vivo'; claseIA = 'ia-neutro'; }
  else if (!nombran.length) {
    tituloIA = consultadas.some((x) => x.soloMarca)
      ? 'Ninguna IA recomendó esta sede: como mucho nombran la marca en general'
      : `Ninguna de las IA consultadas te nombró: hoy nombran a otros negocios`;
    claseIA = 'ia-mal';
  } else if (nombran.length === consultadas.length) {
    tituloIA = `${consultadas.length === 3 ? 'Las 3 IA' : 'Las IA consultadas'} te incluyen en sus respuestas: una ventaja que pocos negocios tienen`;
    claseIA = 'ia-bien';
  } else { tituloIA = `${nombran.length} de ${consultadas.length} IA te incluyen: ${voz('estás', 'estás')} a mitad de camino`; claseIA = 'ia-medio'; }

  const tarjetasIA = ias.map((x) => {
    let estado;
    if (!x.consultada) estado = `<span class="pill pill-gris">${I.dash(C.muted)} No se pudo consultar hoy</span>`;
    else if (x.recomienda) estado = `<span class="pill pill-ok">${I.check(C.teal)} Te recomienda · puesto ${x.posicion}</span>`;
    else if (x.aparece) estado = `<span class="pill pill-ok">${I.check(C.teal)} Te menciona</span>`;
    else if (x.soloMarca) estado = `<span class="pill pill-medio">${I.warn(C.orange)} Nombró la marca, no esta sede</span>`;
    else estado = `<span class="pill pill-mal">${I.cross(C.red)} No te menciona</span>`;
    let lista;
    if (x.consultada && x.lista.length) {
      const etiqueta = x.aparece ? 'Su lista:' : 'Recomendó en tu lugar:';
      lista = `<div class="ia-lbl">${etiqueta}</div><ol class="ia-top">${x.lista.map((n, i) => `<li class="${n.esCliente ? 'ia-yo' : ''}"><span class="ia-pos">${i + 1}</span><span class="ia-nom">${esc(n.nombre)}</span>${n.esCliente ? `<span class="ia-tag">${voz('tú', 'vos')}</span>` : n.esMarca ? '<span class="ia-tag ia-tag-m">marca</span>' : ''}</li>`).join('')}</ol>`;
    } else {
      lista = `<div class="ia-lbl ia-lbl-vacio">${x.consultada ? 'No dio una lista de negocios' : 'Sin respuesta de esta plataforma'}</div>`;
    }
    return `<div class="ia-card"><div class="ia-name"><span class="ia-dot ia-dot-${x.clave}">${esc(x.nombre.charAt(0))}</span>${esc(x.nombre)}</div>${estado}${lista}</div>`;
  }).join('');

  const pregunta = (d.aiso && d.aiso.pregunta) || '';
  const nombresConsultadas = unir(consultadas.map((x) => x.nombre));
  const metaHero = [capitalizar(categoria) || 'Negocio local', (d.rubroInfo && d.rubroInfo.localidad) || d.ciudad || ''].filter(Boolean).join(' · ');

  return `
  <section class="pg">
    <header class="hero">
      <div class="hero-top">
        <img class="hero-logo" src="${LOGO_GURU}" alt="Guru"/>
        <div class="hero-fecha">${esc(fecha)}</div>
      </div>
      <div class="hero-body">
        ${fotoCliente(d.imagenes, d.empresa)}
        <div class="hero-info">
          <div class="hero-eyebrow">Diagnóstico de tu negocio actual</div>
          <div class="hero-empresa">${esc(d.empresa)}</div>
          <div class="hero-meta">${esc(metaHero)}</div>
          ${rating !== null ? `<div class="hero-rating">${estrellas(rating)} <strong>${dec1(rating)}</strong> <span>(${num(resenas)} reseña${resenas === 1 ? '' : 's'} en Google)</span></div>` : '<div class="hero-rating"><span>Sin calificación en Google todavía</span></div>'}
        </div>
        <div class="hero-score">
          ${anilloScore(global, 112)}
          <div class="hero-tier" style="color:${({ [C.teal]: '#5FE0CF', [C.gold]: '#FFD27A', [C.orange]: '#FFB37A', [C.red]: '#FF8FA3' })[gT.hex] || 'rgba(255,255,255,.75)'}">${esc(tieneGlobal ? globalTierLabel(global) : 'Sin datos suficientes')}</div>
        </div>
      </div>
    </header>

    <div class="cuerpo">
      <div class="blk">
      ${seccionTitulo(1, 'Diagnóstico general', I.chart(C.purple))}
      <p class="sec-sub">Revisamos 7 frentes de tu presencia digital. Cada barra va de 0 a 100.</p>
      <div class="diag">
        <div class="diag-mods">${barras}
          <div class="leyenda"><span><i style="background:${C.red}"></i>Crítico</span><span><i style="background:${C.orange}"></i>Mejorable</span><span><i style="background:${C.gold}"></i>Bueno</span><span><i style="background:${C.teal}"></i>Excelente</span></div>
        </div>
        <div class="diag-listas">
          <div class="lista lista-ok"><div class="lista-h">${I.check(C.teal)} Lo que ya ${voz('haces', 'hacés')} bien</div><ul>${fuertesHtml}</ul></div>
          <div class="lista lista-mal"><div class="lista-h">${I.warn(C.red)} Lo que te está costando clientes</div><ul>${brechasHtml}</ul></div>
        </div>
      </div>
      </div>

      <div class="blk">
      ${seccionTitulo(2, '¿Te recomiendan las inteligencias artificiales?', I.sparkle(C.purple))}
      ${pregunta ? `<div class="pregunta">${I.chat(C.purple)}<span>${consultadas.length ? `Le preguntamos hoy a ${esc(nombresConsultadas)}` : 'Esta es la pregunta que usamos'}: <strong>“${esc(pregunta)}”</strong></span></div>` : ''}
      <div class="ia-titular ${claseIA}">${esc(tituloIA)}</div>
      <div class="ia-grid">${tarjetasIA}</div>
      <div class="ia-stats">
        ${statTile(STATS.iaUso, true)}
        ${statTile(STATS.chatgpt12, true)}
        ${statTile(STATS.estrellas43, true)}
      </div>
      </div>
    </div>
    ${pie(1, d)}
  </section>`;
}

// ─── PÁGINA 2 ─────────────────────────────────────────────────
function bloqueCompetencia(ctx, voz) {
  const { d, rating, resenas, competidores, hall } = ctx;
  if (!competidores.length) return '';
  const filas = [{ nombre: d.empresa, rating, resenas, web: hall.web, tu: true },
    ...competidores.map((c) => ({ nombre: c.nombre, rating: Number(c.rating) || null, resenas: Number(c.resenas) || 0, web: typeof c.tieneWebsite === 'boolean' ? c.tieneWebsite : null }))];
  const max = Math.max(1, ...filas.map((f) => f.resenas || 0));
  const icoWeb = (w) => (w === true ? I.check(C.teal) : w === false ? I.cross(C.red) : I.dash(C.muted));
  const rows = filas.map((f) => `
    <div class="comp-row ${f.tu ? 'comp-tu' : ''}">
      <div class="comp-n"><span class="comp-nom">${esc(f.nombre)}</span>${f.tu ? `<span class="tag-tu">${voz('tú', 'vos')}</span>` : ''}</div>
      <div class="comp-bar"><div style="width:${Math.max(3, Math.round(((f.resenas || 0) / max) * 100))}%;background:${f.tu ? C.red : C.purple}"></div></div>
      <div class="comp-res">${num(f.resenas)} <span>reseñas</span></div>
      <div class="comp-rat">${f.rating !== null ? `${I.star()} ${dec1(f.rating)}` : '—'}</div>
      <div class="comp-web">${icoWeb(f.web)}</div>
    </div>`).join('');

  // Una conclusión honesta, coherente con el bloque de IA
  const lider = competidores.reduce((a, b) => ((Number(b.resenas) || 0) > (Number(a.resenas) || 0) ? b : a), competidores[0]);
  const maxComp = Number(lider.resenas) || 0;
  const mejorRating = competidores.reduce((a, b) => ((Number(b.rating) || 0) > (Number(a.rating) || 0) ? b : a), competidores[0]);
  const retoIA = hall.iasQueNombran.length ? 'El reto es mantener esa ventaja.' : 'El reto es convertir esa ventaja en recomendaciones de las IA.';
  let conclusion;
  if (maxComp > resenas * 1.2 && maxComp > 0) {
    conclusion = `<strong>${esc(lider.nombre)}</strong> te supera en reseñas. Pedir una reseña a cada cliente satisfecho es la forma más rápida de cerrar esa distancia.`;
  } else if (resenas === 0 && maxComp === 0) {
    conclusion = `Ni ${voz('tú', 'vos')} ni tu competencia directa tienen todavía reseñas suficientes: el primero que las consiga se lleva la confianza de Google y de las IA.`;
  } else if (resenas < maxComp) {
    conclusion = `${voz('Estás', 'Estás')} parejo en reseñas con <strong>${esc(lider.nombre)}</strong>. Unas pocas reseñas más por mes pueden ponerte adelante.`;
  } else if (rating !== null && (Number(mejorRating.rating) || 0) >= rating + 0.2) {
    conclusion = `${voz('Lideras', 'Liderás')} en cantidad de reseñas, pero <strong>${esc(mejorRating.nombre)}</strong> tiene mejor calificación (${dec1(mejorRating.rating)} estrellas). Responder las reseñas y cuidar la experiencia sube ese número.`;
  } else {
    conclusion = `Hoy ${voz('lideras', 'liderás')} en reseñas frente a tu competencia directa en Google. ${retoIA}`;
  }
  return `<div class="blk">
    ${seccionTitulo(ctx.sig(), `${voz('Tú', 'Vos')} frente a tu competencia en Google`, I.trophy(C.purple))}
    <div class="comp">
      <div class="comp-head"><div class="comp-n">Negocio</div><div class="comp-bar"></div><div class="comp-res">Reseñas</div><div class="comp-rat">Calif.</div><div class="comp-web">Web</div></div>
      ${rows}
    </div>
    <div class="conclusion">${I.arrow(C.purple)}<span>${conclusion}</span></div></div>`;
}

function bloquePresencia(ctx, voz) {
  const { d } = ctx;
  const yx = d.yextScan || {};
  const redes = (d.redes && d.redes.detalle) || null;
  const partes = [];

  if (yx.disponible) {
    const prioritarios = [...(yx.presentes || []), ...(yx.ausentes || [])]
      .filter((x) => x && x.prioridad === 'alta' && !ES_DIR_IA.test(x.nombre || ''))
      .sort((a, b) => (a.estado === 'LISTING_FOUND' ? -1 : 1) - (b.estado === 'LISTING_FOUND' ? -1 : 1))
      .slice(0, 6);
    const pres = Number(yx.cantidadPresentes) || 0;
    const tot = Number(yx.totalVerificables) || 0;
    const pct = tot ? Math.round((pres / tot) * 100) : 0;
    const hex = pct >= 70 ? C.teal : pct >= 40 ? C.gold : C.red;
    const r = 30, circ = 2 * Math.PI * r;
    partes.push(`<div class="pres-col">
      <div class="pres-h">Directorios y mapas</div>
      <div class="dir-top">
        <svg width="74" height="74" viewBox="0 0 74 74"><circle cx="37" cy="37" r="${r}" fill="none" stroke="${C.border}" stroke-width="8"/><circle cx="37" cy="37" r="${r}" fill="none" stroke="${hex}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(pct / 100) * circ} ${circ}" transform="rotate(-90 37 37)"/><text x="37" y="42" text-anchor="middle" font-size="15" font-weight="800" fill="${C.text}" font-family="Plus Jakarta Sans,sans-serif">${pct}%</text></svg>
        <div class="dir-txt">${voz('Apareces', 'Aparecés')} en <strong>${num(pres)} de ${num(tot)}</strong> directorios que verificamos. Cada uno con tus datos correctos es una puerta más para que te encuentren.</div>
      </div>
      ${prioritarios.length ? `<div class="chips">${prioritarios.map((x) => `<span class="chip ${x.estado === 'LISTING_FOUND' ? 'chip-ok' : 'chip-no'}">${x.estado === 'LISTING_FOUND' ? I.check(C.teal) : I.cross(C.red)}${esc(NOMBRE_DIR[x.nombre] || x.nombre)}</span>`).join('')}</div>` : ''}
    </div>`);
  }

  if (redes) {
    const orden = [['facebook', 'Facebook'], ['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['youtube', 'YouTube'], ['linkedin', 'LinkedIn']];
    const filas = orden.map(([k, nombre]) => {
      const r = redes[k] || {};
      let ico; let txt;
      if (r.estado === 'enlazada') { ico = I.check(C.teal); txt = 'Enlazada'; }
      else if (r.estado === 'no_enlazada') { ico = I.warn(C.orange); txt = 'Existe, pero no está enlazada'; }
      else if (r.estado === 'sin_verificar') { ico = I.warn(C.orange); txt = 'Encontrada, sin confirmar enlace'; }
      else if (r.estado === 'no_encontrada') { ico = I.cross(C.red); txt = 'No la encontramos'; }
      else { ico = I.dash(C.muted); txt = 'Sin verificar'; }
      const seg = Number(r.seguidores) > 0 ? ` · ${num(r.seguidores)} seguidores` : '';
      return `<div class="red-row">${ico}<span class="red-n">${nombre}</span><span class="red-t">${txt}${seg}</span></div>`;
    }).join('');
    partes.push(`<div class="pres-col"><div class="pres-h">Redes sociales</div><div class="redes-filas">${filas}</div></div>`);
  }

  if (!partes.length) return '';
  return `<div class="blk">${seccionTitulo(ctx.sig(), '¿Dónde te encuentran tus clientes?', I.pin(C.purple))}
    <div class="pres ${partes.length === 1 ? 'pres-1' : ''}">${partes.join('')}</div></div>`;
}

function bloquePublicidad(ctx, voz) {
  const { d } = ctx;
  const pub = d.publicidad || {};
  const real = pub.publicidadReal || d.publicidadReal || null;
  const plataformas = [
    { nombre: 'Google', r: real && real.google, det: pub.googleAdsDetectado, cant: real && real.google ? real.google.cantidadAnunciosPorDominio : null },
    { nombre: 'Facebook e Instagram', r: real && real.meta, det: pub.metaAdsDetectado, cant: real && real.meta ? real.meta.cantidadAnuncios : null },
    { nombre: 'TikTok', r: real && real.tiktok, det: null, cant: real && real.tiktok ? real.tiktok.cantidadAnuncios : null },
  ];
  // Un solo cálculo de estado por plataforma: lo usan la tarjeta y la nota.
  const estados = plataformas.map((p) => {
    if (p.r && typeof p.r.tieneAdsActivos === 'boolean') return p.r.tieneAdsActivos ? 'activo' : 'inactivo';
    if (p.det === true) return 'senal';
    if (p.det === false) return 'inactivo';
    return 'sin';
  });
  const tiles = plataformas.map((p, i) => {
    const e = estados[i];
    let cls; let ico; let txt;
    if (e === 'activo') { cls = 'ad-ok'; ico = I.check(C.teal); txt = Number(p.cant) > 0 ? `${num(p.cant)} anuncio${Number(p.cant) === 1 ? '' : 's'} activo${Number(p.cant) === 1 ? '' : 's'}` : 'Anuncios activos'; }
    else if (e === 'senal') { cls = 'ad-ok'; ico = I.check(C.teal); txt = 'Hay señales de campañas'; }
    else if (e === 'inactivo') { cls = 'ad-no'; ico = I.cross(C.red); txt = 'Sin anuncios activos'; }
    else { cls = 'ad-na'; ico = I.dash(C.muted); txt = 'Sin datos'; }
    return `<div class="ad ${cls}">${ico}<div><div class="ad-n">${p.nombre}</div><div class="ad-t">${txt}</div></div></div>`;
  }).join('');
  const algunoActivo = estados.some((e) => e === 'activo' || e === 'senal');
  const hayDatos = estados.some((e) => e !== 'sin');
  const nota = !hayDatos
    ? 'Hoy no pudimos verificar tus anuncios: lo revisamos juntos en la reunión.'
    : algunoActivo
      ? `Ya ${voz('inviertes', 'invertís')} en publicidad: el siguiente paso es medir qué campaña trae clientes y cuál no.`
      : `Sin anuncios, ${voz('dependes', 'dependés')} solo de que te encuentren. La publicidad pone tu negocio frente a quien está buscando hoy.`;
  return `<div class="blk">${seccionTitulo(ctx.sig(), `¿Estás invirtiendo donde está tu cliente?`, I.megaphone(C.purple))}
    <div class="ads">${tiles}</div>
    <div class="nota-ad">${esc(nota)}</div></div>`;
}

function bloqueSector(ctx) {
  const sector = detectarSector(ctx.categoria);
  const propios = sector ? sector.stats : [];
  const relleno = [STATS.tresOMenos, STATS.rechazoResenas, STATS.leenResenas];
  const stats = [...propios, ...relleno].slice(0, 3);
  const titulo = sector ? `Lo que dicen los datos del sector ${sector.nombre}` : 'Lo que dicen los datos sobre cómo eligen tus clientes';
  return `<div class="blk">${seccionTitulo(ctx.sig(), titulo, I.chart(C.purple))}
    <div class="sector">${stats.map((s) => statTile(s, false)).join('')}</div></div>`;
}

// Próximos pasos: se eligen por el id de cada brecha (nunca por el texto).
const PASOS_POR_ID = {
  ia: 'Preparar tu negocio para que las IA te encuentren y te recomienden',
  web: 'Crear un sitio web preparado para Google y para las IA',
  resenas: 'Poner en marcha un sistema para conseguir más y mejores reseñas',
  chat: 'Sumar WhatsApp o chat a tu web para no perder a quien te visita',
  velocidad: 'Acelerar tu web en el celular',
  ads: 'Activar campañas en Google y en Facebook e Instagram con presupuesto controlado',
  directorios: 'Publicar tus datos correctos en los directorios que alimentan mapas y asistentes',
  redes: 'Conectar tus redes con tu web y tu ficha de Google',
};
function pasos(ctx) {
  const out = [];
  ctx.hall.brechas.forEach((b) => {
    const p = PASOS_POR_ID[b.id];
    if (p && !out.includes(p)) out.push(p);
  });
  ['Revisar juntos este diagnóstico y priorizar lo que más impacto tiene', 'Mantener tu ficha de Google activa con fotos y publicaciones', 'Medir cada mes cómo crece tu visibilidad']
    .forEach((p) => { if (out.length < 3 && !out.includes(p)) out.push(p); });
  return out.slice(0, 3);
}

function pagina2(ctx, voz) {
  const { d, hall, ias } = ctx;
  const nombreV = (d.nombreVendedor || '').trim();
  const email = (d.emailVendedor || '').trim();
  const pasosHtml = pasos(ctx).map((p, i) => `<li><span class="paso-n">${i + 1}</span><span>${esc(p)}</span></li>`).join('');
  const asunto = encodeURIComponent(`Diagnóstico de ${d.empresa || 'mi negocio'}`);
  const empresa = esc(d.empresa || 'tu negocio');

  // Gancho personalizado con la brecha principal ya calculada
  const primerRival = (() => {
    for (const x of ias) { const r = (x.lista || []).find((n) => !n.esCliente && !n.esMarca && !esDominio(n.nombre)); if (x.consultada && !x.aparece && r) return r.nombre; }
    return hall.lider && hall.lider.nombre;
  })();
  let gancho;
  if (hall.iasConsultadas.length && !hall.iasQueNombran.length) {
    gancho = `Te mostramos el plan para que las IA recomienden a ${empresa}${primerRival ? ` y no a ${esc(primerRival)}` : ''}.`;
  } else if (hall.iasQueNombran.length) {
    gancho = `Te mostramos cómo mantener la ventaja de ${empresa} y crecer donde todavía hay espacio.`;
  } else {
    gancho = `Te mostramos el plan para que ${empresa} gane más clientes desde Google y las IA.`;
  }

  return `
  <section class="pg">
    <header class="mini">
      <img class="mini-logo" src="${LOGO_GURU}" alt="Guru"/>
      <div class="mini-t">${esc(d.empresa)}</div>
    </header>
    <div class="cuerpo cuerpo-2">
      ${bloqueCompetencia(ctx, voz)}
      ${bloquePresencia(ctx, voz)}
      ${bloquePublicidad(ctx, voz)}
      ${bloqueSector(ctx)}
      <div class="blk cta">
        <div class="cta-izq">
          <div class="cta-h">${I.rocket('#FFD27A')} Tus próximos 3 pasos</div>
          <ol class="pasos">${pasosHtml}</ol>
        </div>
        <div class="cta-der">
          <div class="cta-k">${voz('Agenda', 'Agendá')} una llamada de 20 minutos</div>
          <div class="cta-v">${esc(nombreV || 'Guru Soluciones')}</div>
          ${nombreV ? '<div class="cta-r">Asesor de Guru Soluciones</div>' : ''}
          <div class="cta-small">${gancho}</div>
          ${email ? `<a class="cta-mail" href="mailto:${esc(email)}?subject=${asunto}">${I.mail(C.navy)} ${esc(email)}</a>
          <div class="cta-small2">${voz('Responde', 'Respondé')} este correo o ${voz('escríbeme', 'escribime')} directamente.</div>` : ''}
        </div>
      </div>
    </div>
    ${pie(2, d, ctx)}
  </section>`;
}

function pie(n, d, ctx) {
  const fuentes = n === 2
    ? 'Fuentes de las estadísticas: estudios 2024-2026 de BrightLocal, SOCi, DoorDash, Reputation, rater8, Zenoti, Cox Automotive, Urban Science, Phocuswright, NAR y Scorpion, hechos con consumidores de EE. UU.; se usan como referencia de tendencia. Los datos de tu negocio salen de consultas automáticas hechas el día del diagnóstico.'
    : 'Datos de tu negocio obtenidos el día del diagnóstico a partir de Google, tu sitio web, directorios, bibliotecas de anuncios y consultas a asistentes de inteligencia artificial.';
  return `<footer class="pie"><div class="pie-f">${esc(fuentes)}</div><div class="pie-d"><img src="${LOGO_GURU}" alt="Guru"/><span>${n}/2</span></div></footer>`;
}

// ─── función principal ────────────────────────────────────────
function generateResumenHtml(raw) {
  const base = prepararDatos(raw);
  const voz = crearVoz(base.d.pais);
  const empresaNorm = normalizar(base.d.empresa);
  const a = base.d.aiso || {};
  const ias = [estadoIA(a, 'chatgpt', 'ChatGPT', empresaNorm), estadoIA(a, 'gemini', 'Gemini', empresaNorm), estadoIA(a, 'claude', 'Claude', empresaNorm)];
  let numSeccion = 2;
  const ctx = { ...base, ias, sig: () => ++numSeccion };
  ctx.hall = construirHallazgos(ctx, voz);

  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="UTF-8">
<title>Diagnóstico de tu negocio actual — ${esc(base.d.empresa)}</title>
<style>${CSS}</style></head>
<body>
${pagina1(ctx, voz)}
${pagina2(ctx, voz)}
<script>
// Red de seguridad: si un nombre muy largo hace que una hoja se pase de alto,
// se reduce levemente la escala de esa hoja (nunca por debajo de 90%).
(function(){document.querySelectorAll('.pg').forEach(function(pg){var c=pg.querySelector('.cuerpo');if(!c)return;var k=1;while(pg.scrollHeight>pg.clientHeight+1&&k>0.9){k-=0.02;c.style.zoom=k;}});})();
</script>
</body></html>`;
}

const CSS = `
${FONT_FACES}
@page { size: A4; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { background: #fff; }
body { font-family: 'DM Sans', Arial, sans-serif; color: ${C.text}; font-size: 11.5px; line-height: 1.4; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.ic { flex-shrink: 0; vertical-align: -3px; }
.pg { width: 210mm; height: 297mm; overflow: hidden; position: relative; page-break-after: always; break-after: page; display: flex; flex-direction: column; }
.pg:last-of-type { page-break-after: auto; break-after: auto; }
.cuerpo { padding: 20px 34px 8px; flex: 1; display: flex; flex-direction: column; justify-content: flex-start; gap: 28px; min-height: 0; }
.cuerpo-2 { padding-top: 14px; justify-content: space-between; gap: 12px; }
.blk { flex-shrink: 0; }

.hero { background: linear-gradient(135deg, ${C.navy} 0%, ${C.navy2} 58%, #4B44C9 135%); color: #fff; padding: 18px 34px 22px; position: relative; overflow: hidden; }
.hero::after { content: ''; position: absolute; right: -90px; top: -110px; width: 300px; height: 300px; border-radius: 50%; background: rgba(108,99,255,.22); }
.hero-top { display: flex; justify-content: space-between; align-items: center; position: relative; z-index: 1; }
.hero-logo { height: 30px; background: #fff; border-radius: 10px; padding: 7px 13px; box-sizing: content-box; }
.hero-fecha { font-size: 11px; color: rgba(255,255,255,.7); }
.hero-body { display: flex; align-items: center; gap: 20px; margin-top: 16px; position: relative; z-index: 1; }
.foto { width: 104px; height: 104px; border-radius: 18px; overflow: hidden; flex-shrink: 0; background: rgba(255,255,255,.1); border: 2px solid rgba(255,255,255,.25); }
.foto img { width: 100%; height: 100%; object-fit: cover; display: block; }
.foto-vacia { display: flex; align-items: center; justify-content: center; font: 800 42px 'Plus Jakarta Sans', sans-serif; color: rgba(255,255,255,.85); }
.hero-info { flex: 1; min-width: 0; }
.hero-eyebrow { font: 700 11px 'Plus Jakarta Sans', sans-serif; letter-spacing: .12em; text-transform: uppercase; color: #FF8FA3; }
.hero-empresa { font: 800 28px/1.12 'Plus Jakarta Sans', sans-serif; margin-top: 5px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.hero-meta { font-size: 13px; color: rgba(255,255,255,.75); margin-top: 5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.hero-rating { margin-top: 7px; font-size: 12.5px; display: flex; align-items: center; gap: 2px; }
.hero-rating strong { margin-left: 5px; font-size: 14px; }
.hero-rating span { color: rgba(255,255,255,.7); margin-left: 4px; }
.hero-score { display: flex; flex-direction: column; align-items: center; flex-shrink: 0; width: 140px; }
.hero-tier { font: 700 11.5px 'Plus Jakarta Sans', sans-serif; text-align: center; margin-top: 2px; }

.sec-head { display: flex; align-items: center; gap: 9px; }
.sec-num { width: 22px; height: 22px; border-radius: 50%; background: ${C.purple}; color: #fff; font: 800 12px/22px 'Plus Jakarta Sans', sans-serif; text-align: center; flex-shrink: 0; }
.sec-title { font: 800 16.5px 'Plus Jakarta Sans', sans-serif; color: ${C.navy}; }
.sec-ico { margin-left: auto; opacity: .9; }
.sec-sub { color: ${C.text2}; font-size: 11px; margin: 3px 0 0 31px; }

.diag { display: grid; grid-template-columns: 1fr 1.08fr; gap: 16px; margin-top: 10px; }
.diag-mods { background: ${C.bg}; border: 1px solid ${C.border}; border-radius: 14px; padding: 12px 14px 10px; display: flex; flex-direction: column; justify-content: space-between; }
.mod { display: grid; grid-template-columns: 128px 1fr 26px; align-items: center; gap: 8px; padding: 5px 0; }
.mod-l { font-size: 11.5px; font-weight: 500; color: ${C.text}; white-space: nowrap; }
.mod-track { height: 10px; background: #E4E7F0; border-radius: 6px; overflow: hidden; }
.mod-fill { height: 100%; border-radius: 6px; }
.mod-v { font: 800 13px 'Plus Jakarta Sans', sans-serif; text-align: right; }
.leyenda { display: flex; gap: 10px; margin-top: 7px; font-size: 9.5px; color: ${C.text2}; flex-wrap: wrap; }
.leyenda i { display: inline-block; width: 8px; height: 8px; border-radius: 2px; margin-right: 4px; vertical-align: 0; }
.diag-listas { display: flex; flex-direction: column; gap: 10px; }
.lista { border-radius: 14px; padding: 10px 13px; border: 1px solid; }
.lista-ok { background: ${C.tealSoft}; border-color: #BFE6DF; }
.lista-mal { background: ${C.redSoft}; border-color: #F7C6D0; }
.lista-h { font: 800 12.5px 'Plus Jakarta Sans', sans-serif; display: flex; align-items: center; gap: 6px; margin-bottom: 5px; }
.lista-ok .lista-h { color: #0B6E65; }
.lista-mal .lista-h { color: #B0263F; }
.lista ul { list-style: none; }
.lista li { display: flex; gap: 7px; align-items: flex-start; padding: 3px 0; font-size: 11.3px; }
.lista li .ic { margin-top: 1px; }
.lista-mal li span { display: flex; flex-direction: column; }
.lista-mal li strong { font-weight: 700; color: ${C.navy}; }
.lista-mal li em { font-style: normal; color: ${C.text2}; font-size: 10.5px; }

.pregunta { display: flex; gap: 8px; align-items: flex-start; margin-top: 9px; background: ${C.purpleSoft}; border-radius: 12px; padding: 9px 12px; font-size: 11.3px; color: #3B3591; }
.pregunta strong { font-weight: 700; }
.ia-titular { margin-top: 10px; font: 800 14.5px 'Plus Jakarta Sans', sans-serif; padding-left: 10px; border-left: 4px solid; }
.ia-mal { color: #B0263F; border-color: ${C.red}; }
.ia-bien { color: #0B6E65; border-color: ${C.teal}; }
.ia-medio { color: #9A5A12; border-color: ${C.gold}; }
.ia-neutro { color: ${C.text2}; border-color: ${C.muted}; }
.ia-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 9px; }
.ia-card { border: 1px solid ${C.border}; border-radius: 14px; padding: 11px 12px; min-height: 140px; }
.ia-name { display: flex; align-items: center; gap: 7px; font: 800 13px 'Plus Jakarta Sans', sans-serif; }
.ia-dot { width: 22px; height: 22px; border-radius: 7px; color: #fff; font: 800 11px/22px 'Plus Jakarta Sans', sans-serif; text-align: center; }
.ia-dot-chatgpt { background: #10A37F; } .ia-dot-gemini { background: #4285F4; } .ia-dot-claude { background: #D97757; }
.pill { display: inline-flex; align-items: center; gap: 5px; margin-top: 7px; font-size: 10.5px; font-weight: 700; border-radius: 20px; padding: 3px 9px 3px 4px; }
.pill .ic { width: 14px; height: 14px; }
.pill-ok { background: ${C.tealSoft}; color: #0B6E65; }
.pill-mal { background: ${C.redSoft}; color: #B0263F; }
.pill-gris { background: #F1F3F8; color: ${C.text2}; }
.pill-medio { background: ${C.goldSoft}; color: #9A5A12; }
.ia-yo .ia-nom { font-weight: 700; color: #0B6E65; }
.ia-yo .ia-pos { background: ${C.tealSoft}; color: #0B6E65; }
.ia-tag { font-size: 8.5px; font-weight: 700; background: ${C.teal}; color: #fff; border-radius: 8px; padding: 0 5px; flex-shrink: 0; }
.ia-tag-m { background: ${C.gold}; color: ${C.navy}; }
.ia-lbl { margin-top: 7px; font-size: 10px; color: ${C.text2}; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; }
.ia-lbl-vacio { text-transform: none; letter-spacing: 0; font-weight: 400; }
.ia-top { list-style: none; margin-top: 4px; font-size: 11px; }
.ia-top li { display: flex; align-items: center; gap: 6px; padding: 1.5px 0; }
.ia-pos { width: 15px; height: 15px; border-radius: 50%; background: #F1F3F8; color: ${C.text2}; font: 800 9px/15px 'Plus Jakarta Sans', sans-serif; text-align: center; flex-shrink: 0; }
.ia-nom { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.ia-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 11px; }
.stat { border-radius: 14px; padding: 10px 12px; background: ${C.bg}; border: 1px solid ${C.border}; }
.stat-dark { background: ${C.navy}; border-color: ${C.navy}; color: #fff; }
.stat-n { font: 800 23px/1.05 'Plus Jakarta Sans', sans-serif; color: ${C.purple}; }
.stat-dark .stat-n { color: #FFD27A; }
.stat-t { font-size: 10.6px; margin-top: 4px; line-height: 1.35; }
.stat-dark .stat-t { color: rgba(255,255,255,.88); }
.stat-s { font-size: 9px; margin-top: 4px; color: ${C.muted}; }
.stat-dark .stat-s { color: rgba(255,255,255,.5); }

.mini { display: flex; align-items: center; gap: 12px; padding: 13px 34px; border-bottom: 1px solid ${C.border}; }
.mini-logo { height: 26px; }
.mini-t { font: 800 13px 'Plus Jakarta Sans', sans-serif; color: ${C.navy}; margin-left: auto; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 470px; }

.comp { margin-top: 8px; border: 1px solid ${C.border}; border-radius: 14px; padding: 6px 12px; }
.comp-head, .comp-row { display: grid; grid-template-columns: 190px 1fr 78px 52px 30px; align-items: center; gap: 10px; }
.comp-head { font-size: 9.5px; text-transform: uppercase; letter-spacing: .05em; color: ${C.muted}; font-weight: 700; padding: 3px 0 4px; border-bottom: 1px solid ${C.border}; }
.comp-row { padding: 5px 0; border-bottom: 1px solid #F0F2F7; }
.comp-row:last-child { border-bottom: none; }
.comp-tu { background: #FFF6F8; margin: 0 -12px; padding: 5px 12px; }
.comp-n { font-size: 11.3px; font-weight: 500; display: flex; align-items: center; gap: 5px; min-width: 0; }
.comp-nom { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.comp-tu .comp-n { font-weight: 700; }
.tag-tu { background: ${C.red}; color: #fff; font-size: 9px; border-radius: 10px; padding: 1px 6px; font-weight: 700; flex-shrink: 0; }
.comp-bar { height: 9px; background: #EEF0F6; border-radius: 5px; overflow: hidden; }
.comp-bar > div { height: 100%; border-radius: 5px; }
.comp-head .comp-bar { background: none; }
.comp-head .comp-n { font-size: 9.5px; font-weight: 700; }
.comp-res { font: 800 12px 'Plus Jakarta Sans', sans-serif; text-align: right; white-space: nowrap; }
.comp-res span { font: 400 9.5px 'DM Sans', sans-serif; color: ${C.muted}; }
.comp-head .comp-res { font: 700 9.5px 'DM Sans', sans-serif; color: ${C.muted}; }
.comp-rat { font-size: 11.5px; font-weight: 700; display: flex; align-items: center; gap: 3px; }
.comp-web { text-align: center; }
.conclusion { display: flex; gap: 8px; align-items: flex-start; margin-top: 8px; font-size: 11.3px; color: ${C.text}; background: ${C.purpleSoft}; border-radius: 12px; padding: 8px 12px; }
.conclusion .ic { margin-top: 2px; }

.pres { display: grid; grid-template-columns: 1.1fr 1fr; gap: 12px; margin-top: 8px; }
.pres-1 { grid-template-columns: 1fr; }
.pres-col { border: 1px solid ${C.border}; border-radius: 14px; padding: 10px 13px; }
.pres-h { font: 800 12px 'Plus Jakarta Sans', sans-serif; color: ${C.navy}; margin-bottom: 6px; }
.dir-top { display: flex; gap: 10px; align-items: center; }
.dir-top svg { flex-shrink: 0; }
.dir-txt { font-size: 11px; color: ${C.text2}; }
.dir-txt strong { color: ${C.navy}; }
.chips { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 8px; }
.chip { display: inline-flex; align-items: center; gap: 4px; font-size: 10px; border-radius: 20px; padding: 2px 8px 2px 3px; font-weight: 700; }
.chip .ic { width: 13px; height: 13px; }
.chip-ok { background: ${C.tealSoft}; color: #0B6E65; }
.chip-no { background: ${C.redSoft}; color: #B0263F; }
.red-row { display: flex; align-items: center; gap: 7px; padding: 3.5px 0; font-size: 11px; border-bottom: 1px solid #F0F2F7; }
.red-row:last-child { border-bottom: none; }
.pres-1 .redes-filas { display: grid; grid-template-columns: 1fr 1fr; column-gap: 24px; }
.pres-1 .red-row:nth-last-child(2) { border-bottom: none; }
.red-n { font-weight: 700; width: 70px; }
.red-t { color: ${C.text2}; }

.ads { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 8px; }
.ad { display: flex; gap: 8px; align-items: center; border-radius: 12px; padding: 8px 11px; border: 1px solid ${C.border}; }
.ad-ok { background: ${C.tealSoft}; border-color: #BFE6DF; }
.ad-no { background: ${C.redSoft}; border-color: #F7C6D0; }
.ad-na { background: #F6F7FA; }
.ad-n { font: 800 11.5px 'Plus Jakarta Sans', sans-serif; }
.ad-t { font-size: 10.5px; color: ${C.text2}; }
.nota-ad { font-size: 11px; color: ${C.text2}; margin-top: 6px; }

.sector { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 8px; }

.cta { display: grid; grid-template-columns: 1.15fr 1fr; gap: 0; border-radius: 16px; overflow: hidden; background: linear-gradient(135deg, ${C.navy} 0%, ${C.navy2} 60%, #4B44C9 140%); color: #fff; }
.cta-izq { padding: 14px 16px; }
.cta-h { font: 800 14px 'Plus Jakarta Sans', sans-serif; display: flex; align-items: center; gap: 7px; }
.pasos { list-style: none; margin-top: 8px; }
.pasos li { display: flex; gap: 8px; align-items: flex-start; padding: 3.5px 0; font-size: 11.3px; color: rgba(255,255,255,.92); }
.paso-n { width: 18px; height: 18px; border-radius: 50%; background: #FFD27A; color: ${C.navy}; font: 800 10.5px/18px 'Plus Jakarta Sans', sans-serif; text-align: center; flex-shrink: 0; }
.cta-der { background: #fff; color: ${C.navy}; margin: 10px; border-radius: 12px; padding: 12px 14px; }
.cta-k { font-size: 10px; text-transform: uppercase; letter-spacing: .06em; color: ${C.red}; font-weight: 700; }
.cta-v { font: 800 18px/1.15 'Plus Jakarta Sans', sans-serif; margin-top: 3px; }
.cta-r { font-size: 10.5px; color: ${C.text2}; }
.cta-mail { display: inline-flex; align-items: center; gap: 6px; margin-top: 7px; font-weight: 700; font-size: 11.5px; color: ${C.navy}; text-decoration: none; background: ${C.purpleSoft}; border-radius: 8px; padding: 5px 9px; word-break: break-all; }
.cta-small { font-size: 11px; color: ${C.navy}; margin-top: 7px; font-weight: 500; }
.cta-small2 { font-size: 10px; color: ${C.text2}; margin-top: 5px; }

.pie { display: flex; align-items: flex-end; gap: 16px; padding: 8px 34px 12px; margin-top: auto; }
.pie-f { font-size: 8.6px; color: #6B7487; line-height: 1.35; flex: 1; }
.pie-d { display: flex; align-items: center; gap: 8px; font-size: 9px; color: ${C.muted}; flex-shrink: 0; }
.pie-d img { height: 20px; }
`;

module.exports = { generateResumenHtml, detectarSector, SECTORES };
