// Utilidades compartidas por la app de gestión, la vista de profesor y la confirmación.
(function () {
  var C = window.RC_CONFIG || {};
  var RC = (window.RC = {});
  RC.ready = !!(C.url && C.key);
  RC.sb = RC.ready ? window.supabase.createClient(C.url, C.key) : null;

  RC.$ = function (s, r) { return (r || document).querySelector(s); };
  RC.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  RC.esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  RC.eur = function (n) {
    return new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(Number(n) || 0);
  };
  RC.num = function (v) { var n = parseFloat(String(v == null ? "" : v).replace(",", ".")); return isNaN(n) ? null : n; };

  // Fechas en formato AAAA-MM-DD, siempre en hora local
  RC.iso = function (d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  };
  RC.parse = function (s) { var p = String(s).split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); };
  RC.today = function () { return RC.iso(new Date()); };
  RC.addDays = function (s, n) { var d = RC.parse(s); d.setDate(d.getDate() + n); return RC.iso(d); };
  RC.monday = function (s) { var d = RC.parse(s), w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return RC.iso(d); };
  RC.isoDow = function (s) { return ((RC.parse(s).getDay() + 6) % 7) + 1; };
  RC.DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
  RC.MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  RC.fdate = function (s) { if (!s) return ""; var p = String(s).slice(0, 10).split("-"); return p[2] + "/" + p[1] + "/" + p[0]; };
  RC.flong = function (s) {
    var d = RC.parse(s);
    return RC.DIAS[(d.getDay() + 6) % 7] + " " + d.getDate() + " de " + RC.MESES[d.getMonth()];
  };
  RC.monthOptions = function (sel) {
    var d = new Date(), out = [], seen = {};
    d.setDate(1); d.setMonth(d.getMonth() + 2);
    for (var i = 0; i < 18; i++) {
      var k = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
      out.push(k); seen[k] = 1; d.setMonth(d.getMonth() - 1);
    }
    if (sel && !seen[sel]) out.push(sel);
    return out.map(function (k) { return '<option value="' + k + '"' + (k === sel ? " selected" : "") + ">" + RC.cap(RC.mname(k)) + "</option>"; }).join("");
  };
  RC.mname = function (m) { var p = m.split("-"); return RC.MESES[+p[1] - 1] + " " + p[0]; };
  RC.hhmm = function (t) { return String(t || "").slice(0, 5); };
  RC.cap = function (s) { s = String(s || ""); return s.charAt(0).toUpperCase() + s.slice(1); };
  RC.first = function (s) { return String(s || "").trim().split(/\s+/)[0] || ""; };

  // WhatsApp: número español por defecto
  RC.phone = function (p) {
    var d = String(p || "").replace(/[^\d+]/g, "");
    if (d.indexOf("+") === 0) d = d.slice(1);
    else if (d.indexOf("00") === 0) d = d.slice(2);
    else if (d.length === 9) d = "34" + d;
    return d.replace(/\D/g, "");
  };
  RC.wa = function (phone, text) {
    var n = RC.phone(phone);
    return "https://wa.me/" + n + "?text=" + encodeURIComponent(text);
  };

  RC.toast = function (m, ms) {
    var t = document.getElementById("toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = m; t.className = "on";
    clearTimeout(RC.toast.t);
    RC.toast.t = setTimeout(function () { t.className = ""; }, ms || 2600);
  };

  RC.errMsg = function (e) {
    var m = (e && (e.message || e.error_description)) || String(e || "");
    if (/Failed to fetch|NetworkError/i.test(m)) return "Sin conexión. Revisa internet y prueba otra vez.";
    if (/Invalid login credentials/i.test(m)) return "Correo o contraseña incorrectos.";
    if (/Email not confirmed/i.test(m)) return "Ese correo aún no está confirmado.";
    if (/row-level security|permission denied|No autorizado/i.test(m)) return "No tienes permiso para hacer esto.";
    if (/duplicate key/i.test(m)) return "Eso ya existe.";
    return m || "Algo ha fallado. Prueba otra vez.";
  };

  // Ejecuta una llamada a Supabase y lanza el error si lo hay
  RC.q = async function (p) {
    var r = await p;
    if (r.error) throw r.error;
    return r.data;
  };
})();
