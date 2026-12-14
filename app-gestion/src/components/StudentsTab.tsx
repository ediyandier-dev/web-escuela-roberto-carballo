import { useMemo, useState } from "react";
import { ChevronRight, Download, Plus, Pencil, Trash2, Wallet, X } from "lucide-react";
import type { AdminState } from "../endpoints/admin/state_GET.schema";
import { useRun } from "../helpers/useAdminData";
import { ageFrom, eur, norm, todayISO } from "../helpers/format";
import { classesByStudent, type ClassRow } from "../helpers/classes";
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
  onNewPayment: (studentId: number, classId: number | null) => void;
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
/** Una clase (instrumento) en el formulario. */
type FormClass = { key: string; id?: number; instrument: string; teacher: string; classKind: ClassKind; fee: string };
let keySeq = 0;
const newClass = (): FormClass => ({ key: `n${++keySeq}`, instrument: "", teacher: NONE, classKind: "individual", fee: "" });
const emptyForm = { name: "", phone: "", notes: "", birthDate: "", guardianName: "", consent: false, classes: [newClass()] as FormClass[] };
const feeText = (n: number | null) => (n ? String(n).replace(".", ",") : "");
const feeValue = (t: string) => (t.trim() === "" ? null : Number(t.replace(",", ".")));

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
  const classesOf = useMemo(() => classesByStudent(data.classes), [data.classes]);

  /** Totales del alumno; con `c`, solo los de esa clase (instrumento). Lo que no tiene clase cuenta en la primera. */
  const stats = (s: Student, c?: ClassRow | null) => {
    const first = classesOf.get(s.id)?.[0]?.id ?? null;
    const mine = (classId: number | null) => !c || classId === c.id || (classId === null && c.id === first);
    const pays = data.payments.filter((p) => p.studentId === s.id && mine(p.classId));
    const lessons = data.lessons.filter((l) => l.studentId === s.id && mine(l.classId));
    return {
      paid: pays.filter((p) => p.paid).reduce((t, p) => t + p.amount, 0),
      pend: pays.filter((p) => !p.paid).reduce((t, p) => t + p.amount, 0),
      n: pays.length,
      lessons: lessons.filter((l) => l.lessonDate.slice(0, 7) === month).length,
      anyLesson: data.lessons.some((l) => l.studentId === s.id),
      anyPayment: data.payments.some((p) => p.studentId === s.id),
    };
  };

  const isMinor = (s: Student) => {
    const a = ageFrom(s.birthDate);
    return a !== null && a < 18;
  };

  const list = data.students
    .filter((s) => norm(`${s.name} ${(classesOf.get(s.id) ?? []).map((c) => c.instrument).join(" ")}`).includes(norm(q)))
    .filter((s) => (filter === "menores" ? isMinor(s) : filter === "deuda" ? stats(s).pend > 0 : true));

  // Agrupados por profesor (los sin profesor al final). Un alumno con dos instrumentos
  // aparece con cada profesor que le da clase (una tarjeta por instrumento).
  type Entry = { s: Student; c: ClassRow | null };
  const groups = useMemo(() => {
    const m = new Map<string, Entry[]>();
    list.forEach((s) => {
      const cs = classesOf.get(s.id) ?? [];
      if (cs.length === 0) m.set(NONE, [...(m.get(NONE) ?? []), { s, c: null }]);
      cs.forEach((c) => {
        const k = c.teacherId ? String(c.teacherId) : NONE;
        m.set(k, [...(m.get(k) ?? []), { s, c }]);
      });
    });
    return [...m.entries()].sort((a, b) => {
      if (a[0] === NONE) return 1;
      if (b[0] === NONE) return -1;
      return (teacherName.get(Number(a[0])) ?? "").localeCompare(teacherName.get(Number(b[0])) ?? "");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list.map((s) => s.id).join(","), teacherName, classesOf]);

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
    const cs = (classesOf.get(s.id) ?? []).map((c): FormClass => ({
      key: `c${c.id}`, id: c.id, instrument: c.instrument, teacher: c.teacherId ? String(c.teacherId) : NONE, classKind: c.classKind, fee: feeText(c.monthlyFee),
    }));
    setForm({ name: s.name, phone: s.phone, notes: s.notes, birthDate: s.birthDate, guardianName: s.guardianName, consent: !!s.consentDate, classes: cs });
    setEditing(s);
  };
  const setClass = (key: string, patch: Partial<FormClass>) =>
    setForm((f) => ({ ...f, classes: f.classes.map((c) => (c.key === key ? { ...c, ...patch } : c)) }));
  const classesPayload = () => form.classes.map((c) => ({
    ...(c.id ? { id: c.id } : {}),
    instrument: c.instrument.trim(),
    teacherId: c.teacher === NONE ? null : Number(c.teacher),
    classKind: c.classKind,
    monthlyFee: feeValue(c.fee),
  }));
  const classesValid = form.classes.every((c) => { const v = feeValue(c.fee); return v === null || v > 0; });

  const formAge = ageFrom(form.birthDate);
  const birthField = (
    <label className={ui.field}>Fecha de nacimiento
      <Input type="date" max={todayISO()} value={form.birthDate} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} />
      {formAge !== null && (
        <span className={ui.note}>{formAge} {formAge === 1 ? "año" : "años"}{formAge < 18 ? " · menor de edad" : ""}</span>
      )}
    </label>
  );

  const classEditor = (c: FormClass, i: number) => {
    const isListed = INSTRUMENTS.includes(c.instrument);
    const instrumentValue = c.instrument === "" ? "" : isListed ? c.instrument : OTHER;
    const removable = !c.id || !data.payments.some((p) => p.classId === c.id) && !data.lessons.some((l) => l.classId === c.id);
    return (
      <div key={c.key} style={{ border: "1px solid var(--border)", borderRadius: 12, padding: "var(--spacing-3)", display: "grid", gap: "var(--spacing-2)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontWeight: 600 }}>
          <span>Instrumento {form.classes.length > 1 ? i + 1 : ""}</span>
          <Button size="sm" variant="ghost" shape="pill" type="button"
            onClick={() => {
              if (!removable && !window.confirm("Este instrumento tiene pagos o clases. Sus pagos y clases se conservan, pero dejará de cobrarse cada mes. ¿Quitarlo?")) return;
              setForm((f) => ({ ...f, classes: f.classes.filter((x) => x.key !== c.key) }));
            }}>
            <X size={14} /> Quitar
          </Button>
        </div>
        <label className={ui.field}>Instrumento
          <Select value={instrumentValue} onValueChange={(v) => setClass(c.key, { instrument: v === OTHER ? " " : v })}>
            <SelectTrigger><SelectValue placeholder="Elige instrumento" /></SelectTrigger>
            <SelectContent>
              {INSTRUMENTS.map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}
              <SelectItem value={OTHER}>Otro</SelectItem>
            </SelectContent>
          </Select>
        </label>
        {instrumentValue === OTHER && (
          <label className={ui.field}>¿Qué instrumento?
            <Input value={c.instrument.trim() === "" ? "" : c.instrument} onChange={(e) => setClass(c.key, { instrument: e.target.value })} />
          </label>
        )}
        <div className={ui.grid2}>
          <label className={ui.field}>Profesor
            <Select value={c.teacher} onValueChange={(v) => setClass(c.key, { teacher: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Sin profesor</SelectItem>
                {data.teachers.map((t) => <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </label>
          <label className={ui.field}>Tipo de clase
            <Select value={c.classKind} onValueChange={(v) => setClass(c.key, { classKind: v as ClassKind })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="individual">Individual</SelectItem>
                <SelectItem value="grupal">Grupal</SelectItem>
              </SelectContent>
            </Select>
          </label>
        </div>
        <label className={ui.field}>Cuota mensual (€)
          <Input inputMode="decimal" value={c.fee} placeholder="Sin cuota (ej. 100 individual, 50 grupal)" onChange={(e) => setClass(c.key, { fee: e.target.value })} />
        </label>
      </div>
    );
  };

  const classesField = (
    <>
      <div className={ui.field} style={{ marginBottom: 0 }}>Instrumentos (cada uno es una clase aparte y se paga aparte)</div>
      {form.classes.length === 0 && <p className={ui.note}>Sin instrumentos todavía.</p>}
      {form.classes.map(classEditor)}
      <Button variant="outline" shape="pill" type="button" onClick={() => setForm((f) => ({ ...f, classes: [...f.classes, newClass()] }))}>
        <Plus size={14} /> Añadir otro instrumento
      </Button>
    </>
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
      <span>El alumno (o su padre, madre o tutor si es menor) acepta que la escuela guarde estos datos para gestionar clases, pagos y avisos por WhatsApp. Para borrar sus datos, puede contactar con Fernando en el 649 35 41 08.</span>
    </label>
  );

  const card = ({ s, c }: { s: Student; c: ClassRow | null }) => {
    const st = stats(s, c);
    const all = classesOf.get(s.id) ?? [];
    const removable = !st.anyPayment && !st.anyLesson;
    const age = ageFrom(s.birthDate);
    const minor = age !== null && age < 18;
    const others = all.filter((x) => x.id !== c?.id).map((x) => `${x.instrument.trim() || "Sin instrumento"}${x.teacherId ? ` con ${teacherName.get(x.teacherId) ?? ""}` : ""}`);
    return (
      <article key={`${s.id}-${c?.id ?? 0}`} className={ui.item}>
        <div>
          <div className={ui.itemTitle}>
            {s.name}
            {c && <Badge variant="outline">{c.classKind === "grupal" ? "Grupal" : "Individual"}</Badge>}
            {minor && <Badge variant="secondary">Menor · {age} {age === 1 ? "año" : "años"}</Badge>}
            {!s.consentDate && <Badge variant="outline">Sin consentimiento</Badge>}
          </div>
          <p className={ui.itemMeta}>{[c ? c.instrument.trim() || "Sin instrumento" : "Sin instrumentos", c?.monthlyFee ? `${eur(c.monthlyFee)}/mes` : "", s.guardianName ? `${s.phone} (${s.guardianName})` : s.phone, !minor && age !== null ? `${age} años` : ""].filter(Boolean).join(" · ")}</p>
          {others.length > 0 && <p className={ui.itemMeta}>También: {others.join(" · ")}</p>}
          <p className={ui.itemMeta}>
            {st.n} {st.n === 1 ? "pago" : "pagos"}
            {st.pend > 0 ? ` · Pendiente ${eur(st.pend)}` : ""}
            {st.lessons > 0 ? ` · ${st.lessons} ${st.lessons === 1 ? "clase" : "clases"} este mes` : ""}
          </p>
        </div>
        <div className={ui.itemAmount}>{eur(st.paid)}</div>
        <div className={ui.itemActions}>
          <Button size="sm" shape="pill" onClick={() => onNewPayment(s.id, c?.id ?? null)}><Wallet size={14} /> Registrar pago</Button>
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
      row(["Nombre", "Instrumento", "Profesor", "Tipo", "Cuota", "Teléfono", "Padre/madre/tutor", "Nacimiento", "Notas"]),
      ...data.students.flatMap((s) => {
        const cs = classesOf.get(s.id) ?? [];
        const base = (c: ClassRow | null) => row([s.name, c?.instrument.trim() ?? "", c?.teacherId ? teacherName.get(c.teacherId) : "", c?.classKind ?? "", c?.monthlyFee ? String(c.monthlyFee).replace(".", ",") : "", s.phone, s.guardianName, s.birthDate, s.notes]);
        return cs.length ? cs.map(base) : [base(null)];
      }),
      "",
      "PAGOS",
      row(["Alumno", "Instrumento", "Profesor", "Fecha", "Concepto", "Importe", "Pagado"]),
      ...data.payments.map((p) => row([nameOf.get(p.studentId), data.classes.find((c) => c.id === p.classId)?.instrument.trim() ?? "", p.teacherId ? teacherName.get(p.teacherId) : "", p.payDate, p.concept, String(p.amount).replace(".", ","), p.paid ? "Sí" : "No"])),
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
      {groups.map(([k, entries]) => {
        const open = searching || !closed.has(k);
        const name = k === NONE ? "Sin profesor" : teacherName.get(Number(k)) ?? "Profesor";
        return (
          <section key={k}>
            <button className={`${ui.groupHead} ${open ? ui.groupOpen : ""}`} onClick={() => toggle(k)} aria-expanded={open}>
              <span>{name}</span>
              <span className={ui.groupCount}>{entries.length} {entries.length === 1 ? "alumno" : "alumnos"} <ChevronRight size={16} style={{ verticalAlign: "-3px" }} /></span>
            </button>
            {open && <div className={ui.groupBody}>{entries.map(card)}</div>}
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
          {birthField}
          {classesField}
          {consentField}
          <DialogFooter>
            <Button shape="pill" disabled={pending || !form.name.trim() || !form.consent || !classesValid}
              onClick={() => run(
                { action: "addStudent", name: form.name, phone: form.phone, birthDate: form.birthDate, guardianName: form.guardianName.trim(), consent: form.consent, classes: classesPayload() },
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
          {birthField}
          {classesField}
          <label className={ui.field}>Notas
            <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </label>
          {consentField}
          <DialogFooter>
            <Button shape="pill" disabled={pending || !form.name.trim() || !editing || !classesValid}
              onClick={() => editing && run(
                { action: "updateStudent", id: editing.id, name: form.name, phone: form.phone, notes: form.notes, birthDate: form.birthDate, guardianName: form.guardianName.trim(), consent: form.consent, classes: classesPayload() },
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

