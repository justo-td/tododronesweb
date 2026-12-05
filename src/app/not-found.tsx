export const metadata = { title: "Página no encontrada · TodoDrones", robots: { index: false } };

export default function NotFound() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", textAlign: "center", padding: 24 }}>
      <div>
        <h1 style={{ fontSize: 28, margin: "0 0 8px" }}>No encontramos esta página.</h1>
        <p style={{ margin: "0 0 20px", color: "#5E6366" }}>Puede que el link esté mal escrito o que el producto ya no esté.</p>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- el sitio no es React: link común */}
        <a href="/" style={{ color: "#053050", fontWeight: 600 }}>Ir al inicio</a>
      </div>
    </main>
  );
}
