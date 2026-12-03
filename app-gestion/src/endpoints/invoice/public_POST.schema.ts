import { sb, q } from "../../lib/supabase";

export type OutputType = {
  number: string; issueDate: string; period: string; concept: string;
  vatRate: number; base: number; vatAmount: number; total: number;
  paid: boolean; paidDate: string | null; dueDate: string; studentName: string;
  school: { name: string; nif: string; address: string; phone: string; paymentInfo: string };
};

export const postPublicInvoice = async ({ token }: { token: string }): Promise<OutputType> => {
  const r = await q(sb.rpc("public_invoice", { p_token: token })) as OutputType | null;
  if (!r) throw new Error("Factura no encontrada");
  return { ...r, vatRate: Number(r.vatRate), base: Number(r.base), vatAmount: Number(r.vatAmount), total: Number(r.total) };
};
