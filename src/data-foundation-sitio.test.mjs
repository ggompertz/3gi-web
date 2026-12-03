// RF-31 (especificación del 29/11 en 3gi-platform, docs/cambios/2026-11-29-data-foundation-dos-pasos): el sitio no
// publica niveles ni rangos de precio de Data Foundation («a cotizar según alcance») y solo hace la promesa de
// certificado aprobada en §4, en español, en inglés y en llms.txt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OFERTA, montosPermitidos } from './data/oferta.mjs';

const leer = (r) => readFileSync(new URL(r, import.meta.url), 'utf8');
const FUENTES = ['./i18n/precios.mjs', './i18n/metodologia.mjs', './i18n/faq.mjs', './i18n/home.mjs', './pages/llms.txt.ts',
  './components/pages/PreciosPage.astro', './components/pages/MetodologiaPage.astro'];

test('Data Foundation no tiene niveles ni montos publicables', () => {
  assert.equal(OFERTA.dataFoundation.aCotizar, true);
  assert.equal(OFERTA.dataFoundation.niveles, undefined);
  for (const m of [800, 15000]) assert.ok(!montosPermitidos().has(m), `monto ${m} todavía permitido`);
});

test('sin niveles, rangos ni promesas retiradas de Data Foundation', () => {
  const retirado = /dataFoundation\.niveles|certificamos directo|certify it directly|nivel detectado|level detected|cualquier nivel|any level|certificación directa|direct certification|precio fijo según complejidad|fixed pricing based on complexity|prec-df[123]-|prec-level/;
  for (const f of FUENTES) assert.doesNotMatch(leer(f), retirado, f);
});

test('las promesas de certificado aprobadas están en español e inglés', () => {
  const precios = leer('./i18n/precios.mjs');
  for (const frase of ['podemos emitir un <strong>Data Readiness Certificate</strong> después de verificar los datos del proceso',
    'Al terminar Data Foundation, emitimos el certificado si los datos del proceso cumplen el mínimo verificado.',
    'we can issue a <strong>Data Readiness Certificate</strong> after verifying the process data',
    'When Data Foundation is complete, we issue the certificate if the process data meets the verified minimum.']) assert.ok(precios.includes(frase), frase);
  assert.match(leer('./pages/llms.txt.ts'), /Data Foundation a cotizar según alcance\./);
  assert.doesNotMatch(precios, /Data Foundation Certificate/, 'el certificado se llama Data Readiness Certificate');
});
