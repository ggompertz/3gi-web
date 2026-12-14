// Pasa el origen de la visita (utm_*) a Cal.com como metadata, para saber de dónde llegó una reserva.
// Sin consentimiento solo usa los utm_* de la dirección actual, sin escribir storage (igual que funnel-track.js);
// lo guardado en sessionStorage existe únicamente si la persona aceptó las cookies.
(function () {
  var CLAVES = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];
  var ETIQUETA = /^[A-Za-z0-9._~-]{1,64}$/;

  function filtrar(leer) {
    var out = {};
    CLAVES.forEach(function (k) {
      var v = leer(k);
      if (typeof v === 'string' && ETIQUETA.test(v)) out[k] = v;
    });
    return out;
  }

  function origen() {
    var params = new URLSearchParams(location.search);
    var actual = filtrar(function (k) { return params.get(k); });
    if (Object.keys(actual).length) return actual;
    try {
      var guardado = JSON.parse(sessionStorage.getItem('_3gi_futm') || '{}') || {};
      return filtrar(function (k) { return guardado[k]; });
    } catch (e) {
      return {};
    }
  }

  // Captura: corre antes de que el embed de Cal lea data-cal-config y antes de seguir el enlace.
  document.addEventListener('click', function (ev) {
    var el = ev.target && ev.target.closest && ev.target.closest('a[href^="https://cal.com/3g-intelligence/"], [data-cal-link]');
    if (!el) return;
    var datos = origen();
    var claves = Object.keys(datos);
    if (!claves.length) return;

    if (el.getAttribute('data-cal-link')) {
      var config = {};
      try { config = JSON.parse(el.getAttribute('data-cal-config') || '{}'); } catch (e) {}
      claves.forEach(function (k) { config['metadata[' + k + ']'] = datos[k]; });
      el.setAttribute('data-cal-config', JSON.stringify(config));
      return;
    }
    var url = new URL(el.getAttribute('href'));
    claves.forEach(function (k) { url.searchParams.set('metadata[' + k + ']', datos[k]); });
    el.setAttribute('href', url.toString());
  }, true);
})();
