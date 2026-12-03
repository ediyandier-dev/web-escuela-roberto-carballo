import { Helmet } from "react-helmet";
import { AdminShell } from "../components/AdminShell";

export default function IndexPage() {
  return (
    <>
      <Helmet>
        <title>Escuela Carballo – Administración</title>
      </Helmet>
      <AdminShell />
    </>
  );
}

