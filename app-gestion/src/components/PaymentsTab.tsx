import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2, Check, Undo2, MessageCircle } from "lucide-react";
import { postBillingAction } from "../endpoints/billing/action_POST.schema";
import { toast } from "../helpers/toast";
import { appUrl } from "../lib/supabase";
import { waLink, normPhone } from "../helpers/format";
import type { AdminState } from "../endpoints/admin/state_GET.schema";
import { useRun } from "../helpers/useAdminData";
import { eur, fdate, monthName, todayISO } from "../helpers/format";
import { Button } from "./Button";
import { Input } from "./Input";
import { Badge } from "./Badge";
import { Switch } from "./Switch";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "./Select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "./Dialog";
import { classesByStudent, classLabel } from "../helpers/classes";
import ui from "./AdminShell.module.css";

type Props = {
  data: AdminState;
  prefillStudent: { studentId: number; classId: number | null } | null;
  onPrefillUsed: () => void;
};

const METHODS = ["efectivo", "bizum", "transferencia", "tarjeta"] as const;

export function PaymentsTab({ data, prefillStudent, onPrefillUsed }: Props) {
  const { run, pending } = useRun();
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const [status, setStatus] = useState<"todos" | "pagados" | "pendientes">("todos");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [armed, setArmed] = useState<number | null>(null);
  // formulario
  const [studentId, setStudentId] = useState("");
  const [classId, setClassId] = useState("");
  const [concept, setConcept] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<(typeof METHODS)[number]>("efectivo");
  const [payDate, setPayDate] = useState(todayISO());
  const [paid, setPaid] = useState(true);

  const nameOf = useMemo(
    () => new Map(data.students.map((s) => [s.id, s.name])),
    [data.students]
  );

  const classesOf = useMemo(() => classesByStudent(data.classes), [data.classes]);
  const teacherName = useMemo(() => new Map(data.teachers.map((t) => [t.id, t.name])), [data.teachers]);
  const instrumentOf = (id: number | null) => data.classes.find((c) => c.id === id)?.instrument.trim() ?? "";
  const studentClasses = classesOf.get(Number(studentId)) ?? [];
  /** Al elegir alumno: si solo tiene un instrumento, se elige solo; la cuota se propone como importe. */
  const pickStudent = (v: string, cls?: number | null) => {
    setStudentId(v);
    const cs = classesOf.get(Number(v)) ?? [];
    const c = cs.find((x) => x.id === cls) ?? (cs.length === 1 ? cs[0] : undefined);
    setClassId(c ? String(c.id) : "");
    if (c?.monthlyFee && !amount) setAmount(String(c.monthlyFee).replace(".", ","));
  };

  useEffect(() => {
    if (prefillStudent) {
      pickStudent(String(prefillStudent.studentId), prefillStudent.classId);
      setOpen(true);
      onPrefillUsed();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillStudent, onPrefillUsed]);

  const months = useMemo(() => {
    const set = new Set<string>([todayISO().slice(0, 7), month]);
    data.payments.forEach((p) => set.add(p.payDate.slice(0, 7)));
    return [...set].sort().reverse();
  }, [data.payments, month]);

  const inMonth = data.payments.filter(
    (p) => month === "todos" || p.payDate.slice(0, 7) === month
  );
  const collected = inMonth.filter((p) => p.paid).reduce((s, p) => s + p.amount, 0);
  const pendingSum = inMonth.filter((p) => !p.paid).reduce((s, p) => s + p.amount, 0);

  const list = inMonth
    .filter((p) => status === "todos" || (status === "pagados") === p.paid)
    .filter((p) =>
      `${nameOf.get(p.studentId) ?? ""} ${p.concept} ${instrumentOf(p.classId)}`.toLowerCase().includes(q.toLowerCase())
    );

  const groups = useMemo(() => {
    const m = new Map<string, typeof list>();
    list.forEach((p) => {
      const k = p.payDate.slice(0, 7);
      m.set(k, [...(m.get(k) ?? []), p]);
    });
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [list]);

  const save = () => {
    const value = Number(amount.replace(",", "."));
    if (!studentId || !(value > 0)) return;
    if (studentClasses.length > 1 && !classId) return;
    run(
      { action: "addPayment", studentId: Number(studentId), classId: classId ? Number(classId) : null, concept, amount: value, method, payDate, paid },
      "Pago guardado",
      () => {
        setOpen(false);
        setConcept("");
        setAmount("");
      }
    );
  };

  const phoneOf = useMemo(
    () => new Map(data.students.map((s) => [s.id, s.phone])),
    [data.students]
  );

  /** Crea (si falta) la factura del pago y abre WhatsApp con el enlace a la factura. */
  const sendInvoice = async (p: (typeof list)[number]) => {
    const phone = phoneOf.get(p.studentId) ?? "";
    if (!normPhone(phone)) {
      toast.error("Este alumno no tiene un teléfono válido. Añádelo en Alumnos.");
      return;
    }
    // Se abre la ventana ya (en el clic) para que el navegador no la bloquee.
    const w = window.open("", "_blank");
    try {
      const r = await postBillingAction({ action: "makeInvoice", paymentId: p.id });
      if (!r.invoice) throw new Error("No se pudo crear la factura");
      const name = nameOf.get(p.studentId) ?? "";
      const guardian = (data.students.find((s) => s.id === p.studentId)?.guardianName ?? "").trim();
      const ins = instrumentOf(p.classId).toLowerCase();
      const insNote = ins && !(p.concept || "").toLowerCase().includes(ins) ? ` (${ins})` : "";
      const text =
        `Hola ${(guardian || name).split(" ")[0]}, te envío la factura ${r.invoice.number} de ${p.concept || "la clase"}${insNote}${guardian ? ` de ${name.split(" ")[0]}` : ""} ` +
        `por ${eur(r.invoice.total)}. Ya figura como pagada. Puedes verla y guardarla aquí: ` +
        `${appUrl(`factura/?t=${r.invoice.token}`)}\nGracias. Escuela de Música Roberto Carballo`;
      const url = waLink(phone, text);
      if (w) w.location.href = url;
      else window.location.href = url;
    } catch (e) {
      w?.close();
      toast.error(e instanceof Error ? e.message : "No se pudo preparar la factura");
    }
  };

  const card = (p: (typeof list)[number]) => (
    <article key={p.id} className={ui.item}>
      <div>
        <div className={ui.itemTitle}>
          {nameOf.get(p.studentId) ?? "Alumno"}
          <Badge variant={p.paid ? "success" : "warning"}>{p.paid ? "Pagado" : "Pendiente"}</Badge>
        </div>
        <p className={ui.itemMeta}>{[instrumentOf(p.classId), p.concept || "Sin concepto"].filter(Boolean).join(" · ")}</p>
        <p className={ui.itemMeta}>{fdate(p.payDate)} · {p.method}</p>
      </div>
      <div className={ui.itemAmount}>{eur(p.amount)}</div>
      <div className={ui.itemActions}>
        <Button size="sm" variant="outline" shape="pill" disabled={pending}
          onClick={() => run({ action: "setPaid", id: p.id, paid: !p.paid })}>
          {p.paid ? <><Undo2 size={14} /> Marcar pendiente</> : <><Check size={14} /> Marcar pagado</>}
        </Button>
        {p.paid && (
          <Button size="sm" shape="pill" onClick={() => sendInvoice(p)}>
            <MessageCircle size={14} /> Enviar factura por WhatsApp
          </Button>
        )}
        <Button size="sm" variant="ghost" shape="pill" disabled={pending}
          onClick={() => {
            if (armed !== p.id) { setArmed(p.id); setTimeout(() => setArmed(null), 3000); return; }
            run({ action: "deletePayment", id: p.id }, "Pago borrado");
          }}>
          <Trash2 size={14} /> {armed === p.id ? "¿Seguro?" : "Borrar"}
        </Button>
      </div>
    </article>
  );

  return (
    <>
      <h1 className={ui.title}>Pagos</h1>
      <div className={ui.toolbar}>
        <div className={ui.grow}>
          <Select value={month} onValueChange={setMonth}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos los meses</SelectItem>
              {months.map((m) => <SelectItem key={m} value={m}>{monthName(m)}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <Button shape="pill" onClick={() => setOpen(true)}><Plus size={16} /> Nuevo pago</Button>
      </div>
      <div className={ui.stats}>
        <div className={ui.stat}><span className={ui.statValue}>{eur(collected)}</span><span className={ui.statLabel}>Cobrado</span></div>
        <div className={ui.stat}><span className={ui.statValue}>{eur(pendingSum)}</span><span className={ui.statLabel}>Pendiente de cobro</span></div>
      </div>
      <div className={ui.chips}>
        {(["todos", "pagados", "pendientes"] as const).map((s) => (
          <button key={s} className={`${ui.chip} ${status === s ? ui.chipActive : ""}`} onClick={() => setStatus(s)}>
            {s[0].toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>
      <Input placeholder="Buscar alumno o concepto" value={q} onChange={(e) => setQ(e.target.value)} />

      {list.length === 0 && <p className={ui.empty}>Todavía no hay pagos aquí.</p>}
      {month === "todos"
        ? groups.map(([m, items]) => (
            <section key={m}>
              <div className={ui.monthHead}>
                <span className={ui.monthName}>{monthName(m)}</span>
                <span className={ui.monthSum}>
                  Cobrado {eur(items.filter((p) => p.paid).reduce((s, p) => s + p.amount, 0))}
                </span>
              </div>
              {items.map(card)}
            </section>
          ))
        : <div style={{ marginTop: "var(--spacing-3)" }}>{list.map(card)}</div>}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Nuevo pago</DialogTitle></DialogHeader>
          {data.students.length === 0 ? (
            <p className={ui.note}>Primero añade un alumno en la pestaña Alumnos.</p>
          ) : (
            <>
              <label className={ui.field}>Alumno
                <Select value={studentId} onValueChange={(v) => pickStudent(v)}>
                  <SelectTrigger><SelectValue placeholder="Elige alumno" /></SelectTrigger>
                  <SelectContent>
                    {data.students.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </label>
              {studentClasses.length > 1 && (
                <label className={ui.field}>¿De qué instrumento? (cada uno se paga aparte)
                  <Select value={classId} onValueChange={(v) => {
                    setClassId(v);
                    const c = studentClasses.find((x) => String(x.id) === v);
                    if (c?.monthlyFee) setAmount(String(c.monthlyFee).replace(".", ","));
                  }}>
                    <SelectTrigger><SelectValue placeholder="Elige instrumento" /></SelectTrigger>
                    <SelectContent>
                      {studentClasses.map((c) => <SelectItem key={c.id} value={String(c.id)}>{classLabel(c, teacherName)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </label>
              )}
              <label className={ui.field}>Concepto
                <Input value={concept} onChange={(e) => setConcept(e.target.value)} placeholder="Mensualidad de octubre" />
              </label>
              <div className={ui.grid2}>
                <label className={ui.field}>Importe (€)
                  <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
                </label>
                <label className={ui.field}>Fecha
                  <Input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} />
                </label>
              </div>
              <label className={ui.field}>Método
                <Select value={method} onValueChange={(v) => setMethod(v as (typeof METHODS)[number])}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {METHODS.map((m) => <SelectItem key={m} value={m}>{m[0].toUpperCase() + m.slice(1)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </label>
              <div className={ui.fieldRow}>Ya ha pagado <Switch checked={paid} onCheckedChange={setPaid} /></div>
              <DialogFooter>
                <Button shape="pill" onClick={save} disabled={pending || !studentId || (studentClasses.length > 1 && !classId) || !(Number(amount.replace(",", ".")) > 0)}>
                  Guardar pago
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
