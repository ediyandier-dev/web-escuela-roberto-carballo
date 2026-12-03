import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Trash2, Check } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "./Dialog";
import type { AdminState } from "../endpoints/admin/state_GET.schema";
import { useRun } from "../helpers/useAdminData";
import { eur, fdate, monthName, todayISO } from "../helpers/format";
import { Button } from "./Button";
import { Input } from "./Input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "./Select";
import ui from "./AdminShell.module.css";
import cal from "./LessonsTab.module.css";

const NONE = "__none";
const INSTRUMENTS = [
  "Canto", "Guitarra", "Piano", "Batería", "Violín", "Viola", "Jardín musical", "Ukelele", "Bajo", "Acordeón",
  "Percusión menor (cajón, bongoes, maracas, güiro)",
];

const emptyForm = {
  name: "", phone: "", instrument: "", teacher: NONE, date: todayISO(), time: "", price: "", paid: false,
};

export function SueltasTab({ data }: { data: AdminState }) {
  const { run, pending } = useRun();
  const now = todayISO();
  const [y, setY] = useState(Number(now.slice(0, 4)));
  const [m, setM] = useState(Number(now.slice(5, 7)) - 1);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [armed, setArmed] = useState<number | null>(null);

  const key = `${y}-${String(m + 1).padStart(2, "0")}`;
  const teacherName = useMemo(() => new Map(data.teachers.map((t) => [t.id, t.name])), [data.teachers]);

  const list = useMemo(
    () =>
      data.singleLessons
        .filter((s) => s.lessonDate.slice(0, 7) === key)
        .sort((a, b) => (a.lessonDate + a.lessonTime).localeCompare(b.lessonDate + b.lessonTime)),
    [data.singleLessons, key]
  );
  const cobrado = list.filter((s) => s.paid).reduce((t, s) => t + s.price, 0);
  const pendiente = list.filter((s) => !s.paid).reduce((t, s) => t + s.price, 0);

  const step = (d: number) => {
    const t = new Date(y, m + d, 1);
    setY(t.getFullYear());
    setM(t.getMonth());
  };

  const price = Number(form.price.replace(",", "."));
  const valid = form.name.trim() !== "" && form.date !== "" && (form.price.trim() === "" || price >= 0);

  return (
    <>
      <h1 className={ui.title}>Clases sueltas</h1>
      <div className={cal.nav}>
        <Button variant="outline" size="sm" shape="pill" onClick={() => step(-1)} aria-label="Mes anterior"><ChevronLeft size={16} /></Button>
        <span className={cal.month}>{monthName(key)}</span>
        <Button variant="outline" size="sm" shape="pill" onClick={() => step(1)} aria-label="Mes siguiente"><ChevronRight size={16} /></Button>
      </div>
      <p className={ui.note}>
        {list.length} {list.length === 1 ? "clase suelta" : "clases sueltas"} · Cobrado {eur(cobrado)} · Pendiente {eur(pendiente)}
      </p>
      <div className={ui.toolbar}>
        <Button shape="pill" onClick={() => { setForm({ ...emptyForm, date: todayISO() }); setOpen(true); }}>
          <Plus size={16} /> Añadir clase suelta
        </Button>
      </div>

      {list.length === 0 && <p className={ui.empty}>No hay clases sueltas este mes.</p>}
      {list.map((s) => (
        <article key={s.id} className={`${ui.item} ${cal[`st_${s.status}`] ?? ""}`}>
          <div>
            <div className={ui.itemTitle}>{s.name}</div>
            <p className={ui.itemMeta}>
              {[s.instrument.trim(), s.teacherId ? teacherName.get(s.teacherId) : "", s.phone].filter(Boolean).join(" · ") || "Sin datos"}
            </p>
            <p className={ui.itemMeta}>{fdate(s.lessonDate)}{s.lessonTime ? ` · ${s.lessonTime}` : ""}</p>
          </div>
          <div className={ui.itemAmount}>{eur(s.price)}</div>
          <div className={ui.itemActions}>
            <div className={cal.seg} role="group" aria-label="Estado de la clase">
              {([["pendiente", "Pendiente"], ["dada", "Clase dada"], ["falta", "No asistió"]] as const).map(([st, label]) => (
                <button key={st} type="button" disabled={pending}
                  className={`${cal.segBtn} ${s.status === st ? cal[`on_${st}`] : ""}`}
                  aria-pressed={s.status === st}
                  onClick={() => s.status !== st && run({ action: "updateSingleLesson", id: s.id, status: st })}>
                  {label}
                </button>
              ))}
            </div>
            <Button size="sm" variant={s.paid ? "primary" : "outline"} shape="pill" disabled={pending}
              onClick={() => run({ action: "updateSingleLesson", id: s.id, paid: !s.paid })}>
              <Check size={14} /> {s.paid ? "Cobrada" : "Marcar cobrada"}
            </Button>
            <Button size="sm" variant="ghost" shape="pill" disabled={pending}
              onClick={() => {
                if (armed !== s.id) { setArmed(s.id); setTimeout(() => setArmed(null), 3000); return; }
                run({ action: "deleteSingleLesson", id: s.id }, "Clase suelta borrada");
              }}>
              <Trash2 size={14} /> {armed === s.id ? "¿Seguro?" : "Borrar"}
            </Button>
          </div>
        </article>
      ))}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Añadir clase suelta</DialogTitle></DialogHeader>
          <label className={ui.field}>Nombre
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <label className={ui.field}>Teléfono (WhatsApp)
            <Input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </label>
          <label className={ui.field}>Instrumento
            <Select value={form.instrument} onValueChange={(v) => setForm({ ...form, instrument: v })}>
              <SelectTrigger><SelectValue placeholder="Elige instrumento" /></SelectTrigger>
              <SelectContent>
                {INSTRUMENTS.map((i) => <SelectItem key={i} value={i}>{i}</SelectItem>)}
              </SelectContent>
            </Select>
          </label>
          <label className={ui.field}>Profesor
            <Select value={form.teacher} onValueChange={(v) => setForm({ ...form, teacher: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Sin profesor</SelectItem>
                {data.teachers.map((t) => <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </label>
          <div className={ui.grid2}>
            <label className={ui.field}>Fecha
              <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </label>
            <label className={ui.field}>Hora
              <Input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
            </label>
          </div>
          <label className={ui.field}>Precio (€)
            <Input inputMode="decimal" value={form.price} placeholder="0" onChange={(e) => setForm({ ...form, price: e.target.value })} />
          </label>
          <div className={ui.itemActions} style={{ marginTop: 0 }}>
            <Button type="button" size="sm" shape="pill" variant={form.paid ? "primary" : "outline"}
              onClick={() => setForm({ ...form, paid: !form.paid })}>
              <Check size={14} /> {form.paid ? "Ya ha pagado" : "Marcar como pagada"}
            </Button>
          </div>
          <DialogFooter>
            <Button shape="pill" disabled={pending || !valid}
              onClick={() => run(
                {
                  action: "addSingleLesson", name: form.name, phone: form.phone, instrument: form.instrument,
                  teacherId: form.teacher === NONE ? null : Number(form.teacher),
                  lessonDate: form.date, lessonTime: form.time, price: form.price.trim() === "" ? 0 : price, paid: form.paid,
                },
                "Clase suelta añadida",
                () => {
                  setOpen(false);
                  const t = new Date(`${form.date}T12:00:00`);
                  setY(t.getFullYear());
                  setM(t.getMonth());
                }
              )}>
              Añadir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

