// public/cal-bajo-demanda.js: Cal.com (script y cookies de un tercero) solo se carga cuando alguien pulsa para agendar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const codigo = readFileSync(new URL('../public/cal-bajo-demanda.js', import.meta.url), 'utf8');

function pagina() {
  const scripts = [];
  const navegado = [];
  let oyente;
  const ctx = {
    URL,
    location: { assign: (u) => navegado.push(u) },
    document: {
      addEventListener: (tipo, fn) => { if (tipo === 'click') oyente = fn; },
      createElement: () => ({}),
      head: { appendChild: (s) => scripts.push(s) },
    },
  };
  ctx.window = ctx;
  vm.runInNewContext(codigo, ctx);
  const clic = (attrs) => {
    let prevenido = false;
    const el = attrs && { getAttribute: (n) => attrs[n] ?? null };
    oyente({ target: { closest: () => el }, preventDefault: () => { prevenido = true; } });
    return prevenido;
  };
  const ordenes = () => JSON.parse(JSON.stringify((ctx.Cal?.q ?? []).map((a) => Array.from(a))));
  return { clic, scripts, navegado, ordenes };
}

const BOTON = { 'data-cal-link': '3g-intelligence/30min', 'data-cal-config': '{"layout":"month_view","metadata[utm_source]":"x"}' };

test('al cargar la página no pide nada a Cal', () => {
  assert.equal(pagina().scripts.length, 0);
});

test('un clic fuera de un botón de agenda no carga Cal', () => {
  const p = pagina();
  p.clic(null);
  assert.equal(p.scripts.length, 0);
});

test('el primer clic carga Cal y abre la agenda con su configuración', () => {
  const p = pagina();
  assert.equal(p.clic(BOTON), true);
  assert.deepEqual(p.scripts.map((s) => s.src), ['https://app.cal.com/embed/embed.js']);
  const modal = p.ordenes().find((o) => o[0] === 'modal');
  assert.deepEqual(modal[1], { calLink: '3g-intelligence/30min', config: { layout: 'month_view', 'metadata[utm_source]': 'x' } });
  assert.equal(p.ordenes()[0][0], 'init');
});

test('después del primer clic no vuelve a cargar ni a abrir: lo maneja el propio Cal', () => {
  const p = pagina();
  p.clic(BOTON);
  assert.equal(p.clic(BOTON), false);
  assert.equal(p.scripts.length, 1);
  assert.equal(p.ordenes().filter((o) => o[0] === 'modal').length, 1);
});

test('una configuración ilegible no impide abrir', () => {
  const p = pagina();
  p.clic({ 'data-cal-link': '3g-intelligence/30min', 'data-cal-config': 'no es json' });
  assert.deepEqual(p.ordenes().find((o) => o[0] === 'modal')[1].config, {});
});

test('si Cal no carga (bloqueador o sin red), lleva a la página de reserva con el origen', () => {
  const p = pagina();
  p.clic(BOTON);
  p.scripts[0].onerror();
  assert.equal(p.navegado[0], 'https://cal.com/3g-intelligence/30min?metadata%5Butm_source%5D=x');
});
