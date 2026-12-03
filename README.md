# Web de la Escuela de Música Roberto Carballo

Web pública de la escuela (Benidorm). Un solo archivo `index.html`, sin instalar nada.
El formulario de primera clase abre WhatsApp con el mensaje ya escrito.
Las reseñas que deja la gente llegan a `/gestion/` y solo se publican si las aceptas (ver `gestion/LEEME.md`).

- `index.html`: la web.
- `img/`: las fotos de la web.
- `manifest.webmanifest` + `icons/`: para que se pueda instalar en el móvil como una app.

Se publica con GitHub Pages (Settings → Pages → Deploy from a branch → `main` / `(root)`).
Para cambiar algo, edita `index.html` y súbelo: la web se actualiza sola en 1–2 minutos.
