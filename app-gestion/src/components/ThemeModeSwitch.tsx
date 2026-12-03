import { useEffect, useState } from "react";
import { Sun, Moon, SunMoon } from "lucide-react";
import { Button } from "./Button";
import { switchToAutoMode, switchToDarkMode, switchToLightMode, type ThemeMode } from "../helpers/themeMode";

const KEY = "rc-theme";
const read = (): ThemeMode => {
  try { const v = localStorage.getItem(KEY); return v === "light" || v === "dark" ? v : "auto"; } catch { return "auto"; }
};
const apply = (m: ThemeMode) => (m === "dark" ? switchToDarkMode() : m === "light" ? switchToLightMode() : switchToAutoMode());

/** Aplica al arrancar el modo guardado (claro, oscuro o automático). */
export function initThemeMode() { apply(read()); }

const NEXT: Record<ThemeMode, ThemeMode> = { auto: "light", light: "dark", dark: "auto" };
const LABEL: Record<ThemeMode, string> = { auto: "Tema automático", light: "Tema claro", dark: "Tema oscuro" };

export const ThemeModeSwitch = ({ className }: { className?: string }) => {
  const [mode, setMode] = useState<ThemeMode>(read);
  useEffect(() => { apply(mode); try { localStorage.setItem(KEY, mode); } catch { /* sin almacenamiento */ } }, [mode]);
  const Icon = mode === "dark" ? Moon : mode === "light" ? Sun : SunMoon;
  return (
    <Button variant="ghost" size="icon-md" className={className} aria-label={`${LABEL[mode]}. Pulsa para cambiar`} title={LABEL[mode]}
      onClick={() => setMode(NEXT[mode])}>
      <Icon size={18} />
    </Button>
  );
};
