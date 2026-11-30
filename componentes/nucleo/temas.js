/* =========================================================
   D-Utils · Gestor de Ciclo Día / Noche (Conch Street)
   - Modo automático (7:00-18:59 Día, 19:00-6:59 Noche)
   - Botón compacto en barra superior para alternar Auto / Día / Noche
   - Persistencia en localStorage ("dutils-bob-modo")
   ========================================================= */
(function () {
  "use strict";
  if (window.DUtilsTemas && window.DUtilsTemas._inicializado) return;

  var CLAVE_BOB_MODO = "dutils-bob-modo";
  var raiz = document.documentElement;

  function leerLS(clave) {
    if (window.DUtilsUtil && window.DUtilsUtil.leerLS) return window.DUtilsUtil.leerLS(clave);
    try { return localStorage.getItem(clave); } catch (e) { return null; }
  }
  function guardarLS(clave, valor) {
    if (window.DUtilsUtil && window.DUtilsUtil.guardarLS) return window.DUtilsUtil.guardarLS(clave, valor);
    try { localStorage.setItem(clave, valor); } catch (e) {}
  }

  function normalizarModoBob(m) {
    if (m === "dia" || m === "noche") return m;
    return "auto";
  }

  function calcularMomentoPorHora() {
    var hora = new Date().getHours();
    return (hora >= 7 && hora < 19) ? "dia" : "noche";
  }

  var modoBob = normalizarModoBob(leerLS(CLAVE_BOB_MODO));

  function aplicarMomentoBob(emitirEvento) {
    if (window.DUtils && typeof window.DUtils.aplicarMomentoBob === "function") {
      return window.DUtils.aplicarMomentoBob(modoBob, emitirEvento);
    }
    var previo = raiz.getAttribute("data-bob-momento");
    var momento = (modoBob === "auto") ? calcularMomentoPorHora() : modoBob;
    raiz.setAttribute("data-bob-momento", momento);
    if (emitirEvento === true || (emitirEvento === "si-cambia" && previo !== momento)) {
      window.dispatchEvent(new CustomEvent("dutils:bob-momento-cambiado", { detail: { modo: modoBob, momento: momento } }));
    }
    return momento;
  }
  aplicarMomentoBob(false);

  var hostEl = null;
  var btnMomentoEl = null;
  var temporizadorHora = null;

  function fijarModoBob(nuevoModo, conSonido) {
    modoBob = normalizarModoBob(nuevoModo);
    guardarLS(CLAVE_BOB_MODO, modoBob);
    aplicarMomentoBob(true);
    actualizarBotonMomento();

    if (conSonido && window.DUtils && window.DUtils.audio && window.DUtils.audio.click) {
      window.DUtils.audio.click();
    }
  }

  function siguienteModoBob() {
    var orden = ["auto", "dia", "noche"];
    var idx = orden.indexOf(modoBob);
    fijarModoBob(orden[(idx + 1) % orden.length], true);
  }

  function actualizarBotonMomento() {
    if (!btnMomentoEl) return;
    var momento = aplicarMomentoBob(false);
    var iconoId = modoBob === "auto" ? "reloj" : (momento === "dia" ? "sol" : "luna");
    var iconoHtml = (window.DUtilsIconos && window.DUtilsIconos[iconoId]) || "";
    var texto = modoBob === "auto"
      ? ("Auto (" + (momento === "dia" ? "Día" : "Noche") + ")")
      : (momento === "dia" ? "Día" : "Noche");

    btnMomentoEl.innerHTML = iconoHtml + "<span>" + texto + "</span>";
    btnMomentoEl.title = "Conch Street · Modo: " + texto + " (Clic para alternar Auto / Día / Noche)";
  }

  function montar(contenedor) {
    hostEl = contenedor;
    if (!hostEl) return;
    hostEl.innerHTML = "";

    btnMomentoEl = document.createElement("button");
    btnMomentoEl.type = "button";
    btnMomentoEl.className = "bob-momento-btn";
    btnMomentoEl.setAttribute("aria-label", "Cambiar momento del día");
    btnMomentoEl.addEventListener("click", function (e) {
      e.stopPropagation();
      siguienteModoBob();
    });

    hostEl.appendChild(btnMomentoEl);
    actualizarBotonMomento();

    if (!temporizadorHora) {
      temporizadorHora = window.setInterval(function () {
        if (modoBob === "auto") {
          var previo = raiz.getAttribute("data-bob-momento");
          var actual = aplicarMomentoBob("si-cambia");
          if (actual !== previo) {
            actualizarBotonMomento();
          }
        }
      }, 60000);
    }
  }

  window.DUtilsTemas = {
    _inicializado: true,
    montar: montar,
    fijarModoBob: fijarModoBob,
    siguienteModoBob: siguienteModoBob,
    modoBobActual: function () { return modoBob; },
    momentoBobActual: function () { return raiz.getAttribute("data-bob-momento") || calcularMomentoPorHora(); },
    temaActual: function () { return "bob-esponja"; },
    actualizarIconos: actualizarBotonMomento
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      var host = document.getElementById("tema-host");
      if (host && !host.hasChildNodes()) montar(host);
    });
  } else {
    var host = document.getElementById("tema-host");
    if (host && !host.hasChildNodes()) montar(host);
  }
})();
