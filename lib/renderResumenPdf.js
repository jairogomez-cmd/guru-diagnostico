// ══════════════════════════════════════════════════════════════
// lib/renderResumenPdf.js
// Convierte el resumen de 2 páginas en PDF usando un navegador ya abierto.
// Lo usan dos lugares:
//   - api/generate-resumen.js (botón "Descargar resumen para el cliente")
//   - api/generate-pdf.js (adjunto extra en los correos)
// Reutilizar el mismo navegador evita abrir un segundo Chromium en Vercel.
// ══════════════════════════════════════════════════════════════
const { generateResumenHtml } = require('./generateResumenHtml');

async function renderResumenPdf(browser, diagnostico) {
  const html = generateResumenHtml(diagnostico);
  const page = await browser.newPage();
  try {
    await page.setViewport({ width: 794, height: 1123 });
    await page.setContent(html, { waitUntil: 'networkidle0', timeout: 25000 });
    // Espera a que las fuentes terminen de cargar antes de medir/imprimir.
    await page.evaluate(() => (document.fonts && document.fonts.ready) ? document.fonts.ready.then(() => true) : true);
    const pdf = await page.pdf({
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: '0px', bottom: '0px', left: '0px', right: '0px' },
    });
    return Buffer.from(pdf);
  } finally {
    await page.close().catch(() => {});
  }
}

function slugEmpresa(nombre) {
  return String(nombre || 'diagnostico')
    .toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'diagnostico';
}

module.exports = { renderResumenPdf, slugEmpresa };
