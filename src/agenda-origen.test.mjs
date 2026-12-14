// public/agenda-origen.js: al hacer clic en un botón de agenda, el origen de la visita viaja a Cal.com como metadata.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const codigo = readFileSync(new URL('../public/agenda-origen.js', import.meta.url), 'utf8');
const CAL = 'https://cal.com/3g-intelligence/30min';

// Carga el script con una página simulada y devuelve una función que hace clic en un elemento.
function pagina({ search = '', guardado = null, storageRoto = false } = {}) {
  let oyente;
  let enCaptura;
  vm.runInNewContext(codigo, {
    URL,
    URLSearchParams,
    location: { search },
    sessionStorage: { getItem: () => { if (storageRoto) throw new Error('bloqueado'); return guardado; } },
    document: { addEventListener: (tipo, fn, captura) => { if (tipo === 'click') { oyente = fn; enCaptura = captura; } } },
  });
  const clic = (el) => { oyente({ target: { closest: (sel) => (el.coincide(sel) ? el : null) } }); return el; };
  clic.enCaptura = () => enCaptura;
  return clic;
}

const elemento = (attrs, selector) => ({
  attrs: { ...attrs },
  coincide: (sel) => sel.includes(selector),
  getAttribute(n) { return this.attrs[n] ?? null; },
  setAttribute(n, v) { this.attrs[n] = String(v); },
});
const enlace = (href = CAL) => elemento({ href }, 'a[href');
const boton = (config = '{"layout":"month_view"}') => elemento({ 'data-cal-link': '3g-intelligence/30min', 'data-cal-config': config }, '[data-cal-link]');
const meta = (href) => Object.fromEntries([...new URL(href).searchParams].filter(([k]) => k.startsWith('metadata[')));

test('el enlace a Cal recibe el origen de la dirección actual', () => {
  const a = pagina({ search: '?utm_source=instagram&utm_medium=organic&utm_campaign=bio&x=1' })(enlace());
  assert.deepEqual(meta(a.attrs.href), { 'metadata[utm_source]': 'instagram', 'metadata[utm_medium]': 'organic', 'metadata[utm_campaign]': 'bio' });
  assert.ok(a.attrs.href.startsWith(`${CAL}?`));
});

test('el botón embebido conserva su configuración y agrega el origen', () => {
  const b = pagina({ search: '?utm_source=tiktok' })(boton());
  assert.deepEqual(JSON.parse(b.attrs['data-cal-config']), { layout: 'month_view', 'metadata[utm_source]': 'tiktok' });
});

test('sin parámetros en la dirección usa lo guardado con consentimiento; la dirección actual manda', () => {
  const guardado = JSON.stringify({ utm_source: 'youtube', utm_medium: 'organic', src: 'ig' });
  assert.deepEqual(meta(pagina({ guardado })(enlace()).attrs.href), { 'metadata[utm_source]': 'youtube', 'metadata[utm_medium]': 'organic' });
  const a = pagina({ search: '?utm_source=facebook', guardado })(enlace());
  assert.deepEqual(meta(a.attrs.href), { 'metadata[utm_source]': 'facebook' });
});

test('sin origen no toca nada', () => {
  assert.equal(pagina()(enlace()).attrs.href, CAL);
  assert.equal(pagina({ guardado: 'no es json' })(boton()).attrs['data-cal-config'], '{"layout":"month_view"}');
  assert.equal(pagina({ storageRoto: true })(enlace()).attrs.href, CAL);
});

test('descarta valores que no son una etiqueta simple', () => {
  const search = `?utm_source=a%40b.com&utm_medium=%3Cb%3E&utm_campaign=${'x'.repeat(65)}`;
  assert.equal(pagina({ search })(enlace()).attrs.href, CAL);
});

test('dos clics no duplican parámetros y escucha en fase de captura, antes que Cal', () => {
  const clic = pagina({ search: '?utm_source=x' });
  const a = clic(clic(enlace()));
  assert.equal(a.attrs.href.match(/metadata/g).length, 1);
  assert.equal(clic.enCaptura(), true);
});
