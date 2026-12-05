import type { MetadataRoute } from "next";
import { INDEXAR, SITIO_URL } from "@/lib/rutas";

export default function robots(): MetadataRoute.Robots {
  if (!INDEXAR) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/", disallow: ["/consumer/carrito", "/consumer/checkout", "/api/"] }, sitemap: `${SITIO_URL}/sitemap.xml` };
}
