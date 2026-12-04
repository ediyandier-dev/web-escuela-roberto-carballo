import { useMemo, useState } from "react";
import { Plus, Copy, MessageCircle, RefreshCw, Trash2, Pencil, Crown } from "lucide-react";
import type { AdminState } from "../endpoints/admin/state_GET.schema";
import { useRun } from "../helpers/useAdminData";
import { eur, fdate, monthName, todayISO, waLink } from "../helpers/format";
import { teacherMonth } from "../helpers/schoolMath";
import { toast } from "../helpers/toast";
import { appUrl } from "../lib/supabase";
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

type Teacher = AdminState["teachers"][number];

export function TeachersTab({ data }: { data: AdminState }) {
  const { run, pending } = useRun();
  const [sub, setSub] = useState<"resumen" | "profesores">("resumen");
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const [open, setOpen] = useState<string | null>(null); // hoja de pago abierta
  const [amounts, setAmounts] = useState<Record<number, string>>({});
  const [armed, setArmed] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Teacher | null>(null);
  const [form, setForm] = useState({ name: "", phone: "" });

  const studentName = useMemo(() => {
    const m = new Map(data.students.map((s) => [s.id, s.name]));
    return (id: number) => m.get(id) ?? "Alumno";
  }, [data.students]);

  const months = useMemo(() => {
    const set = new Set<string>([todayISO().slice(0, 7), month]);
    data.payments.forEach((p) => set.add(p.payDate.slice(0, 7)));
    data.lessons.forEach((l) => set.add(l.lessonDate.slice(0, 7)));
    data.payouts.forEach((o) => set.add(o.month));
    data.singleLessons.forEach((x) => set.add(x.lessonDate.slice(0, 7)));
    return [...set].sort().reverse();
  }, [data, month]);

  const percent = data.settings.teacherPercent;
  const owner = data.teachers.find((t) => t.isOwner) ?? null;
  const calc = (t: Teacher) =>
    teacherMonth({
      teacherId: t.id, month, percent: t.isOwner ? 100 : percent,
      payments: data.payments, lessons: data.lessons, payouts: data.payouts, singles: data.singleLessons, studentName,
    });

  const unassigned = data.payments
    .filter((p) => p.paid && !p.teacherId && p.payDate.slice(0, 7) === month)
    .reduce((s, p) => s + p.amount, 0);

  const arm = (key: string, fn: () => void) => {
    if (armed !== key) { setArmed(key); setTimeout(() => setArmed(null), 3000); return; }
    fn();
  };

  const sheetText = (t: Teacher, m: ReturnType<typeof calc>) => {
    const list = m.rows
      .map((r) => `• ${r.name}${r.lessons ? ` (${r.lessons} ${r.lessons === 1 ? "clase" : "clases"})` : ""}: ${eur(r.share)}`)
      .join("\n");
    return `Hola ${t.name.split(" ")[0]}, esta es tu hoja de pago de ${monthName(month)}:\n${list || "(sin importes este mes)"}\n\nTotal a cobrar: ${eur(m.total)}${m.paid ? `\nYa pagado: ${eur(m.paid)}\nPendiente: ${eur(m.pending)}` : ""}\n— ${data.settings.schoolName}`;
  };

  const codeText = (t: Teacher) =>
    `Hola ${t.name.split(" ")[0]}, este es tu acceso para ver tus alumnos, tus clases (día y hora) y lo que te corresponde cobrar:\n${appUrl("profesor/")}\nTu código personal: ${t.accessCode}\nNo lo compartas.`;

  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); toast.success("Copiado"); }
    catch { toast.error("No se pudo copiar"); }
  };

  const chips = (
    <div className={ui.chips}>
      {(["resumen", "profesores"] as const).map((s) => (
        <button key={s} className={`${ui.chip} ${sub === s ? ui.chipActive : ""}`} onClick={() => setSub(s)}>
          {s === "resumen" ? "Resumen" : "Profesores y códigos"}
        </button>
      ))}
    </div>
  );

  if (sub === "profesores") {
    return (
      <>
        <h1 className={ui.title}>Profesores</h1>
        {chips}
        <Button shape="pill" onClick={() => { setForm({ name: "", phone: "" }); setAdding(true); }}>
          <Plus size={16} /> Añadir profesor
        </Button>
        <p className={ui.note}>Al añadir un profesor, la app le crea un código personal. Con él entra en <b>{appUrl("profesor/")}</b> y solo puede ver sus alumnos, sus clases y lo que le corresponde cobrar.</p>
        {data.teachers.length === 0 && <p className={ui.empty}>Todavía no hay profesores.</p>}
        {data.teachers.map((t) => {
          const n = new Set(data.classes.filter((c) => c.teacherId === t.id).map((c) => c.studentId)).size;
          return (
            <article key={t.id} className={ui.item} style={{ marginTop: "var(--spacing-3)" }}>
              <div>
                <div className={ui.itemTitle}>{t.name} {t.isOwner && <Badge variant="primary">Dueño</Badge>} <Badge variant="outline">{n} {n === 1 ? "alumno" : "alumnos"}</Badge></div>
                <p className={ui.itemMeta}>{t.phone || "Sin teléfono"}</p>
                <p className={ui.itemMeta}>Código de acceso</p>
                <div className={ui.code}>{t.accessCode}</div>
              </div>
              <div />
              <div className={ui.itemActions}>
                <Button size="sm" shape="pill" onClick={() => window.open(waLink(t.phone, codeText(t)), "_blank", "noopener")}>
                  <MessageCircle size={14} /> Enviar código por WhatsApp
                </Button>
                <Button size="sm" variant="outline" shape="pill" onClick={() => copy(t.accessCode)}><Copy size={14} /> Copiar</Button>
                <Button size="sm" variant="outline" shape="pill" onClick={() => { setForm({ name: t.name, phone: t.phone }); setEditing(t); }}>
                  <Pencil size={14} /> Editar
                </Button>
                <Button size="sm" variant={t.isOwner ? "secondary" : "outline"} shape="pill" disabled={pending}
                  onClick={() => run({ action: "setOwner", id: t.id, owner: !t.isOwner }, t.isOwner ? `${t.name} ya no es el dueño` : `${t.name} es el dueño: cobra la parte de la escuela`)}>
                  <Crown size={14} /> {t.isOwner ? "Quitar dueño" : "Es el dueño"}
                </Button>
                <Button size="sm" variant="ghost" shape="pill" disabled={pending}
                  onClick={() => arm(`c${t.id}`, () => run({ action: "regenCode", id: t.id }, "Código nuevo creado"))}>
                  <RefreshCw size={14} /> {armed === `c${t.id}` ? "¿Seguro?" : "Nuevo código"}
                </Button>
                <Button size="sm" variant="ghost" shape="pill" disabled={pending}
                  onClick={() => arm(`d${t.id}`, () => run({ action: "deleteTeacher", id: t.id }, "Profesor borrado"))}>
                  <Trash2 size={14} /> {armed === `d${t.id}` ? "¿Seguro?" : "Borrar"}
                </Button>
              </div>
            </article>
          );
        })}

        <Dialog open={adding} onOpenChange={setAdding}>
          <DialogContent>
            <DialogHeader><DialogTitle>Añadir profesor</DialogTitle></DialogHeader>
            <label className={ui.field}>Nombre
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </label>
            <label className={ui.field}>Teléfono (WhatsApp)
              <Input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </label>
            <DialogFooter>
              <Button shape="pill" disabled={pending || !form.name.trim()}
                onClick={() => run({ action: "addTeacher", name: form.name, phone: form.phone }, "Profesor añadido: ya tiene su código", () => setAdding(false))}>
                Añadir
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
          <DialogContent>
            <DialogHeader><DialogTitle>Editar profesor</DialogTitle></DialogHeader>
            <label className={ui.field}>Nombre
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </label>
            <label className={ui.field}>Teléfono (WhatsApp)
              <Input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </label>
            <DialogFooter>
              <Button shape="pill" disabled={pending || !form.name.trim() || !editing}
                onClick={() => editing && run({ action: "updateTeacher", id: editing.id, name: form.name, phone: form.phone }, "Profesor actualizado", () => setEditing(null))}>
                Guardar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  const results = data.teachers.filter((t) => !t.isOwner).map((t) => ({ t, m: calc(t) }));
  const totalShare = results.reduce((s, r) => s + r.m.total, 0);
  const totalPending = results.reduce((s, r) => s + r.m.pending, 0);
  // Lo que entra en la escuela este mes (pagos cobrados + clases sueltas cobradas).
  const inMonth = (d: string) => d.slice(0, 7) === month;
  const collected = data.payments.filter((p) => p.paid && inMonth(p.payDate)).reduce((s, p) => s + p.amount, 0)
    + data.singleLessons.filter((x) => x.paid && inMonth(x.lessonDate)).reduce((s, x) => s + x.price, 0);
  const ownerMonth = owner ? calc(owner) : null;
  const ownerTotal = owner ? Math.round((collected - totalShare) * 100) / 100 : 0;
  const ownerFromSchool = ownerMonth ? Math.round((ownerTotal - ownerMonth.total) * 100) / 100 : 0;

  return (
    <>
      <h1 className={ui.title}>Profesores</h1>
      {chips}
      <Select value={month} onValueChange={(v) => { setMonth(v); setOpen(null); }}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>{months.map((m) => <SelectItem key={m} value={m}>{monthName(m)}</SelectItem>)}</SelectContent>
      </Select>
      <div className={ui.stats} style={{ marginTop: "var(--spacing-3)" }}>
        <div className={ui.stat}><span className={ui.statValue}>{eur(totalShare)}</span><span className={ui.statLabel}>Les corresponde en {monthName(month)} ({percent} %)</span></div>
        <div className={ui.stat}><span className={ui.statValue}>{eur(totalPending)}</span><span className={ui.statLabel}>Falta por pagar</span></div>
        {owner && <div className={ui.stat}><span className={ui.statValue}>{eur(ownerTotal)}</span><span className={ui.statLabel}>Para {owner.name.split(" ")[0]} (dueño)</span></div>}
      </div>
      {!owner && data.teachers.length > 0 && (
        <p className={ui.note}>Si un profesor es el dueño de la escuela, márcalo en «Profesores y códigos» → «Es el dueño». Así cobra el 100 % de sus alumnos y la parte de la escuela, y no aparece como pago pendiente.</p>
      )}
      {owner && ownerMonth && (
        <article className={ui.item}>
          <div>
            <div className={ui.itemTitle}>{owner.name} <Badge variant="primary">Dueño</Badge></div>
            <p className={ui.itemMeta}>Cobrado en {monthName(month)}: {eur(collected)} · A profesores: {eur(totalShare)}</p>
            <p className={ui.itemMeta}>Sus alumnos (100 %): {eur(ownerMonth.total)} · Parte de la escuela: {eur(ownerFromSchool)}</p>
            <p className={ui.itemMeta}>No hace falta registrarle pagos: se queda con lo que entra en la escuela.</p>
          </div>
          <div className={ui.itemAmount}>{eur(ownerTotal)}</div>
        </article>
      )}
      {data.teachers.length === 0 && <p className={ui.empty}>Añade profesores en «Profesores y códigos».</p>}
      {results.map(({ t, m }) => {
        const done = m.pending <= 0.005;
        const payouts = data.payouts.filter((o) => o.teacherId === t.id && o.month === month);
        const val = amounts[t.id] ?? String(m.pending).replace(".", ",");
        const key = `h${t.id}`;
        return (
          <article key={t.id} className={ui.item}>
            <div>
              <div className={ui.itemTitle}>{t.name} <Badge variant={done ? "success" : "warning"}>{done ? "Al día" : "Pendiente"}</Badge></div>
              <p className={ui.itemMeta}>Clases dadas: {m.lessonCount}</p>
              <p className={ui.itemMeta}>Le corresponde {eur(m.total)} · Pagado {eur(m.paid)}</p>
              {payouts.map((o) => (
                <p key={o.id} className={ui.itemMeta}>
                  Pagado {fdate(o.payoutDate)} · {eur(o.amount)}{" "}
                  <button className={ui.chip} style={{ padding: "0 .5rem" }} aria-label="Borrar pago"
                    onClick={() => arm(`p${o.id}`, () => run({ action: "deletePayout", id: o.id }))}>
                    {armed === `p${o.id}` ? "¿Seguro?" : "✕"}
                  </button>
                </p>
              ))}
            </div>
            <div className={ui.itemAmount}>{eur(m.pending)}</div>
            <div className={ui.itemActions}>
              <div style={{ width: "7.5rem" }}>
                <Input inputMode="decimal" aria-label="Importe a pagar" value={val}
                  onChange={(e) => setAmounts({ ...amounts, [t.id]: e.target.value })} />
              </div>
              <Button size="sm" shape="pill" disabled={pending || !(Number(val.replace(",", ".")) > 0)}
                onClick={() => run(
                  { action: "addPayout", teacherId: t.id, month, amount: Number(val.replace(",", ".")), payoutDate: todayISO() },
                  "Pago al profesor registrado",
                  () => setAmounts({ ...amounts, [t.id]: "" })
                )}>
                Registrar pago
              </Button>
              <Button size="sm" variant="outline" shape="pill" onClick={() => setOpen(open === key ? null : key)}>
                {open === key ? "Ocultar hoja de pago" : "Ver hoja de pago"}
              </Button>
              <Button size="sm" shape="pill" onClick={() => window.open(waLink(t.phone, sheetText(t, m)), "_blank", "noopener")}>
                <MessageCircle size={14} /> Enviar hoja por WhatsApp
              </Button>
            </div>
            {open === key && (
              <div className={ui.sheet}>
                {m.rows.length === 0 && <p className={ui.note}>Sin importes este mes.</p>}
                {m.rows.map((r) => (
                  <div key={r.studentId} className={ui.sheetRow}>
                    <span>{r.name}{r.lessons ? ` · ${r.lessons} ${r.lessons === 1 ? "clase" : "clases"}` : ""}</span>
                    <b>{eur(r.share)}</b>
                  </div>
                ))}
                <div className={`${ui.sheetRow} ${ui.sheetTotal}`}><span>Total a cobrar</span><b>{eur(m.total)}</b></div>
                {m.paid > 0 && <div className={ui.sheetRow}><span>Ya pagado</span><b>{eur(m.paid)}</b></div>}
                {m.paid > 0 && <div className={ui.sheetRow}><span>Pendiente</span><b>{eur(m.pending)}</b></div>}
              </div>
            )}
          </article>
        );
      })}
      {unassigned > 0 && (
        <p className={ui.note}>Hay {eur(unassigned)} cobrados en {monthName(month)} de alumnos sin profesor{owner ? `; van a la parte de ${owner.name.split(" ")[0]}` : "; no cuentan en ninguna hoja"}.</p>
      )}
    </>
  );
}

