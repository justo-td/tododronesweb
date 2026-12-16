import { SITIO, SITIO_URL, INDEXAR, SIN_INDEXAR, aRuta, rutaDe, todasLasRutas } from "@/lib/rutas";

// Cada dirección es HTML estático (rápido y fácil de leer para Google) que se regenera cada minuto con los precios,
// promos, stock y financiación que publica NexGen (Gestión de ventas).
export const dynamic = "force-static";
export const dynamicParams = false;
export const revalidate = 60;

const NEXGEN_CATALOGO = "https://nexgen-app.com/api/web/catalogo";

/** Catálogo del día publicado por NexGen. Si NexGen no responde o no publica, la web usa los precios del prototipo. */
async function catalogoNexgen(): Promise<string> {
  try {
    const res = await fetch(NEXGEN_CATALOGO, { next: { revalidate: 60 }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return "null";
    const j = (await res.json()) as { publicado?: boolean };
    if (!j || j.publicado !== true) return "null";
    // JSON dentro de <script>: sin "<" para que nada pueda cerrar la etiqueta.
    return JSON.stringify(j).replace(/</g, "\\u003c");
  } catch {
    return "null";
  }
}

export function generateStaticParams() {
  return todasLasRutas().map((r) => ({ ruta: r === "/" ? [] : r.slice(1).split("/") }));
}

const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID ?? "";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Deja visible solo la vista de esta dirección (el resto queda oculto, como en el prototipo). */
function cuerpo(visible: string) {
  return SITIO.body.replace(/(<div class="view[^"]*" data-view=")([a-z0-9-]+)("(?: hidden)?>)/g, (_, a: string, v: string) =>
    `${a}${v}"${v === visible ? "" : " hidden"}>`,
  );
}

export async function GET(_req: Request, ctx: RouteContext<"/[[...ruta]]">) {
  const { ruta } = await ctx.params;
  const r = rutaDe(ruta);
  if (!r) return new Response("No encontrada", { status: 404 });

  const visible = r.alias ?? r.view;
  const canonica = SITIO_URL + aRuta(r.alias ?? r.view);
  const titulo = r.view === "inicio" ? r.title : `${r.title} · TodoDrones`;
  const descripcion = r.description || "TodoDrones: drones DJI para Agricultura, Consumer y Enterprise, con garantía oficial.";
  const indexar = INDEXAR && !SIN_INDEXAR.has(r.view) && !r.alias;
  const v = SITIO.version;
  const nexgen = await catalogoNexgen();

  const gtmHead = GTM_ID
    ? `<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer',${JSON.stringify(GTM_ID)});</script>`
    : "";
  const gtmBody = GTM_ID
    ? `<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=${encodeURIComponent(GTM_ID)}" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="es-AR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(descripcion)}">
<link rel="canonical" href="${esc(canonica)}">
${indexar ? "" : '<meta name="robots" content="noindex, nofollow">'}
<meta property="og:type" content="website">
<meta property="og:locale" content="es_AR">
<meta property="og:site_name" content="TodoDrones">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(descripcion)}">
<meta property="og:url" content="${esc(canonica)}">
<meta property="og:image" content="${esc(SITIO_URL)}/img/td-logo.png">
<link rel="icon" href="/img/td-logo.svg" type="image/svg+xml">
<script>window.dataLayer=window.dataLayer||[];</script>
${gtmHead}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@1,600&family=Poppins:wght@400;500;600&display=swap">
<link rel="stylesheet" href="/sitio/estilos.css?v=${v}">
</head>
<body>
${gtmBody}
${cuerpo(visible)}
<script>window.TD_NEXGEN=${nexgen};</script>
<script src="/td/td.js?v=${v}"></script>
<script src="/sitio/iconos.js?v=${v}"></script>
<script src="/sitio/app.js?v=${v}"></script>
</body>
</html>
`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
