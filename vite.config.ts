import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import { radarData } from "./script/vite-radar-data.ts";
import { prerenderSite } from "./script/vite-prerender.ts";

export default defineConfig({
  // "mpa": sem fallback de SPA; o plugin prerenderSite entrega cada página e o 404
  appType: "mpa",
  plugins: [
    react(),
    tailwindcss(),
    radarData(),
    prerenderSite(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets"),
    },
  },
  root: path.resolve(import.meta.dirname, "client"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
  },
  server: {
    port: 5000,
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
});
