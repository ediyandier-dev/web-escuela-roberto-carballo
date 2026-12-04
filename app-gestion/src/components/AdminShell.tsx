import { useCallback, useEffect, useState } from "react";
import { CreditCard, Users, CalendarDays, GraduationCap, Settings, Receipt, Home, Search, Music, Ticket, MessageSquareQuote } from "lucide-react";
import { useAdminState } from "../helpers/useAdminData";
import { useAuth } from "../helpers/useAuth";
import { PaymentsTab } from "./PaymentsTab";
import { StudentsTab } from "./StudentsTab";
import { LessonsTab } from "./LessonsTab";
import { TeachersTab } from "./TeachersTab";
import { SueltasTab } from "./SueltasTab";
import { SettingsTab } from "./SettingsTab";
import { FacturasTab, useAutoBilling } from "./FacturasTab";
import { InicioTab, type TabId } from "./InicioTab";
import { ReviewsTab, useReviews } from "./ReviewsTab";
import { SearchDialog } from "./SearchDialog";
import { ThemeModeSwitch } from "./ThemeModeSwitch";
import { Button } from "./Button";
import ui from "./AdminShell.module.css";

const TABS: { id: TabId; label: string; icon: typeof CreditCard }[] = [
  { id: "inicio", label: "Inicio", icon: Home },
  { id: "pagos", label: "Pagos", icon: CreditCard },
  { id: "facturas", label: "Facturas", icon: Receipt },
  { id: "alumnos", label: "Alumnos", icon: Users },
  { id: "clases", label: "Clases", icon: CalendarDays },
  { id: "sueltas", label: "Sueltas", icon: Ticket },
  { id: "profesores", label: "Profesores", icon: GraduationCap },
];

export function AdminShell() {
  const { data, error, isPending } = useAdminState();
  const { logout } = useAuth();
  useAutoBilling();
  const [tab, setTab] = useState<TabId>("inicio");
  const [prefill, setPrefill] = useState<{ studentId: number; classId: number | null } | null>(null);
  const [studentQuery, setStudentQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const pendingReviews = (useReviews().data ?? []).filter((r) => r.status === "pendiente").length;
  // Número en el icono de la app instalada y en el título de la pestaña
  useEffect(() => {
    const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    try {
      if (pendingReviews > 0) nav.setAppBadge?.(pendingReviews)?.catch(() => {});
      else nav.clearAppBadge?.()?.catch(() => {});
    } catch { /* el navegador no lo admite */ }
    const base = document.title.replace(/^\(\d+\) /, "");
    document.title = pendingReviews > 0 ? `(${pendingReviews}) ${base}` : base;
  }, [pendingReviews]);
  const clearPrefill = useCallback(() => setPrefill(null), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className={ui.page}>
      <header className={ui.header}>
        <div className={ui.headerInner}>
          <div className={ui.brand}>
            <span className={ui.logo} aria-hidden="true"><Music size={18} /></span>
            <span>
              Roberto Carballo
              <span className={ui.brandSub}>Escuela de Música · Administración</span>
            </span>
          </div>
          <div className={ui.headerActions}>
            <button className={ui.searchBtn} onClick={() => setSearchOpen(true)} aria-label="Buscar alumno o profesor">
              <Search size={15} /> Buscar <span className={ui.searchHint}>Ctrl K</span>
            </button>
            <Button
              variant="ghost"
              size="icon-md"
              aria-label={pendingReviews > 0 ? `Reseñas: ${pendingReviews} pendientes` : "Reseñas"}
              onClick={() => setTab("resenas")}
              style={{ position: "relative" }}
            >
              <MessageSquareQuote size={18} />
              {pendingReviews > 0 && <span className={ui.dotBadge}>{pendingReviews}</span>}
            </Button>
            <Button variant="ghost" size="icon-md" aria-label="Ajustes" onClick={() => setTab("ajustes")}>
              <Settings size={18} />
            </Button>
            <ThemeModeSwitch />
          </div>
        </div>
      </header>

      <main className={ui.content}>
        {isPending && <p className={ui.empty}>Cargando…</p>}
        {error && <p className={ui.empty}>{error.message}</p>}
        <div className={ui.view} key={tab}>
          {data && tab === "inicio" && <InicioTab data={data} go={setTab} />}
          {data && tab === "pagos" && (
            <PaymentsTab data={data} prefillStudent={prefill} onPrefillUsed={clearPrefill} />
          )}
          {data && tab === "facturas" && <FacturasTab />}
          {data && tab === "alumnos" && (
            <StudentsTab
              key={studentQuery}
              data={data}
              initialQuery={studentQuery}
              onNewPayment={(studentId, classId) => {
                setPrefill({ studentId, classId });
                setTab("pagos");
              }}
            />
          )}
          {data && tab === "clases" && <LessonsTab data={data} />}
          {data && tab === "sueltas" && <SueltasTab data={data} />}
          {data && tab === "profesores" && <TeachersTab data={data} />}
          {tab === "resenas" && <ReviewsTab />}
          {data && tab === "ajustes" && <SettingsTab data={data} onLogout={() => logout()} />}
        </div>
      </main>

      <SearchDialog
        open={searchOpen}
        onOpenChange={setSearchOpen}
        data={data}
        onPickStudent={(name) => { setStudentQuery(name); setTab("alumnos"); }}
        onPickTeacher={() => setTab("profesores")}
      />

      <nav className={ui.nav} aria-label="Secciones">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className={`${ui.navBtn} ${tab === id ? ui.navBtnActive : ""}`}
            onClick={() => { if (id === "alumnos") setStudentQuery(""); setTab(id); }}
            aria-current={tab === id ? "page" : undefined}
          >
            <Icon size={20} />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}

