import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { verificarHashes, combinar, sha256 } from './verificar.mjs';

const dir = fileURLToPath(new URL('./', import.meta.url));
const leer = (f) => readFileSync(dir + f, 'utf8');
const NOMBRES = ['core.v1.json', 'financiero.v1.json', 'procesos.v1.json', 'tecnico.v1.json'];
const archivos = () => Object.fromEntries(NOMBRES.map((f) => [f, leer(f)]));
const registro = () => JSON.parse(leer('estructura.sha256.json'));

test('la copia local coincide con el registro de hashes de la fuente', () => {
  assert.doesNotThrow(() => verificarHashes(archivos(), registro()));
});

test('control negativo: un cambio de un solo carácter hace fallar la verificación', () => {
  const a = archivos();
  a['core.v1.json'] = a['core.v1.json'].replace('"n01"', '"n01 "');
  assert.throws(() => verificarHashes(a, registro()), /RADAR_PREVIO_ESTRUCTURA_DESALINEADA.*core\.v1\.json/);
});

test('control negativo: faltan o sobran archivos respecto del registro', () => {
  const a = archivos(); delete a['financiero.v1.json'];
  assert.throws(() => verificarHashes(a, registro()), /financiero\.v1\.json: está en el registro pero no se cargó/);
  assert.throws(() => verificarHashes({ ...archivos(), 'extra.json': '{}' }, registro()), /extra\.json: no está en el registro/);
});

test('combinar: cada sección queda marcada con su plantilla; el módulo técnico va después de ps2 y ninguna id se repite', () => {
  const e = combinar(Object.values(archivos()).map((t) => JSON.parse(t)));
  assert.equal(Object.keys(e.preguntas).length, 39 + 20 + 8);
  const de = (p) => e.secciones.filter((s) => s.plantilla === p).map((s) => s.id);
  assert.deepEqual(de('core'), ['s1', 's2', 's3', 's4', 's5', 's6', 's7']);
  assert.deepEqual(de('financiero'), ['sf']);
  assert.deepEqual(e.secciones.filter((s) => ['procesos', 'tecnico'].includes(s.plantilla)).map((s) => s.id), ['ps1', 'ps2', 'st1', 'ps3', 'ps4', 'ps5', 'ps6', 'ps7']);
  assert.equal(e.secciones.find((s) => s.id === 'st1').modulo, 'tecnico');
});

test('combinar (solo núcleo + financiero): 39 preguntas, financiero después de la sección 4, obligatorias sin cambios', () => {
  const e = combinar(['core.v1.json', 'financiero.v1.json'].map((f) => JSON.parse(leer(f))));
  assert.equal(Object.keys(e.preguntas).length, 39);
  assert.deepEqual(e.secciones.map((s) => s.id), ['s1', 's2', 's3', 's4', 'sf', 's5', 's6', 's7']);
  assert.equal(e.secciones.find((s) => s.id === 'sf').modulo, 'financiero');
  assert.deepEqual([...e.obligatorias].sort(), ['n01', 'n02', 'n06', 'n09', 'n10', 'n10o', 'n13o', 'n15o', 'n26', 'n05q'].sort());
  assert.equal(JSON.parse(archivos()['core.v1.json']).version, '1.2.0');
});

test('sha256 es el hash estándar', () => {
  assert.equal(sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});
