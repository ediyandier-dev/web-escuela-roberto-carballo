export type PayRow = {
  studentId: number;
  teacherId: number | null;
  amount: number;
  paid: boolean;
  payDate: string;
};
export type LessonRow = {
  studentId: number;
  teacherId: number | null;
  lessonDate: string;
};
export type PayoutRow = { teacherId: number; month: string; amount: number };
/** Clase suelta: si está cobrada, el profesor se lleva su porcentaje igual que con los pagos. */
export type SingleRow = { id: number; name: string; teacherId: number | null; lessonDate: string; price: number; paid: boolean };

export const round2 = (n: number) => Math.round(n * 100) / 100;

export type TeacherMonth = {
  month: string;
  total: number; // lo que le corresponde cobrar al profesor
  paid: number; // ya pagado al profesor
  pending: number;
  lessonCount: number;
  rows: { studentId: number; name: string; lessons: number; share: number }[];
};

/** Cálculo mensual del profesor: porcentaje de los pagos cobrados de sus alumnos. */
export function teacherMonth(args: {
  teacherId: number;
  month: string;
  percent: number;
  payments: PayRow[];
  lessons: LessonRow[];
  payouts: PayoutRow[];
  singles?: SingleRow[];
  studentName: (id: number) => string;
}): TeacherMonth {
  const { teacherId, month, percent } = args;
  const byStudent = new Map<number, { lessons: number; share: number }>();
  const get = (id: number) => {
    let r = byStudent.get(id);
    if (!r) {
      r = { lessons: 0, share: 0 };
      byStudent.set(id, r);
    }
    return r;
  };
  for (const p of args.payments) {
    if (p.teacherId === teacherId && p.paid && p.payDate.slice(0, 7) === month) {
      get(p.studentId).share += (p.amount * percent) / 100;
    }
  }
  let lessonCount = 0;
  for (const l of args.lessons) {
    if (l.teacherId === teacherId && l.lessonDate.slice(0, 7) === month) {
      get(l.studentId).lessons += 1;
      lessonCount += 1;
    }
  }
  const singleRows: TeacherMonth["rows"] = [];
  for (const x of args.singles ?? []) {
    if (x.teacherId === teacherId && x.paid && x.lessonDate.slice(0, 7) === month) {
      singleRows.push({ studentId: -x.id, name: `${x.name} (clase suelta)`, lessons: 1, share: round2((x.price * percent) / 100) });
      lessonCount += 1;
    }
  }
  const rows = [...byStudent.entries()]
    .map(([studentId, r]) => ({
      studentId,
      name: args.studentName(studentId),
      lessons: r.lessons,
      share: round2(r.share),
    }))
    .concat(singleRows)
    .sort((a, b) => a.name.localeCompare(b.name));
  const total = round2(rows.reduce((s, r) => s + r.share, 0));
  const paid = round2(
    args.payouts
      .filter((o) => o.teacherId === teacherId && o.month === month)
      .reduce((s, o) => s + o.amount, 0)
  );
  return {
    month,
    total,
    paid,
    pending: Math.max(0, round2(total - paid)),
    lessonCount,
    rows,
  };
}
