import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

// Demo de Batuta: la misma app con datos inventados en el navegador (sin Supabase).
// npm run build:demo  →  ../../batuta/demo
const REPL: [RegExp, string][] = [
  [/Escuela de Música Roberto Carballo/g, "Escuela de Música Demo"],
  [/Escuela Carballo/g, "Batuta Demo"],
  [/Roberto Carballo/g, "Batuta"],
];
const demo = (): Plugin => ({
  name: "batuta-demo",
  enforce: "pre",
  async resolveId(src, importer, opts) {
    if (!/lib\/supabase$/.test(src) || !importer) return null;
    const r = await this.resolve(src, importer, { ...opts, skipSelf: true });
    return r ? r.id.replace(/supabase\.ts$/, "supabase.demo.ts") : null;
  },
  transform(code, id) {
    if (!/\/src\/.*\.(tsx?)$/.test(id)) return null;
    let out = code;
    for (const [a, b] of REPL) out = out.replace(a, b);
    return out === code ? null : { code: out, map: null };
  },
  transformIndexHtml(html) {
    let out = html.replace(/<script src="config\.js"><\/script>\n?/, "").replace(/<link rel="manifest"[^>]*>\n?/, "");
    out = out.replace('content="#6a3cf0"', 'content="#171433"');
    for (const [a, b] of REPL) out = out.replace(a, b);
    return out;
  },
});

export default defineConfig({
  base: "./",
  plugins: [demo(), react()],
  resolve: { alias: { "react-helmet": resolve(__dirname, "src/shims/react-helmet.tsx") } },
  build: {
    outDir: resolve(__dirname, "../../batuta/demo"),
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
