import { useEffect, useState } from "react";
import { LogOut, Download } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { AdminState } from "../endpoints/admin/state_GET.schema";
import { postUpdateAccount } from "../endpoints/auth/update_account_POST.schema";
import { useRun } from "../helpers/useAdminData";
import { useAuth, AUTH_QUERY_KEY } from "../helpers/useAuth";
import { toast } from "../helpers/toast";
import { Button } from "./Button";
import { Input } from "./Input";
import ui from "./AdminShell.module.css";

type InstallEvent = Event & { prompt: () => Promise<void> };

function AccountSection() {
  const { authState } = useAuth();
  const qc = useQueryClient();
  const user = authState.type === "authenticated" ? authState.user : null;

  const [name, setName] = useState(user?.displayName ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");

  useEffect(() => {
    if (user) {
      setName(user.displayName);
      setEmail(user.email);
    }
  }, [user?.id]);

  const { mutate, isPending } = useMutation({
    mutationFn: postUpdateAccount,
    onSuccess: ({ user: u, emailPending }) => {
      qc.setQueryData(AUTH_QUERY_KEY, u);
      if (emailPending) toast.info("Te he enviado un correo a la dirección nueva. Ábrelo para confirmar el cambio.", { duration: 10000 });
      setCurrent("");
      setNext("");
      setRepeat("");
      toast.success("Datos guardados");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const mismatch = next !== "" && next !== repeat;
  const tooShort = next !== "" && next.length < 8;
  const canSave = !isPending && name.trim() !== "" && email.trim() !== "" && current !== "" && !mismatch && !tooShort;

  return (
    <>
      <h2 className={ui.sub}>Tu cuenta</h2>
      <label className={ui.field}>Nombre
        <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
      </label>
      <label className={ui.field}>Email (para entrar)
        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      </label>
      <div className={ui.grid2}>
        <label className={ui.field}>Nueva contraseña (opcional)
          <Input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
        </label>
        <label className={ui.field}>Repite la nueva
          <Input type="password" value={repeat} onChange={(e) => setRepeat(e.target.value)} autoComplete="new-password" />
        </label>
      </div>
      {tooShort && <p className={ui.note}>Mínimo 8 caracteres.</p>}
      {mismatch && !tooShort && <p className={ui.note}>Las contraseñas no coinciden.</p>}
      <label className={ui.field}>Contraseña actual (para confirmar)
        <Input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
      </label>
      <Button shape="pill" disabled={!canSave}
        onClick={() => mutate({
          displayName: name,
          email,
          currentPassword: current,
          newPassword: next ? next : undefined,
        })}>
        Guardar mis datos
      </Button>
    </>
  );
}

export function SettingsTab({ data, onLogout }: { data: AdminState; onLogout: () => void }) {
  const { run, pending } = useRun();
  const [percent, setPercent] = useState(String(data.settings.teacherPercent));
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const value = Number(percent.replace(",", "."));
  const valid = value >= 0 && value <= 100;

  return (
    <>
      <h1 className={ui.title}>Ajustes</h1>

      <AccountSection />

      <h2 className={ui.sub}>Profesores</h2>
      <label className={ui.field}>Porcentaje que cobra el profesor (% de lo cobrado de sus alumnos)
        <Input inputMode="decimal" value={percent} onChange={(e) => setPercent(e.target.value)} />
      </label>
      <Button shape="pill" disabled={pending || !valid}
        onClick={() => run({ action: "setPercent", percent: value }, "Porcentaje guardado")}>
        Guardar porcentaje
      </Button>
      <p className={ui.note}>Se aplica a los cálculos de todos los meses. Cada pago recuerda el profesor que tenía el alumno al registrarlo.</p>

      <h2 className={ui.sub}>Instalar en el móvil</h2>
      {installEvent ? (
        <Button shape="pill" onClick={() => installEvent.prompt()}><Download size={16} /> Instalar app</Button>
      ) : (
        <p className={ui.note}>
          Android (Chrome): menú ⋮ → «Instalar aplicación». iPhone (Safari): botón Compartir → «Añadir a pantalla de inicio».
        </p>
      )}

      <h2 className={ui.sub}>Sesión</h2>
      <Button variant="outline" shape="pill" onClick={onLogout}><LogOut size={16} /> Salir</Button>
      <p className={ui.note}>Si olvidas la contraseña, en la pantalla de acceso pulsa «¿Has olvidado la contraseña?» y te llegará un correo para crear otra.</p>
    </>
  );
}

