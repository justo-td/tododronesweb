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
      else if (v === 'consumer-checkout') { var k = carrito(); if (k.length) ecommerce('begin_checkout', k); }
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

  w.TDR = { actual: actual, ir: ir, mostrada: mostrada, titulo: titulo, alCarrito: alCarrito, ref: ref, atribucion: atribucion, aRuta: aRuta };
})();
