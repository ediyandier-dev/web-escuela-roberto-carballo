import { useEffect, useState } from "react";
import { Helmet } from "react-helmet";
import { Check, X } from "lucide-react";
import { sb, q } from "../lib/supabase";
import { fdate } from "../helpers/format";
import { Button } from "../components/Button";
import { Badge } from "../components/Badge";
import ui from "../components/AdminShell.module.css";

type View = {
  name: string; instrument: string; date: string; time: string; rsvp: "si" | "no" | null;
  status: string; school: string; schoolPhone: string;
};

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const longDate = (iso: string) => `${DIAS[new Date(`${iso}T12:00:00`).getDay()]} ${fdate(iso)}`;

// Página pública: solo muestra UNA clase (la del enlace) y deja responder Asistiré / No asistiré.
export default function ConfirmarPage() {
  const token = new URLSearchParams(window.location.search).get("t") ?? "";
  const [view, setView] = useState<View | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "missing">("loading");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    q(sb.rpc("attendance_get", { p_token: token }))
      .then((r) => { if (r) { setView(r as View); setState("ok"); } else setState("missing"); })
      .catch(() => setState("missing"));
  }, [token]);

  const answer = async (a: "si" | "no") => {
    setBusy(true);
    setErr("");
    try {
      const r = (await q(sb.rpc("attendance_reply", { p_token: token, p_answer: a }))) as View | null;
      if (r) setView(r);
      if (r && r.rsvp !== a) setErr("Esta clase ya pasó y no se puede cambiar la respuesta.");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "No se pudo guardar. Prueba otra vez.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={ui.page}>
      <Helmet><title>Confirmar asistencia – Escuela Carballo</title></Helmet>
      <main className={ui.content} style={{ maxWidth: 520 }}>
        <div className={ui.brand} style={{ marginBottom: "var(--spacing-4)" }}>
          <img src="../icons/icon-192.png" alt="" width={40} height={40} style={{ borderRadius: 10 }} />
          <span>Roberto Carballo<span className={ui.brandSub}>Escuela de Música</span></span>
        </div>
        {state === "loading" && <p className={ui.empty}>Cargando…</p>}
        {state === "missing" && <p className={ui.empty}>No encontramos esta clase. Revisa el enlace o escribe a la escuela.</p>}
        {state === "ok" && view && (
          <section className={ui.item} style={{ display: "block" }}>
            <h1 className={ui.title}>Hola, {view.name}</h1>
            <p style={{ fontSize: "1.1rem", margin: "0 0 var(--spacing-2)" }}>
              Tu clase{view.instrument.trim() ? ` de ${view.instrument.trim().toLowerCase()}` : ""} es el <b>{longDate(view.date)}</b>
              {view.time ? <> a las <b>{view.time}</b></> : null}.
            </p>
            <p className={ui.note}>¿Vendrás? Pulsa una opción. Puedes cambiarla hasta el día de la clase.</p>
            {view.rsvp && (
              <p style={{ margin: "var(--spacing-3) 0" }}>
                <Badge variant={view.rsvp === "si" ? "success" : "warning"}>
                  {view.rsvp === "si" ? "Has confirmado que vienes" : "Has avisado de que no vienes"}
                </Badge>
              </p>
            )}
            <div className={ui.itemActions} style={{ marginTop: "var(--spacing-4)" }}>
              <Button shape="pill" size="lg" disabled={busy} variant={view.rsvp === "si" ? "primary" : "outline"} onClick={() => answer("si")}>
                <Check size={18} /> Asistiré
              </Button>
              <Button shape="pill" size="lg" disabled={busy} variant={view.rsvp === "no" ? "destructive" : "outline"} onClick={() => answer("no")}>
                <X size={18} /> No asistiré
              </Button>
            </div>
            {err && <p className={ui.note} style={{ color: "var(--error)" }}>{err}</p>}
            <p className={ui.note} style={{ marginTop: "var(--spacing-4)" }}>{view.school}{view.schoolPhone ? ` · ${view.schoolPhone}` : ""}</p>
          </section>
        )}
      </main>
    </div>
  );
}
