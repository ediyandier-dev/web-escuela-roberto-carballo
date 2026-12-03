import React, { useEffect, useState } from "react";
import { sb, friendly, appUrl } from "../lib/supabase";
import { toAppUser, useAuth } from "../helpers/useAuth";
import { Input } from "./Input";
import { Button } from "./Button";
import { Spinner } from "./Spinner";
import styles from "./PasswordLoginForm.module.css";

export const PasswordLoginForm: React.FC<{ className?: string }> = ({ className }) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);
  const { onLogin } = useAuth();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!email.trim() || !password) { setError("Escribe tu email y tu contraseña."); return; }
    setIsLoading(true);
    try {
      const { data, error: err } = await sb.auth.signInWithPassword({ email: email.trim(), password });
      if (err) throw friendly(err);
      onLogin(toAppUser(data.user));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo entrar. Prueba otra vez.");
    } finally {
      setIsLoading(false);
    }
  };

  const sendReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim()) { setError("Escribe tu email."); return; }
    setIsLoading(true);
    try {
      const { error: err } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: appUrl("") });
      if (err) throw friendly(err);
      setResetting(false);
      setNotice("Si ese email tiene cuenta, te llegará un correo con un enlace para crear una contraseña nueva.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo enviar el correo.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={resetting ? sendReset : submit} className={`${styles.form} ${className || ""}`} noValidate>
      {notice && <div className={styles.noticeMessage}>{notice}</div>}
      {error && <div className={styles.errorMessage} role="alert">{error}</div>}
      <label className={styles.label}>Email
        <Input type="email" placeholder="tu@email.com" autoComplete="email" disabled={isLoading}
          value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      {!resetting && (
        <label className={styles.label}>Contraseña
          <Input type="password" placeholder="••••••••" autoComplete="current-password" disabled={isLoading}
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
      )}
      <button type="button" className={styles.forgotButton} onClick={() => { setResetting(!resetting); setError(null); setNotice(null); }}>
        {resetting ? "Volver a entrar con contraseña" : "¿Has olvidado la contraseña?"}
      </button>
      <Button type="submit" disabled={isLoading} className={styles.submitButton}>
        {isLoading ? (
          <span className={styles.loadingText}><Spinner size="sm" /> {resetting ? "Enviando…" : "Entrando…"}</span>
        ) : resetting ? "Enviarme el enlace" : "Entrar"}
      </Button>
    </form>
  );
};

/** Tras abrir el enlace del correo de recuperación: crear contraseña nueva. */
export function NewPasswordForm({ onDone }: { onDone: () => void }) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setError(null); }, [a, b]);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (a.length < 8) { setError("Mínimo 8 caracteres."); return; }
    if (a !== b) { setError("Las contraseñas no coinciden."); return; }
    setBusy(true);
    const { error: err } = await sb.auth.updateUser({ password: a });
    setBusy(false);
    if (err) { setError(friendly(err).message); return; }
    onDone();
  };
  return (
    <form onSubmit={save} className={styles.form} noValidate>
      {error && <div className={styles.errorMessage} role="alert">{error}</div>}
      <label className={styles.label}>Contraseña nueva
        <Input type="password" autoComplete="new-password" value={a} onChange={(e) => setA(e.target.value)} />
      </label>
      <label className={styles.label}>Repítela
        <Input type="password" autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} />
      </label>
      <Button type="submit" disabled={busy} className={styles.submitButton}>{busy ? "Guardando…" : "Guardar contraseña"}</Button>
    </form>
  );
}
