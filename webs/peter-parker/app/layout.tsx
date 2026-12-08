import type { Metadata, Viewport } from "next";
import "./globals.css";
import Motor from "@/components/Motor";
import Intro from "@/components/Intro";
import Chrome from "@/components/Chrome";

export const metadata: Metadata = {
  title: "Peter Parker — Queens, NY",
  description: "La web personal de Peter Parker: un juego para cruzar Nueva York de telaraña en telaraña, sus fotos, sus trajes y una tienda de exposición. Ejercicio de diseño sin fines comerciales.",
  other: {
    "claude:search":
      "Web personal de un personaje que se recorre jugando: sobre vídeo real de Nueva York, mantienes pulsado para que un muñeco enmascarado lance la telaraña y se balancee de calle en calle, del Midtown al puente de Brooklyn y a su barrio en Queens, hasta entrar por la ventana de su cuarto. En cada parada se abre una parte de la web: sus fotos, su doble vida, sus trajes y una tienda de exposición. Portada con un retrato sobre el que se pinta una máscara con el ratón. Estilo cine, rojo y marino.",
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
