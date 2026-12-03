import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

// Se compila a ../gestion (GitHub Pages). config.js, icons/ y manifest ya viven allí.
export default defineConfig({
  base: "./",
  plugins: [react()],
  resolve: { alias: { "react-helmet": resolve(__dirname, "src/shims/react-helmet.tsx") } },
  build: {
    outDir: "../gestion",
    emptyOutDir: false,
    assetsDir: "assets",
    rollupOptions: {
      input: {
        admin: resolve(__dirname, "index.html"),
        profesor: resolve(__dirname, "profesor/index.html"),
        factura: resolve(__dirname, "factura/index.html"),
        confirmar: resolve(__dirname, "confirmar/index.html"),
      },
    },
  },
});
