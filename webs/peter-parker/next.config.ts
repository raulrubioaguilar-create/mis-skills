import type { NextConfig } from "next";

// Exportación estática: la página privada de Claude solo sirve archivos.
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
};

export default nextConfig;
