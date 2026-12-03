export const MONTHS_ES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

export const eur = (n: number) =>
  new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(
    n || 0
  );

export const fdate = (d?: string | null) =>
  d ? d.split("-").reverse().join("/") : "";

export const todayISO = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });

export const monthName = (m: string) => {
  const [y, mo] = m.split("-");
  return `${MONTHS_ES[Number(mo) - 1]} ${y}`;
};

/** Edad en años cumplidos a fecha de hoy (Madrid) a partir de "YYYY-MM-DD". null si no hay fecha válida. */
export const ageFrom = (birth?: string | null): number | null => {
  if (!birth || !/^\d{4}-\d{2}-\d{2}$/.test(birth)) return null;
  const [by, bm, bd] = birth.split("-").map(Number);
  const [ty, tm, td] = todayISO().split("-").map(Number);
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) age -= 1;
  return age >= 0 ? age : null;
};

export const norm = (s: string) => s.trim().toLowerCase();

/** Formato XXXXX-XXXXX, mayúsculas, sin espacios ni símbolos. */
export const normalizeCode = (c: string) => {
  const s = c.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
  return s.length > 5 ? `${s.slice(0, 5)}-${s.slice(5)}` : s;
};

/** Teléfono para wa.me: solo dígitos; 9 dígitos → prefijo 34. Vacío si no es válido. */
export const normPhone = (p: string) => {
  let d = p.replace(/[^\d+]/g, "").replace(/^\+/, "").replace(/^00/, "");
  if (d.length === 9) d = `34${d}`;
  return d.length >= 9 ? d : "";
};

export const waLink = (phone: string, text: string) =>
  `https://wa.me/${normPhone(phone)}?text=${encodeURIComponent(text)}`;
