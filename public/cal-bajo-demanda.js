// Cal.com es un tercero que instala sus propias cookies: su script se pide solo cuando alguien pulsa un botón de agenda.
(function () {
  var SRC = 'https://app.cal.com/embed/embed.js';
  var cargado = false;

  function cargar(alFallar) {
    var cal = function () { cal.q.push(arguments); };
    cal.q = [];
    cal.ns = {};
    cal.loaded = true; // el script ya se agrega aquí; que embed.js no lo pida otra vez
    window.Cal = cal;
    var s = document.createElement('script');
    s.src = SRC;
    s.onerror = alFallar;
    document.head.appendChild(s);
  }

  document.addEventListener('click', function (ev) {
    // Cargado una vez, embed.js escucha los clics en [data-cal-link] por su cuenta.
    if (cargado) return;
    var el = ev.target && ev.target.closest && ev.target.closest('[data-cal-link]');
    if (!el) return;
    cargado = true;
    ev.preventDefault();

    var enlace = el.getAttribute('data-cal-link');
    var config = {};
    try { config = JSON.parse(el.getAttribute('data-cal-config') || '{}'); } catch (e) {}

    cargar(function () {
      var url = new URL('https://cal.com/' + enlace);
      Object.keys(config).forEach(function (k) { if (k !== 'layout') url.searchParams.set(k, config[k]); });
      location.assign(url.toString());
    });
    window.Cal('init', { origin: 'https://cal.com' });
    window.Cal('ui', { hideEventTypeDetails: false });
    window.Cal('modal', { calLink: enlace, config: config });
  });
})();
