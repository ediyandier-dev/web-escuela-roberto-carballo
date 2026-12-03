import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Send } from "lucide-react";
import { sb, q } from "../lib/supabase";
import { toast } from "../helpers/toast";
import { Button } from "./Button";
import { Input } from "./Input";
import ui from "./AdminShell.module.css";

type Cfg = { email_to: string; resend_key: string; wa_phone: string; wa_key: string; tg_token: string; tg_chat: string };
const EMPTY: Cfg = { email_to: "", resend_key: "", wa_phone: "", wa_key: "", tg_token: "", tg_chat: "" };
const KEY = ["notify_settings"] as const;

const A = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noopener" style={{ color: "var(--primary)", fontWeight: 700 }}>{children}</a>
);

/** Ajustes del aviso por cada reseña nueva (email, WhatsApp o Telegram). */
export function ReviewNotify() {
  const qc = useQueryClient();
  const { data, error } = useQuery({
    queryKey: KEY,
    queryFn: () => q(sb.from("notify_settings").select("email_to,resend_key,wa_phone,wa_key,tg_token,tg_chat").eq("id", 1).maybeSingle()) as Promise<Cfg | null>,
  });
  const [f, setF] = useState<Cfg>(EMPTY);
  useEffect(() => { if (data) setF({ ...EMPTY, ...data }); }, [data]);
  const set = (k: keyof Cfg) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value.trim() });

  const persist = async () => {
    const phone = f.wa_phone.replace(/[^\d+]/g, "");
    await q(sb.from("notify_settings").update({ ...f, wa_phone: phone && !phone.startsWith("+") ? `+34${phone}` : phone }).eq("id", 1).select("id"));
  };
  const save = useMutation({
    mutationFn: persist,
    onSuccess: () => { qc.invalidateQueries({ queryKey: KEY }); toast.success("Avisos guardados"); },
    onError: (e: Error) => toast.error(e.message),
  });
  const test = useMutation({
    mutationFn: async () => { await persist(); await q(sb.rpc("notify_test")); },
    onSuccess: () => toast.success("Aviso de prueba enviado. Debería llegarte en unos segundos."),
    onError: (e: Error) => toast.error(e.message),
  });

  if (error) {
    return (
      <section className={ui.panel}>
        <h2 className={ui.panelTitle}><Bell size={16} /> Avisos de reseñas nuevas</h2>
        <p className={ui.note}>Falta activar los avisos en la base de datos (archivo avisos-resenas.sql).</p>
      </section>
    );
  }

  const active = [
    f.email_to && f.resend_key ? "email" : "",
    f.wa_phone && f.wa_key ? "WhatsApp" : "",
    f.tg_token && f.tg_chat ? "Telegram" : "",
  ].filter(Boolean);

  return (
    <section className={ui.panel}>
      <div className={ui.panelHead}>
        <h2 className={ui.panelTitle}><Bell size={16} style={{ verticalAlign: "-2px" }} /> Avisos de reseñas nuevas</h2>
        <span className={ui.note} style={{ margin: 0 }}>{active.length ? `Activo: ${active.join(", ")}` : "Sin avisos"}</span>
      </div>
      <p className={ui.note}>Rellena uno (o varios) y cada reseña nueva te llegará al momento.</p>

      <h3 className={ui.sub} style={{ marginTop: "var(--spacing-4)" }}>Email</h3>
      <p className={ui.note}>
        1. Crea una cuenta gratis en <A href="https://resend.com/signup">Resend</A> con este mismo email.
        2. Crea una clave en <A href="https://resend.com/api-keys">API Keys</A> («Create API Key») y pégala aquí.
      </p>
      <label className={ui.field}>Tu email<Input type="email" value={f.email_to} onChange={set("email_to")} placeholder="tu@email.com" /></label>
      <label className={ui.field}>Clave de Resend<Input value={f.resend_key} onChange={set("resend_key")} placeholder="re_…" autoComplete="off" /></label>

      <h3 className={ui.sub}>WhatsApp</h3>
      <p className={ui.note}>
        1. Guarda el número de CallMeBot y mándale por WhatsApp «I allow callmebot to send me messages»: <A href="https://www.callmebot.com/blog/free-api-whatsapp-messages/">instrucciones y número</A>.
        2. Te contesta con tu clave (apikey). Pégala aquí.
      </p>
      <label className={ui.field}>Tu móvil<Input inputMode="tel" value={f.wa_phone} onChange={set("wa_phone")} placeholder="+34 600 000 000" /></label>
      <label className={ui.field}>Clave de CallMeBot<Input value={f.wa_key} onChange={set("wa_key")} placeholder="123456" autoComplete="off" /></label>

      <h3 className={ui.sub}>Telegram</h3>
      <p className={ui.note}>
        1. Crea un bot con <A href="https://t.me/BotFather">@BotFather</A> («/newbot») y pega aquí el token.
        2. Escríbele cualquier cosa a tu bot y saca tu número de chat con <A href="https://t.me/userinfobot">@userinfobot</A>.
      </p>
      <label className={ui.field}>Token del bot<Input value={f.tg_token} onChange={set("tg_token")} placeholder="123456:ABC…" autoComplete="off" /></label>
      <label className={ui.field}>Número de chat<Input value={f.tg_chat} onChange={set("tg_chat")} placeholder="123456789" /></label>

      <h3 className={ui.sub}>Número en el icono de la app</h3>
      <p className={ui.note}>
        Con la app instalada en el móvil u ordenador, el icono muestra cuántas reseñas esperan. En iPhone hay que permitir las notificaciones una vez.
      </p>
      <div className={ui.toolbar}>
        <Button
          shape="pill"
          variant="outline"
          onClick={async () => {
            if (!("Notification" in window)) { toast.error("Este navegador no lo admite. Instala la app en la pantalla de inicio."); return; }
            const r = await Notification.requestPermission();
            if (r === "granted") toast.success("Listo: el icono mostrará el número de reseñas pendientes.");
            else toast.error("Has bloqueado el permiso. Actívalo en los ajustes del navegador.");
          }}
        >
          <Bell size={16} /> Activar número en el icono
        </Button>
      </div>

      <div className={ui.toolbar}>
        <Button shape="pill" disabled={save.isPending} onClick={() => save.mutate()}>Guardar</Button>
        <Button shape="pill" variant="outline" disabled={test.isPending || !active.length} onClick={() => test.mutate()}>
          <Send size={16} /> Enviar aviso de prueba
        </Button>
      </div>
    </section>
  );
}
