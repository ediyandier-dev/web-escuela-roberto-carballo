import type { AdminState } from "../endpoints/admin/state_GET.schema";

export type ClassRow = AdminState["classes"][number];

/** Clases (instrumentos) de cada alumno, en orden de alta. */
export function classesByStudent(classes: ClassRow[]): Map<number, ClassRow[]> {
  const m = new Map<number, ClassRow[]>();
  classes.forEach((c) => m.set(c.studentId, [...(m.get(c.studentId) ?? []), c]));
  return m;
}

/** Nombre corto de la clase para listas: "Piano · Laura". */
export function classLabel(c: ClassRow, teacherName: Map<number, string>): string {
  return [c.instrument.trim() || "Sin instrumento", c.teacherId ? teacherName.get(c.teacherId) ?? "" : "Sin profesor"]
    .filter(Boolean)
    .join(" · ");
}

/** Lista de instrumentos del alumno: "Piano y violín". */
export function instrumentsText(list: ClassRow[]): string {
  const names = list.map((c) => c.instrument.trim()).filter(Boolean);
  if (names.length <= 1) return names[0] ?? "";
  const rest = names.slice(1).map((n) => n.toLowerCase());
  return `${names[0]}${rest.length > 1 ? `, ${rest.slice(0, -1).join(", ")}` : ""} y ${rest[rest.length - 1]}`;
}
