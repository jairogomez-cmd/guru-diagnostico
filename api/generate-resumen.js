// ══════════════════════════════════════════════════════════════
// api/generate-resumen.js
// Devuelve el PDF de 2 páginas "Diagnóstico de tu negocio actual".
// No envía correos: eso lo sigue haciendo api/generate-pdf.js.
// Recibe el mismo JSON que /api/generate-pdf.
// ══════════════════════════════════════════════════════════════
const { renderResumenPdf, slugEmpresa } = require('../lib/renderResumenPdf');

async function getBrowser() {
  if (process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production') {
    const chromium = (await import('@sparticuz/chromium')).default;
    const puppeteer = (await import('puppeteer-core')).default;
    return puppeteer.launch({
      args: [...chromium.args, '--no-sandbox', '--disable-setuid-sandbox'],
      defaultViewport: chromium.defaultViewport,
      executablePath: await chromium.executablePath(),
      headless: chromium.headless,
    });
  }
  const puppeteer = (await import('puppeteer')).default;
  return puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
}

async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Método no permitido' });
    return;
  }
  let diagnostico = req.body;
  if (Array.isArray(diagnostico)) diagnostico = diagnostico[0] || {};
  if (diagnostico && diagnostico.data && !diagnostico.scores && !diagnostico.gbp) diagnostico = diagnostico.data;
  if (!diagnostico || !diagnostico.empresa) {
    res.status(400).json({ error: 'Falta el campo "empresa" en el payload' });
    return;
  }

  let browser;
  try {
    browser = await getBrowser();
    const pdfBuffer = await renderResumenPdf(browser, diagnostico);
    const slug = slugEmpresa(diagnostico.empresa);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', pdfBuffer.length);
    res.setHeader('Content-Disposition', `inline; filename="resumen-${slug}.pdf"`);
    res.end(pdfBuffer);
  } catch (err) {
    console.error('Error generando el resumen:', err);
    res.status(500).json({ error: 'No se pudo generar el resumen', detalle: err.message });
  } finally {
    if (browser) await browser.close();
  }
}

module.exports = handler;
module.exports.config = { maxDuration: 60 };
