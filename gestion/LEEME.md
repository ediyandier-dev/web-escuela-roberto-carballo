# App de gestión · Escuela de Música Roberto Carballo

Panel de administración que sustituye a la app de Floot. Funciona en GitHub Pages
y guarda los datos en Supabase (gratis).

| Dirección | Para quién |
|---|---|
| `/gestion/` | Administración (entra con correo y contraseña) |
| `/gestion/profesor/` | Profesores (entran con su código personal) |
| `/gestion/confirmar/?t=…` | Familias: botones Asistiré / No asistiré de una clase |

## Archivos

- `supabase.sql`: crea la base de datos y su seguridad. Se pega en Supabase → SQL Editor.
- `config.js`: dirección del proyecto de Supabase y su clave pública.
- `app.js`, `common.js`, `styles.css`: la app.
- `vendor/`: librerías (Supabase, jsPDF para facturas, SheetJS para el Excel).

## Seguridad

- Todas las tablas tienen RLS: solo el administrador (tabla `admins`) puede leer o escribir.
- Sin sesión, solo se pueden usar 4 funciones: ver/responder una clase con su enlace
  secreto y la vista del profesor con su código.
- En Supabase hay que desactivar el registro de usuarios nuevos (Authentication → Sign In / Providers → Allow new users to sign up: off).
