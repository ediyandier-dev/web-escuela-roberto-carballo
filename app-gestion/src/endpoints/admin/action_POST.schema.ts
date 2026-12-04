import { z } from "zod";
import { PayMethodArrayValues } from "../../helpers/schema";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;
import { sb, q } from "../../lib/supabase";
import { todayISO } from "../../helpers/format";

const id = z.number().int().positive();
const iso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const month = z.string().regex(/^\d{4}-\d{2}$/);
const birth = z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/);
const text = (max: number) => z.string().trim().max(max);
/** Una clase del alumno (un instrumento). Sin id = clase nueva. */
const classInput = z.object({
  id: id.optional(),
  instrument: text(80),
  teacherId: id.nullable(),
  classKind: z.enum(["individual", "grupal"]),
  monthlyFee: z.number().positive().max(100000).nullable().optional(),
});
type ClassInput = z.infer<typeof classInput>;

export const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("addStudent"),
    name: text(120).min(1),
    phone: text(40),
    /** Forma corta (una sola clase): instrumento, profesor y tipo. */
    instrument: text(80).optional(),
    teacherId: id.nullable().optional(),
    birthDate: birth.optional(),
    classKind: z.enum(["individual", "grupal"]).optional(),
    /** Forma completa: todas sus clases (una por instrumento). */
    classes: z.array(classInput).max(12).optional(),
    guardianName: z.string().trim().max(120).optional(),
    consent: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("updateStudent"),
    id,
    name: text(120).min(1).optional(),
    phone: text(40).optional(),
    instrument: text(80).optional(),
    notes: text(500).optional(),
    teacherId: id.nullable().optional(),
    birthDate: birth.optional(),
    classKind: z.enum(["individual", "grupal"]).optional(),
    guardianName: z.string().trim().max(120).optional(),
    consent: z.boolean().optional(),
    /** Si viene, es la lista completa de clases: se crean las nuevas, se guardan los cambios y se quitan las que falten. */
    classes: z.array(classInput).max(12).optional(),
  }),
  z.object({ action: z.literal("deleteStudent"), id }),
  z.object({
    action: z.literal("addPayment"),
    studentId: id,
    classId: id.nullable().optional(),
    concept: text(200),
    amount: z.number().positive().max(100000),
    method: z.enum(PayMethodArrayValues),
    payDate: iso,
    paid: z.boolean(),
  }),
  z.object({ action: z.literal("setPaid"), id, paid: z.boolean() }),
  z.object({ action: z.literal("deletePayment"), id }),
  z.object({
    action: z.literal("addLesson"),
    studentId: id,
    classId: id.nullable().optional(),
    teacherId: id.nullable(),
    lessonDate: iso,
    lessonTime: z.string().regex(/^(\d{2}:\d{2})?$/),
    kind: z.enum(["individual", "grupal"]).optional(),
  }),
  z.object({
    action: z.literal("addLessons"),
    studentId: id,
    classId: id.nullable().optional(),
    teacherId: id.nullable(),
    lessonTime: z.string().regex(/^(\d{2}:\d{2})?$/),
    dates: z.array(iso).min(1).max(60),
    kind: z.enum(["individual", "grupal"]).optional(),
  }),
  z.object({ action: z.literal("deleteLesson"), id }),
  z.object({ action: z.literal("setLessonStatus"), id, status: z.enum(["pendiente", "dada", "falta"]) }),
  z.object({ action: z.literal("setLessonKind"), id, kind: z.enum(["individual", "grupal"]) }),
  z.object({ action: z.literal("setLessonsStatus"), ids: z.array(z.number().int()).min(1), status: z.enum(["pendiente", "dada", "falta"]) }),
  z.object({
    action: z.literal("rescheduleLesson"),
    id,
    lessonDate: iso,
    lessonTime: z.string().regex(/^(\d{2}:\d{2})?$/),
  }),
  z.object({ action: z.literal("clearReschedule"), id }),
  z.object({ action: z.literal("markLessonReminded"), id }),
  z.object({ action: z.literal("markSingleReminded"), id }),
  z.object({
    action: z.literal("addSingleLesson"),
    name: text(120).min(1),
    phone: text(40),
    instrument: text(80),
    teacherId: id.nullable(),
    lessonDate: iso,
    lessonTime: z.string().regex(/^(\d{2}:\d{2})?$/),
    price: z.number().min(0).max(100000),
    paid: z.boolean(),
    notes: text(300).optional(),
  }),
  z.object({
    action: z.literal("updateSingleLesson"),
    id,
    status: z.enum(["pendiente", "dada", "falta"]).optional(),
    paid: z.boolean().optional(),
    price: z.number().min(0).max(100000).optional(),
    lessonDate: iso.optional(),
    lessonTime: z.string().regex(/^(\d{2}:\d{2})?$/).optional(),
  }),
  z.object({ action: z.literal("deleteSingleLesson"), id }),
  z.object({ action: z.literal("addTeacher"), name: text(120).min(1), phone: text(40) }),
  z.object({
    action: z.literal("updateTeacher"),
    id,
    name: text(120).min(1).optional(),
    phone: text(40).optional(),
  }),
  z.object({ action: z.literal("regenCode"), id }),
  z.object({ action: z.literal("setOwner"), id, owner: z.boolean() }),
  z.object({ action: z.literal("deleteTeacher"), id }),
  z.object({
    action: z.literal("addPayout"),
    teacherId: id,
    month,
    amount: z.number().positive().max(100000),
    payoutDate: iso,
  }),
  z.object({ action: z.literal("deletePayout"), id }),
  z.object({ action: z.literal("setPercent"), percent: z.number().min(0).max(100) }),
]);

export type InputType = z.input<typeof schema>;
export type OutputType = { ok: true };

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function generateAccessCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  const c = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
  return `${c.slice(0, 5)}-${c.slice(5)}`;
}
async function uniqueCode(): Promise<string> {
  for (let i = 0; i < 8; i++) {
    const code = generateAccessCode();
    const clash = await q(sb.from("teachers").select("id").eq("access_code", code));
    if (!clash || clash.length === 0) return code;
  }
  throw new Error("No se pudo generar un código único");
}

/** Quita los campos sin valor y pasa los nombres a la base de datos (snake_case). */
function patchOf(o: Record<string, unknown>, map: Record<string, string>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined && map[k]) out[map[k]] = v;
  return out;
}

/** Tipo de clase: el de la clase (instrumento) si consta; si no, el de la ficha del alumno. */
async function lessonKind(studentId: number, classId?: number | null): Promise<"individual" | "grupal"> {
  if (classId) {
    const c = (await q(sb.from("student_classes").select("class_kind").eq("id", classId).single())) as Row;
    return c.class_kind === "grupal" ? "grupal" : "individual";
  }
  const s = (await q(sb.from("students").select("class_kind").eq("id", studentId).single())) as Row;
  return s.class_kind === "grupal" ? "grupal" : "individual";
}

/** Comprueba que la clase es de ese alumno. */
async function checkClass(studentId: number, classId?: number | null): Promise<Row | null> {
  if (!classId) return null;
  const c = (await q(sb.from("student_classes").select("*").eq("id", classId).single())) as Row;
  if (c.student_id !== studentId) throw new Error("Esa clase no es de este alumno");
  return c;
}

const classRow = (c: ClassInput) => ({
  instrument: c.instrument, teacher_id: c.teacherId, class_kind: c.classKind,
  ...(c.monthlyFee !== undefined ? { monthly_fee: c.monthlyFee } : {}),
});

/** La ficha del alumno guarda también los datos de su primera clase (por compatibilidad). */
async function syncStudentFromClasses(studentId: number) {
  const list = (await q(sb.from("student_classes").select("*").eq("student_id", studentId).order("id").limit(1))) as Row[];
  const c = list[0];
  if (c) await q(sb.from("students").update({ instrument: c.instrument, teacher_id: c.teacher_id, class_kind: c.class_kind }).eq("id", studentId));
}

/** Guarda la lista completa de clases de un alumno. */
async function saveClasses(studentId: number, classes: ClassInput[]) {
  const current = (await q(sb.from("student_classes").select("*").eq("student_id", studentId))) as Row[];
  const keep = new Set(classes.filter((c) => c.id).map((c) => c.id));
  for (const c of current) {
    // Al quitar una clase, sus pagos y clases del calendario se conservan (quedan sin instrumento asociado).
    if (!keep.has(c.id)) await q(sb.from("student_classes").delete().eq("id", c.id));
  }
  for (const c of classes) {
    if (c.id) {
      const before = current.find((x) => x.id === c.id);
      if (!before) throw new Error("Esa clase no es de este alumno");
      await q(sb.from("student_classes").update(classRow(c)).eq("id", c.id));
      // Las clases del calendario siguen el tipo (individual/grupal) de su instrumento.
      if (before.class_kind !== c.classKind) await q(sb.from("lessons").update({ kind: c.classKind }).eq("class_id", c.id));
    } else {
      await q(sb.from("student_classes").insert({ student_id: studentId, ...classRow(c) }));
    }
  }
  await syncStudentFromClasses(studentId);
}

export const postAdminAction = async (body: InputType): Promise<OutputType> => {
  const input = schema.parse(body);
  switch (input.action) {
    case "addStudent": {
      const classes: ClassInput[] = input.classes ?? [{
        instrument: input.instrument ?? "", teacherId: input.teacherId ?? null, classKind: input.classKind ?? "individual",
      }];
      const first = classes[0];
      const created = (await q(sb.from("students").insert({
        name: input.name, phone: input.phone, instrument: first?.instrument ?? "", teacher_id: first?.teacherId ?? null,
        birth_date: input.birthDate ?? "", class_kind: first?.classKind ?? "individual",
        guardian_name: input.guardianName ?? "", consent_date: input.consent ? todayISO() : "",
      }).select("id").single())) as Row;
      if (classes.length > 0) {
        await q(sb.from("student_classes").insert(classes.map((c) => ({ student_id: created.id, ...classRow({ ...c, id: undefined }) }))));
      }
      break;
    }
    case "updateStudent": {
      const { action: _a, id, consent, classes, ...rest } = input;
      const patch = patchOf(rest, { name: "name", phone: "phone", instrument: "instrument", notes: "notes", teacherId: "teacher_id", birthDate: "birth_date", classKind: "class_kind", guardianName: "guardian_name" });
      if (consent === true) patch.consent_date = todayISO();
      if (Object.keys(patch).length > 0) await q(sb.from("students").update(patch).eq("id", id));
      if (classes) await saveClasses(id, classes);
      break;
    }
    case "deleteStudent": {
      const p = await q(sb.from("payments").select("id").eq("student_id", input.id).limit(1));
      const l = await q(sb.from("lessons").select("id").eq("student_id", input.id).limit(1));
      if (p.length || l.length) throw new Error("Este alumno tiene pagos o clases y no se puede quitar");
      await q(sb.from("students").delete().eq("id", input.id));
      break;
    }
    case "addPayment": {
      // El pago es de una clase concreta: el profesor que cobra su parte es el de esa clase.
      const c = await checkClass(input.studentId, input.classId);
      const s = c ? null : ((await q(sb.from("students").select("teacher_id").eq("id", input.studentId).single())) as Row);
      await q(sb.from("payments").insert({
        student_id: input.studentId, teacher_id: c ? c.teacher_id : s?.teacher_id ?? null, class_id: c ? c.id : null, concept: input.concept, amount: input.amount,
        method: input.method, pay_date: input.payDate, paid: input.paid, paid_date: input.paid ? input.payDate : null,
      }));
      break;
    }
    case "setPaid": {
      const p = (await q(sb.from("payments").select("pay_date").eq("id", input.id).single())) as Row;
      await q(sb.from("payments").update({ paid: input.paid, paid_date: input.paid ? p.pay_date : null }).eq("id", input.id));
      break;
    }
    case "deletePayment":
      await q(sb.from("payments").delete().eq("id", input.id));
      break;
    case "addLesson": {
      await checkClass(input.studentId, input.classId);
      const kind = await lessonKind(input.studentId, input.classId);
      await q(sb.from("lessons").insert({
        student_id: input.studentId, class_id: input.classId ?? null, teacher_id: input.teacherId, lesson_date: input.lessonDate, lesson_time: input.lessonTime, kind,
      }));
      break;
    }
    case "addLessons": {
      await checkClass(input.studentId, input.classId);
      const kind = await lessonKind(input.studentId, input.classId);
      await q(sb.from("lessons").insert(input.dates.map((d) => ({
        student_id: input.studentId, class_id: input.classId ?? null, teacher_id: input.teacherId, lesson_date: d, lesson_time: input.lessonTime, kind,
      }))));
      break;
    }
    case "setLessonStatus":
      await q(sb.from("lessons").update({ status: input.status }).eq("id", input.id));
      break;
    case "setLessonsStatus":
      await q(sb.from("lessons").update({ status: input.status }).in("id", input.ids));
      break;
    case "rescheduleLesson": {
      const l = (await q(sb.from("lessons").select("*").eq("id", input.id).single())) as Row;
      if ((await lessonKind(l.student_id, l.class_id)) !== "individual") throw new Error("Solo las clases individuales se recuperan");
      if (l.status !== "falta") throw new Error("Primero marca la clase como «No asistió»");
      if (l.recovered_lesson_id) throw new Error("Esta clase ya está reprogramada");
      const created = (await q(sb.from("lessons").insert({
        student_id: l.student_id, class_id: l.class_id ?? null, teacher_id: l.teacher_id, lesson_date: input.lessonDate, lesson_time: input.lessonTime, kind: "individual",
      }).select("id").single())) as Row;
      await q(sb.from("lessons").update({ recovered_lesson_id: created.id }).eq("id", l.id));
      break;
    }
    case "clearReschedule":
      await q(sb.from("lessons").update({ recovered_lesson_id: null }).eq("id", input.id));
      break;
    case "markLessonReminded":
      await q(sb.from("lessons").update({ reminded_at: new Date().toISOString() }).eq("id", input.id));
      break;
    case "markSingleReminded":
      await q(sb.from("single_lessons").update({ reminded_at: new Date().toISOString() }).eq("id", input.id));
      break;
    case "addSingleLesson":
      await q(sb.from("single_lessons").insert({
        name: input.name, phone: input.phone, instrument: input.instrument, teacher_id: input.teacherId,
        lesson_date: input.lessonDate, lesson_time: input.lessonTime, price: input.price, paid: input.paid, notes: input.notes ?? "",
      }));
      break;
    case "updateSingleLesson": {
      const { action: _a, id, ...rest } = input;
      const patch = patchOf(rest, { status: "status", paid: "paid", price: "price", lessonDate: "lesson_date", lessonTime: "lesson_time" });
      if (Object.keys(patch).length > 0) await q(sb.from("single_lessons").update(patch).eq("id", id));
      break;
    }
    case "deleteSingleLesson":
      await q(sb.from("single_lessons").delete().eq("id", input.id));
      break;
    case "setLessonKind":
      await q(sb.from("lessons").update({ kind: input.kind }).eq("id", input.id));
      break;
    case "deleteLesson":
      await q(sb.from("lessons").delete().eq("id", input.id));
      break;
    case "addTeacher":
      await q(sb.from("teachers").insert({ name: input.name, phone: input.phone, access_code: await uniqueCode() }));
      break;
    case "updateTeacher": {
      const { action: _a, id, ...rest } = input;
      const patch = patchOf(rest, { name: "name", phone: "phone" });
      if (Object.keys(patch).length > 0) await q(sb.from("teachers").update(patch).eq("id", id));
      break;
    }
    case "setOwner":
      // Solo puede haber un dueño.
      if (input.owner) await q(sb.from("teachers").update({ is_owner: false }).neq("id", input.id));
      await q(sb.from("teachers").update({ is_owner: input.owner }).eq("id", input.id));
      break;
    case "regenCode":
      await q(sb.from("teachers").update({ access_code: await uniqueCode() }).eq("id", input.id));
      break;
    case "deleteTeacher":
      await q(sb.from("teachers").delete().eq("id", input.id));
      break;
    case "addPayout":
      await q(sb.from("payouts").insert({ teacher_id: input.teacherId, month: input.month, amount: input.amount, payout_date: input.payoutDate }));
      break;
    case "deletePayout":
      await q(sb.from("payouts").delete().eq("id", input.id));
      break;
    case "setPercent":
      await q(sb.from("settings").update({ teacher_percent: input.percent }).eq("id", 1));
      break;
  }
  return { ok: true };
};
