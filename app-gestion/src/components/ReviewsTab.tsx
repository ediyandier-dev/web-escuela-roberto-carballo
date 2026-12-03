import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, X, Trash2, Undo2 } from "lucide-react";
import { sb, q } from "../lib/supabase";
import { fdate } from "../helpers/format";
import { toast } from "../helpers/toast";
import { Button } from "./Button";
import ui from "./AdminShell.module.css";
import { ReviewNotify } from "./ReviewNotify";

export type Review = {
  id: number;
  name: string;
  stars: number;
  body: string;
  status: "pendiente" | "aprobada" | "rechazada";
  created_at: string;
};

export const REVIEWS_KEY = ["reviews"] as const;

/** Todas las reseñas (solo administradores, por RLS). Se refresca sola cada minuto. */
export function useReviews() {
  return useQuery({
    queryKey: REVIEWS_KEY,
    queryFn: () =>
      q(sb.from("reviews").select("id,name,stars,body,status,created_at").order("created_at", { ascending: false })) as Promise<Review[]>,
    refetchInterval: 60_000,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: true,
  });
}

const FILTERS: { id: Review["status"]; label: string }[] = [
  { id: "pendiente", label: "Pendientes" },
  { id: "aprobada", label: "Publicadas" },
  { id: "rechazada", label: "Rechazadas" },
];

export function ReviewsTab() {
  const qc = useQueryClient();
  const { data, isPending, error } = useReviews();
  const [filter, setFilter] = useState<Review["status"]>("pendiente");
  const [armed, setArmed] = useState<number | null>(null);

  const { mutate, isPending: busy } = useMutation({
    mutationFn: async (a: { id: number; status?: Review["status"]; remove?: boolean }) => {
      if (a.remove) await q(sb.from("reviews").delete().eq("id", a.id).select("id"));
      else await q(sb.from("reviews").update({ status: a.status, reviewed_at: new Date().toISOString() }).eq("id", a.id).select("id"));
      return a;
    },
    onSuccess: (a) => {
      qc.invalidateQueries({ queryKey: REVIEWS_KEY });
      toast.success(
        a.remove ? "Reseña borrada" : a.status === "aprobada" ? "Publicada en la web" : a.status === "rechazada" ? "Rechazada: no sale en la web" : "Vuelve a pendientes"
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const all = data ?? [];
  const list = all.filter((r) => r.status === filter);
  const count = (s: Review["status"]) => all.filter((r) => r.status === s).length;

  return (
    <>
      <h1 className={ui.title}>Reseñas</h1>
      <p className={ui.note}>
        Las reseñas que escriben en la web llegan aquí. Solo salen en la web las que aceptas.
      </p>
      <div className={ui.chips} role="tablist">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            role="tab"
            aria-selected={filter === f.id}
            className={`${ui.chip} ${filter === f.id ? ui.chipActive : ""}`}
            onClick={() => setFilter(f.id)}
          >
            {f.label} ({count(f.id)})
          </button>
        ))}
      </div>

      {isPending && <p className={ui.empty}>Cargando…</p>}
      {error && <p className={ui.empty}>{(error as Error).message}</p>}
      {!isPending && !error && list.length === 0 && (
        <p className={ui.empty}>
          {filter === "pendiente" ? "No hay reseñas esperando. Cuando alguien escriba una, aparecerá aquí." : "No hay ninguna."}
        </p>
      )}

      {list.map((r) => (
        <article key={r.id} className={ui.item}>
          <div>
            <div className={ui.itemTitle}>{r.name}</div>
            <p className={ui.itemMeta}>
              <span style={{ color: "#F5A524", letterSpacing: ".1em" }} aria-label={`${r.stars} de 5 estrellas`}>
                {"★".repeat(r.stars)}{"☆".repeat(5 - r.stars)}
              </span>{" "}
              · {fdate(r.created_at.slice(0, 10))}
            </p>
          </div>
          <p style={{ gridColumn: "1 / -1", margin: "var(--spacing-2) 0 0", whiteSpace: "pre-wrap" }}>«{r.body}»</p>
          <div className={ui.itemActions}>
            {r.status !== "aprobada" && (
              <Button size="sm" shape="pill" disabled={busy} onClick={() => mutate({ id: r.id, status: "aprobada" })}>
                <Check size={16} /> Aceptar y publicar
              </Button>
            )}
            {r.status !== "rechazada" && (
              <Button size="sm" shape="pill" variant="outline" disabled={busy} onClick={() => mutate({ id: r.id, status: "rechazada" })}>
                <X size={16} /> {r.status === "aprobada" ? "Quitar de la web" : "Rechazar"}
              </Button>
            )}
            {r.status === "rechazada" && (
              <Button size="sm" shape="pill" variant="ghost" disabled={busy} onClick={() => mutate({ id: r.id, status: "pendiente" })}>
                <Undo2 size={16} /> Volver a pendientes
              </Button>
            )}
            <Button
              size="sm"
              shape="pill"
              variant={armed === r.id ? "destructive" : "ghost"}
              disabled={busy}
              onClick={() => {
                if (armed === r.id) { mutate({ id: r.id, remove: true }); setArmed(null); }
                else setArmed(r.id);
              }}
              onBlur={() => setArmed(null)}
            >
              <Trash2 size={16} /> {armed === r.id ? "Toca otra vez para borrar" : "Borrar"}
            </Button>
          </div>
        </article>
      ))}

      <ReviewNotify />
    </>
  );
}
