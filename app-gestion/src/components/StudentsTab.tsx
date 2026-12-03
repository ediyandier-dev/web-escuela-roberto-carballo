import { useMemo, useState } from "react";
import { ChevronRight, Download, Plus, Pencil, Trash2, Wallet } from "lucide-react";
import type { AdminState } from "../endpoints/admin/state_GET.schema";
import { useRun } from "../helpers/useAdminData";
import { ageFrom, eur, norm, todayISO } from "../helpers/format";
import { Button } from "./Button";
import { Input } from "./Input";
import { Badge } from "./Badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "./Select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "./Dialog";
import ui from "./AdminShell.module.css";

type Props = {
  data: AdminState;
  onNewPayment: (studentId: number) => void;
  initialQuery?: string;
};
type Student = AdminState["students"][number];

const NONE = "__none";
const OTHER = "__otro";
const INSTRUMENTS = [
  "Canto", "Guitarra", "Piano", "Batería", "Violín", "Viola", "Jardín musical", "Ukelele", "Bajo", "Acordeón",
  "Percusión menor (cajón, bongoes, maracas, güiro)",
];
type Filter = "todos" | "menores" | "deuda";

type ClassKind = "individual" | "grupal";
const emptyForm = { name: "", phone: "", instrument: "", notes: "", teacher: NONE, birthDate: "", classKind: "individual" as ClassKind, guardianName: "", consent: false };

export function StudentsTab({ data, onNewPayment, initialQuery = "" }: Props) {
  const { run, pending } = useRun();
  const [q, setQ] = useState(initialQuery);
  const [filter, setFilter] = useState<Filter>("todos");
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [armed, setArmed] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);

  const teacherName = useMemo(
    () => new Map(data.teachers.map((t) => [t.id, t.name])),
    [data.teachers]
  );
  const month = todayISO().slice(0, 7);

  const stats = (s: Student) => {
    const pays = data.payments.filter((p) => p.studentId === s.id);
    return {
      paid: pays.filter((p) => p.paid).reduce((t, p) => t + p.amount, 0),
      pend: pays.filter((p) => !p.paid).reduce((t, p) => t + p.amount, 0),
      n: pays.length,
      lessons: data.lessons.filter((l) => l.studentId === s.id && l.lessonDate.slice(0, 7) === month).length,
      anyLesson: data.lessons.some((l) => l.studentId === s.id),
    };
  };

  const isMinor = (s: Student) => {
    const a = ageFrom(s.birthDate);
    return a !== null && a < 18;
  };

  const list = data.students
    .filter((s) => norm(`${s.name} ${s.instrument}`).includes(norm(q)))
    .filter((s) => (filter === "menores" ? isMinor(s) : filter === "deuda" ? stats(s).pend > 0 : true));

  // Agrupados por profesor (los sin profesor al final)
  const groups = useMemo(() => {
    const m = new Map<string, Student[]>();
    list.forEach((s) => {
      const k = s.teacherId ? String(s.teacherId) : NONE;
      m.set(k, [...(m.get(k) ?? []), s]);
    });
    return [...m.entries()].sort((a, b) => {
      if (a[0] === NONE) return 1;
      if (b[0] === NONE) return -1;
      return (teacherName.get(Number(a[0])) ?? "").localeCompare(teacherName.get(Number(b[0])) ?? "");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list.map((s) => s.id).join(","), teacherName]);

  const toggle = (k: string) =>
    setClosed((prev) => {
      const n = new Set(prev);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  const openAdd = () => {
    setForm(emptyForm);
    setAdding(true);
  };
  const openEdit = (s: Student) => {
    setForm({ name: s.name, phone: s.phone, instrument: s.instrument, notes: s.notes, teacher: s.teacherId ? String(s.teacherId) : NONE, birthDate: s.birthDate, classKind: s.classKind, guardianName: s.guardianName, consent: !!s.consentDate });
    setEditing(s);
  };
  const teacherId = form.teacher === NONE ? null : Number(form.teacher);

  const formAge = ageFrom(form.birthDate);
  const birthField = (
    <label className={ui.field}>Fecha de nacimiento
      <Input type="date" max={todayISO()} value={form.birthDate} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} />
      {formAge !== null && (
        <span className={ui.note}>{formAge} {formAge === 1 ? "año" : "años"}{formAge < 18 ? " · menor de edad" : ""}</span>
      )}
    </label>
  );

  const isListed = INSTRUMENTS.includes(form.instrument);
  const instrumentValue = form.instrument === "" ? "" : isListed ? form.instrument : OTHER;
  const instrumentField = (
    <>
      <label className={ui.field}>Instrumento
        <Select
          value={instrumentValue}
          onValueChange={(v) => setForm({ ...form, instrument: v === OTHER ? " " : v })}
        >
          <SelectTrigger><SelectValue placeholder="Elige instrumento" /></SelectTrigger>
          <SelectContent>
            {INSTRUMENTS.map((i) => <SelectItem key={i} value={i}>{i}</SelectItem>)}
            <SelectItem value={OTHER}>Otro</SelectItem>
          </SelectContent>
        </Select>
      </label>
      {instrumentValue === OTHER && (
        <label className={ui.field}>¿Qué instrumento?
          <Input value={form.instrument.trim() === "" ? "" : form.instrument} onChange={(e) => setForm({ ...form, instrument: e.target.value })} />
        </label>
      )}
    </>
  );

  const teacherSelect = (
    <label className={ui.field}>Profesor
      <Select value={form.teacher} onValueChange={(v) => setForm({ ...form, teacher: v })}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>Sin profesor</SelectItem>
          {data.teachers.map((t) => <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>)}
        </SelectContent>
      </Select>
    </label>
  );

  const contactFields = (
    <>
      <label className={ui.field}>Teléfono de contacto (WhatsApp)
        <Input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
      </label>
      <label className={ui.field}>Nombre del padre, madre o tutor
        <Input value={form.guardianName} placeholder="Déjalo vacío si el teléfono es del alumno" onChange={(e) => setForm({ ...form, guardianName: e.target.value })} />
      </label>
    </>
  );

  const consentField = (
    <label style={{ display: "flex", gap: "var(--spacing-2)", alignItems: "flex-start", fontSize: "0.9rem" }}>
      <input type="checkbox" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} style={{ marginTop: 4 }} />
      <span>El alumno (o su padre, madre o tutor si es menor) acepta que la escuela guarde estos datos para gestionar clases, pagos y avisos por WhatsApp.</span>
    </label>
  );

  const kindSelect = (
    <label className={ui.field}>Tipo de clase
      <Select value={form.classKind} onValueChange={(v) => setForm({ ...form, classKind: v as ClassKind })}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="individual">Individual</SelectItem>
          <SelectItem value="grupal">Grupal</SelectItem>
        </SelectContent>
      </Select>
    </label>
  );

  const card = (s: Student) => {
    const st = stats(s);
    const removable = st.n === 0 && !st.anyLesson;
    const age = ageFrom(s.birthDate);
    const minor = age !== null && age < 18;
    return (
      <article key={s.id} className={ui.item}>
        <div>
          <div className={ui.itemTitle}>
            {s.name}
            <Badge variant="outline">{s.classKind === "grupal" ? "Grupal" : "Individual"}</Badge>
            {minor && <Badge variant="secondary">Menor · {age} {age === 1 ? "año" : "años"}</Badge>}
            {!s.consentDate && <Badge variant="outline">Sin consentimiento</Badge>}
          </div>
          <p className={ui.itemMeta}>{[s.instrument.trim(), s.guardianName ? `${s.phone} (${s.guardianName})` : s.phone, !minor && age !== null ? `${age} años` : ""].filter(Boolean).join(" · ") || "Sin datos"}</p>
          <p className={ui.itemMeta}>
            {st.n} {st.n === 1 ? "pago" : "pagos"}
            {st.pend > 0 ? ` · Pendiente ${eur(st.pend)}` : ""}
            {st.lessons > 0 ? ` · ${st.lessons} ${st.lessons === 1 ? "clase" : "clases"} este mes` : ""}
          </p>
        </div>
        <div className={ui.itemAmount}>{eur(st.paid)}</div>
        <div className={ui.itemActions}>
          <Button size="sm" shape="pill" onClick={() => onNewPayment(s.id)}><Wallet size={14} /> Registrar pago</Button>
          <Button size="sm" variant="outline" shape="pill" onClick={() => openEdit(s)}><Pencil size={14} /> Editar</Button>
          {removable && (
            <Button size="sm" variant="ghost" shape="pill" disabled={pending}
              onClick={() => {
                if (armed !== s.id) { setArmed(s.id); setTimeout(() => setArmed(null), 3000); return; }
                run({ action: "deleteStudent", id: s.id }, "Alumno quitado");
              }}>
              <Trash2 size={14} /> {armed === s.id ? "¿Seguro?" : "Quitar"}
            </Button>
          )}
        </div>
      </article>
    );
  };

  /** Copia de seguridad: un archivo que Excel abre directamente, con alumnos y pagos. */
  const downloadBackup = () => {
    const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const row = (vals: unknown[]) => vals.map(cell).join(";");
    const nameOf = new Map(data.students.map((s) => [s.id, s.name]));
    const lines = [
      "ALUMNOS",
      row(["Nombre", "Instrumento", "Profesor", "Tipo", "Teléfono", "Padre/madre/tutor", "Nacimiento", "Notas"]),
      ...data.students.map((s) => row([s.name, s.instrument.trim(), s.teacherId ? teacherName.get(s.teacherId) : "", s.classKind, s.phone, s.guardianName, s.birthDate, s.notes])),
      "",
      "PAGOS",
      row(["Alumno", "Profesor", "Fecha", "Concepto", "Importe", "Pagado"]),
      ...data.payments.map((p) => row([nameOf.get(p.studentId), p.teacherId ? teacherName.get(p.teacherId) : "", p.payDate, p.concept, String(p.amount).replace(".", ","), p.paid ? "Sí" : "No"])),
    ];
    const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `copia-escuela-${todayISO()}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const minors = data.students.filter(isMinor).length;
  const debtors = data.students.filter((s) => stats(s).pend > 0).length;
  const searching = q.trim() !== "";

  return (
    <>
      <h1 className={ui.title}>Alumnos</h1>
      <div className={ui.toolbar}>
        <div className={ui.grow}>
          <Input placeholder="Buscar alumno o instrumento" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Button shape="pill" onClick={openAdd}><Plus size={16} /> Añadir alumno</Button>
        <Button variant="outline" shape="pill" onClick={downloadBackup}><Download size={16} /> Copia de seguridad</Button>
      </div>
      <div className={ui.chips}>
        <button className={`${ui.chip} ${filter === "todos" ? ui.chipActive : ""}`} onClick={() => setFilter("todos")}>Todos · {data.students.length}</button>
        <button className={`${ui.chip} ${filter === "menores" ? ui.chipActive : ""}`} onClick={() => setFilter("menores")}>Menores · {minors}</button>
        <button className={`${ui.chip} ${filter === "deuda" ? ui.chipActive : ""}`} onClick={() => setFilter("deuda")}>Con pago pendiente · {debtors}</button>
      </div>

      {list.length === 0 && <p className={ui.empty}>{data.students.length === 0 ? "Todavía no hay alumnos. Añade el primero." : "No hay alumnos con ese filtro."}</p>}
      {groups.map(([k, students]) => {
        const open = searching || !closed.has(k);
        const name = k === NONE ? "Sin profesor" : teacherName.get(Number(k)) ?? "Profesor";
        return (
          <section key={k}>
            <button className={`${ui.groupHead} ${open ? ui.groupOpen : ""}`} onClick={() => toggle(k)} aria-expanded={open}>
              <span>{name}</span>
              <span className={ui.groupCount}>{students.length} {students.length === 1 ? "alumno" : "alumnos"} <ChevronRight size={16} style={{ verticalAlign: "-3px" }} /></span>
            </button>
            {open && <div className={ui.groupBody}>{students.map(card)}</div>}
          </section>
        );
      })}

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent>
          <DialogHeader><DialogTitle>Añadir alumno</DialogTitle></DialogHeader>
          <label className={ui.field}>Nombre
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          {contactFields}
          {instrumentField}
          {birthField}
          {teacherSelect}
          {kindSelect}
          {consentField}
          <DialogFooter>
            <Button shape="pill" disabled={pending || !form.name.trim() || !form.consent}
              onClick={() => run(
                { action: "addStudent", name: form.name, phone: form.phone, instrument: form.instrument.trim(), teacherId, birthDate: form.birthDate, classKind: form.classKind, guardianName: form.guardianName.trim(), consent: form.consent },
                "Alumno añadido",
                () => setAdding(false)
              )}>
              Añadir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar alumno</DialogTitle></DialogHeader>
          <label className={ui.field}>Nombre
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          {contactFields}
          {instrumentField}
          {birthField}
          {teacherSelect}
          {kindSelect}
          <label className={ui.field}>Notas
            <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </label>
          {consentField}
          <DialogFooter>
            <Button shape="pill" disabled={pending || !form.name.trim() || !editing}
              onClick={() => editing && run(
                { action: "updateStudent", id: editing.id, name: form.name, phone: form.phone, instrument: form.instrument.trim(), notes: form.notes, teacherId, birthDate: form.birthDate, classKind: form.classKind, guardianName: form.guardianName.trim(), consent: form.consent },
                "Alumno actualizado",
                () => setEditing(null)
              )}>
              Guardar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

