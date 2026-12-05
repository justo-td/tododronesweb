# Web TodoDrones

Sitio público de TodoDrones. Cómo está armado: `README.md`.

- Idioma: español (Argentina), con voseo.
- Flujo: rama → PR → Vercel en verde → merge a `main` (producción en Vercel).
- **Merge automático autorizado por el dueño:** con el deploy de Vercel en verde, Claude mergea el PR sin esperar revisión y avisa qué subió. Nunca se mergea con Vercel en rojo.
- El diseño sale de `prototipo/index.html`; no editar lo generado (`public/sitio/`, `src/generado/`).
- Secretos (pasarelas, Andreani) solo en variables de Vercel. Nunca datos de tarjeta en nuestros servidores.
- No conectar el dominio real hasta que las pasarelas estén al 100%.
