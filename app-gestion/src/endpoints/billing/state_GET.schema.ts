import { sb, q } from "../../lib/supabase";

export type BillingState = {
  school: {
    name: string; nif: string; address: string; phone: string; paymentInfo: string;
    reminderDaysBefore: number; invoiceSeries: string;
  };
  students: {
    id: number; name: string; phone: string; guardianName: string;
    email: string;
  }[];
  /** Cuota de cada clase (instrumento) del alumno: se cobra y factura por separado. */
  classes: {
    id: number; studentId: number; instrument: string; classKind: "individual" | "grupal";
    monthlyFee: number | null; dueDay: number;
  }[];
  invoices: {
    id: number; paymentId: number; studentId: number; classId: number | null; number: string; token: string; period: string;
    concept: string; issueDate: string; dueDate: string; paid: boolean; remindedAt: string | null;
    base: number; vatAmount: number; vatRate: number; total: number;
  }[];
};

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export const getBillingState = async (): Promise<BillingState> => {
  const [s, students, invoices, payments, classes] = await Promise.all([
    q(sb.from("settings").select("*").eq("id", 1).single()),
    q(sb.from("students").select("id,name,phone,guardian_name,email").order("name")),
    q(sb.from("invoices").select("*").order("id", { ascending: false })),
    q(sb.from("payments").select("id,pay_date,paid,class_id")),
    q(sb.from("student_classes").select("id,student_id,instrument,class_kind,monthly_fee,due_day").order("id")),
  ]) as [Row, Row[], Row[], Row[], Row[]];
  const pay = new Map(payments.map((p) => [p.id, p]));
  return {
    school: {
      name: s.school_name, nif: s.school_nif, address: s.school_address, phone: s.school_phone,
      paymentInfo: s.payment_info, reminderDaysBefore: Number(s.reminder_days_before), invoiceSeries: s.invoice_series,
    },
    students: students.map((x) => ({
      id: x.id, name: x.name, phone: x.phone ?? "", guardianName: x.guardian_name ?? "", email: x.email ?? "",
    })),
    classes: classes.map((c) => ({
      id: c.id, studentId: c.student_id, instrument: c.instrument ?? "", classKind: c.class_kind === "grupal" ? "grupal" : "individual",
      monthlyFee: c.monthly_fee === null ? null : Number(c.monthly_fee), dueDay: Number(c.due_day ?? 1),
    })),
    invoices: invoices.map((i) => ({
      id: i.id, paymentId: i.payment_id, studentId: i.student_id, classId: pay.get(i.payment_id)?.class_id ?? null, number: i.number, token: i.public_token, period: i.period,
      concept: i.concept ?? "", issueDate: i.issue_date, dueDate: pay.get(i.payment_id)?.pay_date ?? i.issue_date, paid: !!pay.get(i.payment_id)?.paid,
      remindedAt: i.reminded_at, base: Number(i.base), vatAmount: Number(i.vat_amount), vatRate: Number(i.vat_rate), total: Number(i.total),
    })),
  };
};
