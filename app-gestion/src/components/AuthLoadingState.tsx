import { Spinner } from "./Spinner";
import ui from "./AdminShell.module.css";

export function AuthLoadingState({ title = "Cargando" }: { title?: string }) {
  return (
    <div className={ui.page} style={{ display: "grid", placeItems: "center", minHeight: "100vh" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, color: "var(--muted-foreground)" }}>
        <Spinner size="md" /> {title}…
      </div>
    </div>
  );
}
