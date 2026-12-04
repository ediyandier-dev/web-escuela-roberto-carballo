import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, ExternalLink, MessageCircle, Check, Undo2, FilePlus } from "lucide-react";
import { getBillingState, type BillingState } from "../endpoints/billing/state_GET.schema";
import { postBillingAction, type InputType } from "../endpoints/billing/action_POST.schema";
import { ADMIN_STATE_KEY } from "../helpers/useAdminData";
import { eur, fdate, monthName, todayISO, waLink } from "../helpers/format";
import { toast } from "../helpers/toast";
import { appUrl } from "../lib/supabase";
import { Button } from "./Button";
import { Input } from "./Input";
import { Badge } from "./Badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "./Select";
import ui from "./AdminShell.module.css";

const BILLING_KEY = ["billing", "state"] as const;
type Student = BillingState["students"][number];
type Invoice = BillingState["invoices"][number];
type ClassRow = BillingState["classes"][number];

function useBillingRun() {
  const qc = useQueryClient();
  const { mutate, isPending } = useMutation({
    mutationFn: (body: InputType) => postBillingAction(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: BILLING_KEY });
      qc.invalidateQueries({ queryKey: ADMIN_STATE_KEY });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const run = (body: InputType, ok?: string, after?: () => void) =>
    mutate(body, { onSuccess: (r) => { if (ok) toast.success(ok.replace("{n}", String(r.created ?? 0))); after?.(); } });
  return { run, pending: isPending };
}

/** Al abrir el panel prepara automáticamente las facturas del mes en curso (idempotente). */
export function useAutoBilling() {
  const qc = useQueryClient();
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    postBillingAction({ action: "generateMonth", month: todayISO().slice(0, 7) })
      .then(() => {
        qc.invalidateQueries({ queryKey: BILLING_KEY });
        qc.invalidateQueries({ queryKey: ADMIN_STATE_KEY });
      })
      .catch(() => { /* sin sesión o sin cuotas: no pasa nada */ });
  }, [qc]);
}

const linkOf = (token: string) => appUrl(`factura/?t=${token}`);

function ClassFee({ c, run, pending }: { c: ClassRow; run: ReturnType<typeof useBillingRun>["run"]; pending: boolean }) {
  const [fee, setFee] = useState(c.monthlyFee ? String(c.monthlyFee).replace(".", ",") : "");
  const [day, setDay] = useState(String(c.dueDay));
  const value = Number(fee.replace(",", "."));
  const changed = fee !== (c.monthlyFee ? String(c.monthlyFee).replace(".", ",") : "") || day !== String(c.dueDay);
  return (
    <div style={{ gridColumn: "1 / -1", borderTop: "1px solid var(--border)", paddingTop: "var(--spacing-2)" }}>
      <div className={ui.itemMeta} style={{ fontWeight: 600 }}>
        {c.instrument.trim() || "Sin instrumento"} · {c.classKind === "grupal" ? "Grupal" : "Individual"}
      </div>
      <div className={ui.itemActions} style={{ marginTop: "var(--spacing-1)" }}>
        <Button size="sm" variant={fee === "100" ? "primary" : "outline"} shape="pill" type="button" onClick={() => setFee("100")}>Individual · 100 €</Button>
        <Button size="sm" variant={fee === "50" ? "primary" : "outline"} shape="pill" type="button" onClick={() => setFee("50")}>Grupal · 50 €</Button>
      </div>
      <div className={ui.grid2}>
        <label className={ui.field}>Cuota mensual (€)
          <Input inputMode="decimal" value={fee} placeholder="Sin cuota" onChange={(e) => setFee(e.target.value)} />
        </label>
        <label className={ui.field}>Día de cobro
          <Input inputMode="numeric" value={day} onChange={(e) => setDay(e.target.value)} />
        </label>
      </div>
      {changed && (
        <Button size="sm" shape="pill" disabled={pending || (fee.trim() !== "" && !(value > 0)) || !(Number(day) >= 1 && Number(day) <= 31)}
          onClick={() => run(
            { action: "saveClassBilling", id: c.id, monthlyFee: fee.trim() === "" ? null : value, dueDay: Number(day) },
            "Cuota guardada"
          )}>
          Guardar cuota
        </Button>
      )}
    </div>
  );
}

function FeeRow({ s, classes, run, pending }: { s: Student; classes: ClassRow[]; run: ReturnType<typeof useBillingRun>["run"]; pending: boolean }) {
  const [email, setEmail] = useState(s.email);
  return (
    <article className={ui.item}>
      <div>
        <div className={ui.itemTitle}>{s.name}</div>
        {classes.length > 1 && <p className={ui.itemMeta}>{classes.length} instrumentos: cada uno se cobra y factura aparte</p>}
      </div>
      <div />
      {classes.length === 0 && <p className={ui.note} style={{ gridColumn: "1 / -1" }}>Sin instrumentos. Añádelos en la ficha del alumno (pestaña Alumnos).</p>}
      {classes.map((c) => <ClassFee key={`${c.id}-${c.monthlyFee}-${c.dueDay}`} c={c} run={run} pending={pending} />)}
      <label className={ui.field} style={{ gridColumn: "1 / -1" }}>Email (opcional)
        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      {email.trim() !== s.email.trim() && (
        <div className={ui.itemActions}>
          <Button size="sm" shape="pill" disabled={pending}
            onClick={() => run({ action: "saveStudentBilling", id: s.id, email }, "Email guardado")}>
            Guardar email
          </Button>
        </div>
      )}
    </article>
  );
}

export function FacturasTab() {
  const { data, isPending, error } = useQuery({ queryKey: BILLING_KEY, queryFn: () => getBillingState() });
  const { run, pending } = useBillingRun();
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const [school, setSchool] = useState<BillingState["school"] | null>(null);

  useEffect(() => { if (data && !school) setSchool(data.school); }, [data, school]);

  const students = useMemo(() => new Map((data?.students ?? []).map((s) => [s.id, s])), [data]);
  const classesOf = useMemo(() => {
    const m = new Map<number, ClassRow[]>();
    (data?.classes ?? []).forEach((c) => m.set(c.studentId, [...(m.get(c.studentId) ?? []), c]));
    return m;
  }, [data]);
  /** Instrumento de la factura (si el alumno tiene varios, para distinguirlas). */
  const instrumentOf = (i: Invoice) => {
    const c = (data?.classes ?? []).find((x) => x.id === i.classId);
    return c?.instrument.trim().toLowerCase() ?? "";
  };
  const months = useMemo(() => {
    const set = new Set<string>([todayISO().slice(0, 7), month]);
    data?.invoices.forEach((i) => set.add(i.period));
    return [...set].sort().reverse();
  }, [data, month]);

  if (isPending) return <p className={ui.empty}>Cargando…</p>;
  if (error || !data) return <p className={ui.empty}>{error?.message ?? "No se pudieron cargar las facturas"}</p>;

  const today = todayISO();
  const addDays = (iso: string, d: number) => {
    const t = new Date(`${iso}T12:00:00`);
    t.setDate(t.getDate() + d);
    return t.toLocaleDateString("sv-SE");
  };
  const threeDaysAgo = Date.now() - 3 * 24 * 3600 * 1000;
  // Recordatorios: facturas sin pagar cuyo aviso ya toca (vencimiento − días de antelación ≤ hoy) y no avisadas en los últimos 3 días.
  const reminders = data.invoices.filter(
    (i) =>
      !i.paid &&
      addDays(i.dueDate, -data.school.reminderDaysBefore) <= today &&
      (!i.remindedAt || new Date(i.remindedAt).getTime() < threeDaysAgo)
  );

  const reminderText = (i: Invoice) => {
    const s = students.get(i.studentId);
    const g = s?.guardianName?.trim();
    const ins = instrumentOf(i);
    if (g) return `Hola ${g.split(" ")[0]}, te recuerdo que la mensualidad${ins ? ` de ${ins}` : ""} de ${(s?.name ?? "").split(" ")[0]} de ${monthName(i.period)} (${eur(i.total)}) ${i.dueDate < today ? "venció" : "vence"} el ${fdate(i.dueDate)}.\nAquí tienes la factura para pagar directamente: ${linkOf(i.token)}\n— ${data.school.name}`;
    return `Hola ${(s?.name ?? "").split(" ")[0]}, te recuerdo que tu mensualidad${ins ? ` de ${ins}` : ""} de ${monthName(i.period)} (${eur(i.total)}) ${i.dueDate < today ? "venció" : "vence"} el ${fdate(i.dueDate)}.\nAquí tienes tu factura para pagar directamente: ${linkOf(i.token)}\n— ${data.school.name}`;
  };
  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); toast.success("Enlace copiado"); }
    catch { toast.error("No se pudo copiar"); }
  };
  const sendReminder = (i: Invoice) => {
    window.open(waLink(students.get(i.studentId)?.phone ?? "", reminderText(i)), "_blank", "noopener");
    run({ action: "markReminded", invoiceId: i.id });
  };

  const monthInvoices = data.invoices.filter((i) => i.period === month);
  const sum = (f: (i: Invoice) => number) => monthInvoices.reduce((t, i) => t + f(i), 0);

  return (
    <>
      <h1 className={ui.title}>Facturas</h1>

      <h2 className={ui.sub} style={{ marginTop: 0 }}>Recordatorios de pago</h2>
      {reminders.length === 0 ? (
        <p className={ui.note}>Nada que recordar hoy. Aquí aparecen las facturas sin pagar cuando llega su fecha de aviso.</p>
      ) : reminders.map((i) => (
        <article key={i.id} className={ui.item}>
          <div>
            <div className={ui.itemTitle}>
              {students.get(i.studentId)?.name ?? "Alumno"}
              <Badge variant="warning">{i.dueDate < today ? "Vencida" : i.dueDate === today ? "Vence hoy" : "Próxima"}</Badge>
            </div>
            <p className={ui.itemMeta}>{i.concept || monthName(i.period)} · vence {fdate(i.dueDate)}{i.remindedAt ? ` · avisado ${fdate(i.remindedAt.slice(0, 10))}` : ""}</p>
          </div>
          <div className={ui.itemAmount}>{eur(i.total)}</div>
          <div className={ui.itemActions}>
            <Button size="sm" shape="pill" disabled={pending} onClick={() => sendReminder(i)}>
              <MessageCircle size={14} /> Enviar recordatorio por WhatsApp
            </Button>
            <Button size="sm" variant="outline" shape="pill" onClick={() => copy(linkOf(i.token))}><Copy size={14} /> Copiar enlace</Button>
          </div>
        </article>
      ))}

      <h2 className={ui.sub}>Facturas del mes</h2>
      <div className={ui.toolbar}>
        <div className={ui.grow}>
          <Select value={month} onValueChange={setMonth}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{months.map((m) => <SelectItem key={m} value={m}>{monthName(m)}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <Button shape="pill" variant="outline" disabled={pending}
          onClick={() => run({ action: "generateMonth", month }, "Facturas preparadas ({n} nuevas)")}>
          <FilePlus size={16} /> Preparar mes
        </Button>
      </div>
      <div className={ui.stats}>
        <div className={ui.stat}><span className={ui.statValue}>{eur(sum((i) => i.total))}</span><span className={ui.statLabel}>Total facturado</span></div>
      </div>
      {monthInvoices.length === 0 && <p className={ui.empty}>No hay facturas este mes. Define la cuota de cada instrumento más abajo y pulsa «Preparar mes».</p>}
      {monthInvoices.map((i) => (
        <article key={i.id} className={ui.item}>
          <div>
            <div className={ui.itemTitle}>
              {students.get(i.studentId)?.name ?? "Alumno"}
              <Badge variant={i.paid ? "success" : "warning"}>{i.paid ? "Pagada" : "Pendiente"}</Badge>
            </div>
            <p className={ui.itemMeta}>{i.concept ? `${i.concept} · ` : ""}Nº {i.number} · vence {fdate(i.dueDate)}</p>
          </div>
          <div className={ui.itemAmount}>{eur(i.total)}</div>
          <div className={ui.itemActions}>
            <Button size="sm" variant="outline" shape="pill" onClick={() => window.open(linkOf(i.token), "_blank", "noopener")}><ExternalLink size={14} /> Ver factura</Button>
            <Button size="sm" variant="outline" shape="pill" onClick={() => copy(linkOf(i.token))}><Copy size={14} /> Copiar enlace</Button>
            {!i.paid && (
              <Button size="sm" shape="pill" onClick={() => window.open(waLink(students.get(i.studentId)?.phone ?? "", reminderText(i)), "_blank", "noopener")}>
                <MessageCircle size={14} /> WhatsApp
              </Button>
            )}
            <Button size="sm" variant="ghost" shape="pill" disabled={pending}
              onClick={() => run({ action: "setInvoicePaid", paymentId: i.paymentId, paid: !i.paid })}>
              {i.paid ? <><Undo2 size={14} /> Marcar pendiente</> : <><Check size={14} /> Marcar pagada</>}
            </Button>
          </div>
        </article>
      ))}

      <h2 className={ui.sub}>Cuotas mensuales</h2>
      <p className={ui.note}>
        La cuota es el precio final que paga el alumno por cada instrumento. Si un alumno tiene varios, cada uno lleva su cuota, su cobro y su factura.
      </p>
      {data.students.length === 0 && <p className={ui.empty}>Añade alumnos en la pestaña Alumnos.</p>}
      {data.students.map((s) => <FeeRow key={`${s.id}-${s.email}`} s={s} classes={classesOf.get(s.id) ?? []} run={run} pending={pending} />)}

      <h2 className={ui.sub}>Datos de facturación y avisos</h2>
      {school && (
        <>
          <label className={ui.field}>Nombre de la escuela
            <Input value={school.name} onChange={(e) => setSchool({ ...school, name: e.target.value })} />
          </label>
          <div className={ui.grid2}>
            <label className={ui.field}>NIF / CIF
              <Input value={school.nif} onChange={(e) => setSchool({ ...school, nif: e.target.value })} />
            </label>
            <label className={ui.field}>Teléfono
              <Input type="tel" value={school.phone} onChange={(e) => setSchool({ ...school, phone: e.target.value })} />
            </label>
          </div>
          <label className={ui.field}>Dirección
            <Input value={school.address} onChange={(e) => setSchool({ ...school, address: e.target.value })} />
          </label>
          <label className={ui.field}>Cómo pagar (Bizum, IBAN…): sale en la factura
            <Input value={school.paymentInfo} onChange={(e) => setSchool({ ...school, paymentInfo: e.target.value })} />
          </label>
          <div className={ui.grid2}>
            <label className={ui.field}>Serie de facturas
              <Input value={school.invoiceSeries} onChange={(e) => setSchool({ ...school, invoiceSeries: e.target.value })} />
            </label>
            <label className={ui.field}>Avisar X días antes del vencimiento
              <Input inputMode="numeric" value={String(school.reminderDaysBefore)}
                onChange={(e) => setSchool({ ...school, reminderDaysBefore: Math.max(0, Math.min(30, Number(e.target.value.replace(/\D/g, "")) || 0)) })} />
            </label>
          </div>
          <Button shape="pill" disabled={pending || !school.name.trim()}
            onClick={() => run({
              action: "saveSchool", name: school.name, nif: school.nif, address: school.address, phone: school.phone,
              paymentInfo: school.paymentInfo, reminderDaysBefore: school.reminderDaysBefore, invoiceSeries: school.invoiceSeries,
            }, "Datos guardados")}>
            Guardar datos
          </Button>
        </>
      )}
    </>
  );
}

