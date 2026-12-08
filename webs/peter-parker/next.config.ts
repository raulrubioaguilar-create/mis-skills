import type { NextConfig } from "next";

// Exportación estática: la página privada de Claude solo sirve archivos.
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  // nombre fijo y legible para la carpeta de la build (el hash aleatorio parece un secreto)
  generateBuildId: async () => "peter-parker",
};

export default nextConfig;
