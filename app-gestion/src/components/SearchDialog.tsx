import { useEffect, useMemo, useState } from "react";
import { GraduationCap, Search, User } from "lucide-react";
import type { AdminState } from "../endpoints/admin/state_GET.schema";
import { norm } from "../helpers/format";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./Dialog";
import { Input } from "./Input";
import { classesByStudent, classLabel } from "../helpers/classes";
import ui from "./AdminShell.module.css";

type Props = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  data: AdminState | undefined;
  onPickStudent: (name: string) => void;
  onPickTeacher: () => void;
};

export function SearchDialog({ open, onOpenChange, data, onPickStudent, onPickTeacher }: Props) {
  const [q, setQ] = useState("");
  useEffect(() => { if (!open) setQ(""); }, [open]);

  const teacherName = useMemo(() => new Map((data?.teachers ?? []).map((t) => [t.id, t.name])), [data]);
  const query = norm(q);
  const classesOf = useMemo(() => classesByStudent(data?.classes ?? []), [data]);
  const describe = (id: number) =>
    (classesOf.get(id) ?? []).map((c) => classLabel(c, teacherName)).join(" · ") || "Sin instrumentos";
  const students = (data?.students ?? [])
    .filter((s) => query === "" || norm(`${s.name} ${describe(s.id)} ${s.phone}`).includes(query))
    .slice(0, 8);
  const teachers = (data?.teachers ?? [])
    .filter((t) => query === "" || norm(t.name).includes(query))
    .slice(0, 5);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle><Search size={16} style={{ verticalAlign: "-2px" }} /> Buscar</DialogTitle></DialogHeader>
        <Input autoFocus placeholder="Alumno, profesor o instrumento" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className={ui.searchList}>
          {students.length > 0 && <p className={ui.searchGroup}>Alumnos</p>}
          {students.map((s) => (
            <button key={`s${s.id}`} className={ui.searchRow} onClick={() => { onPickStudent(s.name); onOpenChange(false); }}>
              <span><User size={14} style={{ verticalAlign: "-2px", marginRight: 6 }} />{s.name}</span>
              <span className={ui.itemMeta}>{describe(s.id)}</span>
            </button>
          ))}
          {teachers.length > 0 && <p className={ui.searchGroup}>Profesores</p>}
          {teachers.map((t) => (
            <button key={`t${t.id}`} className={ui.searchRow} onClick={() => { onPickTeacher(); onOpenChange(false); }}>
              <span><GraduationCap size={14} style={{ verticalAlign: "-2px", marginRight: 6 }} />{t.name}</span>
            </button>
          ))}
          {students.length === 0 && teachers.length === 0 && <p className={ui.empty}>No hay resultados.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

