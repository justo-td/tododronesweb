import type { MetadataRoute } from "next";
import { SITIO, SITIO_URL, SIN_INDEXAR, aRuta } from "@/lib/rutas";

export default function sitemap(): MetadataRoute.Sitemap {
  return SITIO.routes
    .filter((r) => !r.alias && !SIN_INDEXAR.has(r.view))
    .map((r) => ({ url: SITIO_URL + aRuta(r.view), changeFrequency: "weekly", priority: r.view === "inicio" ? 1 : r.product ? 0.8 : 0.6 }));
}
