import { useMemo, useState } from "react";
import { Check, CheckCheck, ChevronLeft, ChevronRight, Plus, Trash2, UserPlus, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "./Dialog";
import type { AdminState } from "../endpoints/admin/state_GET.schema";
import { useRun } from "../helpers/useAdminData";
import { fdate, monthName, todayISO, waLink, normPhone } from "../helpers/format";
import { Button } from "./Button";
import { Badge } from "./Badge";
import { appUrl } from "../lib/supabase";
import { Input } from "./Input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "./Select";
import { classesByStudent, classLabel } from "../helpers/classes";
import ui from "./AdminShell.module.css";
import cal from "./LessonsTab.module.css";

const NONE = "__none";
const DOW = ["L", "M", "X", "J", "V", "S", "D"];

export function LessonsTab({ data }: { data: AdminState }) {
  const { run, pending } = useRun();
  const now = todayISO();
  const [y, setY] = useState(Number(now.slice(0, 4)));
  const [m, setM] = useState(Number(now.slice(5, 7)) - 1);
  const [sel, setSel] = useState(now);
  const [time, setTime] = useState("");
  const [studentId, setStudentId] = useState("");
  const [classId, setClassId] = useState("");
  const [teacherId, setTeacherId] = useState(NONE);
  const [armed, setArmed] = useState<number | null>(null);
  const [repeat, setRepeat] = useState("1");
  const [newOpen, setNewOpen] = useState(false);
  const [resched, setResched] = useState<{ id: number; date: string; time: string } | null>(null);
  const [nw, setNw] = useState({ name: "", phone: "", instrument: "", kind: "individual" as "individual" | "grupal" });

  /** Fechas de la clase: la elegida y las siguientes semanas (mismo día de la semana). */
  const weeklyDates = (start: string, n: number) =>
    Array.from({ length: n }, (_, i) => {
      const t = new Date(`${start}T12:00:00`);
      t.setDate(t.getDate() + 7 * i);
      return t.toLocaleDateString("sv-SE");
    });

  const key = `${y}-${String(m + 1).padStart(2, "0")}`;
  const studentName = useMemo(() => new Map(data.students.map((s) => [s.id, s.name])), [data.students]);
  const teacherName = useMemo(() => new Map(data.teachers.map((t) => [t.id, t.name])), [data.teachers]);
  const classesOf = useMemo(() => classesByStudent(data.classes), [data.classes]);
  const classById = useMemo(() => new Map(data.classes.map((c) => [c.id, c])), [data.classes]);
  /** Instrumento de una clase del calendario (o el del alumno si la clase no lo indica). */
  const instrumentOf = (l: { studentId: number; classId: number | null }) =>
    (l.classId ? classById.get(l.classId)?.instrument : classesOf.get(l.studentId)?.[0]?.instrument)?.trim() ?? "";
  const studentClasses = classesOf.get(Number(studentId)) ?? [];
  const pickedClass = studentClasses.find((c) => String(c.id) === classId);

  const counts = useMemo(() => {
    const c = new Map<string, number>();
    data.lessons.forEach((l) => c.set(l.lessonDate, (c.get(l.lessonDate) ?? 0) + 1));
    return c;
  }, [data.lessons]);

  /** Clases de mañana (y sueltas) a las que hay que pedir confirmación por WhatsApp. */
  const tomorrow = useMemo(() => {
    const t = new Date(`${now}T12:00:00`);
    t.setDate(t.getDate() + 1);
    return t.toLocaleDateString("sv-SE");
  }, [now]);
  const school = data.settings.schoolName;
  const toConfirm = useMemo(() => {
    const out: { key: string; lessonId: number | null; singleId: number | null; name: string; phone: string; time: string; instrument: string; reminded: boolean; guardian: string; token: string; rsvp: "si" | "no" | null }[] = [];
    data.lessons.forEach((l) => {
      if (l.lessonDate !== tomorrow || l.status !== "pendiente") return;
      const s = data.students.find((x) => x.id === l.studentId);
      out.push({ key: `l${l.id}`, lessonId: l.id, singleId: null, name: s?.name ?? "Alumno", phone: s?.phone ?? "", time: l.lessonTime, instrument: instrumentOf(l), reminded: l.reminded, guardian: s?.guardianName ?? "", token: l.rsvpToken, rsvp: l.rsvp });
    });
    data.singleLessons.forEach((x) => {
      if (x.lessonDate !== tomorrow || x.status !== "pendiente") return;
      out.push({ key: `s${x.id}`, lessonId: null, singleId: x.id, name: x.name, phone: x.phone, time: x.lessonTime, instrument: x.instrument.trim(), reminded: x.reminded, guardian: "", token: x.rsvpToken, rsvp: x.rsvp });
    });
    return out.sort((a, b) => a.time.localeCompare(b.time));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.lessons, data.students, data.singleLessons, tomorrow, classById, classesOf]);
  const confirmText = (r: (typeof toConfirm)[number]) => {
    const link = appUrl(`confirmar/?t=${r.token}`);
    const ins = r.instrument ? ` de ${r.instrument.toLowerCase()}` : "";
    return r.guardian
      ? `Hola ${r.guardian.split(" ")[0]}, te recuerdo que mañana ${fdate(tomorrow)}${r.time ? ` a las ${r.time}` : ""} ${r.name.split(" ")[0]} tiene su clase${ins}.\n¿Asistirá? Pulsa aquí y elige «Asistiré» o «No asistiré»:\n${link}\nGracias.\n— ${school}`
      : `Hola ${r.name.split(" ")[0]}, te recuerdo que mañana ${fdate(tomorrow)}${r.time ? ` a las ${r.time}` : ""} tienes tu clase${ins}.\n¿Asistirás? Pulsa aquí y elige «Asistiré» o «No asistiré»:\n${link}\nGracias.\n— ${school}`;
  };
  const rsvpBadge = (v: "si" | "no" | null) =>
    v === "si" ? <Badge variant="success">Asistirá</Badge> : v === "no" ? <Badge variant="destructive">No asistirá</Badge> : null;

  const offset = (new Date(y, m, 1).getDay() + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  const dayList = data.lessons
    .filter((l) => l.lessonDate === sel)
    .sort((a, b) => a.lessonTime.localeCompare(b.lessonTime));
  const monthLessons = data.lessons.filter((l) => l.lessonDate.slice(0, 7) === key);
  const monthCount = monthLessons.length;

  /** Resumen del mes por alumno: dadas, faltas que se cobran (grupal) y faltas que no se cobran (individual). */
  const summary = useMemo(() => {
    const m = new Map<string, { studentId: number; classId: number | null; dadas: number; faltaGrupal: number; faltaIndividual: number; pendientes: number }>();
    monthLessons.forEach((l) => {
      const k = `${l.studentId}-${l.classId ?? 0}`;
      const r = m.get(k) ?? { studentId: l.studentId, classId: l.classId, dadas: 0, faltaGrupal: 0, faltaIndividual: 0, pendientes: 0 };
      if (l.status === "dada") r.dadas += 1;
      else if (l.status === "falta") { if (l.kind === "grupal") r.faltaGrupal += 1; else if (!l.recoveredLessonId) r.faltaIndividual += 1; }
      else r.pendientes += 1;
      m.set(k, r);
    });
    return [...m.entries()]
      .map(([sid, r]) => {
        const many = (classesOf.get(r.studentId)?.length ?? 0) > 1;
        const ins = many ? instrumentOf(r) : "";
        return { sid, name: `${studentName.get(r.studentId) ?? "Alumno"}${ins ? ` · ${ins}` : ""}`, ...r };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthLessons, studentName, classesOf, classById]);

  const step = (d: number) => {
    const t = new Date(y, m + d, 1);
    setY(t.getFullYear());
    setM(t.getMonth());
  };

  /** Al elegir alumno (y su instrumento), el profesor se rellena con el de esa clase. */
  const pickClass = (v: string, sid = studentId) => {
    setClassId(v);
    const c = (classesOf.get(Number(sid)) ?? []).find((x) => String(x.id) === v);
    if (c) setTeacherId(c.teacherId ? String(c.teacherId) : NONE);
  };
  const pickStudent = (v: string) => {
    setStudentId(v);
    const cs = classesOf.get(Number(v)) ?? [];
    if (cs.length === 1) pickClass(String(cs[0].id), v);
    else {
      setClassId("");
      const s = data.students.find((x) => String(x.id) === v);
      setTeacherId(s?.teacherId ? String(s.teacherId) : NONE);
    }
  };

  return (
    <>
      <h1 className={ui.title}>Clases</h1>
      {toConfirm.length > 0 && (
        <section className={cal.panel} style={{ marginBottom: "var(--spacing-4)" }}>
          <h2 className={ui.sub} style={{ marginTop: 0 }}>Pedir confirmación para mañana · {toConfirm.length}</h2>
          {toConfirm.map((r) => (
            <div key={r.key} className={cal.lessonRow}>
              <span>
                <span className={cal.time}>{r.time || "--:--"}</span>
                {r.name}{r.reminded && !r.rsvp ? " · avisado" : ""} {rsvpBadge(r.rsvp)}
              </span>
              {normPhone(r.phone) ? (
                <Button asChild size="sm" shape="pill" variant={r.reminded ? "outline" : "primary"}>
                  <a href={waLink(r.phone, confirmText(r))} target="_blank" rel="noreferrer"
                    onClick={() => {
                      if (r.lessonId) run({ action: "markLessonReminded", id: r.lessonId });
                      if (r.singleId) run({ action: "markSingleReminded", id: r.singleId });
                    }}>
                    {r.reminded ? "Enviar de nuevo" : "Enviar WhatsApp"}
                  </a>
                </Button>
              ) : (
                <span className={ui.note}>Sin teléfono</span>
              )}
            </div>
          ))}
        </section>
      )}
      <div className={cal.nav}>
        <Button variant="outline" size="sm" shape="pill" onClick={() => step(-1)} aria-label="Mes anterior"><ChevronLeft size={16} /></Button>
        <span className={cal.month}>{monthName(key)}</span>
        <Button variant="outline" size="sm" shape="pill" onClick={() => step(1)} aria-label="Mes siguiente"><ChevronRight size={16} /></Button>
      </div>
      <p className={ui.note}>{monthCount} {monthCount === 1 ? "clase" : "clases"} este mes. Toca un día para ver y añadir clases (♪ = clases del día).</p>

      <div className={cal.grid}>
        {DOW.map((d) => <span key={d} className={cal.dow}>{d}</span>)}
        {Array.from({ length: offset }).map((_, i) => <span key={`b${i}`} />)}
        {Array.from({ length: days }).map((_, i) => {
          const date = `${key}-${String(i + 1).padStart(2, "0")}`;
          const n = counts.get(date) ?? 0;
          return (
            <button
              key={date}
              className={`${cal.day} ${date === now ? cal.today : ""} ${date === sel ? cal.sel : ""}`}
              onClick={() => setSel(date)}
              aria-label={fdate(date)}
            >
              {i + 1}
              {n > 0 && <span className={cal.count}>♪{n}</span>}
            </button>
          );
        })}
      </div>

      <section className={cal.panel}>
        <h2 className={ui.sub} style={{ marginTop: 0 }}>{fdate(sel)}</h2>
        {dayList.length === 0 && <p className={ui.note}>No hay clases este día.</p>}
        {dayList.length > 0 && (
          <p className={ui.note} style={{ marginTop: 0 }}>Marca cada clase: <strong>Clase dada</strong> o <strong>No asistió</strong>.</p>
        )}
        {dayList.filter((l) => l.status === "pendiente").length > 1 && (
          <Button size="sm" variant="outline" shape="pill" disabled={pending} style={{ marginBottom: "var(--spacing-2)" }}
            onClick={() => {
              const ids = dayList.filter((l) => l.status === "pendiente").map((l) => l.id);
              run({ action: "setLessonsStatus", ids, status: "dada" }, `${ids.length} clases marcadas como dadas`);
            }}>
            <CheckCheck size={16} /> Marcar todas las pendientes como dadas
          </Button>
        )}
        {dayList.map((l) => (
          <div key={l.id} className={`${cal.lessonCard} ${cal[`st_${l.status}`]}`}>
            <div className={cal.lessonHead}>
              <span>
                <span className={cal.time}>{l.lessonTime || "--:--"}</span>
                {studentName.get(l.studentId) ?? "Alumno"}{instrumentOf(l) ? ` · ${instrumentOf(l)}` : ""} · {l.teacherId ? teacherName.get(l.teacherId) : "Sin profesor"}
                {l.rsvp && <> {rsvpBadge(l.rsvp)}</>}
              </span>
              <Button size="sm" variant="ghost" shape="pill" disabled={pending}
                onClick={() => {
                  if (armed !== l.id) { setArmed(l.id); setTimeout(() => setArmed(null), 3000); return; }
                  run({ action: "deleteLesson", id: l.id }, "Clase borrada");
                }}>
                <Trash2 size={14} /> {armed === l.id ? "¿Seguro?" : "Borrar"}
              </Button>
            </div>
            <span className={`${cal.kindTag} ${l.kind === "grupal" ? cal.kindGrupal : ""}`}
              title="El tipo se cambia en la ficha del alumno (en su instrumento)">
              {l.kind === "grupal" ? "Grupal" : "Individual"}
            </span>
            <div className={cal.seg} role="group" aria-label="¿Se dio la clase?">
              {([["pendiente", "Pendiente"], ["dada", "Clase dada"], ["falta", "No asistió"]] as const).map(([s, label]) => (
                <button key={s} type="button" disabled={pending}
                  className={`${cal.segBtn} ${l.status === s ? cal[`on_${s}`] : ""}`}
                  aria-pressed={l.status === s}
                  onClick={() => l.status !== s && run({ action: "setLessonStatus", id: l.id, status: s })}>
                  {s === "dada" && <Check size={14} />}{s === "falta" && <X size={14} />}{label}
                </button>
              ))}
            </div>
            {l.status === "falta" && l.kind === "individual" && (() => {
              const rec = l.recoveredLessonId ? data.lessons.find((x) => x.id === l.recoveredLessonId) : undefined;
              return rec ? (
                <button type="button" className={cal.kindTag} onClick={() => setSel(rec.lessonDate)}
                  title="Ir al día de la clase de recuperación">
                  Reprogramada: {fdate(rec.lessonDate)}{rec.lessonTime ? ` · ${rec.lessonTime}` : ""}
                </button>
              ) : (
                <Button size="sm" variant="outline" shape="pill" disabled={pending}
                  onClick={() => setResched({ id: l.id, date: l.lessonDate, time: l.lessonTime })}>
                  Reprogramar clase
                </Button>
              );
            })()}
          </div>
        ))}

        <h3 className={ui.sub} style={{ fontSize: "1.1rem" }}>Añadir clase</h3>
        {data.students.length === 0 ? (
          <p className={ui.note}>Primero añade un alumno en la pestaña Alumnos.</p>
        ) : (
          <>
            <div className={ui.grid2}>
              <label className={ui.field}>Hora
                <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
              </label>
              <label className={ui.field}>Alumno
                <Select value={studentId} onValueChange={pickStudent}>
                  <SelectTrigger><SelectValue placeholder="Elige alumno" /></SelectTrigger>
                  <SelectContent>
                    {data.students.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </label>
            </div>
            {studentClasses.length > 1 && (
              <label className={ui.field}>Instrumento
                <Select value={classId} onValueChange={(v) => pickClass(v)}>
                  <SelectTrigger><SelectValue placeholder="Elige instrumento" /></SelectTrigger>
                  <SelectContent>
                    {studentClasses.map((c) => <SelectItem key={c.id} value={String(c.id)}>{classLabel(c, teacherName)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </label>
            )}
            <label className={ui.field}>Profesor
              <Select value={teacherId} onValueChange={setTeacherId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>Sin profesor</SelectItem>
                  {data.teachers.map((t) => <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </label>
            {studentId && (
              <p className={ui.note} style={{ marginTop: 0 }}>
                Tipo de clase: <strong>{(pickedClass?.classKind ?? data.students.find((x) => String(x.id) === studentId)?.classKind) === "grupal" ? "Grupal" : "Individual"}</strong> (se cambia en la ficha del alumno)
              </p>
            )}
            <label className={ui.field}>Repetir
              <Select value={repeat} onValueChange={setRepeat}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">Solo este día</SelectItem>
                  <SelectItem value="4">Cada semana · 4 semanas</SelectItem>
                  <SelectItem value="8">Cada semana · 8 semanas</SelectItem>
                  <SelectItem value="12">Cada semana · 12 semanas</SelectItem>
                  <SelectItem value="26">Cada semana · 26 semanas (medio curso)</SelectItem>
                </SelectContent>
              </Select>
            </label>
            <div className={ui.itemActions} style={{ marginTop: 0 }}>
              <Button shape="pill" disabled={pending || !studentId || (studentClasses.length > 1 && !classId)}
                onClick={() => {
                  const n = Number(repeat);
                  const tid = teacherId === NONE ? null : Number(teacherId);
                  if (n <= 1) {
                    run(
                      { action: "addLesson", studentId: Number(studentId), classId: pickedClass?.id ?? null, teacherId: tid, lessonDate: sel, lessonTime: time },
                      "Clase añadida",
                      () => setTime("")
                    );
                  } else {
                    run(
                      { action: "addLessons", studentId: Number(studentId), classId: pickedClass?.id ?? null, teacherId: tid, lessonTime: time, dates: weeklyDates(sel, n) },
                      `${n} clases añadidas, una por semana`,
                      () => { setTime(""); setRepeat("1"); }
                    );
                  }
                }}>
                <Plus size={16} /> {Number(repeat) > 1 ? `Añadir ${repeat} clases` : "Añadir clase"}
              </Button>
              <Button variant="outline" shape="pill" onClick={() => setNewOpen(true)}>
                <UserPlus size={16} /> Alumno nuevo
              </Button>
            </div>
          </>
        )}
        {data.students.length === 0 && (
          <Button variant="outline" shape="pill" onClick={() => setNewOpen(true)}>
            <UserPlus size={16} /> Alumno nuevo
          </Button>
        )}
      </section>

      <section className={cal.panel} style={{ marginTop: "var(--spacing-4)" }}>
        <h2 className={ui.sub} style={{ marginTop: 0 }}>Resumen de {monthName(key)}</h2>
        {summary.length === 0 ? (
          <p className={ui.note}>Aún no hay clases este mes.</p>
        ) : (
          <div className={cal.sumTable}>
            <span className={cal.sumHead}>Alumno</span>
            <span className={cal.sumHead}>Dadas</span>
            <span className={cal.sumHead}>Faltas grupal</span>
            <span className={cal.sumHead}>A recuperar</span>
            {summary.map((r) => (
              <div key={r.sid} className={cal.sumRow}>
                <span>{r.name}{r.pendientes > 0 ? <em className={cal.pend}> · {r.pendientes} pendientes</em> : null}</span>
                <span>{r.dadas}</span>
                <span>{r.faltaGrupal}</span>
                <span>{r.faltaIndividual}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <Dialog open={resched !== null} onOpenChange={(o) => { if (!o) setResched(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Reprogramar clase</DialogTitle></DialogHeader>
          {resched && (
            <>
              <div className={ui.grid2}>
                <label className={ui.field}>Nueva fecha
                  <Input type="date" value={resched.date} onChange={(e) => setResched({ ...resched, date: e.target.value })} />
                </label>
                <label className={ui.field}>Hora
                  <Input type="time" value={resched.time} onChange={(e) => setResched({ ...resched, time: e.target.value })} />
                </label>
              </div>
              <DialogFooter>
                <Button shape="pill" disabled={pending || !resched.date}
                  onClick={() => run(
                    { action: "rescheduleLesson", id: resched.id, lessonDate: resched.date, lessonTime: resched.time },
                    "Clase reprogramada",
                    () => { setSel(resched.date); const t = new Date(`${resched.date}T12:00:00`); setY(t.getFullYear()); setM(t.getMonth()); setResched(null); }
                  )}>
                  Reprogramar
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Alumno nuevo</DialogTitle></DialogHeader>
          <label className={ui.field}>Nombre
            <Input value={nw.name} onChange={(e) => setNw({ ...nw, name: e.target.value })} />
          </label>
          <label className={ui.field}>Teléfono (WhatsApp)
            <Input type="tel" value={nw.phone} onChange={(e) => setNw({ ...nw, phone: e.target.value })} />
          </label>
          <label className={ui.field}>Instrumento
            <Input value={nw.instrument} onChange={(e) => setNw({ ...nw, instrument: e.target.value })} />
          </label>
          <label className={ui.field}>Tipo de clase
            <Select value={nw.kind} onValueChange={(v) => setNw({ ...nw, kind: v as "individual" | "grupal" })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="individual">Individual</SelectItem>
                <SelectItem value="grupal">Grupal</SelectItem>
              </SelectContent>
            </Select>
          </label>
          <p className={ui.note}>Se asigna al profesor que elijas en el formulario de la clase. Luego podrás completar la ficha en Alumnos.</p>
          <DialogFooter>
            <Button shape="pill" disabled={pending || !nw.name.trim()}
              onClick={() => run(
                {
                  action: "addStudent", name: nw.name, phone: nw.phone, instrument: nw.instrument.trim(),
                  teacherId: teacherId === NONE ? null : Number(teacherId), classKind: nw.kind,
                },
                "Alumno añadido. Ya puedes elegirlo en la lista.",
                () => { setNewOpen(false); setNw({ name: "", phone: "", instrument: "", kind: "individual" }); }
              )}>
              Añadir alumno
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

