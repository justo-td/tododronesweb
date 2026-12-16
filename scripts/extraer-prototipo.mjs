// Separa el prototipo (prototipo/index.html) en las piezas que sirve la web Next.js:
//   public/sitio/estilos.css   estilos tal cual
//   public/sitio/iconos.js     script de íconos tal cual
//   public/sitio/app.js        script del sitio, con el ruteo adaptado a direcciones reales (/agro, /consumer/tienda…)
//   src/generado/sitio.json    cuerpo HTML + lista de rutas con título y descripción
// Corre solo antes de `npm run dev` y `npm run build`. Lo generado no se versiona: se edita el prototipo.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";

const src = readFileSync("prototipo/index.html", "utf8");

function between(a, b, from = 0) {
  const i = src.indexOf(a, from);
  const j = src.indexOf(b, i + a.length);
  if (i < 0 || j < 0) throw new Error(`No encontré ${a}…${b} en el prototipo`);
  return { text: src.slice(i + a.length, j), end: j + b.length };
}

// Rutas relativas de archivos ("img/x.webp") → absolutas ("/img/x.webp"), para que anden en /agro/blog, etc.
const absolutize = (s) => s.replace(/(["'(])((?:img|video|pdf)\/)/g, "$1/$2");

const css = absolutize(between("<style>", "</style>").text);
const bodyStart = src.indexOf(">", src.indexOf("<body")) + 1;
const firstScript = src.indexOf("<script>", bodyStart);
const body = absolutize(src.slice(bodyStart, firstScript));
const s1 = between("<script>", "</script>", firstScript);
const s2 = between("<script>", "</script>", s1.end);
const iconos = absolutize(s1.text);
let app = absolutize(s2.text);

// --- Ruteo: el prototipo navega con #vista; la web usa direcciones reales. Cambios puntuales, verificados. ---
function patch(from, to) {
  const n = app.split(from).length - 1;
  if (n !== 1) throw new Error(`Parche del ruteo: esperaba 1 aparición de «${from}» y hay ${n}. Revisá el prototipo.`);
  app = app.replace(from, () => to);
}
patch("var h = (location.hash || '').slice(1);", "var h = TDR.actual();");
patch("history.replaceState(null, '', '#agro');", "TDR.ir('agro');");
patch(
  "$$('.view').forEach(function (v) { v.hidden = v.dataset.view !== h; });",
  "$$('.view').forEach(function (v) { v.hidden = v.dataset.view !== h; }); TDR.mostrada(h);",
);
patch("var cur = location.hash || '#inicio';", "var cur = '#' + TDR.actual();");
patch(
  "document.title = (h === 'inicio' ? 'TodoDrones' : (t ? t.textContent : 'TodoDrones')) + ' · Prototipo';",
  "document.title = TDR.titulo(h, t);",
);
// Medición: catálogo visible para td.js y carrito (agregar) sin tocar la lógica.
// Precios, promos y stock de NexGen (Gestión de ventas): se aplican antes de armar el sitio. Ver TDR.aplicarCatalogo.
patch("var CBY = {}; C.forEach(function (p) { CBY[p.slug] = p; });", "TDR.aplicarCatalogo(C); var CBY = {}; C.forEach(function (p) { CBY[p.slug] = p; }); window.TD_PRODUCTOS = CBY;");
// Financiación del día (NexGen): leyenda de cuotas de las tarjetas y detalle de la ficha.
patch("'<span class=\"q\">Hasta 18 cuotas con Mercado Pago</span>'", "'<span class=\"q\">' + TDR.cuotasCorto() + '</span>'");
patch("'<span class=\"cuo\">Hasta <b>18 cuotas con Mercado Pago</b> · 12 cuotas con MODO</span>'", "'<span class=\"cuo\">' + TDR.cuotasCorto() + '</span>'");
patch(
  "'<details><summary>Ver cuotas y CFT</summary><ul><li>1 pago o transferencia: ' + money(v.p) + '</li><li>Cuotas con tarjeta: el monto de cada cuota, el total y el <b>CFT</b> se muestran desde Mercado Pago y MODO. <span class=\"pend\">[a conectar]</span></li>",
  "'<details><summary>Ver cuotas y CFT</summary><ul>' + TDR.cuotasLista(v.p, money) + '",
);
// Checkout real: el pedido se cobra en NexGen (pasarela hosteada). Ver public/td/td.js (TDR.pagar).
patch(
  "var n = 'TD-' + Math.floor(100000 + Math.random() * 899999), pay = ($('input[name=\"ck-pay\"]:checked', ck) || {}).value;",
  "TDR.pagar(ck, CART, CBY, alertBox); return;",
);
patch(
  "if (ex) ex.q++; else CART.push({ s: s, i: i, q: 1 });",
  "if (ex) ex.q++; else CART.push({ s: s, i: i, q: 1 }); TDR.alCarrito(CBY[s], CBY[s].v[i]);",
);

// --- Datos para las rutas: vistas fijas + fichas Agro + productos Consumer ---
function jsonArray(name) {
  const key = `var ${name} = `;
  const i = s2.text.indexOf(key);
  if (i < 0) throw new Error(`No encontré ${name} en el prototipo`);
  let depth = 0;
  let inStr = false;
  const start = i + key.length;
  for (let k = start; k < s2.text.length; k++) {
    const c = s2.text[k];
    if (inStr) {
      if (c === "\\") k++;
      else if (c === '"') inStr = false;
    } else if (c === '"') inStr = true;
    else if (c === "[" || c === "{") depth++;
    else if (c === "]" || c === "}") {
      depth--;
      if (depth === 0) return JSON.parse(s2.text.slice(start, k + 1));
    }
  }
  throw new Error(`No pude leer ${name}`);
}
const strip = (html) => html.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

const routes = [];
const viewRe = /<div class="view[^"]*" data-view="([a-z0-9-]+)"/g;
const marks = [...body.matchAll(viewRe)];
marks.forEach((m, k) => {
  const chunk = body.slice(m.index, k + 1 < marks.length ? marks[k + 1].index : body.length);
  const h1 = chunk.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
  const p = chunk.match(/<p class="[^"]*(?:lead|sub|bajada)[^"]*"[^>]*>([\s\S]*?)<\/p>/) || chunk.match(/<p[^>]*>([\s\S]{40,}?)<\/p>/);
  routes.push({ view: m[1], title: h1 ? strip(h1[1]).replace(/\.$/, "") : "TodoDrones", description: p ? strip(p[1]).slice(0, 160) : "" });
});

// Alias de Agro que el prototipo lleva a una sección dentro de /agro.
for (const alias of ["agro-drones", "agro-capacitacion", "agro-servicio", "agro-contacto"]) {
  const agro = routes.find((r) => r.view === "agro");
  routes.push({ view: alias, title: agro.title, description: agro.description, alias: "agro" });
}
for (const d of jsonArray("PROD")) {
  // El prototipo lleva las fichas Agro a la sección de equipos dentro de /agro.
  routes.push({ view: `agro-${d.slug}`, title: d.n, description: d.lead ?? "", alias: "agro" });
}
for (const p of jsonArray("C").filter((p) => p.cat !== "energia" && p.cat !== "acc")) {
  routes.push({ view: `consumer-p-${p.slug}`, title: p.n, description: (p.lead ?? p.d ?? "").slice(0, 160), dynamic: true, product: true });
}

// Huella corta del contenido para que el navegador no use una versión vieja de los archivos.
const version = createHash("sha256").update(css + iconos + app).digest("hex").slice(0, 10);

mkdirSync("public/sitio", { recursive: true });
mkdirSync("src/generado", { recursive: true });
writeFileSync("public/sitio/estilos.css", css);
writeFileSync("public/sitio/iconos.js", iconos);
writeFileSync("public/sitio/app.js", app);
writeFileSync("src/generado/sitio.json", JSON.stringify({ version, body, routes }));
// Catálogo para NexGen: el checkout recalcula el pedido con estos precios (nunca con los del navegador).
const productos = jsonArray("C").flatMap((p) => p.v.map((v) => ({ sku: v.sku, slug: p.slug, nombre: p.n, variante: v.n, precio: v.p ?? null, stock: v.st ?? "" })));
writeFileSync("public/catalogo.json", JSON.stringify({ version, generado: new Date().toISOString(), productos }));
console.log(`Prototipo separado: ${routes.length} rutas, versión ${version}.`);
