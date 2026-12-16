/*
 * TodoDrones · ruteo y medición de la web.
 * - Ruteo: el sitio navega con #vista por dentro; acá se traduce a direcciones reales (/agro, /consumer/tienda…).
 * - Medición: eventos estándar de ecommerce en window.dataLayer (los lee Google Tag Manager).
 * - Atribución: guarda de dónde vino la persona (UTM, gclid, fbclid) 90 días en una cookie propia, y suma un código
 *   de referencia a los mensajes de WhatsApp para que NexGen vincule la conversación con la campaña.
 * No guarda datos personales: solo origen de la visita y un código al azar.
 */
(function () {
  'use strict';
  var w = window, d = document;
  var dl = (w.dataLayer = w.dataLayer || []);
  var DIAS = 90;

  // ---------- cookies propias ----------
  function leer(n) {
    var m = d.cookie.match(new RegExp('(?:^|; )' + n + '=([^;]*)'));
    if (!m) return null;
    try { return decodeURIComponent(m[1]); } catch (e) { return null; }
  }
  function guardar(n, v) {
    d.cookie = n + '=' + encodeURIComponent(v) + '; Max-Age=' + DIAS * 86400 + '; Path=/; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
  }

  // ---------- código de referencia (al azar, sin datos de la persona) ----------
  function ref() {
    var r = leer('td_ref');
    if (r && /^[A-Z0-9]{6}$/.test(r)) return r;
    var abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', a = new Uint8Array(6), s = '';
    (w.crypto || w.msCrypto).getRandomValues(a);
    for (var i = 0; i < 6; i++) s += abc[a[i] % abc.length];
    guardar('td_ref', s);
    return s;
  }

  // ---------- atribución: primer y último toque ----------
  var CLAVES = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'utm_id', 'gclid', 'gbraid', 'wbraid', 'fbclid'];
  function atribucion() {
    try { return JSON.parse(leer('td_atrib') || '{}'); } catch (e) { return {}; }
  }
  (function capturar() {
    var q = new URLSearchParams(location.search), toque = {}, hay = false;
    CLAVES.forEach(function (k) { var v = q.get(k); if (v) { toque[k] = v.slice(0, 150); hay = true; } });
    var refe = d.referrer && d.referrer.indexOf(location.origin) !== 0 ? d.referrer.split('?')[0].slice(0, 150) : '';
    var a = atribucion();
    if (!hay && (a.ultimo || !refe)) return; // visita directa o interna: se mantiene lo que había
    if (!hay) toque.referrer = refe;
    toque.landing = location.pathname;
    toque.fecha = new Date().toISOString();
    if (!a.primero) a.primero = toque;
    a.ultimo = toque;
    guardar('td_atrib', JSON.stringify(a));
  })();

  // ---------- rutas ----------
  var SECCIONES = /^(inicio|nosotros|contacto|agro|consumer|enterprise)(-|$)/;
  function aRuta(v) {
    if (!v || v === 'inicio') return '/';
    var m = /^consumer-p-(.+)$/.exec(v);
    if (m) return '/consumer/' + m[1];
    var i = v.indexOf('-');
    return i < 0 ? '/' + v : '/' + v.slice(0, i) + '/' + v.slice(i + 1);
  }
  function deRuta(path) {
    var s = path.split('/').filter(Boolean);
    if (!s.length) return 'inicio';
    if (s.length === 1) return s[0];
    var v = s[0] + '-' + s[1];
    if (s[0] === 'consumer' && !d.querySelector('.view[data-view="' + v + '"]')) return 'consumer-p-' + s[1];
    return v;
  }
  function actual() {
    var h = (location.hash || '').slice(1);
    if (/^[a-z0-9-]+$/.test(h) && SECCIONES.test(h)) return h;
    return deRuta(location.pathname);
  }
  function ir(v) {
    var url = aRuta(v) + location.search;
    if (location.pathname + location.search + location.hash !== url) {
      try { history.replaceState(history.state, '', url); } catch (e) {}
    }
  }
  // Atrás/adelante entre direcciones reales: el sitio escucha hashchange para mostrar la vista.
  w.addEventListener('popstate', function () {
    if (!location.hash) w.dispatchEvent(new HashChangeEvent('hashchange'));
  });

  // ---------- ecommerce (formato GA4) ----------
  function item(p, v, q) {
    return { item_id: (v && v.sku) || p.slug, item_name: p.n, item_brand: p.br, item_category: p.cat, item_variant: v ? v.n : undefined, price: v ? v.p : undefined, quantity: q || 1 };
  }
  function ecommerce(evento, items) {
    var valor = items.reduce(function (a, x) { return a + (x.price || 0) * x.quantity; }, 0);
    dl.push({ ecommerce: null });
    dl.push({ event: evento, ecommerce: { currency: 'ARS', value: Math.round(valor), items: items } });
  }
  function carrito() {
    var P = w.TD_PRODUCTOS || {}, c = [];
    try { c = JSON.parse(localStorage.getItem('td-cart2') || '[]'); } catch (e) {}
    return c.filter(function (x) { return P[x.s] && P[x.s].v[x.i]; }).map(function (x) { return item(P[x.s], P[x.s].v[x.i], x.q); });
  }

  var ultima = null;
  function mostrada(v) {
    ir(v);
    if (ultima === v) return;
    var primera = ultima === null;
    ultima = v;
    // El sitio pone el título después de mostrar la vista.
    setTimeout(function () {
      dl.push({ event: 'td_pagina', page_path: aRuta(v), page_location: location.href, page_title: d.title, td_vista: v, td_primera: primera });
      var m = /^consumer-p-(.+)$/.exec(v), P = w.TD_PRODUCTOS || {};
      if (m && P[m[1]]) ecommerce('view_item', [item(P[m[1]], P[m[1]].v[0])]);
      else if (v === 'consumer-carrito') { var c = carrito(); if (c.length) ecommerce('view_cart', c); }
      else if (v === 'consumer-checkout') { if (/[?&]pedido=/.test(location.search)) estadoPedido(); else { mediosActivos(); var k = carrito(); if (k.length) ecommerce('begin_checkout', k); } }
    }, 0);
  }
  // Mismo título que arma el servidor (src/app/[[...ruta]]/route.ts).
  function titulo(v, h1) {
    if (v === 'inicio') return 'TodoDrones: drones DJI para Agricultura, Consumer y Enterprise';
    var t = h1 ? h1.textContent.replace(/\s+/g, ' ').trim().replace(/\.$/, '') : '';
    return (t || 'TodoDrones') + ' · TodoDrones';
  }
  function alCarrito(p, v) { if (p && v) ecommerce('add_to_cart', [item(p, v)]); }

  // ---------- WhatsApp: evento + código de referencia ----------
  var LINEAS = { '5491130129069': 'agro', '5491130051766': 'consumer', '5491124648307': 'enterprise' };
  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href*="wa.me/"]');
    if (!a) return;
    var u;
    try { u = new URL(a.href); } catch (err) { return; }
    var num = u.pathname.replace(/\D/g, ''), r = ref();
    var texto = u.searchParams.get('text') || 'Hola, vengo de la web de TodoDrones.';
    if (texto.indexOf('Ref. web') < 0) texto += '\n\nRef. web: TD-' + r;
    u.searchParams.set('text', texto);
    a.href = u.toString();
    dl.push({ event: 'td_whatsapp', td_linea: LINEAS[num] || 'otra', td_ref: 'TD-' + r, td_vista: ultima });
  }, true);

  // ---------- formularios (el sitio valida; acá solo se mide si salió bien) ----------
  d.addEventListener('submit', function (e) {
    var f = e.target;
    setTimeout(function () {
      if (f.id === 'form') {
        var ok = d.getElementById('ok');
        if (ok && !ok.hidden) dl.push({ event: 'generate_lead', td_formulario: 'contacto_agro' });
      } else if (f.matches && f.matches('[data-nl]')) {
        var msg = f.querySelector('.cs-nl-msg');
        if (msg && msg.classList.contains('nl-ok')) dl.push({ event: 'sign_up', method: 'newsletter', td_vista: ultima });
      }
    }, 0);
  }, true);

  // ---------- checkout: el pedido se cobra en NexGen (pasarela hosteada; acá nunca hay datos de tarjeta) ----------
  var NEXGEN = 'https://nexgen-app.com';
  var MEDIOS = { mp: 'Mercado Pago', modo: 'MODO', payway: 'Payway', openpay: 'Openpay', transf: 'Transferencia' };
  // Medios conectados en NexGen (con sus claves cargadas). Los demás se ocultan del checkout.
  var ACTIVOS = ['mp', 'transf'];
  function mediosActivos() {
    fetch(NEXGEN + '/api/web/medios').then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.medios && j.medios.length) { ACTIVOS = j.medios; pintarMedios(); }
    }).catch(function () {});
    pintarMedios();
  }
  // Openpay no está en el diseño del prototipo: se suma la opción cuando NexGen la informa activa.
  function sumarOpenpay() {
    if (ACTIVOS.indexOf('openpay') < 0 || d.querySelector('input[name="ck-pay"][value="openpay"]')) return;
    var transf = d.querySelector('input[name="ck-pay"][value="transf"]');
    var antes = transf && transf.closest('label');
    if (!antes) return;
    var l = d.createElement('label');
    l.className = 'combo';
    l.innerHTML = '<input type="radio" name="ck-pay" value="openpay"><b>Openpay</b><span class="cp">Tarjetas</span><span class="cd">Crédito o débito, en el checkout de Openpay (BBVA).</span><span></span>';
    antes.parentNode.insertBefore(l, antes);
  }
  function pintarMedios() {
    sumarOpenpay();
    marcarMedios();
    var radios = d.querySelectorAll('input[name="ck-pay"]');
    Array.prototype.forEach.call(radios, function (r) {
      var on = ACTIVOS.indexOf(r.value) >= 0, label = r.closest('label');
      if (label) label.hidden = !on;
      if (!on && r.checked) { r.checked = false; var alt = d.querySelector('input[name="ck-pay"][value="' + ACTIVOS[0] + '"]'); if (alt) alt.checked = true; }
    });
  }
  function val(id) { var el = d.getElementById(id); return el ? el.value.trim() : ''; }
  function plano(a) {
    var u = (a && a.ultimo) || {}, o = {};
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'gbraid', 'wbraid', 'fbclid', 'referrer'].forEach(function (k) { if (u[k]) o[k] = String(u[k]).slice(0, 500); });
    if (u.landing) o.landing_page = location.origin + String(u.landing).slice(0, 300);
    return o;
  }
  // form: el formulario ya validado por el sitio; cart y P: carrito y catálogo del sitio; avisar(texto): muestra un error.
  function pagar(form, cart, P, avisar) {
    var btn = form.querySelector('button[type="submit"]'), txt = btn ? btn.textContent : '';
    var pay = (form.querySelector('input[name="ck-pay"]:checked') || {}).value || 'mp';
    var dl2 = (form.querySelector('input[name="ck-dl"]:checked') || {}).value || 'envio';
    var fa = d.getElementById('ck-fa');
    var body = {
      cart: cart.map(function (x) { return { sku: P[x.s].v[x.i].sku, qty: x.q }; }),
      buyer: { name: val('ck-nom'), email: val('ck-mail'), phone: val('ck-tel') },
      delivery: dl2 === 'retiro' ? { method: 'retiro' } : { method: 'envio', postal_code: val('ck-cp'), province: val('ck-loc'), address: val('ck-dir') },
      invoice: { a: !!(fa && fa.checked), tax_id: fa && fa.checked ? val('ck-cuit').replace(/\D/g, '') : '', national_id: val('ck-dni').replace(/\D/g, '') },
      pay: pay,
      ref: 'TD-' + ref(),
      atrib: plano(atribucion())
    };
    if (btn) { btn.disabled = true; btn.textContent = pay === 'transf' ? 'Confirmando…' : 'Abriendo ' + (MEDIOS[pay] || 'el pago') + '…'; }
    var fin = function (msg) { if (btn) { btn.disabled = false; btn.textContent = txt; } avisar(msg); };
    fetch(NEXGEN + '/api/web/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }, function () { return { ok: false, j: {} }; }); })
      .then(function (x) {
        if (!x.ok || !x.j.number) return fin(x.j.error || 'No pudimos procesar el pedido. Probá de nuevo o escribinos por WhatsApp.');
        dl.push({ event: 'add_payment_info', payment_type: MEDIOS[pay] || pay, ecommerce: { transaction_id: x.j.number } });
        location.href = x.j.redirect || x.j.status_url;
      })
      .catch(function () { fin('No hay conexión. Revisá internet y probá de nuevo.'); });
  }

  // Vuelta de la pasarela (/consumer/checkout?pedido=TD-…&t=…): muestra el estado del pedido.
  var consultas = 0;
  function estadoPedido() {
    var q = new URLSearchParams(location.search), n = q.get('pedido'), t = q.get('t');
    if (!n || !t) return;
    var form = d.querySelector('[data-ck-form]'), ok = d.querySelector('[data-ck-ok]');
    if (!form || !ok) return;
    form.hidden = true; ok.hidden = false;
    var num = ok.querySelector('[data-ck-n]'), msg = ok.querySelector('[data-ck-pay]'), h = ok.querySelector('h2');
    if (num) num.textContent = n;
    if (msg) msg.textContent = 'Consultando el estado del pago…';
    fetch(NEXGEN + '/api/web/pedido?n=' + encodeURIComponent(n) + '&t=' + encodeURIComponent(t), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (p) {
        if (!p || !p.status) { if (msg) msg.textContent = 'No encontramos ese pedido. Escribinos por WhatsApp y lo vemos.'; return; }
        var vaciar = function () { try { localStorage.removeItem('td-cart2'); } catch (e) {} };
        if (p.status === 'pagado') {
          vaciar();
          if (h) h.textContent = '¡Listo! Tu pago está acreditado.';
          if (msg) msg.textContent = p.delivery === 'retiro' ? 'Te avisamos por email cuando esté listo para retirar.' : 'Ya estamos preparando el envío. Te mandamos el seguimiento por email.';
          var clave = 'td-compra-' + p.number;
          if (!localStorage.getItem(clave)) {
            try { localStorage.setItem(clave, '1'); } catch (e) {}
            dl.push({ event: 'purchase', ecommerce: { transaction_id: p.number, value: p.amount, currency: 'ARS', items: p.items.map(function (i) { return { item_name: i.name, item_variant: i.variant, price: i.unit_price, quantity: i.qty }; }) } });
          }
        } else if (p.status === 'pendiente' && p.provider === 'transferencia') {
          vaciar();
          if (h) h.textContent = '¡Listo, recibimos tu pedido!';
          if (msg) msg.textContent = 'Te mandamos por email los datos para transferir. Reservamos el stock por 48 h.';
        } else if (p.status === 'pendiente') {
          if (h) h.textContent = 'Tu pago está en proceso.';
          if (msg) msg.textContent = 'Te avisamos por email apenas se acredite.';
          if (consultas++ < 12) setTimeout(estadoPedido, 5000);
        } else {
          if (h) h.textContent = 'El pago no se completó.';
          if (msg) msg.textContent = 'Tu carrito sigue guardado: podés volver a intentarlo con otro medio de pago, o escribinos por WhatsApp.';
        }
      })
      .catch(function () { if (msg) msg.textContent = 'No pudimos consultar el pago. Revisá tu email o escribinos por WhatsApp.'; });
  }

  // ---------- precios, promos, stock y financiación de NexGen (Gestión de ventas) ----------
  // La página trae window.TD_NEXGEN (se regenera cada minuto). Si NexGen no publica, quedan los precios del prototipo.
  var NX = w.TD_NEXGEN && w.TD_NEXGEN.publicado ? w.TD_NEXGEN : null;
  var FIN = NX && NX.financiacion && NX.financiacion.length ? NX.financiacion : null;
  var PAY = { mp: 'mercadopago', modo: 'modo', payway: 'payway', openpay: 'openpay', transf: 'transferencia' };
  function aplicarCatalogo(C) {
    if (!NX || !NX.productos) return;
    var by = {};
    NX.productos.forEach(function (x) { by[x.sku] = x; });
    C.forEach(function (p) {
      (p.v || []).forEach(function (v) {
        var x = by[v.sku];
        if (!x) return;
        v.p = x.precio;
        if (x.precio_antes) v.pa = x.precio_antes; else delete v.pa;
        if (x.iva != null) v.iva = x.iva / 100;
        if (x.stock === 'sin') v.st = 'no';
        else if (x.stock === 'ok' && (v.st === 'no' || v.st === 'pc')) v.st = 'ok';
      });
    });
  }
  function pct(n) { return String(Math.abs(n)).replace('.', ','); }
  function unPago(medio) { return FIN && FIN.filter(function (f) { return f.medio === medio && f.cuotas === 1; })[0]; }
  // Leyenda corta: cuotas sin interés (o las más largas) y el descuento por transferencia, según lo que rige hoy.
  function cuotasCorto() {
    if (!FIN) return 'Hasta 18 cuotas con Mercado Pago';
    var largas = FIN.filter(function (f) { return f.cuotas > 1; });
    var sin = largas.filter(function (f) { return f.recargo_pct <= 0; }).sort(function (a, b) { return b.cuotas - a.cuotas; })[0];
    var max = largas.sort(function (a, b) { return b.cuotas - a.cuotas; })[0];
    var t = sin ? 'Hasta ' + sin.cuotas + ' cuotas sin interés con ' + sin.etiqueta : max ? 'Hasta ' + max.cuotas + ' cuotas con ' + max.etiqueta : '';
    var tr = unPago('transferencia');
    if (tr && tr.recargo_pct < 0) t += (t ? ' · ' : '') + pct(tr.recargo_pct) + ' % off por transferencia';
    return t || 'Pagá con tarjeta o transferencia';
  }
  // Detalle de la ficha: precio con cada medio que rige hoy y el valor de cada cuota.
  function cuotasLista(precio, money) {
    if (!FIN || !precio) return '<li>1 pago o transferencia: ' + money(precio) + '</li><li>Cuotas con tarjeta: el monto de cada cuota, el total y el <b>CFT</b> se muestran al pagar.</li>';
    return FIN.map(function (f) {
      var total = Math.round(precio * (1 + f.recargo_pct / 100));
      var extra = f.recargo_pct < 0 ? ' (' + pct(f.recargo_pct) + ' % off)' : f.recargo_pct === 0 && f.cuotas > 1 ? ' sin interés' : '';
      return '<li>' + f.etiqueta + ': ' + (f.cuotas > 1 ? f.cuotas + ' cuotas de ' + money(total / f.cuotas) + ' (total ' + money(total) + ')' : money(total)) + extra + '</li>';
    }).join('') + '<li>El <b>CFT</b> y el total final los informa cada medio al pagar.</li>';
  }
  // En el checkout: descuento o recargo de cada medio en 1 pago, según lo que rige hoy.
  function marcarMedios() {
    if (!FIN) return;
    Array.prototype.forEach.call(d.querySelectorAll('input[name="ck-pay"]'), function (r) {
      var f = unPago(PAY[r.value]), label = r.closest('label');
      if (!label || label.querySelector('[data-nx]')) return;
      if (!f || !f.recargo_pct) return;
      var s = d.createElement('span');
      s.setAttribute('data-nx', '');
      s.className = 'cs2';
      s.textContent = f.recargo_pct < 0 ? pct(f.recargo_pct) + ' % off' : '+' + pct(f.recargo_pct) + ' %';
      label.appendChild(s);
    });
  }

  w.TDR = { actual: actual, ir: ir, mostrada: mostrada, titulo: titulo, alCarrito: alCarrito, ref: ref, atribucion: atribucion, aRuta: aRuta, pagar: pagar, estadoPedido: estadoPedido, aplicarCatalogo: aplicarCatalogo, cuotasCorto: cuotasCorto, cuotasLista: cuotasLista };
})();
