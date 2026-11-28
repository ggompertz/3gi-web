// Prueba de la escala del Test ERA: debe coincidir con los cortes de era-levels.js (3gi-platform).
// Lee las funciones calcEra/calcSub directamente de las páginas (están en un <script is:inline>).
// Uso: npm run test:era   |   ERA_ARCHIVOS=a.astro,b.astro npm run test:era (para probar otras versiones)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ARCHIVOS = (process.env.ERA_ARCHIVOS || 'src/pages/test-era.astro,src/pages/en/test-era.astro').split(',');
const BLOQUE = /(?:\/\/[^\n]*\n)*function eraIndice[\s\S]*?function calcSub\(score, total\) \{[^\n]*\}\n/;

function cargar(ruta) {
  const src = readFileSync(ruta, 'utf8');
  const m = src.match(/function calcEra\(score, total\) \{[\s\S]*?\n\}\n\s*function calcSub\(score, total\) \{[\s\S]*?\n\}\n|function eraIndice[\s\S]*?function calcSub\(score, total\) \{[^\n]*\}\n/);
  assert.ok(m, `${ruta}: no se encontró calcEra/calcSub`);
  const f = new Function(`${m[0]}; return { calcEra, calcSub };`)();
  return { f, texto: (src.match(BLOQUE) || [''])[0] };
}

// Puntaje de 5 preguntas (cada una 1 a 3) → nivel esperado según la escala 1-5 del framework.
const ESPERADO = { 5: 'ERA 1-', 6: 'ERA 1-', 7: 'ERA 1', 8: 'ERA 1+', 9: 'ERA 2-', 10: 'ERA 2',
  11: 'ERA 2+', 12: 'ERA 3-', 13: 'ERA 3', 14: 'ERA 3+', 15: 'ERA 3+' };

for (const ruta of ARCHIVOS) {
  const { f } = cargar(ruta);
  const nivel = (p) => `ERA ${f.calcEra(p, 5)}${f.calcSub(p, 5)}`;

  test(`${ruta}: cada puntaje da el nivel del framework`, () => {
    for (const [p, esperado] of Object.entries(ESPERADO)) assert.equal(nivel(Number(p)), esperado, `puntaje ${p}`);
  });

  test(`${ruta}: el nivel nunca baja cuando sube el puntaje`, () => {
    const orden = ['ERA 1-', 'ERA 1', 'ERA 1+', 'ERA 2-', 'ERA 2', 'ERA 2+', 'ERA 3-', 'ERA 3', 'ERA 3+'];
    let previo = -1;
    for (let p = 5; p <= 15; p++) {
      const i = orden.indexOf(nivel(p));
      assert.ok(i >= previo, `puntaje ${p} (${nivel(p)}) quedó bajo el anterior`);
      previo = i;
    }
  });

  test(`${ruta}: caso reportado (1,2,1,2,2 = 8 puntos) no es ERA 2+`, () => {
    assert.equal(nivel(1 + 2 + 1 + 2 + 2), 'ERA 1+');
  });
}

test('la versión ES y la EN usan exactamente el mismo cálculo', () => {
  if (ARCHIVOS.length < 2) return;
  const [a, b] = ARCHIVOS.map((r) => cargar(r).texto);
  assert.ok(a.length > 0, 'bloque no encontrado en ' + ARCHIVOS[0]);
  assert.equal(a, b);
});

// Puntaje preliminar (escala 1 a 5) que ve la persona. Las cuatro páginas usan la misma línea (el Worker lo prueba en su repo).
const PAGINAS_PUNTAJE = ['src/pages/test-era.astro', 'src/pages/en/test-era.astro', 'src/pages/test-era-ia.astro', 'src/pages/en/test-era-ia.astro'];
const LINEA = /^function puntajeEra\(score, total\) \{[^\n]*\}$/m;
const PUNTAJES = { 5: '1.0', 6: '1.4', 7: '1.8', 8: '2.2', 9: '2.6', 10: '3.0', 11: '3.4', 12: '3.8', 13: '4.2', 14: '4.6', 15: '5.0' };

for (const ruta of PAGINAS_PUNTAJE) {
  test(`${ruta}: los 11 puntajes posibles`, () => {
    const linea = readFileSync(ruta, 'utf8').match(LINEA)?.[0];
    assert.ok(linea, `${ruta}: no se encontró puntajeEra`);
    const f = new Function(`${linea}; return puntajeEra;`)();
    for (const [p, esperado] of Object.entries(PUNTAJES)) assert.equal(f(Number(p), 5), esperado, `puntaje ${p}`);
  });
}

test('las cuatro páginas usan exactamente la misma función de puntaje', () => {
  assert.equal(new Set(PAGINAS_PUNTAJE.map((r) => readFileSync(r, 'utf8').match(LINEA)?.[0])).size, 1);
});

test('el puntaje mostrado cae en la ERA que entrega la página', () => {
  const { f } = cargar('src/pages/test-era.astro');
  const puntaje = new Function(`${readFileSync('src/pages/test-era.astro', 'utf8').match(LINEA)[0]}; return puntajeEra;`)();
  const cortes = [1.5, 2.0, 2.5, 2.9, 3.2, 3.5, 4.0, 4.5];
  const niveles = ['ERA 1-', 'ERA 1', 'ERA 1+', 'ERA 2-', 'ERA 2', 'ERA 2+', 'ERA 3-', 'ERA 3', 'ERA 3+'];
  for (let p = 5; p <= 15; p++) {
    const s = Number(puntaje(p, 5));
    assert.equal(`ERA ${f.calcEra(p, 5)}${f.calcSub(p, 5)}`, niveles[cortes.filter((c) => s >= c).length], `puntaje ${p}`);
  }
});

// `lineaPuntaje` escribe en innerHTML: solo acepta respuestas 1, 2 o 3, y en español usa coma decimal.
for (const [ruta, esperado] of [['src/pages/test-era-ia.astro', 'Puntaje preliminar: 2,6 de 5'], ['src/pages/en/test-era-ia.astro', 'Preliminary score: 2.6 out of 5']]) {
  test(`${ruta}: la línea de puntaje valida las respuestas`, () => {
    const src = readFileSync(ruta, 'utf8');
    const fn = src.match(/^function lineaPuntaje[\s\S]*?^\}$/m)?.[0];
    assert.ok(fn, `${ruta}: no se encontró lineaPuntaje`);
    const crear = new Function('eraAnswers', `${src.match(LINEA)[0]}\n${fn}; return lineaPuntaje;`);
    const claves = ['q1', 'q2', 'q3', 'q4', 'q5'];
    const buenas = { q1: 2, q2: 2, q3: 1, q4: 2, q5: 2 };
    assert.equal(crear(buenas)(claves), `<div class="era-badge-score">${esperado}</div>`);
    for (const mala of [{}, { ...buenas, q3: 9 }, { ...buenas, q3: '2' }, { ...buenas, q3: '<img src=x>' }]) assert.equal(crear(mala)(claves), '');
  });
}
