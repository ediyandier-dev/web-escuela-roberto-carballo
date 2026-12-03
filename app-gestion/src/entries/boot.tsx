import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "../components/Toaster";
import { initThemeMode } from "../components/ThemeModeSwitch";
import { supabaseReady } from "../lib/supabase";
import "../base.css";

/** Monta una página de la app con lo común: datos, avisos y tema claro/oscuro. */
export function boot(page: ReactNode) {
  initThemeMode();
  const qc = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: true } } });
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <QueryClientProvider client={qc}>
        {supabaseReady ? page : <p style={{ padding: 24 }}>Falta conectar la base de datos (config.js).</p>}
        <Toaster />
      </QueryClientProvider>
    </StrictMode>
  );
}
