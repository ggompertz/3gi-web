// Las guías descargables (PDF) no pasan por la guardia del build: aquí se revisa su fuente.
// Un PDF publicado siguió mostrando el precio antiguo del Radar 360 (2026-11-28).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { montosPermitidos } from './data/oferta.mjs';

const DIR = 'scripts/lead-magnets';
const FUENTES = ['build.py', ...readdirSync(DIR).filter((f) => f.endsWith('.html'))];
const MONTO = /USD\s?([\d.]+)(?:\s?[–-]\s?([\d.]+))?/g;

for (const f of FUENTES) {
  test(`${f}: solo montos declarados en oferta.mjs`, () => {
    const permitidos = montosPermitidos();
    const malos = [];
    for (const m of readFileSync(`${DIR}/${f}`, 'utf8').matchAll(MONTO)) {
      for (const crudo of [m[1], m[2]].filter(Boolean)) {
        const n = Number(crudo.replace(/\./g, ''));
        if (!permitidos.has(n)) malos.push(m[0]);
      }
    }
    assert.deepEqual(malos, []);
  });
}

// El Radar 360 se publica «a cotizar» (decisión 2026-11-19). USD 6.000 es un monto válido de Data Foundation, así que
// la lista de montos no basta: ninguna línea que hable del Radar 360 puede llevar una cifra en USD.
for (const f of FUENTES) {
  test(`${f}: el Radar 360 no lleva precio`, () => {
    const malas = readFileSync(`${DIR}/${f}`, 'utf8').split('\n')
      .map((l) => l.replace(/<[^>]+>/g, ' '))
      .filter((l) => /Radar 360(?:(?!Radar Express|Data Foundation|Plan de Vuelo|Piloto)[^\n]){0,300}USD\s?\d/.test(l));
    assert.deepEqual(malas, []);
  });
}
