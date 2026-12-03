import { Children, isValidElement, useEffect, type ReactNode } from "react";

/** Sustituto mínimo de react-helmet: solo pone el <title> de la página. */
export function Helmet({ children }: { children?: ReactNode }) {
  let title = "";
  Children.forEach(children, (c) => {
    if (isValidElement<{ children?: ReactNode }>(c) && c.type === "title") {
      const t = c.props.children;
      title = Array.isArray(t) ? t.join("") : String(t ?? "");
    }
  });
  useEffect(() => { if (title) document.title = title; }, [title]);
  return null;
}
export default Helmet;
