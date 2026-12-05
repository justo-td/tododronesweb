import sitio from "@/generado/sitio.json";

export type Ruta = { view: string; title: string; description: string; alias?: string; dynamic?: boolean; product?: boolean };

export const SITIO = sitio as { version: string; body: string; routes: Ruta[] };

/** Vista del sitio → dirección. Igual que aRuta() en public/td/td.js. */
export function aRuta(view: string) {
  if (!view || view === "inicio") return "/";
  const m = /^consumer-p-(.+)$/.exec(view);
  if (m) return `/consumer/${m[1]}`;
  const i = view.indexOf("-");
  return i < 0 ? `/${view}` : `/${view.slice(0, i)}/${view.slice(i + 1)}`;
}

const POR_RUTA = new Map(SITIO.routes.map((r) => [aRuta(r.view), r]));

export function rutaDe(segmentos: string[] | undefined) {
  return POR_RUTA.get(`/${(segmentos ?? []).join("/")}`.replace(/^\/$/, "/"));
}

export function todasLasRutas() {
  return [...POR_RUTA.keys()];
}

/** Dirección pública del sitio (dominio final). */
export const SITIO_URL = (process.env.NEXT_PUBLIC_SITIO_URL ?? "https://www.tododrones.com.ar").replace(/\/$/, "");

/** Solo se deja indexar en Google cuando el dominio real apunta acá (hasta entonces, las pruebas no aparecen en buscadores). */
export const INDEXAR = process.env.NEXT_PUBLIC_INDEXAR === "si" && process.env.VERCEL_ENV !== "preview";

/** Páginas que no tienen sentido en Google. */
export const SIN_INDEXAR = new Set(["consumer-carrito", "consumer-checkout"]);
