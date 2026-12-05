# Web TodoDrones

Sitio público de TodoDrones (Agro, Consumer y Enterprise). Next.js 16 publicado en Vercel.

## Cómo está armado hoy (etapa 1)

El diseño sale del prototipo `prototipo/index.html`, sin cambios visuales. Al publicar, `scripts/extraer-prototipo.mjs` lo separa en piezas:

| Pieza | Qué es |
|---|---|
| `public/sitio/estilos.css`, `iconos.js`, `app.js` | Estilos y scripts del prototipo; el ruteo se adapta a direcciones reales |
| `src/generado/sitio.json` | El HTML del cuerpo y la lista de páginas con título y descripción |
| `src/app/[[...ruta]]/route.ts` | Arma cada página como HTML estático: título, descripción, link canónico y medición |
| `public/td/td.js` | Ruteo (de `#vista` a `/agro`, `/consumer/tienda`…), medición y atribución |

Lo generado no se versiona. Para cambiar textos, precios o productos se edita `prototipo/index.html`. Más adelante, el catálogo va a salir de NexGen y los textos de un editor.

### Direcciones

| Dirección | Qué muestra |
|---|---|
| `/` | Inicio |
| `/nosotros`, `/contacto` | Las páginas con ese nombre |
| `/agro`, `/agro/blog`, `/agro/nota` | Agro |
| `/agro/drones`, `/agro/capacitacion`, `/agro/servicio`, `/agro/contacto`, `/agro/t100`… | `/agro` en la sección correspondiente |
| `/consumer`, `/consumer/tienda`, `/consumer/carrito`, `/consumer/checkout`, `/consumer/ayuda`, `/consumer/arrepentimiento` | Consumer |
| `/consumer/<producto>` | Ficha del producto (ej. `/consumer/mavic-4-pro`) |
| `/enterprise` | Enterprise |

Los links viejos con `#` siguen andando y pasan solos a la dirección nueva.

## Medición

`window.dataLayer` lleva estos eventos, que lee Google Tag Manager:

| Evento | Cuándo |
|---|---|
| `td_pagina` | Cada vez que se muestra una página: `page_path`, `page_title`, `td_vista`, `td_primera` (la primera de la visita) |
| `view_item` | Se abre la ficha de un producto Consumer (formato ecommerce GA4) |
| `add_to_cart` | Se agrega al carrito |
| `view_cart` | Se abre el carrito |
| `begin_checkout` | Se abre el checkout |
| `td_whatsapp` | Clic en cualquier WhatsApp: `td_linea` (agro/consumer/enterprise), `td_ref` |
| `generate_lead` | Se envía bien el formulario de contacto Agro |
| `sign_up` | Alguien se suscribe al newsletter (`method: newsletter`) |

GA4, Meta Pixel, Google Ads y Hotjar o PostHog se configuran **en GTM**, no en el código. El contenedor se activa con la variable `NEXT_PUBLIC_GTM_ID`.

## Atribución

- **Cookie `td_atrib`** (90 días, propia): guarda el primer y el último origen de la visita (`utm_*`, `gclid`, `gbraid`, `wbraid`, `fbclid`, o el sitio de donde vino) y la página de entrada. No guarda datos personales.
- **Cookie `td_ref`**: un código al azar de 6 caracteres.
- **WhatsApp:** cada mensaje que sale de la web suma `Ref. web: TD-XXXXXX`. NexGen lo lee para saber que el chat vino de la web y vincularlo con la campaña.

## Variables de entorno (Vercel)

| Variable | Para qué |
|---|---|
| `NEXT_PUBLIC_GTM_ID` | ID del contenedor de Google Tag Manager (`GTM-XXXXXXX`). Sin ella, no se carga GTM |
| `NEXT_PUBLIC_SITIO_URL` | Dominio final. Por defecto `https://www.tododrones.com.ar` |
| `NEXT_PUBLIC_INDEXAR` | Poner `si` **recién cuando el dominio real apunte a Vercel**. Mientras tanto la web no aparece en Google, y las vistas previas nunca aparecen |

Las claves de pasarelas y de Andreani van solo en Vercel, nunca en el repo.

## Comandos

```bash
npm install
npm run dev     # http://localhost:3000
npm run build
npm run lint
```

## Próximas etapas

1. Pasarelas: tarjeta (formulario de la pasarela, sin datos de tarjeta en nuestros servidores), MODO, Openpay y transferencia con CVU por pedido. Avisos firmados y pedidos en NexGen.
2. Andreani: cotización, envío, etiqueta y seguimiento. Página «Seguí tu pedido».
3. Catálogo y stock desde NexGen; textos editables por marketing.
4. Fichas en React con datos estructurados para Google (precio, stock, reseñas).
