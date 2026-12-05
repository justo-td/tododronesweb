// Solo lo usa la página de "no encontrada": el sitio en sí lo arma src/app/[[...ruta]]/route.ts.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", color: "#1A1A1A" }}>{children}</body>
    </html>
  );
}
