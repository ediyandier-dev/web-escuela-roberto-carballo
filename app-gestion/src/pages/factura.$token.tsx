import { useQuery } from "@tanstack/react-query";
import { Helmet } from "react-helmet";
import { Printer, MessageCircle } from "lucide-react";
import { postPublicInvoice } from "../endpoints/invoice/public_POST.schema";
import { eur, fdate, monthName, waLink } from "../helpers/format";
import { Button } from "../components/Button";
import { Badge } from "../components/Badge";
import ui from "../components/AdminShell.module.css";
import styles from "./factura.$token.module.css";

// Factura pública de solo lectura, a la que lleva el enlace del recordatorio de pago.
export default function FacturaPage() {
  const token = new URLSearchParams(window.location.search).get("t") ?? "";
  const { data, isPending, error } = useQuery({
    queryKey: ["public-invoice", token],
    queryFn: () => postPublicInvoice({ token }),
    retry: false,
  });

  return (
    <div className={ui.page}>
      <Helmet>
        <title>{`${data ? `Factura ${data.number}` : "Factura"} – Escuela Carballo`}</title>
      </Helmet>
      <main className={ui.content}>
        {isPending && <p className={ui.empty}>Cargando factura…</p>}
        {error && <p className={ui.empty}>No encontramos esta factura. Revisa el enlace o pregunta a la escuela.</p>}
        {data && (
          <article className={styles.sheet}>
            <div className={styles.head}>
              <div>
                <h1 className={styles.title}>FACTURA</h1>
                <p className={styles.small}>Nº {data.number}</p>
                <p className={styles.small}>Fecha: {fdate(data.issueDate)}</p>
              </div>
              <div style={{ textAlign: "right" }}>
                <b>{data.school.name}</b>
                {data.school.nif && <p className={styles.small}>NIF: {data.school.nif}</p>}
                <p className={styles.small}>{data.school.address}</p>
                <p className={styles.small}>{data.school.phone}</p>
              </div>
            </div>

            <p className={styles.small}>Cliente</p>
            <p style={{ margin: "0 0 var(--spacing-3)" }}><b>{data.studentName}</b></p>
            <div className={styles.row}>
              <span>{data.concept || `Clases de ${monthName(data.period)}`}</span>
            </div>

            <div className={styles.row}><span>Base imponible</span><span>{eur(data.base)}</span></div>
            <div className={styles.row}><span>IVA ({data.vatRate} %)</span><span>{eur(data.vatAmount)}</span></div>
            <div className={`${styles.row} ${styles.total}`}><span>TOTAL</span><span>{eur(data.total)}</span></div>
            <p className={styles.small}>El precio ya incluye el {data.vatRate} % de IVA.</p>

            <div className={styles.status}>
              {data.paid ? (
                <Badge variant="success">Pagada{data.paidDate ? ` el ${fdate(data.paidDate)}` : ""}</Badge>
              ) : (
                <>
                  <Badge variant="warning">Pendiente de pago · vence el {fdate(data.dueDate)}</Badge>
                  {data.school.paymentInfo && <p style={{ marginTop: "var(--spacing-3)" }}><b>Cómo pagar:</b> {data.school.paymentInfo}</p>}
                </>
              )}
            </div>

            <div className={styles.actions}>
              {!data.paid && (
                <Button shape="pill" onClick={() => window.open(
                  waLink(data.school.phone, `Hola, soy ${data.studentName}. Ya he pagado la factura ${data.number} (${eur(data.total)}).`),
                  "_blank", "noopener")}>
                  <MessageCircle size={16} /> Avisar de que he pagado
                </Button>
              )}
              <Button variant="outline" shape="pill" onClick={() => window.print()}>
                <Printer size={16} /> Imprimir / guardar PDF
              </Button>
            </div>
          </article>
        )}
      </main>
    </div>
  );
}

