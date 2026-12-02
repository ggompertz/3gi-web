// Prueba de regresión: el widget de Turnstile debe dibujarse en /recursos y /en/recursos tanto al abrir el formulario
// con un clic (control) como al llegar con ?pdf=<slug> (enlace del DM del bot de comentarios), con red normal y lenta.
// Solo lectura: no hace clic en el widget ni envía el formulario; bloquea la analítica para no escribir en funnel_events.
//
// Uso (desde la raíz de 3gi-web):  node scripts/manual-tests/test-recursos-turnstile-preseleccion.mjs [baseUrl] [slug]
//   baseUrl por defecto: https://3gi.cl  (para el build local: http://127.0.0.1:4321 tras servir dist/)
// Código de salida: 0 todo bien · 1 falla algún caso con ?pdf · 2 prueba inválida (el control con clic también falla).
import { chromium } from 'playwright';

const BASE = (process.argv[2] || 'https://3gi.cl').replace(/\/$/, '');
const SLUG = process.argv[3] || 'las-3-eras';
const REPETICIONES = 3;
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
const browser = await chromium.launch();

async function corrida({ ruta, modo, perfil }) {
  const ctx = await browser.newContext({ userAgent: UA, viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
  const page = await ctx.newPage();
  await page.route(/funnel_events|z\.3gi\.cl|googletagmanager|google-analytics|linkedin\.com|posthog/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  if (perfil === 'lenta') {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 200 * 1024, uploadThroughput: 100 * 1024 });
  }
  try {
    await page.goto(`${BASE}${ruta}${modo === 'preseleccion' ? `?pdf=${SLUG}` : ''}`, { waitUntil: 'domcontentloaded' });
    if (modo === 'clic') {
      await page.waitForFunction(() => !!window.turnstile, null, { timeout: 40000 });
      await page.click(`[data-open-modal][data-slug="${SLUG}"]`);
    }
    await page.waitForSelector('#lmBackdrop.open', { timeout: 40000 });
    // El widget existe si getResponse() no lanza «Could not find widget» y el contenedor tiene alto.
    await page.waitForFunction(() => {
      try { window.turnstile.getResponse(); } catch { return false; }
      return document.getElementById('lmTurnstile').getBoundingClientRect().height > 0;
    }, null, { timeout: 30000, polling: 200 });
    return true;
  } catch { return false; } finally { await ctx.close(); }
}

let fallaPdf = false;
let controlInvalido = false;
for (const ruta of ['/recursos/', '/en/recursos/']) {
  for (const perfil of ['normal', 'lenta']) {
    for (const modo of ['clic', 'preseleccion']) {
      let ok = 0;
      for (let i = 0; i < REPETICIONES; i++) if (await corrida({ ruta, modo, perfil })) ok++;
      console.log(`${ruta.padEnd(14)} ${perfil.padEnd(6)} ${modo.padEnd(12)} widget dibujado en ${ok}/${REPETICIONES}`);
      if (modo === 'clic' && ok < REPETICIONES) controlInvalido = true;
      if (modo === 'preseleccion' && ok < REPETICIONES) fallaPdf = true;
    }
  }
}
await browser.close();
if (controlInvalido) { console.log('PRUEBA_INVALIDA: el control con clic también falla (detector o red).'); process.exit(2); }
if (fallaPdf) { console.log('FALLA: con ?pdf el widget no se dibuja.'); process.exit(1); }
console.log('OK: el widget se dibuja con clic y con ?pdf.');
