import { sb, q } from "../../lib/supabase";

export type BillingState = {
  school: {
    name: string; nif: string; address: string; phone: string; paymentInfo: string;
    reminderDaysBefore: number; invoiceSeries: string;
  };
  students: {
    id: number; name: string; phone: string; guardianName: string;
    monthlyFee: number | null; dueDay: number; email: string;
  }[];
  invoices: {
    id: number; paymentId: number; studentId: number; number: string; token: string; period: string;
    issueDate: string; dueDate: string; paid: boolean; remindedAt: string | null;
    base: number; vatAmount: number; vatRate: number; total: number;
  }[];
};

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export const getBillingState = async (): Promise<BillingState> => {
  const [s, students, invoices, payments] = await Promise.all([
    q(sb.from("settings").select("*").eq("id", 1).single()),
    q(sb.from("students").select("id,name,phone,guardian_name,monthly_fee,due_day,email").order("name")),
    q(sb.from("invoices").select("*").order("id", { ascending: false })),
    q(sb.from("payments").select("id,pay_date,paid")),
  ]) as [Row, Row[], Row[], Row[]];
  const pay = new Map(payments.map((p) => [p.id, p]));
  return {
    school: {
      name: s.school_name, nif: s.school_nif, address: s.school_address, phone: s.school_phone,
      paymentInfo: s.payment_info, reminderDaysBefore: Number(s.reminder_days_before), invoiceSeries: s.invoice_series,
    },
    students: students.map((x) => ({
      id: x.id, name: x.name, phone: x.phone ?? "", guardianName: x.guardian_name ?? "",
      monthlyFee: x.monthly_fee === null ? null : Number(x.monthly_fee), dueDay: Number(x.due_day ?? 1), email: x.email ?? "",
    })),
    invoices: invoices.map((i) => ({
      id: i.id, paymentId: i.payment_id, studentId: i.student_id, number: i.number, token: i.public_token, period: i.period,
      issueDate: i.issue_date, dueDate: pay.get(i.payment_id)?.pay_date ?? i.issue_date, paid: !!pay.get(i.payment_id)?.paid,
      remindedAt: i.reminded_at, base: Number(i.base), vatAmount: Number(i.vat_amount), vatRate: Number(i.vat_rate), total: Number(i.total),
    })),
  };
};
