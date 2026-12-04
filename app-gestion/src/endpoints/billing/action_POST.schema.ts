// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;
import { sb, q } from "../../lib/supabase";

export type InputType =
  | { action: "saveSchool"; name: string; nif: string; address: string; phone: string; paymentInfo: string; reminderDaysBefore: number; invoiceSeries: string }
  | { action: "saveStudentBilling"; id: number; email: string }
  | { action: "saveClassBilling"; id: number; monthlyFee: number | null; dueDay: number }
  | { action: "generateMonth"; month: string }
  | { action: "makeInvoice"; paymentId: number }
  | { action: "markReminded"; invoiceId: number }
  | { action: "setInvoicePaid"; paymentId: number; paid: boolean };

export type OutputType = { ok: true; created?: number; invoice?: { number: string; total: number; token: string } };

export const postBillingAction = async (input: InputType): Promise<OutputType> => {
  switch (input.action) {
    case "saveSchool":
      if (!input.name.trim()) throw new Error("Pon el nombre de la escuela");
      await q(sb.from("settings").update({
        school_name: input.name.trim(), school_nif: input.nif.trim(), school_address: input.address.trim(), school_phone: input.phone.trim(),
        payment_info: input.paymentInfo.trim(), reminder_days_before: input.reminderDaysBefore, invoice_series: input.invoiceSeries.trim(),
      }).eq("id", 1));
      return { ok: true };
    case "saveStudentBilling":
      await q(sb.from("students").update({ email: input.email.trim() }).eq("id", input.id));
      return { ok: true };
    case "saveClassBilling":
      if (!(input.dueDay >= 1 && input.dueDay <= 31)) throw new Error("El día de cobro va del 1 al 31");
      if (input.monthlyFee !== null && !(input.monthlyFee > 0)) throw new Error("La cuota tiene que ser mayor que 0");
      await q(sb.from("student_classes").update({ monthly_fee: input.monthlyFee, due_day: input.dueDay }).eq("id", input.id));
      return { ok: true };
    case "generateMonth": {
      const r = await q(sb.rpc("generate_month", { p_month: input.month })) as { created: number };
      return { ok: true, created: r?.created ?? 0 };
    }
    case "makeInvoice": {
      const i = await q(sb.rpc("ensure_invoice", { p_payment: input.paymentId })) as { number: string; total: number; public_token: string };
      return { ok: true, invoice: { number: i.number, total: Number(i.total), token: i.public_token } };
    }
    case "markReminded":
      await q(sb.from("invoices").update({ reminded_at: new Date().toISOString() }).eq("id", input.invoiceId));
      return { ok: true };
    case "setInvoicePaid": {
      const p = (await q(sb.from("payments").select("pay_date").eq("id", input.paymentId).single())) as Row;
      await q(sb.from("payments").update({ paid: input.paid, paid_date: input.paid ? p.pay_date : null }).eq("id", input.paymentId));
      return { ok: true };
    }
  }
};
