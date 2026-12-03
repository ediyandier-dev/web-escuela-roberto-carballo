import { useEffect, useState } from "react";
import { boot } from "./boot";
import { useAuth } from "../helpers/useAuth";
import { AuthLoadingState } from "../components/AuthLoadingState";
import { NewPasswordForm } from "../components/PasswordLoginForm";
import { toast } from "../helpers/toast";
import LoginPage from "../pages/login";
import IndexPage from "../pages/_index";
import ui from "../components/AdminShell.module.css";

function AdminApp() {
  const { authState } = useAuth();
  const [recovery, setRecovery] = useState(() => /type=recovery/.test(window.location.hash));
  useEffect(() => {
    const on = () => setRecovery(true);
    window.addEventListener("rc-password-recovery", on);
    return () => window.removeEventListener("rc-password-recovery", on);
  }, []);

  if (authState.type === "loading") return <AuthLoadingState title="Cargando" />;
  if (recovery && authState.type === "authenticated") {
    return (
      <div className={ui.page} style={{ display: "grid", placeItems: "center", padding: "var(--spacing-4)", minHeight: "100vh" }}>
        <div className={ui.item} style={{ display: "block", maxWidth: 420, width: "100%" }}>
          <h1 className={ui.title}>Crea tu contraseña nueva</h1>
          <NewPasswordForm onDone={() => { setRecovery(false); toast.success("Contraseña guardada"); }} />
        </div>
      </div>
    );
  }
  if (authState.type === "unauthenticated") return <LoginPage />;
  return <IndexPage />;
}

boot(<AdminApp />);
