import { Helmet } from "react-helmet";
import { PasswordLoginForm } from "../components/PasswordLoginForm";
import { appUrl } from "../lib/supabase";
import ui from "../components/AdminShell.module.css";

export default function LoginPage() {
  return (
    <div className={ui.page} style={{ display: "grid", placeItems: "center", padding: "var(--spacing-4)", minHeight: "100vh" }}>
      <Helmet>
        <title>Entrar – Escuela Carballo</title>
      </Helmet>
      <div className={ui.item} style={{ display: "block", maxWidth: 420, width: "100%" }}>
        <img src="icons/icon-192.png" alt="" width={56} height={56} style={{ borderRadius: 14, display: "block", marginBottom: "var(--spacing-3)" }} />
        <h1 className={ui.title}>Administración</h1>
        <p className={ui.note}>Escuela de Música Roberto Carballo</p>
        <PasswordLoginForm />
        <p className={ui.note} style={{ textAlign: "center", marginTop: "var(--spacing-4)" }}>
          ¿Eres profesor? <a href={appUrl("profesor/")}>Entra con tu código</a>
        </p>
      </div>
    </div>
  );
}
