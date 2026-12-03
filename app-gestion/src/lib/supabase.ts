import { createClient, type PostgrestError } from "@supabase/supabase-js";

declare global {
  interface Window { RC_CONFIG?: { url?: string; key?: string } }
}

// Datos de conexión públicos (clave "publishable"): están en gestion/config.js.
const cfg = window.RC_CONFIG ?? {};
export const supabaseReady = !!(cfg.url && cfg.key);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const sb = createClient<any>(cfg.url || "http://localhost", cfg.key || "sin-clave", {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

/** Dirección base de la app (…/gestion/), para crear enlaces a factura, profesor y confirmar. */
export function appUrl(path = ""): string {
  const p = window.location.pathname;
  const i = p.indexOf("/gestion/");
  const base = i >= 0 ? p.slice(0, i + "/gestion/".length) : "/";
  return `${window.location.origin}${base}${path}`;
}

/** Traduce los errores de Supabase a frases claras. */
export function friendly(e: unknown): Error {
  const m = (e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : String(e ?? "")) || "";
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return new Error("Sin conexión. Revisa internet y prueba otra vez.");
  if (/Invalid login credentials/i.test(m)) return new Error("Email o contraseña incorrectos.");
  if (/Email not confirmed/i.test(m)) return new Error("Ese email aún no está confirmado.");
  if (/row-level security|permission denied|No autorizado|JWT/i.test(m)) return new Error(`No tienes permiso para hacer esto. Vuelve a entrar. (${m})`);
  if (/duplicate key/i.test(m)) return new Error("Eso ya existe.");
  return new Error(m || "Algo ha fallado. Prueba otra vez.");
}

/** Espera una consulta de Supabase y lanza un error claro si falla. */
export async function q<T>(p: PromiseLike<{ data: T | null; error: PostgrestError | null }>): Promise<NonNullable<T>> {
  const r = await p;
  if (r.error) throw friendly(r.error);
  return r.data as NonNullable<T>;
}
