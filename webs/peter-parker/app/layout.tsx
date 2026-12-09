import type { Metadata, Viewport } from "next";
import "./globals.css";
import Motor from "@/components/Motor";
import Intro from "@/components/Intro";
import Chrome from "@/components/Chrome";

export const metadata: Metadata = {
  title: "Peter Parker — Queens, NY",
  description: "La web personal de Peter Parker: bajas a Nueva York y la cruzas de telaraña en telaraña hasta sus fotos, su doble vida y sus trajes. Ejercicio de diseño sin fines comerciales.",
  other: {
    "claude:search":
      "Web personal de un personaje: una Nueva York en 3D hecha con el mapa real de OpenStreetMap, de Times Square al Empire State, que se cruza balanceándose de telaraña en telaraña con un muñeco enmascarado y la cámara detrás. Mantienes el dedo o la tecla para avanzar; en cada parada se queda colgado y puedes entrar: sus fotos, su doble vida, sus trajes y el cierre. Portada con un retrato sobre el que se pinta una máscara con el ratón. Estilo cine, rojo y marino.",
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
