import { sb, q } from "../../lib/supabase";
import { teacherMonth, type TeacherMonth, type PayRow, type LessonRow, type PayoutRow, type SingleRow } from "../../helpers/schoolMath";
import { todayISO } from "../../helpers/format";

export type OutputType = {
  name: string;
  months: TeacherMonth[];
  /** Alumnos agrupados por instrumento. */
  groups: { instrument: string; students: string[] }[];
  studentCount: number;
  lessons: { date: string; time: string; student: string; status: string }[];
  updatedAt: string;
};

type Raw = {
  error?: string;
  teacherId: number; name: string; percent: number;
  students: { id: number; name: string; instrument: string }[];
  studentNames: { id: number; name: string }[];
  payments: PayRow[]; lessons: (LessonRow & { lessonTime: string; status: string })[];
  singles: (SingleRow & { instrument: string; lessonTime: string })[]; payouts: PayoutRow[];
  updatedAt: string;
};

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : s);

export const postTeacherView = async ({ code }: { code: string }): Promise<OutputType> => {
  const r = await q(sb.rpc("teacher_view", { p_code: code })) as Raw | null;
  if (!r) throw new Error("Código no válido");
  if (r.error) throw new Error(r.error);
  const num = (v: unknown) => Number(v ?? 0);
  const payments = r.payments.map((p) => ({ ...p, amount: num(p.amount) }));
  const singles = r.singles.map((x) => ({ ...x, price: num(x.price) }));
  const payouts = r.payouts.map((o) => ({ ...o, amount: num(o.amount) }));
  const names = new Map([...r.studentNames, ...r.students].map((s) => [s.id, s.name]));
  const studentName = (id: number) => names.get(id) ?? "Alumno";

  const set = new Set<string>([todayISO().slice(0, 7)]);
  payments.forEach((p) => set.add(p.payDate.slice(0, 7)));
  r.lessons.forEach((l) => set.add(l.lessonDate.slice(0, 7)));
  singles.forEach((x) => set.add(x.lessonDate.slice(0, 7)));
  payouts.forEach((o) => set.add(o.month));
  const months = [...set].sort().reverse().map((month) =>
    teacherMonth({ teacherId: r.teacherId, month, percent: num(r.percent), payments, lessons: r.lessons, payouts, singles, studentName })
  );

  // "BATERIA", "batería" y "Batería" van al mismo grupo (se muestra la versión con tilde).
  const byInstrument = new Map<string, { label: string; students: string[] }>();
  r.students.forEach((s) => {
    const label = cap(s.instrument.trim()) || "Sin instrumento";
    const k = label.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const g = byInstrument.get(k) ?? { label, students: [] };
    if (/[^\x00-\x7f]/.test(label)) g.label = label;
    g.students.push(s.name);
    byInstrument.set(k, g);
  });
  const groups = [...byInstrument.values()]
    .sort((a, b) => a.label.localeCompare(b.label, "es"))
    .map((g) => ({ instrument: g.label, students: g.students }));

  const lessons = [
    ...r.lessons.map((l) => ({ date: l.lessonDate, time: l.lessonTime, student: studentName(l.studentId), status: l.status })),
    ...singles.map((x) => ({ date: x.lessonDate, time: x.lessonTime, student: `${x.name} (suelta)`, status: "" })),
  ].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

  return { name: r.name, months, groups, studentCount: new Set(r.students.map((s) => s.id)).size, lessons, updatedAt: r.updatedAt };
};
