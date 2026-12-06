// Estructura de preguntas del formulario «Preparación del Radar» (ids, tipos, opciones por clave, condiciones).
// Los archivos .json son una COPIA de 3gi-platform/workers/radar-previo-api/estructura; si difieren de su registro de hashes,
// el build falla. Se copian TODOS juntos con el registro: falta uno y el build también falla. Los textos NO viven aquí: están en
// src/i18n/radar-previo.mjs. Todas las plantillas se combinan en un solo índice; la página muestra las de la plantilla del enlace.
import coreRaw from './core.v1.json?raw';
import financieroRaw from './financiero.v1.json?raw';
import procesosRaw from './procesos.v1.json?raw';
import tecnicoRaw from './tecnico.v1.json?raw';
import registroRaw from './estructura.sha256.json?raw';
import { verificarHashes, combinar } from './verificar.mjs';

const archivos = { 'core.v1.json': coreRaw, 'financiero.v1.json': financieroRaw, 'procesos.v1.json': procesosRaw, 'tecnico.v1.json': tecnicoRaw };
verificarHashes(archivos, JSON.parse(registroRaw));

export const estructura = combinar(Object.values(archivos).map((t) => JSON.parse(t)));
