import { z } from "zod";
import type { PayMethod } from "../../helpers/schema";
import { sb, q } from "../../lib/supabase";

export const schema = z.object({});

export type AdminState = {
  settings: { schoolName: string; teacherPercent: number };
  teachers: { id: number; name: string; phone: string; accessCode: string; /** Dueño: cobra el 100 % de sus alumnos y la parte de la escuela. */ isOwner: boolean }[];
  students: {
    id: number;
    name: string;
    phone: string;
    instrument: string;
    notes: string;
    teacherId: number | null;
    birthDate: string;
    classKind: "individual" | "grupal";
    /** Padre, madre o tutor: si está, los WhatsApp van dirigidos a él. */
    guardianName: string;
    /** Fecha (AAAA-MM-DD) en que se marcó el consentimiento de datos; vacío si no. */
    consentDate: string;
  }[];
  /** Clases del alumno: un alumno puede tener varios instrumentos, cada uno con su profesor, tipo y cuota. */
  classes: {
    id: number;
    studentId: number;
    instrument: string;
    teacherId: number | null;
    classKind: "individual" | "grupal";
    monthlyFee: number | null;
  }[];
  payments: {
    id: number;
    studentId: number;
    teacherId: number | null;
    classId: number | null;
    concept: string;
    amount: number;
    method: PayMethod;
    payDate: string;
    paid: boolean;
    paidDate: string | null;
  }[];
  lessons: {
    id: number;
    studentId: number;
    teacherId: number | null;
    classId: number | null;
    lessonDate: string;
    lessonTime: string;
    status: "pendiente" | "dada" | "falta";
    kind: "individual" | "grupal";
    recoveredLessonId: number | null;
    reminded: boolean;
    /** Respuesta del alumno desde el enlace de WhatsApp: "si", "no" o null. */
    rsvp: "si" | "no" | null;
    rsvpToken: string;
  }[];
  singleLessons: {
    id: number;
    name: string;
    phone: string;
    instrument: string;
    teacherId: number | null;
    lessonDate: string;
    lessonTime: string;
    price: number;
    paid: boolean;
    status: "pendiente" | "dada" | "falta";
    notes: string;
    reminded: boolean;
    rsvp: "si" | "no" | null;
    rsvpToken: string;
  }[];
  payouts: {
    id: number;
    teacherId: number;
    month: string;
    amount: number;
    payoutDate: string;
  }[];
};

export type OutputType = AdminState;

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const num = (v: unknown) => Number(v ?? 0);
const st = (v: unknown) => (v === "dada" || v === "falta" ? v : "pendiente") as "pendiente" | "dada" | "falta";
const rs = (v: unknown) => (v === "si" || v === "no" ? v : null);

export const getAdminState = async (): Promise<OutputType> => {
  const { data: u } = await sb.auth.getUser();
  if (!u.user) throw new Error("Tu sesión ha caducado. Vuelve a entrar.");
  const adm = await q(sb.from("admins").select("user_id").eq("user_id", u.user.id));
  if (!adm || adm.length === 0) throw new Error("Esta cuenta no tiene permiso de administrador.");
  const [settings, teachers, students, payments, lessons, payouts, singles, classes] = await Promise.all([
    q(sb.from("settings").select("*").eq("id", 1).single()),
    q(sb.from("teachers").select("*").order("name")),
    q(sb.from("students").select("*").order("name")),
    q(sb.from("payments").select("*").order("pay_date", { ascending: false }).order("id", { ascending: false })),
    q(sb.from("lessons").select("*").order("lesson_date").order("lesson_time")),
    q(sb.from("payouts").select("*").order("id", { ascending: false })),
    q(sb.from("single_lessons").select("*").order("lesson_date", { ascending: false }).order("lesson_time", { ascending: false })),
    q(sb.from("student_classes").select("*").order("id")),
  ]) as [Row, Row[], Row[], Row[], Row[], Row[], Row[], Row[]];
  // El tipo de clase (individual/grupal) lo manda la clase del alumno (o su ficha si la clase no consta).
  const kindOfStudent = new Map(students.map((s) => [s.id, s.class_kind === "grupal" ? "grupal" : "individual"] as const));
  const kindOfClass = new Map(classes.map((c) => [c.id, c.class_kind === "grupal" ? "grupal" : "individual"] as const));
  return {
    settings: { schoolName: settings.school_name, teacherPercent: num(settings.teacher_percent) },
    teachers: teachers.map((t) => ({ id: t.id, name: t.name, phone: t.phone ?? "", accessCode: t.access_code, isOwner: !!t.is_owner })),
    students: students.map((s) => ({
      id: s.id, name: s.name, phone: s.phone ?? "", instrument: s.instrument ?? "", notes: s.notes ?? "",
      teacherId: s.teacher_id, birthDate: s.birth_date ?? "",
      classKind: s.class_kind === "grupal" ? "grupal" : "individual",
      guardianName: s.guardian_name ?? "", consentDate: s.consent_date ?? "",
    })),
    classes: classes.map((c) => ({
      id: c.id, studentId: c.student_id, instrument: c.instrument ?? "", teacherId: c.teacher_id,
      classKind: c.class_kind === "grupal" ? "grupal" : "individual",
      monthlyFee: c.monthly_fee === null ? null : num(c.monthly_fee),
    })),
    payments: payments.map((p) => ({
      id: p.id, studentId: p.student_id, teacherId: p.teacher_id, classId: p.class_id ?? null, concept: p.concept ?? "", amount: num(p.amount),
      method: p.method, payDate: p.pay_date, paid: !!p.paid, paidDate: p.paid_date,
    })),
    lessons: lessons.map((l) => ({
      id: l.id, studentId: l.student_id, teacherId: l.teacher_id, classId: l.class_id ?? null, lessonDate: l.lesson_date, lessonTime: l.lesson_time ?? "",
      status: st(l.status),
      kind: (l.class_id ? kindOfClass.get(l.class_id) : undefined) ?? kindOfStudent.get(l.student_id) ?? (l.kind === "grupal" ? "grupal" : "individual"),
      recoveredLessonId: l.recovered_lesson_id, reminded: l.reminded_at !== null,
      rsvp: rs(l.rsvp), rsvpToken: l.rsvp_token,
    })),
    singleLessons: singles.map((x) => ({
      id: x.id, name: x.name, phone: x.phone ?? "", instrument: x.instrument ?? "", teacherId: x.teacher_id,
      lessonDate: x.lesson_date, lessonTime: x.lesson_time ?? "", price: num(x.price), paid: !!x.paid,
      status: st(x.status), notes: x.notes ?? "", reminded: x.reminded_at !== null, rsvp: rs(x.rsvp), rsvpToken: x.rsvp_token,
    })),
    payouts: payouts.map((o) => ({ id: o.id, teacherId: o.teacher_id, month: o.month, amount: num(o.amount), payoutDate: o.payout_date })),
  };
};
