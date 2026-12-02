// App de gestión · Escuela de Música Roberto Carballo
(function () {
  var $ = RC.$, $$ = RC.$$, esc = RC.esc, eur = RC.eur, sb = RC.sb;
  var app = $("#app"), dlg = $("#dlg");

  // ---------- Estado ----------
  var S = {
    user: null, view: "calendario",
    ajustes: {}, instrumentos: [], profesores: [], alumnos: [], series: [], seriesAlumnos: [],
    semana: RC.monday(RC.today()), profFiltro: "", clases: [],
    mes: RC.today().slice(0, 7), pagos: [], pagoFiltro: "todos", pagoBusca: "",
    alumnoBusca: "", verBajas: false,
    profMes: RC.today().slice(0, 7), liquidaciones: [], pagosProf: []
  };
  var VIEWS = [
    ["calendario", "Clases", '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>'],
    ["alumnos", "Alumnos", '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14.5c2.3.2 4 1.8 4.5 4.5"/></svg>'],
    ["pagos", "Pagos", '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2.5" y="6" width="19" height="13" rx="2"/><path d="M2.5 10.5h19M6.5 15h4"/></svg>'],
    ["profesores", "Profesores", '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>'],
    ["ajustes", "Ajustes", '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>']
  ];
  var WA_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-3.3-.8-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.3 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.7 1.2 1.6 2 1.1 1 2 1.3 2.3 1.4.3.1.4.1.6-.1l.8-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.3z"/></svg>';

  function go(v) { S.view = v; render(); window.scrollTo(0, 0); }

  // ---------- Utilidades ----------
  function profById(id) { return S.profesores.find(function (p) { return p.id === id; }); }
  function profName(id) { var p = profById(id); return p ? p.nombre : "Sin profesor"; }
  function alumnoById(id) { return S.alumnos.find(function (a) { return a.id === id; }); }
  function cuotaDe(a) {
    if (a.cuota != null) return Number(a.cuota);
    return Number(a.modalidad === "grupal" ? S.ajustes.cuota_grupal : S.ajustes.cuota_individual) || 0;
  }
  function porcentajeDe(p) { return p && p.porcentaje != null ? Number(p.porcentaje) : Number(S.ajustes.porcentaje_profesor) || 0; }
  function destinatario(a) { return (a && a.tutor && a.tutor.trim()) ? RC.first(a.tutor) : RC.first(a ? a.nombre : ""); }
  function baseUrl() { return location.origin + location.pathname.replace(/[^/]*$/, ""); }
  function confirmUrl(token) { return baseUrl() + "confirmar/?t=" + token; }
  function profUrl(codigo) { return baseUrl() + "profesor/?c=" + encodeURIComponent(codigo); }
  function serieTexto(s) { return RC.cap(RC.DIAS[s.dia_semana - 1]) + " " + RC.hhmm(s.hora) + " · " + profName(s.profesor_id) + (s.instrumento ? " · " + s.instrumento : ""); }
  function seriesDeAlumno(id) {
    var ids = S.seriesAlumnos.filter(function (x) { return x.alumno_id === id; }).map(function (x) { return x.serie_id; });
    return S.series.filter(function (s) { return ids.indexOf(s.id) > -1 && s.hasta >= RC.today(); });
  }
  function instOptions(sel) {
    var names = S.instrumentos.map(function (i) { return i.nombre; });
    if (sel && names.indexOf(sel) < 0) names.push(sel);
    return '<option value="">—</option>' + names.map(function (n) { return '<option' + (n === sel ? " selected" : "") + ">" + esc(n) + "</option>"; }).join("");
  }
  function profOptions(sel, blank) {
    return (blank ? '<option value="">' + blank + "</option>" : "") + S.profesores.filter(function (p) { return p.activo || p.id === sel; })
      .map(function (p) { return '<option value="' + p.id + '"' + (p.id === sel ? " selected" : "") + ">" + esc(p.nombre) + "</option>"; }).join("");
  }
  function field(label, html) { return "<label>" + label + html + "</label>"; }
  function inp(label, name, value, type, extra) {
    return field(label, '<input name="' + name + '" type="' + (type || "text") + '" value="' + esc(value == null ? "" : value) + '" ' + (extra || "") + ">");
  }
  function busy(btn, on) { if (btn) { btn.disabled = on; } }
  async function run(btn, fn) {
    busy(btn, true);
    try { await fn(); } catch (e) { console.error(e); RC.toast(RC.errMsg(e), 4000); } finally { busy(btn, false); }
  }
  function openDialog(html, onSubmit) {
    dlg.innerHTML = html;
    var f = dlg.querySelector("form");
    if (f && onSubmit) {
      f.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var fd = new FormData(f), data = {};
        fd.forEach(function (v, k) { if (data[k] !== undefined) { data[k] = [].concat(data[k], v); } else data[k] = v; });
        run(ev.submitter || f.querySelector("[type=submit]"), async function () {
          var r = await onSubmit(data, ev.submitter, f);
          if (r !== false) dlg.close();
        });
      });
    }
    dlg.querySelectorAll("[data-close]").forEach(function (b) { b.addEventListener("click", function () { dlg.close(); }); });
    if (!dlg.open) dlg.showModal();
  }
  function confirmar(texto, boton) {
    return new Promise(function (res) {
      dlg.innerHTML = '<div class="body"><p>' + esc(texto) + '</p><div class="foot"><button class="ghost" data-r="0">Cancelar</button><button class="btn dark" data-r="1">' + esc(boton || "Sí") + "</button></div></div>";
      dlg.querySelectorAll("[data-r]").forEach(function (b) { b.onclick = function () { dlg.close(); res(b.dataset.r === "1"); }; });
      dlg.onclose = function () { dlg.onclose = null; res(false); };
      if (!dlg.open) dlg.showModal();
    });
  }
  function loadScript(src) {
    return new Promise(function (res, rej) {
      if (document.querySelector('script[src="' + src + '"]')) return res();
      var s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = function () { rej(new Error("No se pudo cargar " + src)); };
      document.head.appendChild(s);
    });
  }

  // ---------- Carga de datos ----------
  async function loadBase() {
    var r = await Promise.all([
      RC.q(sb.from("ajustes").select("*").eq("id", 1).maybeSingle()),
      RC.q(sb.from("instrumentos").select("*").order("orden").order("nombre")),
      RC.q(sb.from("profesores").select("*").order("nombre")),
      RC.q(sb.from("alumnos").select("*").order("nombre")),
      RC.q(sb.from("series").select("*")),
      RC.q(sb.from("series_alumnos").select("*"))
    ]);
    S.ajustes = r[0] || {}; S.instrumentos = r[1]; S.profesores = r[2]; S.alumnos = r[3]; S.series = r[4]; S.seriesAlumnos = r[5];
  }
  async function loadClases() {
    var desde = S.semana, hasta = RC.addDays(S.semana, 6);
    S.clases = await RC.q(sb.from("clases").select("*, clase_alumnos!clase_id(*)").gte("fecha", desde).lte("fecha", hasta).order("fecha").order("hora"));
  }
  async function loadPagos() {
    S.pagos = await RC.q(sb.from("pagos").select("*").eq("mes", S.mes).order("alumno_nombre"));
  }
  async function loadProf() {
    var r = await Promise.all([
      RC.q(sb.from("pagos").select("profesor_id, importe, pagado").eq("mes", S.profMes)),
      RC.q(sb.from("liquidaciones").select("*").eq("mes", S.profMes)),
      RC.q(sb.from("clases").select("profesor_id, estado").gte("fecha", S.profMes + "-01").lte("fecha", S.profMes + "-31"))
    ]);
    S.pagosProf = r[0]; S.liquidaciones = r[1]; S.clasesMes = r[2];
  }

  // ---------- Acceso ----------
  function gate(mode, msg) {
    var t = mode === "reset" ? "Nueva contraseña" : mode === "forgot" ? "Recuperar acceso" : "Gestión de la escuela";
    var body;
    if (mode === "reset") {
      body = inp("Contraseña nueva (mínimo 8)", "p1", "", "password", 'autocomplete="new-password" required minlength="8"') +
        inp("Repite la contraseña", "p2", "", "password", 'autocomplete="new-password" required minlength="8"') +
        '<button class="btn" type="submit">Guardar contraseña</button>';
    } else if (mode === "forgot") {
      body = inp("Tu correo", "email", "", "email", 'autocomplete="email" required') +
        '<button class="btn" type="submit">Enviarme un enlace</button><button class="ghost" type="button" data-mode="login">Volver</button>';
    } else {
      body = inp("Correo", "email", "", "email", 'autocomplete="username" required') +
        inp("Contraseña", "password", "", "password", 'autocomplete="current-password" required') +
        '<button class="btn" type="submit">Entrar</button><button class="ghost" type="button" data-mode="forgot">¿Has olvidado la contraseña?</button>';
    }
    app.innerHTML = '<main><div class="gate"><img class="logo" src="icons/icon-192.png" alt=""><h1>' + t + '</h1><form class="card stack" id="gf">' + body +
      '<p class="err" role="alert">' + esc(msg || "") + "</p></form></div></main>";
    $$("[data-mode]").forEach(function (b) { b.onclick = function () { gate(b.dataset.mode); }; });
    $("#gf").onsubmit = function (ev) {
      ev.preventDefault();
      var f = new FormData(ev.target), btn = ev.target.querySelector("[type=submit]"), err = ev.target.querySelector(".err");
      busy(btn, true);
      (async function () {
        try {
          if (mode === "reset") {
            if (f.get("p1") !== f.get("p2")) throw new Error("Las contraseñas no coinciden.");
            await RC.q(sb.auth.updateUser({ password: f.get("p1") }));
            history.replaceState(null, "", location.pathname);
            RC.toast("Contraseña cambiada");
            await start();
          } else if (mode === "forgot") {
            await RC.q(sb.auth.resetPasswordForEmail(f.get("email"), { redirectTo: baseUrl() }));
            err.textContent = "";
            ev.target.innerHTML = '<p>Si ese correo es el del administrador, te llegará un enlace en unos minutos. Ábrelo en este móvil u ordenador.</p><button class="ghost" type="button" data-mode="login">Volver</button>';
            $$("[data-mode]").forEach(function (b) { b.onclick = function () { gate(b.dataset.mode); }; });
          } else {
            await RC.q(sb.auth.signInWithPassword({ email: f.get("email"), password: f.get("password") }));
            await start();
          }
        } catch (e) { err.textContent = RC.errMsg(e); } finally { busy(btn, false); }
      })();
    };
  }

  async function start() {
    if (!RC.ready) {
      app.innerHTML = '<main><div class="gate card"><h1>Falta conectar la base de datos</h1><p>Rellena <code>config.js</code> con la URL y la clave de Supabase.</p></div></main>';
      return;
    }
    var s = (await sb.auth.getSession()).data.session;
    if (!s) return gate("login");
    S.user = s.user;
    var admin = false;
    try { admin = await RC.q(sb.rpc("is_admin")); } catch (e) { return gate("login", RC.errMsg(e)); }
    if (!admin) { await sb.auth.signOut(); return gate("login", "Esta cuenta no es de administrador."); }
    try { await loadBase(); } catch (e) { app.innerHTML = '<main><p class="empty">' + esc(RC.errMsg(e)) + "</p></main>"; return; }
    await render();
  }

  // ---------- Pantalla principal ----------
  async function render() {
    var shell = '<header class="top"><img src="icons/icon-192.png" alt=""><b>Roberto Carballo</b></header>' +
      '<nav class="tabs" aria-label="Secciones">' + VIEWS.map(function (v) {
        return '<button data-go="' + v[0] + '"' + (S.view === v[0] ? ' aria-current="page"' : "") + ">" + v[2] + "<span>" + v[1] + "</span></button>";
      }).join("") + '</nav><main id="view"><p class="empty">Cargando…</p></main>';
    if (!$(".tabs")) app.innerHTML = shell;
    else $$(".tabs button").forEach(function (b) { if (b.dataset.go === S.view) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    $$(".tabs button").forEach(function (b) { b.onclick = function () { go(b.dataset.go); }; });
    var v = $("#view");
    try {
      if (S.view === "calendario") { await loadClases(); v.innerHTML = vCalendario(); }
      else if (S.view === "alumnos") v.innerHTML = vAlumnos();
      else if (S.view === "pagos") { await loadPagos(); v.innerHTML = vPagos(); }
      else if (S.view === "profesores") { await loadProf(); v.innerHTML = vProfesores(); }
      else if (S.view === "ajustes") v.innerHTML = vAjustes();
      bindView();
    } catch (e) { console.error(e); v.innerHTML = '<p class="empty">' + esc(RC.errMsg(e)) + '</p><p class="row" style="justify-content:center"><button class="ghost" data-act="reload">Reintentar</button></p>'; bindView(); }
  }
  async function refresh() { await loadBase(); await render(); }

  // ================= CALENDARIO =================
  function vCalendario() {
    var dias = [];
    for (var i = 0; i < 7; i++) dias.push(RC.addDays(S.semana, i));
    var fin = dias[6], hoy = RC.today();
    var titulo = RC.parse(S.semana).getDate() + " " + RC.MESES[RC.parse(S.semana).getMonth()] + " – " + RC.parse(fin).getDate() + " " + RC.MESES[RC.parse(fin).getMonth()];
    var cls = S.clases.filter(function (c) { return !S.profFiltro || c.profesor_id === S.profFiltro; });
    var html = '<div class="spread"><h2>Clases</h2><div class="row"><button class="ghost sm" data-act="recordatorios">' + WA_ICON + ' Recordatorios de mañana</button></div></div>' +
      '<div class="toolbar"><button class="icon" data-act="sem" data-d="-7" aria-label="Semana anterior">‹</button><b style="min-width:9rem;text-align:center">' + titulo +
      '</b><button class="icon" data-act="sem" data-d="7" aria-label="Semana siguiente">›</button><button class="chip" data-act="sem" data-d="0">Hoy</button>' +
      '<select id="profFiltro" aria-label="Profesor">' + profOptions(S.profFiltro, "Todos los profesores") + "</select></div>" +
      '<div class="row"><button class="btn" data-act="nuevaSerie">+ Clase semanal</button><button class="ghost" data-act="nuevaSuelta">+ Clase suelta</button></div>';
    dias.forEach(function (d) {
      var dc = cls.filter(function (c) { return c.fecha === d; });
      if (!dc.length && d !== hoy) return;
      html += '<section class="day' + (d === hoy ? " today" : "") + '"><h3>' + RC.cap(RC.flong(d)) + (d === hoy ? " · hoy" : "") + '</h3><div class="list">' +
        (dc.length ? dc.map(claseCard).join("") : '<p class="muted small">No hay clases.</p>') + "</div></section>";
    });
    if (!cls.length) html += '<p class="empty">No hay clases esta semana.</p>';
    return html;
  }
  function claseCard(c) {
    var tipo = { semanal: "", suelta: '<span class="badge">Suelta</span>', recuperacion: '<span class="badge ok">Recuperación</span>' }[c.tipo];
    var est = c.estado === "cancelada" ? ' <span class="badge bad">Cancelada</span>' : c.estado === "hecha" ? ' <span class="badge grey">Hecha</span>' : "";
    var alumnos = (c.clase_alumnos || []).slice().sort(function (a, b) {
      return (alumnoById(a.alumno_id) || {}).nombre > (alumnoById(b.alumno_id) || {}).nombre ? 1 : -1;
    });
    var pasada = c.fecha <= RC.today();
    return '<article class="card klass ' + c.tipo + " " + c.estado + '"><div class="head"><div><span class="time">' + RC.hhmm(c.hora) + "</span> · " + c.duracion + " min " + tipo + est +
      '<div class="muted small">' + esc(profName(c.profesor_id)) + (c.instrumento ? " · " + esc(c.instrumento) : "") + (c.modalidad === "grupal" ? " · grupal" : "") + "</div>" +
      (c.notas ? '<div class="small">' + esc(c.notas) + "</div>" : "") +
      '</div><button class="ghost sm" data-act="editClase" data-id="' + c.id + '">Editar</button></div>' +
      alumnos.map(function (ca) {
        var a = alumnoById(ca.alumno_id) || { nombre: "(alumno borrado)" };
        var resp = ca.respuesta === "si" ? '<span class="badge ok">Asistirá</span>' : ca.respuesta === "no" ? '<span class="badge bad">No asistirá</span>' : "";
        var rec = "";
        if (ca.asistencia === "falta" && c.modalidad === "individual") {
          rec = ca.recuperada_en ? '<span class="badge ok">Recuperada</span>' : '<button class="ghost sm" data-act="recuperar" data-id="' + ca.id + '">Reprogramar</button>';
        }
        return '<div class="stu"><div class="name"><b>' + esc(a.nombre) + "</b> " + resp + (a.tutor ? '<div class="muted small">Tutor: ' + esc(a.tutor) + "</div>" : "") + "</div>" +
          (pasada && c.estado !== "cancelada" ? '<div class="row att" role="group" aria-label="Asistencia"><button class="chip si" data-act="asis" data-v="asistio" data-id="' + ca.id + '" aria-pressed="' + (ca.asistencia === "asistio") + '">Vino</button><button class="chip no" data-act="asis" data-v="falta" data-id="' + ca.id + '" aria-pressed="' + (ca.asistencia === "falta") + '">Faltó</button></div>' : "") +
          rec + (c.estado === "programada" && c.fecha >= RC.today() && a.telefono ? '<a class="icon" style="color:#1FA855" target="_blank" rel="noopener" href="' + esc(RC.wa(a.telefono, textoRecordatorio(c, a, ca))) + '" aria-label="Recordatorio por WhatsApp a ' + esc(destinatario(a)) + '">' + WA_ICON + "</a>" : "") + "</div>";
      }).join("") + (alumnos.length ? "" : '<p class="muted small">Sin alumnos.</p>') + "</article>";
  }
  function textoRecordatorio(c, a, ca) {
    var cuando = c.fecha === RC.addDays(RC.today(), 1) ? "mañana, " + RC.flong(c.fecha) : c.fecha === RC.today() ? "hoy" : "el " + RC.flong(c.fecha);
    var quien = a.tutor && a.tutor.trim() ? "la clase de " + (c.instrumento || "música").toLowerCase() + " de " + RC.first(a.nombre) : "tu clase de " + (c.instrumento || "música").toLowerCase();
    return "Hola " + destinatario(a) + ", te recordamos " + quien + " " + cuando + " a las " + RC.hhmm(c.hora) + ".\n\n" +
      "¿Vas a poder venir? Responde con un toque aquí:\n" + confirmUrl(ca.token) + "\n\n" + (S.ajustes.escuela || "Escuela de Música Roberto Carballo");
  }

  async function recordatorios() {
    var man = RC.addDays(RC.today(), 1);
    var cls = await RC.q(sb.from("clases").select("*, clase_alumnos!clase_id(*)").eq("fecha", man).eq("estado", "programada").order("hora"));
    var items = [];
    cls.forEach(function (c) { (c.clase_alumnos || []).forEach(function (ca) { var a = alumnoById(ca.alumno_id); if (a) items.push({ c: c, a: a, ca: ca }); }); });
    openDialog('<div class="body"><h2>Recordatorios de mañana</h2><p class="muted small">' + RC.cap(RC.flong(man)) + '. Pulsa cada botón: se abre WhatsApp con el mensaje listo.</p><div class="list">' +
      (items.length ? items.map(function (x) {
        return '<div class="spread card" style="padding:.6rem .8rem"><div><b>' + RC.hhmm(x.c.hora) + " · " + esc(x.a.nombre) + "</b>" + (x.ca.respuesta ? " <span class=\"badge " + (x.ca.respuesta === "si" ? "ok" : "bad") + "\">" + (x.ca.respuesta === "si" ? "Asistirá" : "No asistirá") + "</span>" : "") +
          '<div class="muted small">' + esc(profName(x.c.profesor_id)) + "</div></div>" +
          (x.a.telefono ? '<a class="btn wa sm" target="_blank" rel="noopener" href="' + esc(RC.wa(x.a.telefono, textoRecordatorio(x.c, x.a, x.ca))) + '">' + WA_ICON + " Enviar</a>" : '<span class="muted small">Sin teléfono</span>') + "</div>";
      }).join("") : '<p class="empty">Mañana no hay clases.</p>') + '</div><div class="foot"><button class="ghost" data-close>Cerrar</button></div></div>');
  }

  function alumnosPicker(selected, profId) {
    var lista = S.alumnos.filter(function (a) { return a.activo || selected.indexOf(a.id) > -1; }).slice();
    lista.sort(function (a, b) {
      var pa = a.profesor_id === profId ? 0 : 1, pb = b.profesor_id === profId ? 0 : 1;
      return pa - pb || a.nombre.localeCompare(b.nombre, "es");
    });
    return '<input type="search" placeholder="Buscar alumno…" data-filter-picker aria-label="Buscar alumno"><div class="picker">' + (lista.length ? lista.map(function (a) {
      return '<label class="check" data-n="' + esc(a.nombre.toLowerCase()) + '"><input type="checkbox" name="alumnos" value="' + a.id + '"' + (selected.indexOf(a.id) > -1 ? " checked" : "") + "><span>" + esc(a.nombre) +
        ' <span class="muted small">' + esc([a.instrumento, a.profesor_id ? profName(a.profesor_id) : ""].filter(Boolean).join(" · ")) + "</span></span></label>";
    }).join("") : '<p class="muted small">Aún no hay alumnos.</p>') + "</div>";
  }
  function bindPicker() {
    var f = dlg.querySelector("[data-filter-picker]");
    if (f) f.oninput = function () {
      var q = f.value.toLowerCase();
      dlg.querySelectorAll(".picker label").forEach(function (l) { l.classList.toggle("hidden", l.dataset.n.indexOf(q) < 0); });
    };
  }
  function arr(v) { return v == null ? [] : [].concat(v); }

  function nuevaSerie() {
    var hoy = RC.today();
    openDialog('<form class="stack"><h2>Nueva clase semanal</h2><p class="muted small">Se repite cada semana hasta la fecha final.</p><div class="grid">' +
      field("Profesor", '<select name="profesor_id" required>' + profOptions("", "Elige…") + "</select>") +
      field("Instrumento", '<select name="instrumento">' + instOptions("") + "</select>") +
      field("Tipo", '<select name="modalidad"><option value="individual">Individual</option><option value="grupal">Grupal</option></select>') +
      inp("Primer día", "desde", hoy, "date", "required") + inp("Hora", "hora", "17:00", "time", "required") +
      inp("Duración (min)", "duracion", 60, "number", 'min="15" step="5" required') + inp("Hasta", "hasta", S.ajustes.fin_curso || RC.addDays(hoy, 180), "date", "required") +
      "</div><div><b>Alumnos</b>" + alumnosPicker([], "") + '</div><div class="foot"><button class="ghost" type="button" data-close>Cancelar</button><button class="btn" type="submit">Crear clases</button></div></form>',
      async function (d) {
        if (d.hasta < d.desde) throw new Error("La fecha final es anterior al primer día.");
        var s = await RC.q(sb.from("series").insert({
          profesor_id: d.profesor_id, instrumento: d.instrumento, modalidad: d.modalidad, dia_semana: RC.isoDow(d.desde),
          hora: d.hora, duracion: +d.duracion, desde: d.desde, hasta: d.hasta
        }).select().single());
        var al = arr(d.alumnos);
        if (al.length) await RC.q(sb.from("series_alumnos").insert(al.map(function (id) { return { serie_id: s.id, alumno_id: id }; })));
        var n = await RC.q(sb.rpc("serie_generar", { p_serie: s.id }));
        S.semana = RC.monday(d.desde);
        RC.toast(n + " clases creadas");
        await refresh();
      });
    bindPicker();
  }

  function nuevaSuelta(pre) {
    pre = pre || {};
    openDialog('<form class="stack"><h2>' + (pre.recupera ? "Reprogramar clase" : "Nueva clase suelta") + '</h2><div class="grid">' +
      inp("Día", "fecha", pre.fecha || RC.today(), "date", "required") + inp("Hora", "hora", pre.hora || "17:00", "time", "required") +
      inp("Duración (min)", "duracion", pre.duracion || 60, "number", 'min="15" step="5" required') +
      field("Profesor", '<select name="profesor_id" required>' + profOptions(pre.profesor_id || "", "Elige…") + "</select>") +
      field("Instrumento", '<select name="instrumento">' + instOptions(pre.instrumento || "") + "</select>") +
      (pre.recupera ? "" : inp("Precio por alumno (€)", "precio", "", "text", 'inputmode="decimal" required')) +
      "</div>" + (pre.recupera ? '<p class="small">Alumno: <b>' + esc((alumnoById(pre.alumno_id) || {}).nombre) + "</b>. No se cobra aparte.</p>" : "<div><b>Alumnos</b>" + alumnosPicker([], "") + '</div><p class="muted small">Se crea un cobro por alumno, con su factura, y cuenta en el pago al profesor.</p>') +
      inp("Notas", "notas", "", "text") +
      '<div class="foot"><button class="ghost" type="button" data-close>Cancelar</button><button class="btn" type="submit">Guardar</button></div></form>',
      async function (d) {
        var al = pre.recupera ? [pre.alumno_id] : arr(d.alumnos);
        if (!al.length) throw new Error("Elige al menos un alumno.");
        var precio = pre.recupera ? null : RC.num(d.precio);
        if (!pre.recupera && precio == null) throw new Error("Pon el precio.");
        var c = await RC.q(sb.from("clases").insert({
          fecha: d.fecha, hora: d.hora, duracion: +d.duracion, profesor_id: d.profesor_id, instrumento: d.instrumento,
          modalidad: al.length > 1 ? "grupal" : "individual", tipo: pre.recupera ? "recuperacion" : "suelta", precio: precio, notas: d.notas
        }).select().single());
        await RC.q(sb.from("clase_alumnos").insert(al.map(function (id) { return { clase_id: c.id, alumno_id: id }; })));
        if (pre.recupera) {
          await RC.q(sb.from("clase_alumnos").update({ recuperada_en: c.id }).eq("id", pre.ca_id));
        } else {
          await RC.q(sb.from("pagos").insert(al.map(function (id) {
            var a = alumnoById(id);
            return { alumno_id: id, alumno_nombre: a.nombre, profesor_id: d.profesor_id, clase_id: c.id, tipo: "suelta",
              concepto: "Clase suelta de " + (d.instrumento || "música").toLowerCase() + " · " + RC.fdate(d.fecha), mes: d.fecha.slice(0, 7), importe: precio };
          })));
        }
        S.semana = RC.monday(d.fecha);
        RC.toast(pre.recupera ? "Clase reprogramada" : "Clase suelta creada");
        await render();
      });
    bindPicker();
  }

  function editClase(id) {
    var c = S.clases.find(function (x) { return x.id === id; });
    var dentro = (c.clase_alumnos || []).map(function (x) { return x.alumno_id; });
    var esSerie = !!c.serie_id;
    openDialog('<form class="stack"><h2>Editar clase</h2><div class="grid">' +
      inp("Día", "fecha", c.fecha, "date", "required") + inp("Hora", "hora", RC.hhmm(c.hora), "time", "required") +
      inp("Duración (min)", "duracion", c.duracion, "number", 'min="15" step="5" required') +
      field("Profesor", '<select name="profesor_id">' + profOptions(c.profesor_id, "Sin profesor") + "</select>") +
      field("Instrumento", '<select name="instrumento">' + instOptions(c.instrumento) + "</select>") +
      field("Estado", '<select name="estado"><option value="programada"' + (c.estado === "programada" ? " selected" : "") + '>Programada</option><option value="hecha"' + (c.estado === "hecha" ? " selected" : "") + '>Hecha</option><option value="cancelada"' + (c.estado === "cancelada" ? " selected" : "") + ">Cancelada</option></select>") +
      "</div>" + inp("Notas", "notas", c.notas, "text") +
      "<div><b>Alumnos</b>" + alumnosPicker(dentro, c.profesor_id) + "</div>" +
      (esSerie ? '<fieldset class="card stack" style="border:0"><b>Aplicar los cambios a…</b><label class="check"><input type="radio" name="alcance" value="una" checked> Solo esta clase</label><label class="check"><input type="radio" name="alcance" value="siguientes"> Esta y las siguientes</label></fieldset>' : "") +
      '<div class="foot"><button class="ghost danger" type="submit" value="borrar" formnovalidate>Borrar</button><span style="flex:1"></span><button class="ghost" type="button" data-close>Cancelar</button><button class="btn" type="submit" value="ok">Guardar</button></div></form>',
      async function (d, btn) {
        var todas = d.alcance === "siguientes";
        var nuevos = arr(d.alumnos);
        var añadir = nuevos.filter(function (x) { return dentro.indexOf(x) < 0; });
        var quitar = dentro.filter(function (x) { return nuevos.indexOf(x) < 0; });
        if (btn && btn.value === "borrar") {
          if (esSerie) {
            if (!(await confirmar(todas ? "¿Borrar esta clase y todas las siguientes de la serie? Las ya dadas se quedan." : "¿Cancelar solo esta clase? Quedará marcada como cancelada.", todas ? "Borrar" : "Cancelar clase"))) return false;
            if (todas) await RC.q(sb.rpc("serie_borrar", { p_serie: c.serie_id, p_desde: c.fecha }));
            else await RC.q(sb.from("clases").update({ estado: "cancelada" }).eq("id", c.id));
          } else {
            if (!(await confirmar("¿Borrar esta clase? Los cobros sin pagar de esta clase también se borran.", "Borrar"))) return false;
            await RC.q(sb.from("pagos").delete().eq("clase_id", c.id).eq("pagado", false));
            await RC.q(sb.from("clases").delete().eq("id", c.id));
          }
          RC.toast("Hecho"); await refresh(); return;
        }
        if (esSerie && todas) {
          var s = S.series.find(function (x) { return x.id === c.serie_id; }) || {};
          await RC.q(sb.rpc("serie_editar", { p_serie: c.serie_id, p_desde: c.fecha, p_dia: RC.isoDow(d.fecha), p_hora: d.hora, p_duracion: +d.duracion,
            p_profesor: d.profesor_id || null, p_instrumento: d.instrumento, p_hasta: s.hasta || S.ajustes.fin_curso }));
          // la serie puede haber cambiado de id: busca la que cubre la fecha nueva
          await loadBase();
          var serie = S.series.filter(function (x) { return x.desde <= d.fecha && x.hasta >= d.fecha && x.dia_semana === RC.isoDow(d.fecha) && RC.hhmm(x.hora) === d.hora; })
            .sort(function (a, b) { return a.creado < b.creado ? 1 : -1; })[0];
          var sid = serie ? serie.id : c.serie_id;
          for (var i = 0; i < añadir.length; i++) await RC.q(sb.rpc("serie_anadir_alumno", { p_serie: sid, p_alumno: añadir[i], p_desde: d.fecha }));
          for (var j = 0; j < quitar.length; j++) await RC.q(sb.rpc("serie_quitar_alumno", { p_serie: sid, p_alumno: quitar[j], p_desde: d.fecha }));
          if (d.estado !== "programada" || d.notas !== (c.notas || "")) {
            await RC.q(sb.from("clases").update({ estado: d.estado, notas: d.notas }).eq("serie_id", sid).eq("fecha", d.fecha));
          }
        } else {
          await RC.q(sb.from("clases").update({ fecha: d.fecha, hora: d.hora, duracion: +d.duracion, profesor_id: d.profesor_id || null, instrumento: d.instrumento, estado: d.estado, notas: d.notas }).eq("id", c.id));
          if (añadir.length) await RC.q(sb.from("clase_alumnos").insert(añadir.map(function (x) { return { clase_id: c.id, alumno_id: x }; })));
          if (quitar.length) await RC.q(sb.from("clase_alumnos").delete().eq("clase_id", c.id).in("alumno_id", quitar));
          if (c.tipo === "suelta" && añadir.length) {
            await RC.q(sb.from("pagos").insert(añadir.map(function (x) {
              var a = alumnoById(x);
              return { alumno_id: x, alumno_nombre: a.nombre, profesor_id: d.profesor_id || null, clase_id: c.id, tipo: "suelta",
                concepto: "Clase suelta de " + (d.instrumento || "música").toLowerCase() + " · " + RC.fdate(d.fecha), mes: d.fecha.slice(0, 7), importe: c.precio || 0 };
            })));
          }
          if (c.tipo === "suelta" && quitar.length) await RC.q(sb.from("pagos").delete().eq("clase_id", c.id).eq("pagado", false).in("alumno_id", quitar));
        }
        S.semana = RC.monday(d.fecha);
        RC.toast("Guardado");
        await refresh();
      });
    bindPicker();
  }

  // ================= ALUMNOS =================
  function vAlumnos() {
    var q = S.alumnoBusca.toLowerCase();
    var lista = S.alumnos.filter(function (a) {
      return (S.verBajas ? !a.activo : a.activo) && (!q || (a.nombre + " " + a.tutor + " " + a.telefono + " " + a.instrumento).toLowerCase().indexOf(q) > -1);
    });
    var html = '<div class="spread"><h2>Alumnos <span class="muted small">(' + S.alumnos.filter(function (a) { return a.activo; }).length + ' activos)</span></h2><button class="btn" data-act="nuevoAlumno">+ Alumno</button></div>' +
      '<div class="toolbar"><input type="search" id="alumnoBusca" placeholder="Buscar por nombre, tutor o teléfono" value="' + esc(S.alumnoBusca) + '" aria-label="Buscar alumno">' +
      '<button class="chip" data-act="bajas" aria-pressed="' + S.verBajas + '">Ver bajas</button></div>';
    if (!lista.length) return html + '<p class="empty">' + (S.alumnos.length ? "Nadie coincide con la búsqueda." : "Aún no hay alumnos. Pulsa «+ Alumno».") + "</p>";
    var grupos = {};
    lista.forEach(function (a) { var k = a.profesor_id || ""; (grupos[k] = grupos[k] || []).push(a); });
    var orden = S.profesores.map(function (p) { return p.id; }).filter(function (id) { return grupos[id]; });
    if (grupos[""]) orden.push("");
    orden.forEach(function (pid) {
      var gs = grupos[pid], porInst = {};
      gs.forEach(function (a) { var k = a.instrumento || "Sin instrumento"; (porInst[k] = porInst[k] || []).push(a); });
      html += '<section class="group"><h3>' + esc(pid ? profName(pid) : "Sin profesor") + ' <span class="badge grey">' + gs.length + "</span></h3>";
      Object.keys(porInst).sort(function (a, b) { return a.localeCompare(b, "es"); }).forEach(function (inst) {
        html += '<div class="sub">' + esc(inst) + '</div><div class="people">' + porInst[inst].map(function (a) {
          var ss = seriesDeAlumno(a.id);
          return '<button class="card person" data-act="editAlumno" data-id="' + a.id + '"><b>' + esc(a.nombre) + "</b>" +
            '<span class="muted small">' + (a.tutor ? "Tutor: " + esc(a.tutor) + " · " : "") + esc(a.telefono || "sin teléfono") + "</span><br>" +
            '<span class="small">' + (a.modalidad === "grupal" ? "Grupal" : "Individual") + " · " + eur(cuotaDe(a)) + "/mes</span>" +
            (ss.length ? '<br><span class="small muted">' + ss.map(function (s) { return RC.cap(RC.DIAS[s.dia_semana - 1]) + " " + RC.hhmm(s.hora); }).join(", ") + "</span>" : "") +
            (a.consentimiento ? "" : ' <span class="badge">Falta consentimiento</span>') + "</button>";
        }).join("") + "</div>";
      });
      html += "</section>";
    });
    return html;
  }

  function alumnoForm(a) {
    var nuevo = !a; a = a || { modalidad: "individual", activo: true };
    var ss = nuevo ? [] : seriesDeAlumno(a.id);
    var otras = S.series.filter(function (s) { return s.hasta >= RC.today() && ss.indexOf(s) < 0; });
    openDialog('<form class="stack"><h2>' + (nuevo ? "Nuevo alumno" : "Editar alumno") + '</h2><div class="grid">' +
      inp("Nombre y apellidos", "nombre", a.nombre, "text", "required") +
      inp("Padre, madre o tutor (si es menor)", "tutor", a.tutor) +
      inp("Teléfono (WhatsApp)", "telefono", a.telefono, "tel", 'inputmode="tel"') +
      field("Profesor", '<select name="profesor_id">' + profOptions(a.profesor_id, "Sin profesor") + "</select>") +
      field("Instrumento", '<select name="instrumento">' + instOptions(a.instrumento) + "</select>") +
      field("Tipo de clase", '<select name="modalidad"><option value="individual"' + (a.modalidad === "individual" ? " selected" : "") + '>Individual</option><option value="grupal"' + (a.modalidad === "grupal" ? " selected" : "") + ">Grupal</option></select>") +
      inp("Cuota mensual (vacío = la normal)", "cuota", a.cuota, "text", 'inputmode="decimal" placeholder="' + esc(String(a.modalidad === "grupal" ? S.ajustes.cuota_grupal : S.ajustes.cuota_individual)) + '"') +
      "</div>" + inp("Notas", "notas", a.notas) +
      '<label class="check"><input type="checkbox" name="consentimiento"' + (a.consentimiento ? " checked disabled" : " required") + '><span>El alumno (o su tutor) acepta que la escuela guarde sus datos para gestionar las clases y los pagos.' +
      (a.consentimiento ? ' <span class="muted small">Aceptado el ' + RC.fdate(a.consentimiento) + "</span>" : "") + "</span></label>" +
      (nuevo ? "" : '<label class="check"><input type="checkbox" name="activo"' + (a.activo ? " checked" : "") + "><span>Alumno activo (desmarca para darle de baja)</span></label>" +
        '<div class="card stack"><b>Clases fijas</b>' + (ss.length ? ss.map(function (s) {
          return '<div class="spread"><span>' + esc(serieTexto(s)) + '</span><button type="button" class="ghost sm danger" data-quitar-serie="' + s.id + '">Quitar</button></div>';
        }).join("") : '<p class="muted small">No tiene clases fijas.</p>') +
        (otras.length ? '<div class="row"><select id="addSerie" style="flex:1"><option value="">Añadir a una clase que se repite…</option>' + otras.map(function (s) {
          return '<option value="' + s.id + '">' + esc(serieTexto(s)) + "</option>";
        }).join("") + '</select><button type="button" class="ghost sm" data-add-serie>Añadir desde hoy</button></div>' : "") + "</div>") +
      '<div class="foot">' + (nuevo ? "" : '<button class="ghost danger" type="submit" value="borrar" formnovalidate>Borrar</button><span style="flex:1"></span>') +
      '<button class="ghost" type="button" data-close>Cancelar</button><button class="btn" type="submit" value="ok">Guardar</button></div></form>',
      async function (d, btn) {
        if (btn && btn.value === "borrar") {
          if (!(await confirmar("¿Borrar a " + a.nombre + " para siempre? Si solo deja la escuela, mejor desmarca «Alumno activo». Sus pagos se conservan.", "Borrar"))) return false;
          await RC.q(sb.from("alumnos").delete().eq("id", a.id));
          RC.toast("Alumno borrado"); await refresh(); return;
        }
        var row = { nombre: d.nombre.trim(), tutor: (d.tutor || "").trim(), telefono: (d.telefono || "").trim(), profesor_id: d.profesor_id || null,
          instrumento: d.instrumento, modalidad: d.modalidad, cuota: RC.num(d.cuota), notas: d.notas || "" };
        if (nuevo) { row.consentimiento = new Date().toISOString(); await RC.q(sb.from("alumnos").insert(row)); }
        else {
          row.activo = !!d.activo;
          if (!a.consentimiento && d.consentimiento) row.consentimiento = new Date().toISOString();
          await RC.q(sb.from("alumnos").update(row).eq("id", a.id));
          if (!row.activo && a.activo) {
            var fijas = seriesDeAlumno(a.id);
            for (var i = 0; i < fijas.length; i++) await RC.q(sb.rpc("serie_quitar_alumno", { p_serie: fijas[i].id, p_alumno: a.id, p_desde: RC.today() }));
          }
        }
        RC.toast("Guardado"); await refresh();
      });
    dlg.querySelectorAll("[data-quitar-serie]").forEach(function (b) {
      b.onclick = function () {
        run(b, async function () {
          await RC.q(sb.rpc("serie_quitar_alumno", { p_serie: b.dataset.quitarSerie, p_alumno: a.id, p_desde: RC.today() }));
          await loadBase(); RC.toast("Quitado de las clases desde hoy"); alumnoForm(alumnoById(a.id));
        });
      };
    });
    var add = dlg.querySelector("[data-add-serie]");
    if (add) add.onclick = function () {
      var sid = $("#addSerie").value; if (!sid) return;
      run(add, async function () {
        await RC.q(sb.rpc("serie_anadir_alumno", { p_serie: sid, p_alumno: a.id, p_desde: RC.today() }));
        await loadBase(); RC.toast("Añadido a las clases desde hoy"); alumnoForm(alumnoById(a.id));
      });
    };
  }

  // ================= PAGOS =================
  function vPagos() {
    var q = S.pagoBusca.toLowerCase();
    var P = S.pagos.filter(function (p) {
      return (S.pagoFiltro === "todos" || (S.pagoFiltro === "pagados") === !!p.pagado) && (!q || (p.alumno_nombre + " " + p.concepto + " " + (p.factura || "")).toLowerCase().indexOf(q) > -1);
    });
    var cob = S.pagos.filter(function (p) { return p.pagado; }).reduce(function (s, p) { return s + Number(p.importe); }, 0);
    var pen = S.pagos.filter(function (p) { return !p.pagado; }).reduce(function (s, p) { return s + Number(p.importe); }, 0);
    var copia = null; try { copia = localStorage.getItem("rc-copia"); } catch (e) {}
    var aviso = (!copia || (Date.now() - Number(copia)) > 31 * 864e5) ? '<p class="card small" style="background:var(--warn-bg)">Hace más de un mes que no descargas la copia de seguridad. <button class="ghost sm" data-act="copia">Descargar ahora</button></p>' : "";
    var html = aviso + '<div class="spread"><h2>Pagos</h2><div class="row"><button class="ghost" data-act="nuevoCobro">+ Cobro</button><button class="btn" data-act="generar">Generar cobros del mes</button></div></div>' +
      '<div class="toolbar"><select id="mes" aria-label="Mes">' + RC.monthOptions(S.mes) + '</select><input type="search" id="pagoBusca" placeholder="Buscar alumno, concepto o factura" value="' + esc(S.pagoBusca) + '" aria-label="Buscar pago"></div>' +
      '<div class="stats"><div class="stat"><b>' + eur(cob) + '</b><span>Cobrado en ' + RC.mname(S.mes) + '</span></div><div class="stat"><b>' + eur(pen) + '</b><span>Pendiente</span></div><div class="stat"><b>' + S.pagos.length + '</b><span>Cobros del mes</span></div></div>' +
      '<div class="toolbar">' + [["todos", "Todos"], ["pendientes", "Pendientes"], ["pagados", "Pagados"]].map(function (c) {
        return '<button class="chip" data-act="pf" data-v="' + c[0] + '" aria-pressed="' + (S.pagoFiltro === c[0]) + '">' + c[1] + "</button>";
      }).join("") + "</div>";
    if (!P.length) return html + '<p class="empty">' + (S.pagos.length ? "Nada coincide." : "No hay cobros en " + RC.mname(S.mes) + ". Pulsa «Generar cobros del mes».") + "</p>";
    var grupos = {};
    P.forEach(function (p) { var k = p.profesor_id || ""; (grupos[k] = grupos[k] || []).push(p); });
    var orden = S.profesores.map(function (p) { return p.id; }).filter(function (id) { return grupos[id]; });
    if (grupos[""]) orden.push("");
    orden.forEach(function (pid) {
      html += '<section class="group"><h3>' + esc(pid ? profName(pid) : "Sin profesor") + '</h3><div class="list">' + grupos[pid].map(function (p) {
        return '<article class="card spread"><div><b>' + esc(p.alumno_nombre) + "</b> " + (p.pagado ? '<span class="badge ok">Pagado</span>' : '<span class="badge">Pendiente</span>') +
          (p.tipo === "suelta" ? ' <span class="badge grey">Suelta</span>' : "") + '<div class="muted small">' + esc(p.concepto) + (p.pagado ? " · " + RC.fdate(p.fecha_pago) + (p.metodo ? " · " + esc(p.metodo) : "") : "") + (p.factura ? " · Factura " + esc(p.factura) : "") + "</div></div>" +
          '<div class="row"><b>' + eur(p.importe) + "</b>" +
          (p.pagado ? '<button class="btn sm dark" data-act="factura" data-id="' + p.id + '">Factura</button>' : '<button class="btn sm" data-act="cobrar" data-id="' + p.id + '">Cobrar</button>') +
          '<button class="ghost sm" data-act="editPago" data-id="' + p.id + '">Editar</button></div></article>';
      }).join("") + "</div></section>";
    });
    return html;
  }

  function cobrar(p) {
    openDialog('<form class="stack"><h2>Cobrar</h2><p><b>' + esc(p.alumno_nombre) + "</b><br>" + esc(p.concepto) + "<br><b>" + eur(p.importe) + '</b></p><div class="grid">' +
      inp("Fecha de pago", "fecha_pago", RC.today(), "date", "required") +
      field("Forma de pago", '<select name="metodo"><option>Efectivo</option><option>Bizum</option><option>Transferencia</option><option>Tarjeta</option></select>') +
      '</div><div class="foot"><button class="ghost" type="button" data-close>Cancelar</button><button class="btn" type="submit">Marcar pagado y hacer factura</button></div></form>',
      async function (d) {
        await RC.q(sb.from("pagos").update({ pagado: true, fecha_pago: d.fecha_pago, metodo: d.metodo }).eq("id", p.id));
        await RC.q(sb.rpc("emitir_factura", { p_pago: p.id }));
        await loadPagos();
        render();
        factura(S.pagos.find(function (x) { return x.id === p.id; }));
        return false;
      });
  }

  function editPago(p) {
    var nuevo = !p; p = p || { mes: S.mes, tipo: "otro", importe: "" };
    var opts = S.alumnos.filter(function (a) { return a.activo || a.id === p.alumno_id; }).map(function (a) {
      return '<option value="' + a.id + '"' + (a.id === p.alumno_id ? " selected" : "") + ">" + esc(a.nombre) + "</option>";
    }).join("");
    openDialog('<form class="stack"><h2>' + (nuevo ? "Nuevo cobro" : "Editar cobro") + '</h2><div class="grid">' +
      field("Alumno", '<select name="alumno_id" required><option value="">Elige…</option>' + opts + "</select>") +
      inp("Concepto", "concepto", p.concepto, "text", "required") + inp("Importe (€)", "importe", p.importe, "text", 'inputmode="decimal" required') +
      field("Mes", '<select name="mes" required>' + RC.monthOptions(p.mes) + "</select>") +
      (p.pagado ? inp("Fecha de pago", "fecha_pago", p.fecha_pago, "date") : "") + "</div>" +
      (p.pagado ? '<label class="check"><input type="checkbox" name="pendiente"><span>Volver a marcar como pendiente</span></label>' : "") +
      '<div class="foot">' + (nuevo ? "" : '<button class="ghost danger" type="submit" value="borrar" formnovalidate>Borrar</button><span style="flex:1"></span>') +
      '<button class="ghost" type="button" data-close>Cancelar</button><button class="btn" type="submit" value="ok">Guardar</button></div></form>',
      async function (d, btn) {
        if (btn && btn.value === "borrar") {
          if (!(await confirmar("¿Borrar este cobro" + (p.factura ? " (tiene la factura " + p.factura + ")" : "") + "?", "Borrar"))) return false;
          await RC.q(sb.from("pagos").delete().eq("id", p.id)); RC.toast("Borrado"); await render(); return;
        }
        var a = alumnoById(d.alumno_id), imp = RC.num(d.importe);
        if (imp == null) throw new Error("El importe no es válido.");
        var row = { alumno_id: a.id, alumno_nombre: a.nombre, profesor_id: p.profesor_id || a.profesor_id, concepto: d.concepto, importe: imp, mes: d.mes };
        if (p.pagado) { row.fecha_pago = d.fecha_pago || p.fecha_pago; if (d.pendiente) { row.pagado = false; row.fecha_pago = null; } }
        if (nuevo) { row.tipo = "otro"; await RC.q(sb.from("pagos").insert(row)); }
        else await RC.q(sb.from("pagos").update(row).eq("id", p.id));
        RC.toast("Guardado"); await render();
      });
  }

  function facturaTexto(p, a) {
    var aj = S.ajustes, iva = Number(aj.iva) || 0, total = Number(p.importe);
    var lineas = ["*" + (aj.escuela || "Escuela de Música Roberto Carballo") + "*", "Factura nº " + p.factura + " · " + RC.fdate(p.factura_fecha || p.fecha_pago), "",
      "Alumno: " + p.alumno_nombre, "Concepto: " + p.concepto];
    if (iva > 0) {
      var base = total / (1 + iva / 100);
      lineas.push("Base: " + eur(base), "IVA (" + iva + " %): " + eur(total - base));
    }
    lineas.push("*Total: " + eur(total) + "*" + (iva > 0 ? " (IVA incluido)" : ""), "Pagado el " + RC.fdate(p.fecha_pago) + (p.metodo ? " · " + p.metodo : ""));
    var saludo = "Hola " + destinatario(a) + ", aquí tienes la factura" + (a && a.tutor ? " de " + RC.first(a.nombre) : "") + ". ¡Gracias!";
    return saludo + "\n\n" + lineas.join("\n");
  }

  async function facturaPDF(p) {
    await loadScript("vendor/jspdf.umd.min.js");
    var aj = S.ajustes, a = alumnoById(p.alumno_id) || {}, iva = Number(aj.iva) || 0, total = Number(p.importe);
    var doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4" }), y = 20;
    doc.setFillColor(30, 42, 74); doc.rect(0, 0, 210, 8, "F");
    doc.setFont("helvetica", "bold"); doc.setFontSize(18); doc.setTextColor(30, 42, 74);
    doc.text(aj.escuela || "Escuela de Música Roberto Carballo", 20, (y += 6));
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(80);
    [aj.nif ? "NIF: " + aj.nif : "", aj.direccion, aj.telefono, aj.correo].filter(Boolean).forEach(function (l) { doc.text(String(l), 20, (y += 5)); });
    doc.setFontSize(14); doc.setTextColor(224, 122, 47); doc.setFont("helvetica", "bold");
    doc.text("FACTURA", 190, 26, { align: "right" });
    doc.setFontSize(10); doc.setTextColor(30, 42, 74); doc.setFont("helvetica", "normal");
    doc.text("Nº " + p.factura, 190, 32, { align: "right" });
    doc.text("Fecha: " + RC.fdate(p.factura_fecha || p.fecha_pago), 190, 37, { align: "right" });
    y = Math.max(y, 40) + 12;
    doc.setFont("helvetica", "bold"); doc.text("Cliente", 20, y); doc.setFont("helvetica", "normal");
    doc.text(p.alumno_nombre + (a.tutor ? " (tutor: " + a.tutor + ")" : ""), 20, (y += 6));
    if (a.telefono) doc.text("Tel. " + a.telefono, 20, (y += 5));
    y += 12;
    doc.setFillColor(244, 239, 230); doc.rect(20, y - 5, 170, 8, "F");
    doc.setFont("helvetica", "bold"); doc.text("Concepto", 23, y); doc.text("Importe", 187, y, { align: "right" });
    doc.setFont("helvetica", "normal");
    var lines = doc.splitTextToSize(p.concepto || "", 130);
    y += 9; doc.text(lines, 23, y); doc.text(eur(iva > 0 ? total / (1 + iva / 100) : total), 187, y, { align: "right" });
    y += lines.length * 5 + 8;
    doc.setDrawColor(226, 218, 203); doc.line(110, y - 4, 190, y - 4);
    if (iva > 0) {
      var base = total / (1 + iva / 100);
      doc.text("Base imponible", 112, y); doc.text(eur(base), 187, y, { align: "right" }); y += 6;
      doc.text("IVA " + iva + " %", 112, y); doc.text(eur(total - base), 187, y, { align: "right" }); y += 6;
    }
    doc.setFont("helvetica", "bold"); doc.setFontSize(12);
    doc.text("TOTAL", 112, y + 2); doc.text(eur(total), 187, y + 2, { align: "right" });
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); y += 14;
    doc.text("Pagado el " + RC.fdate(p.fecha_pago) + (p.metodo ? " · " + p.metodo : ""), 20, y);
    if (aj.iban) doc.text("IBAN: " + aj.iban, 20, (y += 5));
    doc.setTextColor(120); doc.text("Gracias por confiar en nosotros.", 20, 280);
    return doc;
  }

  function factura(p) {
    var a = alumnoById(p.alumno_id);
    var texto = facturaTexto(p, a);
    var nombre = "Factura-" + p.factura + "-" + p.alumno_nombre.replace(/[^\wÀ-ÿ]+/g, "-") + ".pdf";
    var tel = a && a.telefono;
    openDialog('<div class="body stack"><h2>Factura ' + esc(p.factura) + '</h2><div class="pre">' + esc(texto) + "</div>" +
      (tel ? "" : '<p class="small" style="color:var(--bad)">Este alumno no tiene teléfono. Añádelo en Alumnos.</p>') +
      '<div class="row">' + (tel ? '<a class="btn wa" target="_blank" rel="noopener" href="' + esc(RC.wa(tel, texto)) + '">' + WA_ICON + " Enviar por WhatsApp</a>" : "") +
      '<button class="ghost" data-pdf="share">Compartir PDF</button><button class="ghost" data-pdf="down">Descargar PDF</button></div>' +
      '<p class="muted small">En el móvil, «Compartir PDF» te deja elegir WhatsApp y mandar el PDF directamente.</p>' +
      '<div class="foot"><button class="ghost" data-close>Cerrar</button></div></div>');
    dlg.querySelectorAll("[data-pdf]").forEach(function (b) {
      b.onclick = function () {
        run(b, async function () {
          var doc = await facturaPDF(p);
          if (b.dataset.pdf === "share") {
            var file = new File([doc.output("blob")], nombre, { type: "application/pdf" });
            if (navigator.canShare && navigator.canShare({ files: [file] })) {
              try { await navigator.share({ files: [file], title: "Factura " + p.factura }); } catch (e) { if (e.name !== "AbortError") throw e; }
              return;
            }
            RC.toast("Este dispositivo no permite compartir archivos. Se descarga el PDF.");
          }
          doc.save(nombre);
        });
      };
    });
  }

  // ================= PROFESORES =================
  function vProfesores() {
    var html = '<div class="spread"><h2>Profesores</h2><button class="btn" data-act="nuevoProf">+ Profesor</button></div>' +
      '<div class="toolbar"><select id="profMes" aria-label="Mes">' + RC.monthOptions(S.profMes) + '</select></div>';
    if (!S.profesores.length) return html + '<p class="empty">Añade a tus profesores para asignarles alumnos y clases.</p>';
    return html + '<div class="list">' + S.profesores.map(function (p) {
      var cobrado = S.pagosProf.filter(function (x) { return x.profesor_id === p.id && x.pagado; }).reduce(function (s, x) { return s + Number(x.importe); }, 0);
      var pend = S.pagosProf.filter(function (x) { return x.profesor_id === p.id && !x.pagado; }).reduce(function (s, x) { return s + Number(x.importe); }, 0);
      var pct = porcentajeDe(p), toca = cobrado * pct / 100;
      var liq = S.liquidaciones.filter(function (x) { return x.profesor_id === p.id; }).reduce(function (s, x) { return s + Number(x.importe); }, 0);
      var nAl = S.alumnos.filter(function (a) { return a.profesor_id === p.id && a.activo; }).length;
      var nCl = (S.clasesMes || []).filter(function (c) { return c.profesor_id === p.id && c.estado !== "cancelada"; }).length;
      return '<article class="card stack"><div class="spread"><div><h3 style="margin:0">' + esc(p.nombre) + (p.activo ? "" : ' <span class="badge grey">Inactivo</span>') + '</h3><span class="muted small">' + nAl + " alumnos · " + nCl + " clases en " + RC.mname(S.profMes) + "</span></div>" +
        '<button class="ghost sm" data-act="editProf" data-id="' + p.id + '">Editar</button></div>' +
        '<div class="stats" style="margin:0"><div class="stat"><b>' + eur(cobrado) + '</b><span>Cobrado de sus alumnos</span></div><div class="stat"><b>' + eur(toca) + "</b><span>Le toca (" + pct + ' %)</span></div><div class="stat"><b>' + eur(liq) + '</b><span>Ya pagado</span></div><div class="stat"><b>' + eur(Math.max(toca - liq, 0)) + "</b><span>Falta por pagar</span></div></div>" +
        (pend ? '<p class="muted small">Aún quedan ' + eur(pend) + " por cobrar de sus alumnos este mes.</p>" : "") +
        '<div class="row"><button class="btn sm" data-act="liquidar" data-id="' + p.id + '" data-v="' + Math.max(toca - liq, 0).toFixed(2) + '">Registrar pago</button>' +
        (p.telefono ? '<a class="btn wa sm" target="_blank" rel="noopener" href="' + esc(RC.wa(p.telefono, hojaTexto(p, cobrado, pct, toca, liq, nCl))) + '">' + WA_ICON + " Hoja de pago</a>" : "") +
        '<button class="ghost sm" data-act="acceso" data-id="' + p.id + '">Acceso del profesor</button></div></article>';
    }).join("") + "</div>";
  }
  function hojaTexto(p, cobrado, pct, toca, liq, nCl) {
    return "Hola " + RC.first(p.nombre) + ", este es tu resumen de " + RC.mname(S.profMes) + ":\n\n" +
      "Clases: " + nCl + "\nCobrado de tus alumnos: " + eur(cobrado) + "\nTu parte (" + pct + " %): " + eur(toca) + "\nYa pagado: " + eur(liq) + "\n*Pendiente: " + eur(Math.max(toca - liq, 0)) + "*\n\n" +
      (S.ajustes.escuela || "Escuela de Música Roberto Carballo");
  }
  function profForm(p) {
    var nuevo = !p; p = p || { activo: true };
    openDialog('<form class="stack"><h2>' + (nuevo ? "Nuevo profesor" : "Editar profesor") + '</h2><div class="grid">' +
      inp("Nombre", "nombre", p.nombre, "text", "required") + inp("Teléfono (WhatsApp)", "telefono", p.telefono, "tel") +
      inp("Su porcentaje (vacío = " + (S.ajustes.porcentaje_profesor || 0) + " %)", "porcentaje", p.porcentaje, "text", 'inputmode="decimal"') + "</div>" +
      (nuevo ? "" : '<label class="check"><input type="checkbox" name="activo"' + (p.activo ? " checked" : "") + "><span>Profesor activo</span></label>") +
      '<div class="foot">' + (nuevo ? "" : '<button class="ghost danger" type="submit" value="borrar" formnovalidate>Borrar</button><span style="flex:1"></span>') +
      '<button class="ghost" type="button" data-close>Cancelar</button><button class="btn" type="submit" value="ok">Guardar</button></div></form>',
      async function (d, btn) {
        if (btn && btn.value === "borrar") {
          if (!(await confirmar("¿Borrar a " + p.nombre + "? Sus alumnos quedarán sin profesor. Si ya no da clase, mejor desmárcalo como activo.", "Borrar"))) return false;
          await RC.q(sb.from("profesores").delete().eq("id", p.id)); RC.toast("Borrado"); await refresh(); return;
        }
        var row = { nombre: d.nombre.trim(), telefono: (d.telefono || "").trim(), porcentaje: RC.num(d.porcentaje) };
        if (nuevo) await RC.q(sb.from("profesores").insert(row));
        else { row.activo = !!d.activo; await RC.q(sb.from("profesores").update(row).eq("id", p.id)); }
        RC.toast("Guardado"); await refresh();
      });
  }
  function acceso(p) {
    var url = profUrl(p.codigo);
    var texto = "Hola " + RC.first(p.nombre) + ", aquí puedes ver tus alumnos, tus clases y lo que te toca cobrar:\n" + url + "\n\nTu código: " + p.codigo + "\n(No lo compartas con nadie.)";
    openDialog('<div class="body stack"><h2>Acceso de ' + esc(p.nombre) + '</h2><p>Código personal:</p><p style="font-size:1.6rem;font-weight:700;letter-spacing:.12em">' + esc(p.codigo) + '</p><p class="small muted">Enlace: ' + esc(url) + "</p>" +
      '<div class="row">' + (p.telefono ? '<a class="btn wa" target="_blank" rel="noopener" href="' + esc(RC.wa(p.telefono, texto)) + '">' + WA_ICON + " Enviar por WhatsApp</a>" : "") +
      '<button class="ghost" data-copy>Copiar enlace</button><button class="ghost danger" data-newcode>Cambiar código</button></div>' +
      '<p class="muted small">Cambia el código si un profesor deja la escuela o lo ha compartido. El código viejo deja de funcionar.</p><div class="foot"><button class="ghost" data-close>Cerrar</button></div></div>');
    dlg.querySelector("[data-copy]").onclick = function () {
      navigator.clipboard.writeText(url).then(function () { RC.toast("Enlace copiado"); }, function () { RC.toast(url, 6000); });
    };
    dlg.querySelector("[data-newcode]").onclick = function (ev) {
      var b = ev.currentTarget;
      run(b, async function () {
        var c = Array.from(crypto.getRandomValues(new Uint8Array(5))).map(function (x) { return x.toString(16).padStart(2, "0"); }).join("").toUpperCase();
        await RC.q(sb.from("profesores").update({ codigo: c }).eq("id", p.id));
        await loadBase(); acceso(profById(p.id)); RC.toast("Código nuevo creado");
      });
    };
  }
  function liquidar(p, sugerido) {
    openDialog('<form class="stack"><h2>Pago a ' + esc(p.nombre) + "</h2><p class=\"muted small\">" + RC.cap(RC.mname(S.profMes)) + '</p><div class="grid">' +
      inp("Importe (€)", "importe", sugerido, "text", 'inputmode="decimal" required') + inp("Fecha", "fecha", RC.today(), "date", "required") + "</div>" + inp("Notas", "notas", "") +
      '<div class="foot"><button class="ghost" type="button" data-close>Cancelar</button><button class="btn" type="submit">Guardar pago</button></div></form>',
      async function (d) {
        var imp = RC.num(d.importe); if (imp == null) throw new Error("El importe no es válido.");
        await RC.q(sb.from("liquidaciones").insert({ profesor_id: p.id, mes: S.profMes, importe: imp, fecha: d.fecha, notas: d.notas }));
        RC.toast("Pago guardado"); await render();
      });
  }

  // ================= AJUSTES =================
  function vAjustes() {
    var a = S.ajustes;
    return '<h2>Ajustes</h2><div class="stack">' +
      '<form class="card stack" id="fEscuela"><h3>Datos de la escuela (salen en las facturas)</h3><div class="grid">' +
      inp("Nombre", "escuela", a.escuela) + inp("NIF / CIF", "nif", a.nif) + inp("Dirección", "direccion", a.direccion) + inp("Teléfono", "telefono", a.telefono) +
      inp("Correo", "correo", a.correo, "email") + inp("IBAN (opcional)", "iban", a.iban) + "</div>" +
      '<h3>Cuotas y facturas</h3><div class="grid">' +
      inp("Cuota individual (€)", "cuota_individual", a.cuota_individual, "text", 'inputmode="decimal"') + inp("Cuota grupal (€)", "cuota_grupal", a.cuota_grupal, "text", 'inputmode="decimal"') +
      inp("% para el profesor", "porcentaje_profesor", a.porcentaje_profesor, "text", 'inputmode="decimal"') + inp("IVA incluido (%)", "iva", a.iva, "text", 'inputmode="decimal"') +
      inp("Serie de factura (vacío = año)", "serie", a.serie, "text", 'placeholder="' + new Date().getFullYear() + '-"') + inp("Próximo número", "siguiente_factura", a.siguiente_factura, "number", 'min="1"') +
      inp("Fin de curso", "fin_curso", a.fin_curso, "date") + '</div><div class="row end"><button class="btn" type="submit">Guardar</button></div></form>' +
      '<section class="card stack"><h3>Instrumentos</h3><div class="row">' + S.instrumentos.map(function (i) {
        return '<span class="chip">' + esc(i.nombre) + ' <button class="icon sm" style="min-height:24px;min-width:24px;padding:0;border:0" data-act="delInst" data-id="' + i.id + '" aria-label="Quitar ' + esc(i.nombre) + '">×</button></span>';
      }).join("") + '</div><form class="row" id="fInst"><input name="nombre" placeholder="Nuevo instrumento" required style="flex:1"><button class="ghost" type="submit">Añadir</button></form></section>' +
      '<form class="card stack" id="fAcceso"><h3>Tu acceso</h3><p class="small muted">Entras con: <b>' + esc(S.user.email) + "</b></p><div class=\"grid\">" +
      inp("Correo nuevo", "email", "", "email", 'autocomplete="email"') + inp("Contraseña nueva (mínimo 8)", "password", "", "password", 'autocomplete="new-password" minlength="8"') +
      '</div><p class="muted small">Si cambias el correo, te llegará un enlace de confirmación. El cambio se aplica al pulsarlo.</p><div class="row end"><button class="btn" type="submit">Cambiar acceso</button></div></form>' +
      '<section class="card stack"><h3>Copia de seguridad</h3><p class="small">Descarga un Excel con todos los datos: alumnos, clases, pagos y profesores. Hazlo una vez al mes y guárdalo en tu ordenador o en Drive.</p><div class="row"><button class="btn dark" data-act="copia">Descargar Excel</button></div></section>' +
      '<section class="card stack"><h3>Instalar en el móvil</h3><p class="small">iPhone: abre esta página en Safari → botón Compartir → «Añadir a pantalla de inicio».<br>Android: menú ⋮ de Chrome → «Instalar aplicación».</p></section>' +
      '<div class="row"><button class="ghost danger" data-act="salir">Cerrar sesión</button></div></div>';
  }

  async function copia() {
    await loadScript("vendor/xlsx.full.min.js");
    var tablas = ["alumnos", "profesores", "clases", "clase_alumnos", "series", "series_alumnos", "pagos", "liquidaciones", "instrumentos", "ajustes"];
    var wb = XLSX.utils.book_new();
    for (var i = 0; i < tablas.length; i++) {
      var rows = [], from = 0;
      while (true) {
        var r = await RC.q(sb.from(tablas[i]).select("*").range(from, from + 999));
        rows = rows.concat(r); if (r.length < 1000) break; from += 1000;
      }
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows.length ? rows : [{ vacio: "" }]), tablas[i]);
    }
    XLSX.writeFile(wb, "copia-escuela-" + RC.today() + ".xlsx");
    try { localStorage.setItem("rc-copia", String(Date.now())); } catch (e) {}
    RC.toast("Copia descargada");
  }

  // ---------- Eventos ----------
  function bindView() {
    var v = $("#view");
    v.onclick = function (ev) {
      var b = ev.target.closest("[data-act]"); if (!b) return;
      var act = b.dataset.act, id = b.dataset.id;
      if (act === "reload") return refresh();
      if (act === "sem") { S.semana = b.dataset.d === "0" ? RC.monday(RC.today()) : RC.addDays(S.semana, +b.dataset.d); return render(); }
      if (act === "nuevaSerie") return nuevaSerie();
      if (act === "nuevaSuelta") return nuevaSuelta();
      if (act === "editClase") return editClase(id);
      if (act === "recordatorios") return run(b, recordatorios);
      if (act === "asis") {
        var nuevo = b.getAttribute("aria-pressed") === "true" ? "pendiente" : b.dataset.v;
        return run(b, async function () {
          await RC.q(sb.from("clase_alumnos").update({ asistencia: nuevo }).eq("id", id));
          var c = S.clases.find(function (x) { return (x.clase_alumnos || []).some(function (y) { return y.id === id; }); });
          var ca = c.clase_alumnos.find(function (y) { return y.id === id; }); ca.asistencia = nuevo;
          $("#view").innerHTML = vCalendario(); bindView();
        });
      }
      if (act === "recuperar") {
        var cl = S.clases.find(function (x) { return (x.clase_alumnos || []).some(function (y) { return y.id === id; }); });
        var cax = cl.clase_alumnos.find(function (y) { return y.id === id; });
        return nuevaSuelta({ recupera: true, ca_id: id, alumno_id: cax.alumno_id, profesor_id: cl.profesor_id, instrumento: cl.instrumento, hora: RC.hhmm(cl.hora), duracion: cl.duracion });
      }
      if (act === "nuevoAlumno") return alumnoForm(null);
      if (act === "editAlumno") return alumnoForm(alumnoById(id));
      if (act === "bajas") { S.verBajas = !S.verBajas; return render(); }
      if (act === "pf") { S.pagoFiltro = b.dataset.v; return render(); }
      if (act === "generar") return run(b, async function () {
        var n = await RC.q(sb.rpc("generar_cobros", { p_mes: S.mes }));
        RC.toast(n ? n + " cobros creados para " + RC.mname(S.mes) : "Todos los alumnos ya tenían su cobro"); await render();
      });
      if (act === "nuevoCobro") return editPago(null);
      if (act === "cobrar") return cobrar(S.pagos.find(function (p) { return p.id === id; }));
      if (act === "factura") return factura(S.pagos.find(function (p) { return p.id === id; }));
      if (act === "editPago") return editPago(S.pagos.find(function (p) { return p.id === id; }));
      if (act === "nuevoProf") return profForm(null);
      if (act === "editProf") return profForm(profById(id));
      if (act === "acceso") return acceso(profById(id));
      if (act === "liquidar") return liquidar(profById(id), b.dataset.v);
      if (act === "copia") return run(b, copia);
      if (act === "delInst") return run(b, async function () {
        await RC.q(sb.from("instrumentos").delete().eq("id", id)); await refresh();
      });
      if (act === "salir") return run(b, async function () { await sb.auth.signOut(); location.reload(); });
    };
    var pf = $("#profFiltro"); if (pf) pf.onchange = function () { S.profFiltro = pf.value; v.innerHTML = vCalendario(); bindView(); };
    var ab = $("#alumnoBusca"); if (ab) ab.oninput = function () {
      S.alumnoBusca = ab.value; var pos = ab.selectionStart; v.innerHTML = vAlumnos(); bindView();
      var n = $("#alumnoBusca"); n.focus(); n.setSelectionRange(pos, pos);
    };
    var pb = $("#pagoBusca"); if (pb) pb.oninput = function () {
      S.pagoBusca = pb.value; var pos = pb.selectionStart; v.innerHTML = vPagos(); bindView();
      var n = $("#pagoBusca"); n.focus(); n.setSelectionRange(pos, pos);
    };
    var mes = $("#mes"); if (mes) mes.onchange = function () { if (mes.value) { S.mes = mes.value; render(); } };
    var pm = $("#profMes"); if (pm) pm.onchange = function () { if (pm.value) { S.profMes = pm.value; render(); } };
    var fe = $("#fEscuela"); if (fe) fe.onsubmit = function (ev) {
      ev.preventDefault(); var d = Object.fromEntries(new FormData(fe));
      run(fe.querySelector("[type=submit]"), async function () {
        ["cuota_individual", "cuota_grupal", "porcentaje_profesor", "iva"].forEach(function (k) { d[k] = RC.num(d[k]) || 0; });
        d.siguiente_factura = parseInt(d.siguiente_factura, 10) || 1; d.fin_curso = d.fin_curso || null;
        await RC.q(sb.from("ajustes").update(d).eq("id", 1)); await loadBase(); RC.toast("Ajustes guardados");
      });
    };
    var fi = $("#fInst"); if (fi) fi.onsubmit = function (ev) {
      ev.preventDefault(); var n = fi.nombre.value.trim(); if (!n) return;
      run(fi.querySelector("[type=submit]"), async function () {
        await RC.q(sb.from("instrumentos").insert({ nombre: n, orden: S.instrumentos.length + 1 })); await refresh();
      });
    };
    var fa = $("#fAcceso"); if (fa) fa.onsubmit = function (ev) {
      ev.preventDefault(); var d = Object.fromEntries(new FormData(fa)), upd = {};
      if (d.email && d.email !== S.user.email) upd.email = d.email.trim();
      if (d.password) upd.password = d.password;
      if (!upd.email && !upd.password) return RC.toast("Escribe un correo o una contraseña nuevos.");
      run(fa.querySelector("[type=submit]"), async function () {
        await RC.q(sb.auth.updateUser(upd, { emailRedirectTo: baseUrl() }));
        fa.reset();
        RC.toast(upd.email ? "Revisa tu correo para confirmar el cambio." : "Contraseña cambiada", 5000);
      });
    };
  }

  // ---------- Arranque ----------
  if (RC.ready) {
    sb.auth.onAuthStateChange(function (event) {
      if (event === "PASSWORD_RECOVERY") setTimeout(function () { gate("reset"); }, 0);
    });
  }
  if (/type=recovery/.test(location.hash)) {
    // supabase-js procesa el enlace y lanza PASSWORD_RECOVERY; si no llega, arranca normal
    setTimeout(function () { if (!$("#gf")) start(); }, 4000);
  } else start();
})();
