import type { Metadata, Viewport } from "next";
import "./globals.css";
import Motor from "@/components/Motor";
import Intro from "@/components/Intro";
import Chrome from "@/components/Chrome";

export const metadata: Metadata = {
  title: "Peter Parker — Queens, NY",
  description: "La web personal de Peter Parker: su cuarto, su barrio de noche, sus fotos, sus trajes y una tienda de exposición. Ejercicio de diseño sin fines comerciales.",
  other: {
    "claude:search":
      "Web personal de un personaje que se recorre como una película: el scroll mueve la cámara por un edificio de Queens y su cuarto, y cruza una Nueva York en 3D al anochecer detrás de un muñeco enmascarado que se balancea entre los rascacielos, pasa el puente y el instituto y vuelve a casa por la ventana. Portada con un retrato sobre el que se pinta una máscara con el ratón, galería de fotos en 3D, máscaras de diseño propio y una tienda de exposición. Estilo cine, rojo y marino.",
  },
};

export const viewport: Viewport = { themeColor: "#0b0d12", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&family=Mrs+Saint+Delafield&family=Reenie+Beanie&display=block"
        />
      </head>
      <body>
        <Motor />
        <Intro />
        <Chrome />
        <main>{children}</main>
      </body>
    </html>
  );
}
