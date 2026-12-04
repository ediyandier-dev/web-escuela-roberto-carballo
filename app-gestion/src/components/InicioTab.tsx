import { useMemo, useState } from "react";
import { AlertTriangle, MessageSquareQuote, CalendarPlus, CreditCard, Receipt, UserPlus } from "lucide-react";
import type { AdminState } from "../endpoints/admin/state_GET.schema";
import { eur, fdate, monthName, todayISO } from "../helpers/format";
import { useCountUp } from "../helpers/useCountUp";
import ui from "./AdminShell.module.css";
import { useReviews } from "./ReviewsTab";

export type TabId = "inicio" | "sueltas" | "pagos" | "facturas" | "alumnos" | "clases" | "profesores" | "ajustes" | "resenas";

const shiftMonth = (key: string, d: number) => {
  const [y, m] = key.split("-").map(Number);
  const t = new Date(y, m - 1 + d, 1);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}`;
};

const tomorrowISO = () => {
  const t = new Date(`${todayISO()}T12:00:00`);
  t.setDate(t.getDate() + 1);
  return t.toLocaleDateString("sv-SE");
};

export function InicioTab({ data, go }: { data: AdminState; go: (tab: TabId) => void }) {
  const today = todayISO();
  const month = today.slice(0, 7);
  const [picked, setPicked] = useState(month);

  const byMonth = useMemo(() => {
    const m = new Map<string, { paid: number; pend: number; n: number }>();
    data.payments.forEach((p) => {
      const k = p.payDate.slice(0, 7);
      const cur = m.get(k) ?? { paid: 0, pend: 0, n: 0 };
      if (p.paid) cur.paid += p.amount;
      else cur.pend += p.amount;
      cur.n += 1;
      m.set(k, cur);
    });
    return m;
  }, [data.payments]);

  const months = useMemo(() => [-5, -4, -3, -2, -1, 0].map((d) => shiftMonth(month, d)), [month]);
  const max = Math.max(1, ...months.map((k) => byMonth.get(k)?.paid ?? 0));
  const cur = byMonth.get(month) ?? { paid: 0, pend: 0, n: 0 };
  const total = cur.paid + cur.pend;
  const pct = total > 0 ? Math.round((cur.paid / total) * 100) : 0;
  const shownPaid = useCountUp(cur.paid);
  const sel = byMonth.get(picked) ?? { paid: 0, pend: 0, n: 0 };

  const pendingReviews = (useReviews().data ?? []).filter((r) => r.status === "pendiente").length;
  const overdue = data.payments.filter((p) => !p.paid && p.payDate <= today).length;

  const studentName = useMemo(() => new Map(data.students.map((s) => [s.id, s.name])), [data.students]);
  const teacherName = useMemo(() => new Map(data.teachers.map((t) => [t.id, t.name])), [data.teachers]);
  const lessonsOf = (date: string) =>
    data.lessons.filter((l) => l.lessonDate === date).sort((a, b) => a.lessonTime.localeCompare(b.lessonTime));
  const todayLessons = lessonsOf(today);
  const tomorrowLessons = lessonsOf(tomorrowISO());

  const hour = Number(new Date().toLocaleString("es-ES", { hour: "2-digit", hour12: false, timeZone: "Europe/Madrid" }));
  const greeting = hour < 14 ? "Buenos días" : hour < 21 ? "Buenas tardes" : "Buenas noches";

  const lessonRow = (l: AdminState["lessons"][number]) => (
    <div key={l.id} className={ui.row}>
      <span className={ui.rowTime}>{l.lessonTime || "--:--"}</span>
      <div className={ui.rowMain}>
        <div className={ui.rowTitle}>{studentName.get(l.studentId) ?? "Alumno"}</div>
        <p className={ui.itemMeta}>{[data.classes.find((c) => c.id === l.classId)?.instrument.trim(), l.teacherId ? teacherName.get(l.teacherId) : "Sin profesor"].filter(Boolean).join(" · ")}</p>
      </div>
    </div>
  );

  return (
    <>
      <h1 className={ui.title}>{greeting}</h1>
      <p className={ui.hello}>{monthName(month)} · {data.students.length} {data.students.length === 1 ? "alumno" : "alumnos"} · {data.teachers.length} {data.teachers.length === 1 ? "profesor" : "profesores"}</p>

      <section className={ui.hero} aria-label="Cobrado este mes">
        <span className={ui.heroLabel}>Cobrado en {monthName(month)}</span>
        <div className={ui.heroValue}>{eur(shownPaid)}</div>
        <div className={ui.heroBar} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className={ui.heroBarFill} style={{ width: `${pct}%` }} />
        </div>
        <div className={ui.heroMeta}>
          <span>{pct} % cobrado</span>
          <span>Pendiente {eur(cur.pend)}</span>
        </div>
      </section>

      {overdue > 0 && (
        <button className={ui.alert} onClick={() => go("facturas")}>
          <AlertTriangle size={20} />
          <span>{overdue} {overdue === 1 ? "pago pendiente" : "pagos pendientes"}. Toca para enviar recordatorios.</span>
        </button>
      )}

      {pendingReviews > 0 && (
        <button className={ui.alert} onClick={() => go("resenas")}>
          <MessageSquareQuote size={20} />
          <span>{pendingReviews} {pendingReviews === 1 ? "reseña nueva espera" : "reseñas nuevas esperan"} tu aprobación. Toca para revisarlas.</span>
        </button>
      )}

      <div className={ui.quick}>
        <button className={ui.quickBtn} onClick={() => go("pagos")}><CreditCard size={20} />Cobrar</button>
        <button className={ui.quickBtn} onClick={() => go("alumnos")}><UserPlus size={20} />Alumno</button>
        <button className={ui.quickBtn} onClick={() => go("clases")}><CalendarPlus size={20} />Clase</button>
        <button className={ui.quickBtn} onClick={() => go("facturas")}><Receipt size={20} />Factura</button>
      </div>

      <section className={ui.panel}>
        <div className={ui.panelHead}>
          <h2 className={ui.panelTitle}>Cobros de los últimos 6 meses</h2>
        </div>
        <div className={ui.bars}>
          {months.map((k, i) => {
            const v = byMonth.get(k)?.paid ?? 0;
            return (
              <button
                key={k}
                className={`${ui.barCol} ${picked === k ? ui.barActive : ""}`}
                onClick={() => setPicked(k)}
                aria-label={`${monthName(k)}: ${eur(v)}`}
                aria-pressed={picked === k}
              >
                <span style={{ flex: 1, display: "flex", alignItems: "flex-end" }}>
                  <span className={ui.bar} style={{ height: `${Math.max(3, (v / max) * 100)}%`, animationDelay: `${i * 70}ms` }} />
                </span>
                <span className={ui.barLabel}>{monthName(k).split(" ")[0].slice(0, 3)}</span>
              </button>
            );
          })}
        </div>
        <p className={ui.barDetail}>
          <strong style={{ color: "var(--foreground)" }}>{monthName(picked)}</strong>: cobrado {eur(sel.paid)}
          {sel.pend > 0 ? ` · pendiente ${eur(sel.pend)}` : ""} · {sel.n} {sel.n === 1 ? "pago" : "pagos"}
        </p>
      </section>

      <section className={ui.panel}>
        <div className={ui.panelHead}>
          <h2 className={ui.panelTitle}>Clases de hoy · {fdate(today)}</h2>
        </div>
        {todayLessons.length === 0 ? <p className={ui.note}>Hoy no hay clases apuntadas.</p> : todayLessons.map(lessonRow)}
      </section>

      <section className={ui.panel}>
        <div className={ui.panelHead}>
          <h2 className={ui.panelTitle}>Mañana</h2>
        </div>
        {tomorrowLessons.length === 0 ? <p className={ui.note}>Mañana no hay clases apuntadas.</p> : tomorrowLessons.map(lessonRow)}
      </section>
    </>
  );
}

