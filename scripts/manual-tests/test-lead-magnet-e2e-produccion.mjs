// Prueba de punta a punta del Lead Magnet en PRODUCCIÓN (3gi.cl/recursos): abrir el formulario de un PDF,
// completarlo y enviarlo al webhook real de n8n (n8n.3gi.cl/webhook/lead-magnet).
// Intercepta funnel_events/PostHog/GTM/LinkedIn para no ensuciar las métricas.
//
// EFECTOS REALES (avisar antes de correrla): crea 1 fila en `leads` de Supabase, envía 1 correo con el PDF a EMAIL,
// 1 aviso interno a gonzalo@3gi.cl y 1 mensaje de Telegram. Después hay que respaldar y borrar esa fila por id exacto
// (también cortaría los recordatorios de seguimiento que el embudo enviaría a ese correo a los 3, 7 y 14 días).
// Límite del flujo: 1 envío por correo por hora (responde codigo=limite).
//
// Usa el control anti-bots Turnstile: si el widget no se resuelve solo en el navegador automatizado, el script termina
// con TURNSTILE_NO_RESUELTO y la prueba se completa a mano.
//
// Uso (desde la raíz de 3gi-web):  node scripts/manual-tests/test-lead-magnet-e2e-produccion.mjs [slug]
//   slug por defecto: las-3-eras. Variables: LM_E2E_EMAIL (por defecto gonzalo@3gi.cl), LM_E2E_DIR (por defecto /tmp/lm-e2e).
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const DIR = process.env.LM_E2E_DIR || '/tmp/lm-e2e';
mkdirSync(DIR, { recursive: true });
const SLUG = process.argv[2] || 'las-3-eras';
const EMAIL = process.env.LM_E2E_EMAIL || 'gonzalo@3gi.cl';
const NOMBRE = '[PRUEBA E2E] Claude';
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
const LOG = (m) => console.log(m);

const browser = await chromium.launch();
const ctx = await browser.newContext({ userAgent: UA, viewport: { width: 1366, height: 900 } });
await ctx.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
const page = await ctx.newPage();

const bloqueados = [];
await page.route(/funnel_events/, (r) => { bloqueados.push('funnel_events'); r.fulfill({ status: 201, body: '' }); });
await page.route(/z\.3gi\.cl|googletagmanager|google-analytics|linkedin\.com|posthog/, (r) => { bloqueados.push(new URL(r.request().url()).host); r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); });

let webhook = null;
let cuerpoEnviado = null;
page.on('request', (req) => {
  if (req.url().includes('/webhook/lead-magnet') && req.method() === 'POST') {
    try { const b = JSON.parse(req.postData() || '{}'); delete b.turnstile_token; cuerpoEnviado = b; } catch { /* sin JSON */ }
  }
});
page.on('response', async (res) => {
  if (!res.url().includes('/webhook/lead-magnet') || res.request().method() !== 'POST') return;
  let cuerpo = null;
  try { cuerpo = await res.json(); } catch { /* sin JSON */ }
  webhook = { status: res.status(), cuerpo };
});
page.on('pageerror', (e) => LOG('PAGEERROR ' + e.message));

// 1) Abrir /recursos, esperar que cargue Turnstile y abrir el formulario con un clic (como una persona).
//    Se abre con clic y no con ?pdf=slug para probar el camino más simple; el de ?pdf lo cubre
//    test-recursos-turnstile-preseleccion.mjs (antes del arreglo de 2026-12 el widget no se dibujaba con ?pdf).
await page.goto('https://3gi.cl/recursos/', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => !!window.turnstile, null, { timeout: 20000 });
await page.click(`[data-open-modal][data-slug="${SLUG}"]`);
await page.waitForSelector('#lmBackdrop.open', { timeout: 15000 });
LOG('FORMULARIO_ABIERTO slug=' + SLUG);

// 2) Completar. Casillas: la de consentimiento siempre; la de comunicaciones solo existe en la versión nueva del formulario.
await page.fill('#lmNombre', NOMBRE);
await page.fill('#lmEmail', EMAIL);
await page.check('#lmConsent');
const hayCasillaComunicaciones = (await page.locator('#lmComunicaciones').count()) > 0;
if (hayCasillaComunicaciones) await page.check('#lmComunicaciones');
LOG('CASILLA_COMUNICACIONES_SEPARADA=' + hayCasillaComunicaciones);

// 3) Esperar que Turnstile entregue el token
let token = '';
for (let i = 0; i < 40 && !token; i++) {
  token = await page.evaluate(() => { try { return (window.turnstile ? window.turnstile.getResponse() : '') || ''; } catch { return ''; } });
  if (!token) await page.waitForTimeout(1000);
}
if (!token) {
  await page.screenshot({ path: `${DIR}/turnstile.png`, fullPage: false });
  LOG('TURNSTILE_NO_RESUELTO');
  await browser.close();
  process.exit(3);
}
LOG('TURNSTILE_OK');

// 4) Enviar y esperar el mensaje de resultado
await page.click('#lmSubmit');
await page.waitForFunction(() => /ok|err/.test(document.getElementById('lmMsg').className) && document.getElementById('lmMsg').textContent.trim() !== '', null, { timeout: 60000 }).catch(() => {});
const mensaje = (await page.locator('#lmMsg').innerText()).trim();
const claseMensaje = await page.locator('#lmMsg').getAttribute('class');
await page.screenshot({ path: `${DIR}/resultado.png`, fullPage: false });
const resumen = { slug: SLUG, email: EMAIL, hayCasillaComunicaciones, cuerpoEnviado, webhook, mensajeVisible: mensaje, claseMensaje, bloqueados: [...new Set(bloqueados)] };
LOG(JSON.stringify(resumen, null, 1));
writeFileSync(`${DIR}/resumen.json`, JSON.stringify(resumen, null, 1));
await browser.close();
