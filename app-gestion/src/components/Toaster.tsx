import { useSyncExternalStore } from "react";
import { CheckCircle2, AlertCircle, Info, Loader2, X } from "lucide-react";
import { toast } from "../helpers/toast";
import styles from "./Toaster.module.css";

const ICON = { success: CheckCircle2, error: AlertCircle, warning: AlertCircle, info: Info, loading: Loader2, default: Info };

export function Toaster() {
  const items = useSyncExternalStore(toast._store.subscribe, toast._store.getSnapshot, toast._store.getSnapshot);
  return (
    <div className={styles.stack} role="status" aria-live="polite">
      {items.slice(-3).map((t) => {
        const Icon = ICON[t.tone];
        return (
          <div key={`${t.id}-${t.version}`} className={`${styles.toast} ${styles[t.tone] ?? ""}`}
            onMouseEnter={() => toast._store.pause(t.id)} onMouseLeave={() => toast._store.resume(t.id)}>
            <span className={styles.icon}>{t.icon ?? <Icon size={18} className={t.tone === "loading" ? styles.spin : undefined} />}</span>
            <div className={styles.body}>
              <div className={styles.title}>{t.title}</div>
              {t.description && <div className={styles.desc}>{t.description}</div>}
            </div>
            {t.action && (
              <button className={styles.action} onClick={() => { t.action!.onClick(); toast.dismiss(t.id); }}>{t.action.label}</button>
            )}
            <button className={styles.close} aria-label="Cerrar" onClick={() => toast.dismiss(t.id)}><X size={14} /></button>
          </div>
        );
      })}
    </div>
  );
}
