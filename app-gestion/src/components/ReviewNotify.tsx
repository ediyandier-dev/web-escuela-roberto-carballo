import { Bell } from "lucide-react";
import { toast } from "../helpers/toast";
import { Button } from "./Button";
import ui from "./AdminShell.module.css";

/** Permiso para que el icono de la app instalada muestre el número de reseñas pendientes (lo pide iPhone). */
export function ReviewNotify() {
  return (
    <section className={ui.panel}>
      <h2 className={ui.panelTitle}><Bell size={16} style={{ verticalAlign: "-2px" }} /> Número en el icono de la app</h2>
      <p className={ui.note}>
        Con la app instalada, el icono muestra cuántas reseñas esperan. No se envía ninguna notificación.
        En iPhone hay que darle permiso una vez:
      </p>
      <div className={ui.toolbar}>
        <Button
          shape="pill"
          variant="outline"
          onClick={async () => {
            if (!("Notification" in window)) { toast.error("Este navegador no lo admite. Instala la app en la pantalla de inicio."); return; }
            const r = await Notification.requestPermission();
            if (r === "granted") toast.success("Listo: el icono mostrará el número de reseñas pendientes.");
            else toast.error("Permiso no dado. Puedes activarlo en los ajustes del navegador.");
          }}
        >
          Activar número en el icono
        </Button>
      </div>
    </section>
  );
}
