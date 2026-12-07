/* Versión DEMO de lib/supabase.ts: misma interfaz, pero los datos son inventados y viven
   en el navegador (localStorage). No se conecta a ninguna base de datos real. */
import type { PostgrestError } from "@supabase/supabase-js";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Db = { seq: Record<string, number>; t: Record<string, Row[]> };

const KEY = "batuta-demo-v2";
export const supabaseReady = true;

// ---------- utilidades ----------
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const today = () => iso(new Date());
const uuid = () =>
  (crypto as Crypto & { randomUUID?: () => string }).randomUUID?.() ??
  "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0; return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
const now = () => new Date().toISOString();
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

// ---------- valores por defecto de cada tabla (como en supabase.sql) ----------
const DEFAULTS: Record<string, () => Row> = {
  teachers: () => ({ phone: "", is_owner: false, created_at: now() }),
  students: () => ({ phone: "", instrument: "", notes: "", teacher_id: null, birth_date: "", class_kind: "individual", guardian_name: "", consent_date: "", monthly_fee: null, due_day: 1, email: "", created_at: now() }),
  student_classes: () => ({ instrument: "", teacher_id: null, class_kind: "individual", monthly_fee: null, due_day: 1, created_at: now() }),
  payments: () => ({ teacher_id: null, class_id: null, concept: "", method: "efectivo", paid: false, paid_date: null, period: null, created_at: now() }),
  lessons: () => ({ teacher_id: null, class_id: null, lesson_time: "", status: "pendiente", kind: "individual", recovered_lesson_id: null, reminded_at: null, rsvp: null, rsvp_at: null, rsvp_token: uuid(), created_at: now() }),
  single_lessons: () => ({ phone: "", instrument: "", teacher_id: null, lesson_time: "", price: 0, paid: false, status: "pendiente", notes: "", reminded_at: null, rsvp: null, rsvp_at: null, rsvp_token: uuid(), created_at: now() }),
  payouts: () => ({ created_at: now() }),
  invoices: () => ({ concept: "", vat_rate: 21, reminded_at: null, created_at: now() }),
  reviews: () => ({ status: "pendiente", created_at: now(), reviewed_at: null }),
};

// ---------- datos inventados ----------
function seed(): Db {
  const db: Db = { seq: {}, t: {} };
  const ins = (table: string, r: Row) => {
    const id = (db.seq[table] = (db.seq[table] ?? 0) + 1);
    const row = { ...(DEFAULTS[table]?.() ?? {}), id, ...r };
    (db.t[table] ??= []).push(row);
    return row;
  };
  db.t.admins = [{ user_id: "demo" }];
  db.t.settings = [{
    id: 1, school_name: "Escuela de Música Demo", teacher_percent: 50, school_nif: "B00000000",
    school_address: "Calle de la Música 1, Madrid", school_phone: "600 000 000",
    payment_info: "Bizum o transferencia", reminder_days_before: 1, invoice_series: `${new Date().getFullYear()}-`, next_invoice_number: 1,
  }];

  const T = [
    ins("teachers", { name: "Marta Díaz", phone: "600111222", access_code: "DEMO1", is_owner: true }),
    ins("teachers", { name: "Javier Ruiz", phone: "600333444", access_code: "DEMO2" }),
    ins("teachers", { name: "Laura Gómez", phone: "600555666", access_code: "DEMO3" }),
    ins("teachers", { name: "Carlos Vega", phone: "600777888", access_code: "DEMO4" }),
  ];
  // [nombre, tutor, instrumento, profesor, tipo, cuota, día de pago]
  const S: [string, string, string, number, string, number, number][] = [
    ["Lucía Martín", "Ana Martín", "Piano", 0, "individual", 100, 1],
    ["Pablo García", "Pedro García", "Guitarra", 1, "grupal", 50, 1],
    ["Alba Romero", "Elena Romero", "Violín", 2, "individual", 100, 5],
    ["Hugo Navarro", "", "Batería", 3, "individual", 100, 1],
    ["Sofía López", "Marta López", "Canto", 0, "grupal", 50, 1],
    ["Daniel Torres", "Luis Torres", "Guitarra", 1, "individual", 100, 10],
    ["Martina Sanz", "Raquel Sanz", "Piano", 0, "individual", 100, 1],
    ["Leo Castro", "Sonia Castro", "Ukelele", 1, "grupal", 50, 1],
    ["Valeria Ortiz", "", "Violín", 2, "grupal", 50, 5],
    ["Mateo Ramos", "Jorge Ramos", "Batería", 3, "grupal", 50, 1],
    ["Carla Molina", "Isabel Molina", "Jardín musical", 2, "grupal", 50, 1],
    ["Álvaro Gil", "", "Bajo", 3, "individual", 100, 15],
  ];
  const d0 = new Date();
  const ym = (off: number) => { const d = new Date(d0.getFullYear(), d0.getMonth() + off, 1); return { y: d.getFullYear(), m: d.getMonth() + 1 }; };
  const classes: Row[] = [];
  S.forEach(([name, guardian, instr, ti, kind, fee, due], i) => {
    const t = T[ti];
    const s = ins("students", {
      name, guardian_name: guardian, phone: `6${pad(i + 10)}000${pad(i)}0`, instrument: instr, teacher_id: t.id,
      class_kind: kind, monthly_fee: fee, due_day: due, consent_date: iso(addDays(d0, -120)),
      birth_date: `${2008 + (i % 10)}-0${1 + (i % 9)}-1${i % 9}`,
    });
    classes.push(ins("student_classes", { student_id: s.id, instrument: instr, teacher_id: t.id, class_kind: kind, monthly_fee: fee, due_day: due }));
  });
  // Martina también da Canto
  classes.push(ins("student_classes", { student_id: 7, instrument: "Canto", teacher_id: T[0].id, class_kind: "grupal", monthly_fee: 50, due_day: 1 }));

  // Cobros del mes pasado (todos pagados) y de este (algunos pendientes)
  for (const off of [-5, -4, -3, -2, -1, 0]) {
    const { y, m } = ym(off);
    classes.forEach((c, i) => {
      const day = Math.min(c.due_day, 28);
      if (off < -1 && i % 5 === 4 - (off + 5)) return; // algún hueco para que varíe
      const paid = off < 0 || i % 3 !== 1;
      const payDate = `${y}-${pad(m)}-${pad(day)}`;
      ins("payments", {
        student_id: c.student_id, teacher_id: c.teacher_id, class_id: c.id,
        concept: `Mensualidad de ${c.instrument.toLowerCase()} · ${MESES[m - 1]} ${y}`, amount: c.monthly_fee,
        method: ["bizum", "efectivo", "transferencia", "tarjeta"][i % 4], pay_date: payDate, paid, paid_date: paid ? payDate : null, period: `${y}-${pad(m)}`,
      });
    });
  }
  // Facturas de los pagados del mes pasado
  for (const p of db.t.payments.filter((p) => p.paid)) makeInvoice(db, p, ins);

  // Calendario: clases semanales de -14 a +21 días
  const slots = ["16:00", "17:00", "18:00", "19:00", "20:00"];
  classes.forEach((c, i) => {
    const weekday = 1 + (i % 5); // L-V
    for (let k = -14; k <= 21; k++) {
      const d = addDays(d0, k);
      if (d.getDay() !== weekday) continue;
      const past = k < 0;
      ins("lessons", {
        student_id: c.student_id, teacher_id: c.teacher_id, class_id: c.id, lesson_date: iso(d), lesson_time: slots[i % slots.length],
        kind: c.class_kind, status: past ? (i % 7 === 3 ? "falta" : "dada") : "pendiente",
        rsvp: k >= 0 && k <= 2 ? (i % 4 === 0 ? "si" : i % 4 === 2 ? "no" : null) : null,
        reminded_at: k >= 0 && k <= 2 ? now() : null,
      });
    }
  });
  // Clases sueltas
  ins("single_lessons", { name: "Irene Prieto", phone: "611000111", instrument: "Piano", teacher_id: T[0].id, lesson_date: iso(addDays(d0, 2)), lesson_time: "12:00", price: 30, paid: false });
  ins("single_lessons", { name: "Marcos Lara", phone: "611000222", instrument: "Guitarra", teacher_id: T[1].id, lesson_date: iso(addDays(d0, -3)), lesson_time: "11:00", price: 30, paid: true, status: "dada" });
  // Pagos a profesores del mes pasado
  const { y: py, m: pm } = ym(-1);
  ins("payouts", { teacher_id: T[1].id, month: `${py}-${pad(pm)}`, amount: 175, payout_date: iso(addDays(d0, -5)) });
  // Reseñas
  ins("reviews", { name: "Ana M.", stars: 5, body: "Mi hija está encantada con las clases de piano. Muy recomendable.", status: "aprobada" });
  ins("reviews", { name: "Pedro G.", stars: 5, body: "Profesores muy cercanos y todo muy bien organizado.", status: "pendiente" });
  return db;
}

function makeInvoice(db: Db, p: Row, ins: (t: string, r: Row) => Row): Row {
  const s = db.t.settings[0];
  const n = s.next_invoice_number;
  s.next_invoice_number = n + 1;
  const tot = Math.round(Number(p.amount) * 100);
  const bas = Math.round((tot * 100) / 121);
  return ins("invoices", {
    payment_id: p.id, student_id: p.student_id, number: `${s.invoice_series}${String(n).padStart(3, "0")}`,
    public_token: uuid().replace(/-/g, ""), period: p.period ?? String(p.pay_date).slice(0, 7), issue_date: today(),
    concept: p.concept, vat_rate: 21, base: bas / 100, vat_amount: (tot - bas) / 100, total: tot / 100,
  });
}

// ---------- almacenamiento ----------
let mem: Db | null = null;
function load(): Db {
  if (mem) return mem;
  try { const raw = localStorage.getItem(KEY); if (raw) return (mem = JSON.parse(raw)); } catch { /* nada */ }
  mem = seed(); save(); return mem;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* nada */ } }
window.addEventListener("storage", (e) => { if (e.key === KEY) mem = null; });
export function resetDemo() { localStorage.removeItem(KEY); mem = null; location.reload(); }

function insertRow(db: Db, table: string, r: Row): Row {
  const id = (db.seq[table] = (db.seq[table] ?? 0) + 1);
  const row = { ...(DEFAULTS[table]?.() ?? {}), id, ...Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined)) };
  (db.t[table] ??= []).push(row);
  return row;
}

function cascadeDelete(db: Db, table: string, row: Row) {
  const setNull = (t: string, col: string) => (db.t[t] ?? []).forEach((r) => { if (r[col] === row.id) r[col] = null; });
  const drop = (t: string, col: string) => { db.t[t] = (db.t[t] ?? []).filter((r) => r[col] !== row.id); };
  if (table === "teachers") { ["students", "student_classes", "payments", "lessons", "single_lessons"].forEach((t) => setNull(t, "teacher_id")); drop("payouts", "teacher_id"); }
  if (table === "students") { drop("student_classes", "student_id"); drop("invoices", "student_id"); }
  if (table === "student_classes") { setNull("payments", "class_id"); setNull("lessons", "class_id"); }
  if (table === "payments") drop("invoices", "payment_id");
  if (table === "lessons") setNull("lessons", "recovered_lesson_id");
}

// ---------- constructor de consultas (imita supabase-js) ----------
type Res = { data: any; error: PostgrestError | null }; // eslint-disable-line @typescript-eslint/no-explicit-any
const err = (message: string): Res => ({ data: null, error: { message, details: "", hint: "", code: "DEMO", name: "PostgrestError" } as PostgrestError });

class Query implements PromiseLike<Res> {
  private op: "select" | "insert" | "update" | "delete" = "select";
  private cols: string | null = null;
  private returning = false;
  private payload: Row | Row[] | null = null;
  private filters: ((r: Row) => boolean)[] = [];
  private orders: { col: string; asc: boolean }[] = [];
  private lim: number | null = null;
  private one: "single" | "maybe" | null = null;
  constructor(private table: string) {}

  select(cols = "*") { if (this.op === "select") this.cols = cols; else { this.returning = true; this.cols = cols; } return this; }
  insert(v: Row | Row[]) { this.op = "insert"; this.payload = v; return this; }
  upsert(v: Row | Row[]) { return this.insert(v); }
  update(v: Row) { this.op = "update"; this.payload = v; return this; }
  delete() { this.op = "delete"; return this; }
  eq(c: string, v: unknown) { this.filters.push((r) => r[c] == v); return this; } // eslint-disable-line eqeqeq
  neq(c: string, v: unknown) { this.filters.push((r) => r[c] != v); return this; } // eslint-disable-line eqeqeq
  in(c: string, v: unknown[]) { this.filters.push((r) => v.some((x) => x == r[c])); return this; } // eslint-disable-line eqeqeq
  gt(c: string, v: any) { this.filters.push((r) => r[c] > v); return this; } // eslint-disable-line @typescript-eslint/no-explicit-any
  gte(c: string, v: any) { this.filters.push((r) => r[c] >= v); return this; } // eslint-disable-line @typescript-eslint/no-explicit-any
  lt(c: string, v: any) { this.filters.push((r) => r[c] < v); return this; } // eslint-disable-line @typescript-eslint/no-explicit-any
  lte(c: string, v: any) { this.filters.push((r) => r[c] <= v); return this; } // eslint-disable-line @typescript-eslint/no-explicit-any
  is(c: string, v: unknown) { this.filters.push((r) => (r[c] ?? null) === v); return this; }
  order(col: string, o?: { ascending?: boolean }) { this.orders.push({ col, asc: o?.ascending !== false }); return this; }
  limit(n: number) { this.lim = n; return this; }
  single() { this.one = "single"; return this; }
  maybeSingle() { this.one = "maybe"; return this; }

  private project(rows: Row[]): Row[] {
    const c = this.cols;
    if (!c || c.trim() === "*") return rows.map((r) => ({ ...r }));
    const keys = c.split(",").map((s) => s.trim()).filter(Boolean);
    return rows.map((r) => Object.fromEntries(keys.map((k) => [k, r[k] ?? null])));
  }

  private run(): Res {
    const db = load();
    const all = (db.t[this.table] ??= []);
    const match = (r: Row) => this.filters.every((f) => f(r));
    let rows: Row[] = [];
    if (this.op === "select") {
      rows = all.filter(match);
      if (this.orders.length) rows = [...rows].sort((a, b) => {
        for (const o of this.orders) {
          const x = a[o.col] ?? "", y = b[o.col] ?? "";
          if (x < y) return o.asc ? -1 : 1;
          if (x > y) return o.asc ? 1 : -1;
        }
        return 0;
      });
      if (this.lim !== null) rows = rows.slice(0, this.lim);
    } else if (this.op === "insert") {
      const list = Array.isArray(this.payload) ? this.payload : [this.payload as Row];
      if (this.table === "teachers" && list.some((r) => all.some((t) => t.access_code === r.access_code))) return err("duplicate key");
      rows = list.map((r) => insertRow(db, this.table, r));
    } else if (this.op === "update") {
      rows = all.filter(match);
      rows.forEach((r) => Object.assign(r, this.payload));
    } else {
      rows = all.filter(match);
      db.t[this.table] = all.filter((r) => !match(r));
      rows.forEach((r) => cascadeDelete(db, this.table, r));
    }
    if (this.op !== "select") save();
    const wantData = this.op === "select" || this.returning;
    const out = wantData ? this.project(rows) : null;
    if (this.one) {
      if (!out || out.length === 0) return this.one === "maybe" ? { data: null, error: null } : err("No se ha encontrado");
      return { data: out[0], error: null };
    }
    return { data: out, error: null };
  }

  then<A = Res, B = never>(ok?: ((v: Res) => A | PromiseLike<A>) | null, ko?: ((e: unknown) => B | PromiseLike<B>) | null): PromiseLike<A | B> {
    return new Promise<Res>((res) => setTimeout(() => res(this.run()), 60)).then(ok, ko);
  }
}

// ---------- funciones (RPC) ----------
function rpcRun(name: string, a: Row): Res {
  const db = load();
  const T = (t: string) => (db.t[t] ??= []);
  const settings = db.t.settings[0];
  const insFn = (t: string, r: Row) => insertRow(db, t, r);
  const done = (data: unknown): Res => { save(); return { data, error: null }; };

  if (name === "ensure_invoice") {
    const ex = T("invoices").find((i) => i.payment_id == a.p_payment); // eslint-disable-line eqeqeq
    if (ex) return { data: ex, error: null };
    const p = T("payments").find((x) => x.id == a.p_payment); // eslint-disable-line eqeqeq
    if (!p) return err("Pago no encontrado");
    return done(makeInvoice(db, p, insFn));
  }
  if (name === "generate_month") {
    const mm = String(a.p_month ?? "");
    if (!/^\d{4}-\d{2}$/.test(mm)) return err("Mes no válido");
    const [y, m] = mm.split("-").map(Number);
    const last = new Date(y, m, 0).getDate();
    let made = 0, total = 0;
    for (const c of T("student_classes").filter((c) => Number(c.monthly_fee) > 0)) {
      total++;
      let p = T("payments").find((x) => x.class_id === c.id && x.period === mm);
      if (!p) {
        const instr = String(c.instrument ?? "").trim().toLowerCase();
        p = insFn("payments", {
          student_id: c.student_id, teacher_id: c.teacher_id, class_id: c.id,
          concept: `Mensualidad${instr ? ` de ${instr}` : ""} · ${MESES[m - 1]} ${y}`, amount: c.monthly_fee, method: "efectivo",
          pay_date: `${y}-${pad(m)}-${pad(Math.min(Math.max(c.due_day, 1), last))}`, paid: false, period: mm,
        });
        made++;
      }
      if (!T("invoices").some((i) => i.payment_id === p!.id)) makeInvoice(db, p, insFn);
    }
    return done({ students: total, created: made });
  }
  if (name === "teacher_view") {
    const t = T("teachers").find((x) => x.access_code === String(a.p_code ?? "").trim().toUpperCase());
    if (!t) return { data: { error: "Código no válido (en la demo prueba DEMO1, DEMO2, DEMO3 o DEMO4)" }, error: null };
    const st = (id: number) => T("students").find((s) => s.id === id);
    const ids = new Set([...T("payments"), ...T("lessons")].filter((x) => x.teacher_id === t.id).map((x) => x.student_id));
    return {
      data: {
        teacherId: t.id, name: t.name, percent: t.is_owner ? 100 : settings.teacher_percent,
        students: T("student_classes").filter((c) => c.teacher_id === t.id).map((c) => ({ id: c.student_id, name: st(c.student_id)?.name ?? "", instrument: c.instrument }))
          .sort((x, y) => x.name.localeCompare(y.name)),
        studentNames: [...ids].map((id) => ({ id, name: st(id)?.name ?? "" })),
        payments: T("payments").filter((p) => p.teacher_id === t.id && p.paid).map((p) => ({ studentId: p.student_id, teacherId: p.teacher_id, amount: p.amount, paid: p.paid, payDate: p.pay_date })),
        lessons: T("lessons").filter((l) => l.teacher_id === t.id).sort((x, y) => (x.lesson_date + x.lesson_time).localeCompare(y.lesson_date + y.lesson_time))
          .map((l) => ({ studentId: l.student_id, teacherId: l.teacher_id, lessonDate: l.lesson_date, lessonTime: l.lesson_time, status: l.status })),
        singles: T("single_lessons").filter((x) => x.teacher_id === t.id).map((x) => ({ id: x.id, name: x.name, instrument: x.instrument, teacherId: x.teacher_id, lessonDate: x.lesson_date, lessonTime: x.lesson_time, price: x.price, paid: x.paid })),
        payouts: T("payouts").filter((o) => o.teacher_id === t.id).map((o) => ({ teacherId: o.teacher_id, month: o.month, amount: o.amount })),
        updatedAt: today(),
      },
      error: null,
    };
  }
  if (name === "public_invoice") {
    const i = T("invoices").find((x) => x.public_token === a.p_token);
    if (!i) return { data: null, error: null };
    const p = T("payments").find((x) => x.id === i.payment_id) ?? {};
    const s = T("students").find((x) => x.id === i.student_id) ?? {};
    return {
      data: {
        number: i.number, issueDate: i.issue_date, period: i.period, concept: i.concept, vatRate: i.vat_rate, base: i.base, vatAmount: i.vat_amount, total: i.total,
        paid: p.paid, paidDate: p.paid_date, dueDate: p.pay_date, studentName: s.name,
        school: { name: settings.school_name, nif: settings.school_nif, address: settings.school_address, phone: settings.school_phone, paymentInfo: settings.payment_info },
      },
      error: null,
    };
  }
  if (name === "attendance_get" || name === "attendance_reply") {
    const tok = String(a.p_token ?? "");
    const l = T("lessons").find((x) => x.rsvp_token === tok);
    const x = l ?? T("single_lessons").find((y) => y.rsvp_token === tok);
    if (!x) return { data: null, error: null };
    if (name === "attendance_reply") {
      if (a.p_answer !== "si" && a.p_answer !== "no") return err("Respuesta no válida");
      x.rsvp = a.p_answer; x.rsvp_at = now(); save();
    }
    const s = l ? T("students").find((y) => y.id === l.student_id) : null;
    const c = l ? T("student_classes").find((y) => y.id === l.class_id) : null;
    return {
      data: {
        name: String((s ?? x).name).split(" ")[0], instrument: c?.instrument ?? s?.instrument ?? x.instrument, date: x.lesson_date, time: x.lesson_time,
        rsvp: x.rsvp, status: x.status, canceled: false, school: settings.school_name, schoolPhone: settings.school_phone,
      },
      error: null,
    };
  }
  return err(`Función no disponible en la demo: ${name}`);
}

// ---------- sesión: siempre dentro, como administrador de la demo ----------
const USER = { id: "demo", email: "demo@batuta.app", user_metadata: { display_name: "Administración" }, aud: "authenticated", app_metadata: {}, created_at: now() };
const session = { user: USER, access_token: "demo", refresh_token: "demo", expires_in: 3600, token_type: "bearer" };
const ok = <T>(data: T) => Promise.resolve({ data, error: null });
const auth = {
  getSession: () => ok({ session }),
  getUser: () => ok({ user: USER }),
  onAuthStateChange: () => ({ data: { subscription: { unsubscribe() { /* nada */ } } } }),
  signInWithPassword: () => ok({ user: USER, session }),
  signOut: () => { resetDemo(); return ok(null); },
  updateUser: (u: { data?: { display_name?: string } }) => {
    if (u.data?.display_name) USER.user_metadata.display_name = u.data.display_name;
    return ok({ user: USER });
  },
  resetPasswordForEmail: () => ok({}),
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const sb: any = {
  from: (t: string) => new Query(t),
  rpc: (name: string, args: Row = {}) => ({
    then: (a: (v: Res) => unknown, b?: (e: unknown) => unknown) =>
      new Promise<Res>((res) => setTimeout(() => res(rpcRun(name, args)), 80)).then(a, b),
  }),
  auth,
};

/** Dirección base de la demo (…/demo/), para crear enlaces a factura, profesor y confirmar. */
export function appUrl(path = ""): string {
  const p = window.location.pathname;
  const i = p.indexOf("/demo/");
  const base = i >= 0 ? p.slice(0, i + "/demo/".length) : "/";
  return `${window.location.origin}${base}${path}`;
}

export function friendly(e: unknown): Error {
  const m = (e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : String(e ?? "")) || "";
  if (/duplicate key/i.test(m)) return new Error("Eso ya existe.");
  return new Error(m || "Algo ha fallado. Prueba otra vez.");
}

export async function q<T>(p: PromiseLike<{ data: T | null; error: PostgrestError | null }>): Promise<NonNullable<T>> {
  const r = await p;
  if (r.error) throw friendly(r.error);
  return r.data as NonNullable<T>;
}

// ---------- franja "Modo demo" ----------
function banner() {
  if (document.getElementById("demo-bar")) return;
  const prof = location.pathname.includes("/profesor/");
  const bar = document.createElement("div");
  bar.id = "demo-bar";
  bar.setAttribute("style", `position:fixed;left:50%;transform:translateX(-50%);bottom:${!prof && innerWidth < 900 ? 86 : 12}px;z-index:99999;background:#171433;color:#fff;font:600 13px/1.2 system-ui,sans-serif;padding:6px 6px 6px 14px;border-radius:999px;display:flex;gap:6px;align-items:center;box-shadow:0 10px 30px -10px rgba(0,0,0,.5);white-space:nowrap`);
  const sw = (label: string, href: string, on: boolean) =>
    `<a href="${href}" style="padding:6px 11px;border-radius:999px;text-decoration:none;color:${on ? "#171433" : "#fff"};background:${on ? "#fff" : "rgba(255,255,255,.12)"};font:700 12px system-ui,sans-serif">${label}</a>`;
  bar.innerHTML = `<span style="opacity:.85">🎼 Demo</span>` + sw("Web", appUrl("web/"), false) +
    sw("Dirección", appUrl(""), !prof) + sw("Profesor", appUrl("profesor/?c=DEMO2"), prof);
  const b = document.createElement("button");
  b.textContent = "Reiniciar";
  b.title = "Volver a los datos iniciales";
  b.setAttribute("style", "background:#FFB347;color:#171433;border:0;border-radius:999px;padding:6px 12px;font:700 12px system-ui,sans-serif;cursor:pointer");
  b.onclick = () => { if (confirm("¿Volver a los datos iniciales de la demo?")) resetDemo(); };
  bar.appendChild(b);
  document.body.appendChild(bar);
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", banner); else banner();
