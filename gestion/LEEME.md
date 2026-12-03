# App de gestión · Escuela de Música Roberto Carballo

Copia de la app morada de Floot, funcionando gratis en GitHub Pages + Supabase.

- Administración: `/gestion/` (entra con tu email y contraseña de Supabase).
- Profesores: `/gestion/profesor/` (código personal XXXXX-XXXXX).
- Factura pública: `/gestion/factura/?t=…` (enlace secreto de cada factura).
- Confirmar asistencia: `/gestion/confirmar/?t=…` (Asistiré / No asistiré de UNA clase).

## Reseñas de la web
La web pública tiene «Deja tu reseña». Cada reseña entra como pendiente y solo sale en la web cuando la aceptas en `/gestion/` (botón del bocadillo arriba, o el aviso en Inicio).
Para activarlo, pega `resenas.sql` en Supabase → SQL Editor → Run (una sola vez).

## Base de datos
`supabase.sql` crea todo (tablas, seguridad RLS y funciones). Se pega en Supabase → SQL Editor → Run.
Se puede ejecutar varias veces sin perder datos.

## Código
El código fuente está en `app-gestion/` (React + Vite). Para cambiarlo:

```
cd app-gestion
npm install
npm run build   # compila dentro de ../gestion
```

`config.js`, `icons/` y los `manifest.webmanifest` no los toca la compilación.
