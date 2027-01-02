/* Registro para recibir folletos, en un solo tiro: la persona escribe su correo de empresa y su celular.
   Un código llega al celular (Bird) y el folleto llega al correo; abrirlo desde ahí confirma el correo.
   RiskMathics, enero de 2027. Un solo archivo para todas las páginas.

   Uso en una landing que ya tiene RM_CFG: basta con cargar este archivo.
   Uso en cualquier otra página: RMRegistro.abrir({curso, programa, folleto, marca, tema}).
   Cualquier liga a un PDF, o con data-rm-pdf, abre esta ventana. Para dejar una liga libre: data-rm-libre.
   Los formularios de la página se reducen a los mismos dos datos. Para conservar otro campo: data-rm-queda.
   La página puede abrir la ventana sola con ?folleto=1 o ?folleto=archivo.pdf */
(function () {
  "use strict";
  if (window.RMRegistro) return;
  var API = "https://bffdsgvgcvmojobfiuay.supabase.co/functions/v1/rm-validar";
  var LADAS = [["MX", "52", "México"], ["US", "1", "Estados Unidos"], ["CA", "1", "Canadá"], ["ES", "34", "España"], ["CO", "57", "Colombia"], ["PE", "51", "Perú"], ["CL", "56", "Chile"], ["AR", "54", "Argentina"], ["EC", "593", "Ecuador"], ["GT", "502", "Guatemala"], ["PA", "507", "Panamá"], ["CR", "506", "Costa Rica"], ["DO", "1", "República Dominicana"], ["BO", "591", "Bolivia"], ["UY", "598", "Uruguay"], ["PY", "595", "Paraguay"], ["VE", "58", "Venezuela"], ["HN", "504", "Honduras"], ["SV", "503", "El Salvador"], ["NI", "505", "Nicaragua"], ["BR", "55", "Brasil"], ["XX", "", "Otro país"]];
  var WA = "https://wa.me/525519015763";
  var E = { paso: "datos", op: {}, d: {}, r: {}, reenvio: 0, ocupado: false, cerrada: true };
  var raiz = null, dlg = null, reloj = 0, sonda = 0, antes = null;

  /* ---------- utilidades ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function $(q) { return raiz && raiz.querySelector(q); }
  function cfg() { var c = {}; try { if (typeof RM_CFG !== "undefined" && RM_CFG) c = RM_CFG; } catch (_) {} return Object.assign({}, c, window.RM_REGISTRO || {}); }
  function esWI() { return (E.op.marca || cfg().marca || "") === "wi"; }
  function casa() { return esWI() ? "Private Wealth Management Institute" : "RiskMathics"; }
  function programaDe() {
    var h = document.querySelector("h1");
    function lee(corto) { var k = h.cloneNode(true); if (corto) [].forEach.call(k.querySelectorAll("small,.vh"), function (x) { x.parentNode.removeChild(x); }); [].forEach.call(k.querySelectorAll("br,div,p,span,small"), function (x) { x.parentNode.insertBefore(document.createTextNode(" "), x); }); return k.textContent.replace(/\s+/g, " ").replace(/ ([:;,.])/g, "$1").split("|")[0].trim(); }
    var t = h ? lee() : ""; if (t.length > 120) t = lee(1) || t; if (!t) t = (document.title || "").split("|")[0].trim();
    return t.length > 120 ? t.slice(0, 121).replace(/\s+\S*$/, "").replace(/[\s,:;·&-]+$/, "") : t;
  }
  function absoluta(u) { try { return new URL(u, location.href).href; } catch (_) { return ""; } }
  function mide(paso) { try { (window.dataLayer = window.dataLayer || []).push({ event: "rm_folleto", paso: paso, curso: E.op.curso || "" }); } catch (_) {} }
  function pide(o, otra) {
    var ac = typeof AbortController !== "undefined" ? new AbortController() : null, tarde = false;
    var t = setTimeout(function () { tarde = true; if (ac) ac.abort(); }, 30000);
    return fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(o), signal: ac ? ac.signal : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }); }).catch(function () { return null; })
      .then(function (j) {
        clearTimeout(t);
        /* un corte de red se reintenta una vez: el servidor no repite avisos ni códigos */
        if (!j && !otra && !tarde) return new Promise(function (s) { setTimeout(s, 1200); }).then(function () { return pide(o, 1); });
        if (!j) return { ok: false, motivo: "red", error: "No hay conexión en este momento. Revisa tu internet e intenta de nuevo." };
        return j.ok || j.motivo ? j : { ok: false, motivo: "servidor", error: "No pudimos continuar. Intenta de nuevo o escríbenos por WhatsApp." };
      });
  }
  /* La ficha evita repetir los códigos a quien ya los confirmó. Vale para todos los sitios de la misma casa. */
  function dominioBase() { var m = /(?:^|\.)((?:riskmathics\.com|riskmathics\.ai|wealthinstitute\.com\.mx|qclabs\.ai|qflabs\.ai|sweetoptions\.com|sweetoptions\.exchange))$/i.exec(location.hostname); return m ? m[1] : ""; }
  function galleta() { return esWI() ? "rm_ficha_wi" : "rm_ficha"; }
  function leeFicha() { var m = new RegExp("(?:^|; )" + galleta() + "=([0-9a-f]{64})").exec(document.cookie || ""); return m ? m[1] : ""; }
  function ponFicha(v) { var b = dominioBase(); document.cookie = galleta() + "=" + (v || "") + "; Path=/; Max-Age=" + (v ? 7776000 : 0) + "; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "") + (b ? "; Domain=." + b : ""); }
  function recuerda(abierto) {
    try {
      if (!E.r.sesion || E.paso === "listo" || E.paso === "recibido") { if (mismo(recordado())) sessionStorage.removeItem("rm_registro"); return; }
      sessionStorage.setItem("rm_registro", JSON.stringify({ sesion: E.r.sesion, op: E.op, hora: Date.now(), abierto: !!abierto, cel: !!E.cel, d: { email: E.d.email || "", telefono: E.d.telefono || "", lada: E.d.lada || "MX" } }));
    } catch (_) {}
  }
  function recordado() { try { var s = JSON.parse(sessionStorage.getItem("rm_registro") || "null"); return s && Date.now() - s.hora < (s.cel ? 720 : 30) * 60e3 ? s : null; } catch (_) { return null; } }

  /* ---------- color: la ventana toma el acento de la página ---------- */
  function rgb(c) { var m = /rgba?\((\d+)[, ]+(\d+)[, ]+(\d+)(?:[,/ ]+([\d.]+))?/.exec(c || ""); return m && (m[4] === undefined || +m[4] > 0.5) ? [+m[1], +m[2], +m[3]] : null; }
  function luz(a) { var v = a.map(function (x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }
  function contraste(a, b) { var x = luz(a), y = luz(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function hex(h) { h = String(h).replace("#", ""); if (h.length === 3) h = h.replace(/./g, "$&$&"); return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  function css(a) { return "rgb(" + a.join(",") + ")"; }
  function tema() {
    var t = Object.assign({ papel: "#ffffff", tinta: "#16202c", suave: "#55606e" }, cfg().tema || {}, E.op.tema || {});
    var ac = t.acento ? (t.acento[0] === "#" ? hex(t.acento) : rgb(t.acento)) : null;
    if (!ac) ["#rm-lead button[type=submit]", ".btn-p", ".btn-primary"].some(function (q) { var e = document.querySelector(q); if (!e) return false; ac = rgb(getComputedStyle(e).backgroundColor); return !!ac; });
    if (!ac) ac = [10, 31, 60];
    var papel = hex(t.papel), tinta = hex(t.tinta);
    return { papel: t.papel, tinta: t.tinta, suave: t.suave, acento: css(ac), sobre: contraste(ac, [255, 255, 255]) >= 4.5 ? "#ffffff" : contraste(ac, [11, 15, 20]) >= 4.5 ? "#0b0f14" : "#ffffff", trazo: contraste(ac, papel) >= 3 ? css(ac) : css(tinta), linea: "rgba(" + tinta.join(",") + ",.26)", velo: "rgba(" + tinta.join(",") + ",.08)" };
  }

  /* ---------- ventana ---------- */
  var CSS = ":host{all:initial}*{box-sizing:border-box}"
    + "dialog:not([open]){display:none}dialog{border:0;padding:0;background:transparent;width:min(620px,100vw);max-width:none;max-height:100dvh;margin:auto;overflow:auto;color:var(--tinta);overscroll-behavior:contain}"
    + "dialog.v{position:fixed;inset:0;z-index:2147483647;box-shadow:0 0 0 100vmax rgba(5,10,18,.72)}"
    + "dialog::backdrop{background:rgba(5,10,18,.66);-webkit-backdrop-filter:blur(7px);backdrop-filter:blur(7px)}"
    + ".hoja{position:relative;background:var(--papel);border-radius:28px;padding:54px 56px 46px;font:400 17px/1.6 Lora,Georgia,'Times New Roman',serif;-webkit-font-smoothing:antialiased}"
    + "h2{margin:0 44px 8px 0;font:400 32px/1.18 Poppins,'Helvetica Neue',Arial,sans-serif;letter-spacing:-.012em;outline:none;text-wrap:balance}"
    + "p{margin:0 0 16px}.sub{font-size:19px;line-height:1.45;margin:0 0 10px;text-wrap:balance}.nota{color:var(--suave);margin:0 0 28px}"
    + "b{font-weight:600}.nb{white-space:nowrap}a{color:inherit;text-underline-offset:3px}"
    + ".x{position:absolute;top:18px;right:18px;width:44px;height:44px;border:0;border-radius:50%;background:transparent;color:inherit;cursor:pointer;display:grid;place-items:center}"
    + ".x:hover{background:var(--velo)}.x svg{width:18px;height:18px}"
    + ".rej{display:grid;gap:24px}"
    + "label{display:block;font:400 14px/1.35 Poppins,Arial,sans-serif;color:var(--suave)}"
    + "input,select{font:400 17px/1.3 Lora,Georgia,serif;color:var(--tinta);background:transparent;border:0;border-bottom:1px solid var(--linea);border-radius:0;width:100%;padding:9px 0 10px;outline:none;margin:0;-webkit-appearance:none;appearance:none}"
    + "input:focus,.tel:focus-within{border-bottom-color:var(--trazo);box-shadow:0 1px 0 0 var(--trazo)}"
    + "input:-webkit-autofill{-webkit-text-fill-color:var(--tinta);box-shadow:0 0 0 60px var(--papel) inset}"
    + ".tel{display:grid;grid-template-columns:auto 1fr;gap:12px;border-bottom:1px solid var(--linea)}.tel input,.tel select{border:0;box-shadow:none}"
    + ".lada{position:relative;font:400 17px/1.3 Lora,Georgia,serif;color:var(--tinta);padding:9px 18px 10px 0;white-space:nowrap}"
    + ".lada::after{content:'';position:absolute;right:2px;top:50%;width:7px;height:7px;border:solid currentColor;border-width:0 1.4px 1.4px 0;transform:translateY(-70%) rotate(45deg);opacity:.6}"
    + ".lada select{position:absolute;inset:0;opacity:0;cursor:pointer;padding:0}.lada:focus-within{outline:2px solid var(--trazo);outline-offset:3px;border-radius:4px}"
    + ".lada option{color:#111;background:#fff}"
    + ".chi{font-size:15px;line-height:1.5;color:var(--suave);margin:16px 0 0}"
    + ".b{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;width:100%;min-height:56px;border:1px solid transparent;border-radius:999px;padding:14px 28px;font:500 16px/1.25 Poppins,Arial,sans-serif;text-align:center;text-decoration:none;cursor:pointer;background:var(--acento);color:var(--sobre);transition:transform .18s,box-shadow .25s}"
    + ".b>span{position:relative;z-index:1}.b::after{content:'';position:absolute;inset:0;background:radial-gradient(170px circle at var(--x,50%) var(--y,50%),rgba(255,255,255,.42),transparent 70%);opacity:0;transition:opacity .25s}"
    + ".b:hover::after{opacity:1}.b:hover{box-shadow:0 10px 30px -12px var(--acento)}.b:active{transform:scale(.985)}"
    + ".b.s{background:transparent;color:inherit;border-color:var(--linea)}.b.s:hover{border-color:var(--trazo);box-shadow:none}"
    + ".b[disabled]{opacity:.55;cursor:default}"
    + ".b:focus-visible,.l:focus-visible,.x:focus-visible,a:focus-visible{outline:2px solid var(--trazo);outline-offset:3px}"
    + ".fila{display:grid;gap:12px}.fila.d{grid-template-columns:1fr 1fr}"
    + ".l{appearance:none;background:none;border:0;padding:10px 0;min-height:44px;font:400 15px/1.35 Poppins,Arial,sans-serif;color:var(--tinta);text-decoration:underline;text-decoration-color:var(--linea);text-underline-offset:5px;cursor:pointer}"
    + ".l:hover{text-decoration-color:var(--trazo)}.l[disabled]{color:var(--suave);text-decoration:none;cursor:default}"
    + ".ls{display:flex;flex-wrap:wrap;gap:0 28px;margin:12px 0 0}"
    + ".m{min-height:26px;margin:12px 0 10px;font-size:16px;line-height:1.45;color:#a3211b}.m:empty{min-height:0;margin:0 0 20px}"
    + ".cod{position:relative;display:block;margin:0 0 4px}.cod input{position:absolute;inset:0;height:100%;padding:0;border:0;color:transparent;-webkit-text-fill-color:transparent;caret-color:transparent;font-size:18px;letter-spacing:0;box-shadow:none;z-index:1;cursor:text}"
    + ".cod input:-webkit-autofill{box-shadow:none;-webkit-text-fill-color:transparent;transition:background-color 9999s}"
    + ".ce{display:grid;grid-template-columns:repeat(6,1fr);gap:12px}.ce i{font:400 32px/60px Poppins,Arial,sans-serif;height:62px;text-align:center;border-bottom:2px solid var(--linea);color:var(--tinta);transition:border-color .15s}"
    + ".cod input:focus+.ce i.a{border-color:var(--trazo)}.ce i.n{border-color:var(--tinta)}"
    + ".vo{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}"
    + ".ok{width:62px;height:62px;margin:0 0 22px;display:block}.ok circle,.ok path{fill:none;stroke:var(--trazo);stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}"
    + "@media (prefers-reduced-motion:no-preference){dialog[open]{animation:sube .32s cubic-bezier(.2,.7,.2,1)}@keyframes sube{from{opacity:0;transform:translateY(18px)}}.cuerpo{animation:entra .28s ease-out}@keyframes entra{from{opacity:0;transform:translateX(12px)}}.ok circle{stroke-dasharray:190;animation:traza .6s ease-out both}.ok path{stroke-dasharray:60;animation:traza2 .35s .45s ease-out both}@keyframes traza{from{stroke-dashoffset:190}}@keyframes traza2{from{stroke-dashoffset:60}}}"
    + "@media (max-width:640px){dialog{width:100vw;height:100dvh;margin:0}.hoja{border-radius:0;min-height:100dvh;padding:62px 24px 34px}h2{font-size:28px;margin-right:30px}.sub{font-size:18px}.ce{gap:8px}.ce i{font-size:28px;height:56px;line-height:54px}.fila.d{grid-template-columns:1fr}}"
    + "@media (min-width:2000px){dialog{width:700px}.hoja{padding:64px 66px 54px;font-size:18px}h2{font-size:36px}}";

  function crea() {
    if (dlg) return;
    var host = document.createElement("div"); host.id = "rm-registro"; document.body.appendChild(host);
    raiz = host.attachShadow({ mode: "open" });
    raiz.innerHTML = "<style>" + CSS + "</style><dialog aria-labelledby='t'><div class='hoja'></div></dialog>";
    dlg = $("dialog");
    dlg.addEventListener("cancel", function (e) { e.preventDefault(); cierra(); });
    dlg.addEventListener("close", alCerrar);
    raiz.addEventListener("pointermove", function (e) { var b = e.target.closest && e.target.closest(".b"); if (!b) return; var r = b.getBoundingClientRect(); b.style.setProperty("--x", (e.clientX - r.left) + "px"); b.style.setProperty("--y", (e.clientY - r.top) + "px"); });
    raiz.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-a]"); if (b && !b.disabled) hace(b.getAttribute("data-a"), e); });
    raiz.addEventListener("submit", function (e) { e.preventDefault(); envia(); });
    raiz.addEventListener("input", function (e) { if (e.target.name === "codigo") celdas(e.target); else dice(""); });
    raiz.addEventListener("change", function (e) { if (e.target.name === "lada") { var l = e.target.value; var s = $(".lada span"); if (s) s.textContent = signo(l); var t = $("input[name=telefono]"); if (t) t.placeholder = ejemplo(l); } });
  }
  function muestra() {
    crea(); var t = tema(); for (var k in t) dlg.style.setProperty("--" + k, t[k]);
    E.cerrada = false; pinta();
    if (!dlg.hasAttribute("open")) {
      antes = document.activeElement; document.documentElement.style.overflow = "hidden";
      if (dlg.showModal) dlg.showModal(); else { dlg.setAttribute("open", ""); dlg.className = "v"; }
    }
    enfoca();
  }
  /* Si la persona cerró mientras esperaba, se guarda el avance y la ventana no se vuelve a abrir sola. */
  function ve() { if (E.cerrada) { recuerda(false); return; } muestra(); }
  function cierra(sinFoco) { if (sinFoco) antes = null; if (!dlg || !dlg.hasAttribute("open")) return; if (dlg.close) dlg.close(); else { dlg.removeAttribute("open"); alCerrar(); } }
  function alCerrar() {
    if (dlg.hasAttribute("open")) return;   /* ya se volvió a abrir */
    if (E.paso === "datos") junta();
    E.cerrada = true; document.documentElement.style.overflow = ""; clearInterval(reloj); clearTimeout(sonda); recuerda(false);
    if (antes && antes.focus) { try { antes.focus({ preventScroll: true }); } catch (_) {} } antes = null;
  }
  function enfoca() {
    var q = { datos: E.d.email ? (E.d.telefono ? "form .b" : "input[name=telefono]") : "input[name=email]", celular: "input[name=codigo]", codigocorreo: "input[name=codigo]", numero: "input[name=telefono]", micorreo: "input[name=correo]" }[E.paso] || "h2", e = $(q);
    if (e) { try { e.focus({ preventScroll: true }); } catch (_) {} } if (dlg) dlg.scrollTop = 0;
  }
  function signo(l) { var x = LADAS.filter(function (y) { return y[0] === l; })[0]; return x && x[1] ? "+" + x[1] : "Otro"; }
  function ejemplo(l) { return l === "MX" ? "10 dígitos" : l === "XX" ? "+49 151 2345 6789" : "Número"; }
  function campo(n, r, mas, clase) { return "<div" + (clase ? " class='" + clase + "'" : "") + "><label>" + r + "<input name='" + n + "' value='" + esc(E.d[n] || "") + "' " + (mas || "") + "></label></div>"; }
  function campoTel(clase) { var d = E.paso === "numero" && E.nuevo || E.d, l = d.lada || "MX"; return "<div class='" + (clase || "") + "'><label for='tel'>Celular</label><div class='tel'><div class='lada'><span>" + signo(l) + "</span><select name='lada' aria-label='País del celular'>" + LADAS.map(function (x) { return "<option value='" + x[0] + "'" + (x[0] === l ? " selected" : "") + ">" + x[2] + (x[1] ? " +" + x[1] : "") + "</option>"; }).join("") + "</select></div><input id='tel' name='telefono' type='tel' inputmode='tel' autocomplete='tel-national' required placeholder='" + ejemplo(l) + "' value='" + esc(d.telefono || "") + "'></div></div>"; }
  function campoCodigo(r) { return "<label class='eti' for='codigo'>Código de 6 dígitos</label><div class='cod'><input id='codigo' name='codigo' aria-label='" + r + "' inputmode='numeric' autocomplete='one-time-code' maxlength='14' aria-describedby='m'><span class='ce' aria-hidden='true'><i class='a'></i><i></i><i></i><i></i><i></i><i></i></span></div>"; }
  function boton(t, a, s) { return "<button type='" + (a ? "button" : "submit") + "' class='b" + (s ? " s" : "") + "'" + (a ? " data-a='" + a + "'" : "") + "><span>" + t + "</span></button>"; }
  function liga(t, a) { return "<button type='button' class='l' data-a='" + a + "'>" + t + "</button>"; }
  function aviso() { var a = document.querySelector("#rm-lead a[href*='rivacidad']"); return a ? a.href : "https://www.riskmathics.com/aviso-de-privacidad"; }
  /* si lo que hay aquí no es lo que tiene el servidor, se muestra lo del servidor (viene tapado) */
  function correoLegible() { var m = String(E.d.email || "").toLowerCase(), k = E.r.correo || ""; return k && (m.slice(0, 2) !== k.slice(0, 2) || m.split("@")[1] !== k.split("@")[1]) ? k : m; }
  function numeroLegible() { var t = String(E.d.telefono || "").replace(/[^\d+]/g, ""); if (!t || E.r.telefono && t.slice(-4) !== E.r.telefono.slice(-4)) return E.r.telefono || ""; if (t[0] === "+") { var l = LADAS.filter(function (x) { return x[1] && t.indexOf("+" + x[1]) === 0; }).sort(function (x, y) { return y[1].length - x[1].length; })[0]; if (!l) return t; return "+" + l[1] + " " + grupos(t.slice(l[1].length + 1), l[0]); } return signo(E.d.lada || "MX") + " " + grupos(t, E.d.lada || "MX"); }
  function grupos(n, l) { if (n.length !== 10) return n; return l === "MX" && /^(55|56|33|81)/.test(n) ? n.replace(/^(\d{2})(\d{4})(\d{4})$/, "$1 $2 $3") : n.replace(/^(\d{3})(\d{3})(\d{4})$/, "$1 $2 $3"); }

  function llega() { return esc(E.r.remitente || casa()) + (E.r.remitente_correo ? " (" + esc(E.r.remitente_correo) + ")" : ""); }
  function pinta() {
    var h = "", p = E.paso, prog = "<p class='sub'>" + esc(E.op.programa) + "</p>", X = "<button type='button' class='x' data-a='cerrar' aria-label='Cerrar'><svg viewBox='0 0 18 18' aria-hidden='true'><path d='M2 2l14 14M16 2L2 16' stroke='currentColor' stroke-width='1.5' stroke-linecap='round'/></svg></button>";
    var M = "<p class='m' id='m' role='alert'>" + esc(E.error || "") + "</p>", T = function (t) { return "<h2 id='t' tabindex='-1'>" + t + "</h2>"; }, que = E.op.folleto ? "el folleto" : "el temario", sms = E.r.sms !== false, otros = E.vuelve ? liga("Usar otros datos", "otra") : "";
    var ayuda = E.ayuda ? liga("Escribir por WhatsApp", "whatsapp") : "", PAL = "<path pathLength='60' d='M19 32.5l8.5 8.5L44 23'/>", SOB = "<path pathLength='60' d='M17 22h28v19H17z'/><path pathLength='60' d='M17.5 22.5L31 33l13.5-10.5'/>", ico = function (d) { return "<svg class='ok' viewBox='0 0 62 62' aria-hidden='true'><circle cx='31' cy='31' r='29.5'/>" + d + "</svg>"; };
    if (p === "espera") h = E.falla ? T("No pudimos continuar") + prog + "<p class='nota'>" + esc(E.falla) + "</p><div class='fila'>" + boton("Intentar de nuevo", "retoma") + boton("Escribir por WhatsApp", "whatsapp", 1) + "</div>" : T("Un momento") + prog + "<p class='nota'>Estamos preparando tu folleto.</p>";
    if (p === "datos") h = T("Recibe " + que) + prog + "<form novalidate style='margin-top:30px'><div class='rej'>"
      + campo("email", "Correo de tu empresa o institución", "type='email' required autocomplete='email' inputmode='email' autocapitalize='off' spellcheck='false' maxlength='160'") + campoTel() + "</div>" + M + boton("Recibir " + que) + "</form>"
      + "<p class='chi'>Te mandamos un código al celular y " + que + " a tu correo. Al continuar aceptas el <a href='" + esc(aviso()) + "' target='_blank' rel='noopener'>aviso de privacidad</a> y que " + casa() + " te contacte.</p>" + (ayuda ? "<div class='ls'>" + ayuda + "</div>" : "");
    if (p === "celular") h = T("Escribe el código") + "<p class='nota'>Lo mandamos " + (E.r.canal === "sms" ? "por mensaje de texto" : "por WhatsApp") + " al <b class='nb'>" + esc(numeroLegible()) + "</b>. Llega a nombre de <b class='nb'>Bird Verify</b>" + (E.r.canal === "sms" ? "" : ", desde un número de Estados Unidos") + ": es nuestro servicio de verificación." + (E.r.canal === "sms" || !sms ? "" : " Si ese número no tiene WhatsApp, te llega por mensaje de texto.") + "</p>"
      + "<form novalidate>" + campoCodigo("Código de 6 dígitos que llegó a tu celular") + M + boton("Confirmar") + "</form><div class='ls'>" + liga("Mandar otro código", "reenviar") + (E.r.canal === "sms" || !sms ? "" : liga("Mandarlo por SMS", "sms")) + liga("Corregir mi número", "numero") + otros + (ayuda || (sms ? "" : liga("Escribir por WhatsApp", "whatsapp"))) + "</div>";
    if (p === "numero") h = T("Corrige tu celular") + "<p class='nota'>Ahí te mandamos el código.</p><form novalidate>" + campoTel() + M + boton("Mandar el código") + "</form><div class='ls'>" + (E.r.ya === false ? "" : liga("Ya tengo el código", "tengo")) + otros + ayuda + "</div>";
    if (p === "correo" && E.r.salio === false) h = T("No pudimos mandar el folleto") + "<p class='nota'>Iba a <b>" + esc(correoLegible()) + "</b>. " + esc(E.error || "Intenta otra vez o corrige tu correo.") + "</p><div class='fila'>" + boton("Intentar otra vez", "reenviar") + boton("Escribir por WhatsApp", "whatsapp", 1) + "</div><div class='ls'>" + liga("Corregir mi correo", "micorreo") + otros + "</div>";
    else if (p === "correo") h = ico(SOB) + T("Listo, revisa tu correo") + "<p class='nota'>Mandamos el folleto a <b>" + esc(correoLegible()) + "</b> de parte de " + llega() + ". Ábrelo desde ahí y también queda disponible en esta ventana.</p>" + (E.error ? M : "")
      + "<div class='fila'>" + (E.r.buzon && /^https:/.test(E.r.buzon.url || "") ? "<a class='b' data-a='buzon' href='" + esc(E.r.buzon.url) + "' target='_blank' rel='noopener'><span>Abrir " + esc(E.r.buzon.nombre) + "</span></a>" : "") + (pago() ? boton("Ver cómo inscribirme", "inscribir", 1) : "") + "</div>"
      + "<div class='ls'>" + liga("Mandarlo otra vez", "reenviar") + liga("Corregir mi correo", "micorreo") + liga("Escribir el código del correo", "codigocorreo") + otros + ayuda + "</div><p class='chi'>Si no lo ves en un minuto, revisa tu correo no deseado.</p>";
    if (p === "micorreo") h = T("Corrige tu correo") + "<p class='nota'>Ahí te mandamos el folleto.</p><form novalidate>" + "<div><label>Correo de tu empresa o institución<input name='correo' type='email' required autocomplete='email' inputmode='email' autocapitalize='off' spellcheck='false' maxlength='160' value='" + esc(E.otro || E.d.email || "") + "'></label></div>" + M + boton("Mandar el folleto") + "</form><div class='ls'>" + liga("Regresar", "regresa") + ayuda + "</div>";
    if (p === "codigocorreo") h = T("Escribe el código del correo") + "<p class='nota'>Viene en el mismo correo del folleto. Sirve si lo abriste en otro equipo.</p><form novalidate>" + campoCodigo("Código de 6 dígitos que viene en el correo") + M + boton("Abrir el folleto") + "</form><div class='ls'>" + liga("Regresar", "regresa") + ayuda + "</div>";
    if (p === "personal") h = T("Usa tu correo de empresa o institución") + "<p class='nota'>" + (E.op.folleto ? "El folleto" : "El temario") + " se entrega a correos de empresa o institución. Ya le pasamos tus datos a Atención a Clientes y te van a contactar" + (numeroLegible() ? " al <b class='nb'>" + esc(numeroLegible()) + "</b>" : "") + ".</p><div class='fila'>" + boton("Usar otro correo", "corregir") + boton("Escribir por WhatsApp", "whatsapp", 1) + "</div>";
    if (p === "atencion") h = T("Te vamos a contactar") + prog + "<p class='nota'>" + esc(E.falla || "Le pasamos tus datos a Atención a Clientes para que te contacten.") + "</p><div class='fila'>" + (E.r.sesion ? boton("Intentar de nuevo", "reintenta") : "") + boton("Escribir por WhatsApp", "whatsapp", 1) + "</div>";
    if (p === "recibido") h = ico(PAL) + T("Listo") + "<p class='nota'>Coordinación académica te manda el temario de <b>" + esc(E.op.programa) + "</b> a tu correo.</p><div class='fila" + (pago() ? " d" : "") + "'>" + (pago() ? boton("Ver cómo inscribirme", "inscribir", 1) : "") + boton("Escribir por WhatsApp", "whatsapp", 1) + "</div>";
    if (p === "listo") {
      var n = esc((E.r.nombre || "").split(" ")[0]);
      h = ico(PAL) + T(E.r.recordado ? "Hola de nuevo" + (n ? ", " + n : "") : "Tu folleto está listo") + "<p class='nota'>" + (E.r.folleto ? "Es el de <b>" + esc(E.op.programa) + "</b>." : "Coordinación académica te manda el temario de <b>" + esc(E.op.programa) + "</b> a tu correo.") + "</p><div class='fila'>"
        + (E.r.folleto ? "<a class='b' data-a='abierto' href='" + esc(E.r.folleto) + "' target='_blank' rel='noopener' data-rm-libre='1'><span>Abrir el folleto</span></a>" : "")
        + "<div class='fila" + (pago() ? " d" : "") + "'>" + (pago() ? boton("Ver cómo inscribirme", "inscribir", 1) : "") + boton("Escribir por WhatsApp", "whatsapp", 1) + "</div></div>" + (E.r.recordado ? "<div class='ls'>" + liga("Usar otros datos", "otra") + "</div>" : "");
    }
    $(".hoja").innerHTML = X + "<div class='cuerpo'>" + h + "</div>"; E.error = ""; E.ayuda = false;
    clearInterval(reloj); if (p === "correo" || p === "celular") { cuenta(); reloj = setInterval(cuenta, 1000); }
    if (enCorreo()) sondea(); else clearTimeout(sonda);
  }
  /* Mientras el folleto espera en su correo, la ventana pregunta si ya lo abrió, aunque haya sido en otro equipo. */
  function enCorreo() { return E.paso === "correo" || E.paso === "codigocorreo"; }
  function sondea(ya) {
    clearTimeout(sonda); if (!enCorreo() || E.cerrada) return; var ses = E.r.sesion; if (!E.desde || ya) E.desde = Date.now();
    var d = Date.now() - E.desde, cada = ya ? 300 : d < 18e4 ? 4000 : d < 9e5 ? 10000 : 0; if (!cada || !ses) return;
    sonda = setTimeout(function () {
      if (document.hidden || E.ocupado) return sondea();
      pide({ action: "estado", sesion: ses }, 1).then(function (r) { if (E.r.sesion !== ses || !enCorreo()) return; if (r.ok && r.paso === "listo") { if (!E.ocupado) sigue(r); return; } sondea(); });
    }, cada);
  }
  function pago() { return document.getElementById("rm-stripe") || document.getElementById("rm-paypal") ? document.getElementById("rm-enroll") : null; }
  function cuenta() { var b = $(".l[data-a=reenviar]"); if (!b) return; var s = Math.ceil((E.reenvio - Date.now()) / 1000), que = E.paso === "correo" ? "Mandarlo otra vez" : "Mandar otro código"; b.disabled = s > 0 || E.ocupado; var t = s > 0 ? que + " en " + s + " s" : que; if (b.textContent !== t) b.textContent = t; }
  function celdas(i) { var v = i.value.replace(/\D/g, "").slice(0, 6); if (i.value !== v) i.value = v; var c = raiz.querySelectorAll(".ce i"); for (var k = 0; k < 6; k++) { c[k].textContent = v[k] || ""; c[k].className = (k < v.length ? "n" : "") + (k === Math.min(v.length, 5) ? " a" : ""); } if (v.length) dice(""); if (v.length === 6 && !E.ocupado) envia(); }
  function dice(t) { var m = $("#m"); if (m) m.textContent = t || ""; }
  function ocupa(si, t) { E.ocupado = si; var b = $("form .b") || $(".b[data-a=reenviar]"); if (b) { b.disabled = si; var s = b.querySelector("span"); if (si) { if (!b.dataset.t) b.dataset.t = s.textContent; s.textContent = t || "Un momento"; } else if (b.dataset.t) s.textContent = b.dataset.t; } }
  function junta() { var f = $("form"); if (!f) return; [].forEach.call(f.elements, function (x) { if (!x.name || x.name === "codigo") return; E.d[x.name] = x.type === "checkbox" ? x.checked : x.value.trim(); }); }

  /* Cada respuesta pertenece al folleto que se pidió: si la persona ya abrió otro, se ignora. */
  function manda(o, t) { var op = E.op; ocupa(true, t); dice(""); return pide(o).then(function (r) { if (E.op === op) sigue(r); }); }
  /* Lo que contesta el servidor decide el siguiente paso. */
  function sigue(r) {
    var venia = E.paso; E.ocupado = false; E.falla = ""; E.ayuda = false;
    if (r.sesion || r.ok || r.whatsapp) E.r = Object.assign({}, E.r, r);
    /* el servidor ya tiene el número o el correo corregido: hasta aquí se dan por buenos */
    if (venia === "numero" && E.nuevo && r.telefono) { E.d.telefono = E.nuevo.telefono; E.d.lada = E.nuevo.lada; E.nuevo = null; }
    if (venia === "micorreo" && E.otro && r.correo) { E.d.email = E.otro; E.otro = ""; }
    /* entró sin código porque ya lo conocíamos; para mandarlo a otro correo se confirma el celular. La persona no repite nada */
    if (r.motivo === "otro_correo") { E.d.email = E.otro || E.d.email; E.otro = ""; E.r = {}; E.cel = false; if (E.d.telefono) { manda(ficha0(E.d), "Mandando el código"); return; } E.paso = "datos"; E.error = r.error; ve(); return; }
    if (r.paso === "correo" || r.paso === "listo") E.cel = true;
    if (r.motivo === "correo_personal") { E.paso = "personal"; mide("correo_personal"); ve(); return; }
    if (r.motivo === "atencion") { E.paso = "atencion"; E.falla = r.error; mide("atencion"); recuerda(true); ve(); return; }
    if (r.motivo === "sesion") { E.r = {}; E.cel = false; E.paso = "datos"; E.error = r.error; ve(); return; }
    if (r.ok && r.paso) {
      if (r.reenviar_en) E.reenvio = Date.now() + r.reenviar_en * 1000;
      if (r.paso === "listo") { if (r.ficha) ponFicha(r.ficha); mide("entregado"); } else if (r.paso !== venia) mide(r.paso);
      if (r.paso === "correo") E.desde = Date.now();
      E.paso = r.paso; recuerda(true); ve(); return;
    }
    E.ayuda = /^(tope|intentos|espera|servidor|red|bird|correo)$/.test(r.motivo || "");
    if (r.paso === "celular" && (r.motivo === "numero" || (/^(espera|tope)$/.test(r.motivo) && venia !== "celular"))) { E.paso = "numero"; E.error = r.error; recuerda(true); ve(); return; }
    /* el correo no salió, o ya se mandó muchas veces: la persona se queda donde puede corregirlo */
    if (r.paso === "correo" && !/^(codigocorreo|micorreo)$/.test(venia)) { E.paso = "correo"; E.error = r.error; if (r.motivo === "correo") E.reenvio = 0; recuerda(true); ve(); return; }
    if (E.cerrada) { E.error = r.error; recuerda(false); return; }
    if (E.paso === "espera") { E.falla = r.error || "No pudimos continuar."; recuerda(true); ve(); return; }
    if (E.ayuda) { if (E.paso === "datos") junta(); E.error = r.error; pinta(); var q = $("input[name=codigo]") || $("form .b"); if (q) q.focus(); return; }
    ocupa(false); dice(r.error || "No pudimos continuar. Intenta de nuevo."); cuenta();
    var i = $("input[name=codigo]"); if (i) { i.value = ""; var c = raiz.querySelectorAll(".ce i"); for (var k = 0; k < 6; k++) { c[k].textContent = ""; c[k].className = k ? "" : "a"; } i.focus(); }
    if (r.campo) { var e = $("[name=" + r.campo + "]"); if (e) e.focus(); }
    if (enCorreo()) sondea();
  }
  function revisaTel(t, l) { return !t ? "Escribe tu celular." : (l || "MX") === "MX" && t[0] !== "+" && !/^(52)?1?\d{10}$/.test(t.replace(/\D/g, "").replace(/^(044|045|01|0052)/, "")) ? "Tu celular debe tener 10 dígitos." : ""; }
  function revisaMail(m) { return !m ? "Escribe tu correo." : /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(m) ? "" : "Revisa tu correo."; }
  function falta(campo, t) { if (!t) return false; dice(t); var q = $("[name=" + campo + "]"); if (q) q.focus(); return true; }
  function envia() {
    if (E.ocupado) return; var p = E.paso;
    if (p === "datos") { junta(); if (falta("email", revisaMail(E.d.email)) || falta("telefono", revisaTel(E.d.telefono, E.d.lada))) return; manda(ficha0(E.d), "Mandando el código"); return; }
    if (p === "numero") { var n = { telefono: $("input[name=telefono]").value.trim(), lada: $("select[name=lada]").value }; if (falta("telefono", revisaTel(n.telefono, n.lada))) return; E.nuevo = n; manda({ action: "cambiar", sesion: E.r.sesion, telefono: n.telefono, lada: n.lada }, "Mandando el código"); return; }
    if (p === "micorreo") { var m = (($("input[name=correo]") || {}).value || "").trim(); if (falta("correo", revisaMail(m))) return; E.otro = m; manda({ action: "cambiar", sesion: E.r.sesion, correo: m }, "Mandando el folleto"); return; }
    if (p === "celular" || p === "codigocorreo") { var c = ($("input[name=codigo]") || {}).value || ""; if (c.length !== 6) { dice("Escribe los 6 dígitos."); return; } manda({ action: p === "celular" ? "celular" : "correo", sesion: E.r.sesion, codigo: c }, "Confirmando"); }
  }
  /* La solicitud de registro. Si la persona ya confirmó estos mismos datos, la ficha le ahorra el código. */
  function ficha0(d) { return { action: "start", ficha: leeFicha() || undefined, email: d.email, telefono: d.telefono, lada: d.lada || "MX", nombre: d.nombre || undefined, empresa: d.empresa || undefined, puesto: d.puesto || undefined, tipo_interes: d.tipo_interes || undefined, curso: E.op.curso, curso_nombre: E.op.programa, folleto: E.op.folleto, url: dir(), marca: E.op.marca || "", privacidad: true }; }
  function dir() { return location.href.split("#")[0].replace(/([?&])folleto=[^&]*&?/, "$1").replace(/[?&]$/, ""); }
  function hace(a) {
    if (a === "cerrar") return cierra();
    if (a === "corregir") { if (E.cel && E.r.sesion) { E.paso = "micorreo"; return muestra(); } E.paso = "datos"; E.r = {}; recuerda(true); return muestra(); }
    if (a === "numero" || a === "micorreo" || a === "codigocorreo") { E.paso = a; return muestra(); }
    if (a === "regresa") { E.otro = ""; E.paso = "correo"; return muestra(); }
    if (a === "buzon") return mide("abrio_buzon");
    if (a === "tengo") { E.nuevo = null; E.paso = "celular"; return muestra(); }
    if (a === "otra") { ponFicha(""); E.r = {}; E.d = {}; E.nuevo = null; E.otro = ""; E.cel = false; E.vuelve = false; E.paso = "datos"; recuerda(true); return muestra(); }
    if (a === "abierto") return mide("abrio_pdf");
    if (a === "retoma") { var s = recordado(); return s ? retoma(s) : abrir(E.op); }
    if (a === "inscribir") { cierra(true); var g = pago(); if (g) { var z = document.getElementById("rm-stripe") || g; try { z.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth", block: "center" }); } catch (_) { g.scrollIntoView(); } } return; }
    if (a === "whatsapp") {
      var u = E.r.whatsapp || WA;
      if (typeof window.rmPrecontacto === "function" && cfg().id) { cierra(true); return window.rmPrecontacto("whatsapp", { nombre: E.d.nombre || E.r.nombre || "", puesto: E.d.puesto || "", empresa: E.d.empresa || "", email: E.d.email || "", telefono: E.d.telefono || "" }); }
      window.open(u, "_blank", "noopener"); return;
    }
    if (a === "reenviar" || a === "sms" || a === "reintenta") { if (E.ocupado || !E.r.sesion) return; if (a === "reintenta") { E.paso = "espera"; E.falla = ""; muestra(); } manda({ action: a === "sms" ? "otro_canal" : "reenviar", sesion: E.r.sesion }, "Mandando el código"); cuenta(); }
  }

  /* ---------- entradas ---------- */
  function prepara(op) {
    var c = cfg(); op = op || {};
    E.op = { curso: op.curso || c.id || c.curso || "", programa: op.programa || c.programa || programaDe(), folleto: op.folleto === undefined ? (c.folleto ? absoluta(c.folleto) : "") : op.folleto ? absoluta(op.folleto) : "", marca: op.marca || c.marca || "", tema: op.tema };
    E.r = {}; E.error = ""; E.falla = ""; E.ayuda = false; E.ocupado = false; E.cerrada = false; E.cel = false; E.desde = 0; E.nuevo = null; E.otro = ""; E.vuelve = false;
    var f = document.getElementById("rm-lead");
    if (f) { try { var o = Object.fromEntries(new FormData(f)); E.d = Object.assign({ email: (o.email || "").trim(), telefono: (o.whatsapp || "").trim() }, limpia(E.d)); } catch (_) {} }
    if (op.datos) Object.assign(E.d, op.datos);
  }
  function limpia(o) { var r = {}; for (var k in o) if (o[k]) r[k] = o[k]; return r; }
  function mismo(s) { return s && s.op && s.op.curso === E.op.curso && s.op.folleto === E.op.folleto; }
  function abrir(op) {
    prepara(op); mide("abrir");
    var s = recordado(), f = leeFicha();
    if (mismo(s)) return retoma(s);
    if (f) {
      E.paso = "espera"; muestra(); var mia = E.op;
      return pide({ action: "start", ficha: f, curso: E.op.curso, curso_nombre: E.op.programa, folleto: E.op.folleto, url: dir(), marca: E.op.marca || "", privacidad: true }).then(function (r) { if (E.op !== mia) return; if (r.ok && r.paso === "listo") { r.recordado = true; sigue(r); } else { if (r.motivo === "ficha") ponFicha(""); E.paso = "datos"; if (r.motivo !== "ficha") { E.error = r.error; E.ayuda = true; } ve(); } });
    }
    E.paso = "datos"; muestra();
  }
  function retoma(s) {
    E.op = s.op; E.cel = !!s.cel; E.r = { sesion: s.sesion }; E.d = Object.assign({}, E.d, limpia(s.d || {})); E.paso = "espera"; E.falla = ""; E.error = ""; E.vuelve = true; muestra(); var mia = E.op;
    return pide({ action: "estado", sesion: s.sesion }).then(function (r) {
      if (E.op !== mia) return;
      if (r.ok && r.paso === "celular" && !r.canal) { E.r = Object.assign({}, E.r, r); E.paso = "numero"; ve(); return; }
      if (r.ok || r.motivo === "sesion") { E.reenvio = 0; sigue(r); return; }
      E.falla = r.error || "No hay conexión en este momento."; ve();   /* la sesión sigue guardada: se puede reintentar */
    });
  }
  /* Los formularios de la página piden los mismos dos datos y siguen en la misma ventana. */
  var FORMAS = "#rm-lead,#croForm,#gfdsForm,form[data-rm-registro]", CEL = "[name=whatsapp],[name=phone],[name=telefono]", QUEDA = "[name=email]," + CEL + ",[name=programa],button[type=submit],input[type=submit],[data-rm-queda],.iti", CTRL = "input:not([type=hidden]),select,textarea";
  function esconde(n) { n.style.setProperty("display", "none", "important"); [].forEach.call((n.matches(CTRL) ? [n] : []).concat([].slice.call(n.querySelectorAll(CTRL))), function (x) { x.required = false; x.removeAttribute("required"); }); }
  function reduce(f) {
    if (f.getAttribute("data-rm-corto")) return; f.setAttribute("data-rm-corto", "1");
    var pr = f.querySelector("[name=privacidad],[name=privacy]"), et = pr && pr.closest("label,div"), href = aviso(), b = f.querySelector("button[type=submit],input[type=submit]");
    if (et && f.contains(et) && !et.querySelector(QUEDA)) { var t = document.createElement("p"); t.setAttribute("data-rm-aviso", ""); t.style.cssText = (et.getAttribute("style") || "") + ";display:block;cursor:auto;margin:" + (/grid|flex/.test(getComputedStyle(et.parentNode).display) ? "0" : "0 0 20px"); t.className = et.className; t.innerHTML = "Te mandamos un código al celular y " + (cfg().folleto ? "el folleto" : "la información") + " a tu correo. Al continuar aceptas el <a target='_blank' rel='noopener' style='color:inherit;text-decoration:underline;text-underline-offset:2px'>aviso de privacidad</a> y que " + casa() + " te contacte."; t.querySelector("a").href = href; et.parentNode.insertBefore(t, et); }
    (function poda(n) {
      [].slice.call(n.children).forEach(function (x) {
        if (x.matches(QUEDA) || x.hasAttribute("data-rm-aviso")) return;
        var otros = [].filter.call(x.querySelectorAll(CTRL), function (y) { return !y.matches(QUEDA) && !y.closest(".iti"); });
        if (x.querySelector(QUEDA)) { if (otros.length) { poda(x); if (/grid/.test(getComputedStyle(x).display)) x.style.gridTemplateColumns = "1fr"; } return; }
        if (x.matches(CTRL) || otros.length || (x.matches("label") && !x.nextElementSibling)) esconde(x);
      });
    })(f);
    /* fuera las frases que describen el registro anterior */
    [].forEach.call(f.querySelectorAll("p,small"), function (x) { if (!x.hasAttribute("data-rm-aviso") && !x.hasAttribute("data-rm-error") && x.textContent.length < 160 && /c[oó]digo (?:a|en) (?:su|tu) correo|verificamos (?:su|tu) correo/i.test(x.textContent)) x.style.display = "none"; });
    var w = f.querySelector(CEL), e = f.querySelector("[name=email]");
    if (w) { w.required = true; w.autocomplete = "tel"; rotulo(f, w, /whatsapp|tel[eé]fono|phone/i, w.id === "rm-whatsapp" || w.closest(".iti") ? "Celular" : "Celular (fuera de México, con + y clave de país)"); } if (e) rotulo(f, e, /mail|correo/i, "Correo de tu empresa o institución");
    /* en las páginas oscuras el número de ejemplo se veía como si ya estuviera escrito */
    if (contraste(fondo(f), [255, 255, 255]) > 7 && !document.getElementById("rm-ejemplo")) { var cs = document.createElement("style"); cs.id = "rm-ejemplo"; cs.textContent = "form[data-rm-corto] input::placeholder{opacity:.45!important}"; document.head.appendChild(cs); }
    if (b && !f.hasAttribute("data-rm-boton")) { var s = cfg().folleto ? "Recibir el folleto" : "Recibir información"; if (b.tagName === "INPUT") b.value = s; else b.textContent = s; }
  }
  function rotulo(f, campo, rx, texto) { var l = [].filter.call(f.querySelectorAll("label"), function (x) { return rx.test(x.textContent) && !x.querySelector("input[type=checkbox]") && x.textContent.length < 70; })[0]; if (!l) return; if (l.contains(campo)) { var n = [].filter.call(l.childNodes, function (y) { return y.nodeType === 3 && y.nodeValue.trim(); })[0]; if (n) n.nodeValue = texto; } else l.textContent = texto; }
  function fondo(n) { for (; n && n.nodeType === 1; n = n.parentElement) { var c = rgb(getComputedStyle(n).backgroundColor); if (c) return c; } return [255, 255, 255]; }
  function formulario(e) {
    if (!e.target.matches || !e.target.matches(FORMAS)) return;
    e.preventDefault(); e.stopPropagation(); var f = e.target, o = Object.fromEntries(new FormData(f)), tel = "", iso = "";
    /* el selector de país de la página pertenece a uno de los formularios; en los demás no cuenta */
    try { var ri = document.getElementById("rm-whatsapp"); if (typeof rmIti !== "undefined" && rmIti && (!ri || f.contains(ri))) { tel = rmIti.getNumber() || ""; iso = ((rmIti.getSelectedCountryData() || {}).iso2 || "").toUpperCase(); } } catch (_) {}
    var op = { curso: f.getAttribute("data-rm-curso") || undefined, programa: f.getAttribute("data-rm-programa") || undefined }; if (f.hasAttribute("data-rm-pdf")) op.folleto = f.getAttribute("data-rm-pdf");
    var sel = f.querySelector("select[name=programa]"), x = sel && sel.options[sel.selectedIndex]; if (x && x.value) { op.programa = x.getAttribute("data-rm-programa") || x.text; if (x.hasAttribute("data-rm-curso")) op.curso = x.getAttribute("data-rm-curso"); if (x.hasAttribute("data-rm-pdf")) op.folleto = x.getAttribute("data-rm-pdf"); }
    prepara(op);
    E.d = { email: (o.email || "").trim(), telefono: tel || (o.whatsapp || o.telefono || o.phone || "").trim(), lada: LADAS.some(function (y) { return y[0] === iso; }) ? iso : (tel ? "XX" : "MX"), tipo_interes: o.tipo_interes || "" };
    var b = f.querySelector("button[type=submit]"), t = b && b.textContent, m = f.querySelector("[data-rm-error]"), w = f.querySelector(CEL);
    /* si la página no pide el celular, se pide en la ventana */
    if (!w) { E.paso = "datos"; mide("formulario"); muestra(); return; }
    if (!m) { m = document.createElement("p"); m.setAttribute("data-rm-error", ""); m.setAttribute("role", "alert"); m.style.cssText = "margin:0;font-size:15px;line-height:1.45"; if (b) b.parentNode.insertBefore(m, b); else f.appendChild(m); }
    m.style.color = contraste(fondo(m.parentElement), [163, 33, 27]) >= 4.5 ? "#a3211b" : "#ffb4ab"; m.textContent = "";
    var malo = revisaMail(E.d.email), q = malo ? f.querySelector("[name=email]") : w; malo = malo || revisaTel(E.d.telefono, E.d.lada); if (malo) { m.textContent = malo; if (q) q.focus(); return; }
    var s = recordado(); if (mismo(s) && s.d && s.d.email === E.d.email && s.d.telefono === E.d.telefono) { mide("formulario"); return retoma(s); }
    if (b) { b.disabled = true; b.textContent = "Un momento"; } mide("formulario"); var mia = E.op;
    pide(ficha0(E.d)).then(function (r) {
      if (b) { b.disabled = false; b.textContent = t; } if (E.op !== mia) return;
      if (r.ok && r.paso === "listo") r.recordado = true;
      if (r.ok || r.sesion || r.motivo === "correo_personal" || r.motivo === "atencion") { sigue(r); return; }
      m.textContent = (r.error || "No pudimos continuar. Intenta de nuevo.") + " ";
      if (r.motivo !== "datos") { var a = document.createElement("a"); a.href = r.whatsapp || WA; a.target = "_blank"; a.rel = "noopener"; a.style.color = "inherit"; a.textContent = "Escribir por WhatsApp"; m.appendChild(a); }
      if (r.campo) { var z = r.campo === "telefono" ? w : f.querySelector("[name=" + r.campo + "]"); if (z) z.focus(); }
    });
  }
  function pdf(a) { if (a.hasAttribute("data-rm-libre")) return ""; var d = a.getAttribute("data-rm-pdf"); if (d) return absoluta(d); try { var u = new URL(a.getAttribute("href") || "", location.href); return /\.pdf$/i.test(u.pathname) && /^https?:$/.test(u.protocol) ? u.href : ""; } catch (_) { return ""; } }
  function desde(a) { return { folleto: pdf(a), curso: a.getAttribute("data-rm-curso") || undefined, programa: a.getAttribute("data-rm-programa") || undefined }; }
  function intercepta(e) { if (e.type === "auxclick" && e.button !== 1) return; var a = e.target && e.target.closest ? e.target.closest("a") : null; if (!a || !pdf(a)) return; e.preventDefault(); e.stopPropagation(); abrir(desde(a)); }
  /* ?folleto=1 abre el folleto de la página; ?folleto=archivo.pdf, el de esa liga. Ahí llegan las direcciones viejas de los PDF. */
  function porDireccion() {
    var m = /[?&]folleto=([^&]*)/.exec(location.search); if (!m) return;
    var n = ""; try { n = decodeURIComponent(m[1]); } catch (_) {}
    var L = [].filter.call(document.querySelectorAll("a[data-rm-pdf],a[href]"), function (a) { return !!pdf(a); }), sin = function (x) { return pdf(x).split(/[?#]/)[0]; }, uno = !n || n === "1", a = uno ? null : L.filter(function (x) { return sin(x) === n; })[0] || L.filter(function (x) { return sin(x).slice(-n.length - 1) === "/" + n; })[0];
    try { history.replaceState(history.state, "", dir() + location.hash); } catch (_) {}
    if (a) return abrir(desde(a)); if (cfg().folleto) return abrir({}); if (L[0] && (uno || L.length === 1)) return abrir(desde(L[0]));
    var f = document.getElementById("rm-enroll") || document.getElementById("rm-lead"); if (f) f.scrollIntoView();
  }
  function instala() {
    document.addEventListener("click", intercepta, true); document.addEventListener("auxclick", intercepta, true);
    document.addEventListener("submit", formulario, true);
    [].forEach.call(document.querySelectorAll(FORMAS), reduce);
    document.addEventListener("visibilitychange", function () { if (!document.hidden && enCorreo() && !E.cerrada && !E.ocupado) sondea(true); });
    var s = recordado(); if (s && s.abierto && s.op) retoma(s); else porDireccion();
  }
  window.RMRegistro = { abrir: abrir, cerrar: cierra, reducir: reduce, version: "5" };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", instala); else instala();
})();
