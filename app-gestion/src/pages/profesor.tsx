import { useCallback, useEffect, useState } from "react";
import { Helmet } from "react-helmet";
import { postTeacherView, type OutputType } from "../endpoints/teacher/view_POST.schema";
import { eur, fdate, monthName, normalizeCode, todayISO } from "../helpers/format";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "../components/Select";
import ui from "../components/AdminShell.module.css";

const KEY = "rcm-teacher-code";

// Vista de profesor: SOLO LECTURA. No hay ningún campo de edición ni enlace al panel de administración.
export default function ProfesorPage() {
  const [code, setCode] = useState("");
  const [view, setView] = useState<OutputType | null>(null);
  const [month, setMonth] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (c: string, silent = false) => {
    setLoading(true);
    setError("");
    try {
      const v = await postTeacherView({ code: normalizeCode(c) });
      setView(v);
      setMonth((cur) =>
        cur && v.months.some((m) => m.month === cur) ? cur : (v.months[0]?.month ?? todayISO().slice(0, 7))
      );
      try { localStorage.setItem(KEY, normalizeCode(c)); } catch { /* sin almacenamiento */ }
    } catch (e) {
      if (!silent) setError(e instanceof Error ? e.message : "No se pudo abrir con ese código");
      else { try { localStorage.removeItem(KEY); } catch { /* sin almacenamiento */ } }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let c = "";
    try { c = localStorage.getItem(KEY) ?? ""; } catch { /* sin almacenamiento */ }
    const fromLink = new URLSearchParams(window.location.search).get("c");
    if (fromLink) { c = normalizeCode(fromLink); window.history.replaceState(null, "", window.location.pathname); }
    if (c) { setCode(c); load(c, true); }
  }, [load]);

  const logout = () => {
    try { localStorage.removeItem(KEY); } catch { /* sin almacenamiento */ }
    setView(null);
    setCode("");
    setMonth("");
  };

  const header = (
    <header className={ui.header}>
      <div className={ui.headerInner}>
        <div className={ui.brand}>
          <img src="../icons/icon-192.png" alt="" width={34} height={34} style={{ borderRadius: 9 }} />
          <span>
          Roberto Carballo
          <span className={ui.brandSub}>Escuela de Música · Profesores</span>
          </span>
        </div>
      </div>
    </header>
  );

  if (!view) {
    return (
      <div className={ui.page}>
        <Helmet><title>Acceso profesores – Escuela Carballo</title></Helmet>
        {header}
        <main className={ui.content}>
          <h1 className={ui.title}>Acceso profesores</h1>
          <label className={ui.field}>Tu código personal
            <Input
              value={code}
              placeholder="XXXXX-XXXXX"
              autoCapitalize="characters"
              autoComplete="off"
              onChange={(e) => setCode(normalizeCode(e.target.value))}
              onKeyDown={(e) => { if (e.key === "Enter" && code.length >= 3) load(code); }}
            />
          </label>
          {error && <p className={ui.note} style={{ color: "var(--destructive, #d33)" }}>{error}</p>}
          <Button shape="pill" disabled={loading || code.length < 3} onClick={() => load(code)}>
            {loading ? "Entrando…" : "Entrar"}
          </Button>
        </main>
      </div>
    );
  }

  const cur = view.months.find((m) => m.month === month) ?? view.months[0];
  const today = todayISO();
  const upcoming = view.lessons.filter((l) => l.date >= today);
  const past = view.lessons.filter((l) => l.date < today).reverse().slice(0, 20);
  const lessonRow = (l: OutputType["lessons"][number], i: number) => (
    <div key={`${l.date}${l.time}${i}`} className={ui.sheetRow}>
      <span><b>{fdate(l.date)}{l.time ? ` · ${l.time}` : ""}</b></span>
      <span>{l.student}</span>
    </div>
  );

  return (
    <div className={ui.page}>
      <Helmet><title>Mi hoja – Escuela Carballo</title></Helmet>
      {header}
      <main className={ui.content}>
        <h1 className={ui.title}>Hola, {view.name.split(" ")[0]}</h1>

        {cur && (
          <>
            <Select value={cur.month} onValueChange={setMonth}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {view.months.map((m) => <SelectItem key={m.month} value={m.month}>{monthName(m.month)}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className={ui.stats} style={{ marginTop: "var(--spacing-3)" }}>
              <div className={ui.stat}>
                <span className={ui.statValue}>{eur(cur.total)}</span>
                <span className={ui.statLabel}>Te corresponde cobrar en {monthName(cur.month)}</span>
              </div>
              <div className={ui.stat}>
                <span className={ui.statValue}>{eur(cur.pending)}</span>
                <span className={ui.statLabel}>Pendiente de pago</span>
              </div>
            </div>
            {cur.paid > 0 && <p className={ui.note}>Ya pagado: {eur(cur.paid)}</p>}

            <h2 className={ui.sub}>Por alumno</h2>
            <div className={ui.sheet} style={{ marginTop: 0 }}>
              {cur.rows.length === 0 && <p className={ui.note}>Sin importes este mes.</p>}
              {cur.rows.map((r) => (
                <div key={r.name} className={ui.sheetRow}>
                  <span>{r.name}{r.lessons ? ` · ${r.lessons} ${r.lessons === 1 ? "clase" : "clases"}` : ""}</span>
                  <b>{eur(r.share)}</b>
                </div>
              ))}
            </div>
          </>
        )}

        <h2 className={ui.sub}>Tus alumnos · {view.studentCount}</h2>
        {view.groups.length === 0 && <p className={ui.note}>Aún no tienes alumnos asignados.</p>}
        {view.groups.map((g) => (
          <div key={g.instrument} className={ui.sheet} style={{ marginTop: 0, marginBottom: "var(--spacing-3)" }}>
            <div className={`${ui.sheetRow} ${ui.sheetTotal}`} style={{ borderTop: 0, marginTop: 0, paddingTop: 0 }}>
              <span>{g.instrument}</span><span>{g.students.length}</span>
            </div>
            {g.students.map((n) => <div key={n} className={ui.sheetRow}><span>{n}</span></div>)}
          </div>
        ))}

        <h2 className={ui.sub}>Próximas clases</h2>
        <div className={ui.sheet} style={{ marginTop: 0 }}>
          {upcoming.length === 0 && <p className={ui.note}>No hay clases próximas.</p>}
          {upcoming.map(lessonRow)}
        </div>

        {past.length > 0 && (
          <>
            <h2 className={ui.sub}>Clases anteriores</h2>
            <div className={ui.sheet} style={{ marginTop: 0 }}>{past.map(lessonRow)}</div>
          </>
        )}

        <p className={ui.note}>Actualizado el {fdate(view.updatedAt)}</p>
        <div className={ui.toolbar}>
          <Button variant="outline" shape="pill" disabled={loading} onClick={() => load(code, true)}>Actualizar</Button>
          <Button variant="ghost" shape="pill" onClick={logout}>Salir</Button>
        </div>
      </main>
    </div>
  );
}

