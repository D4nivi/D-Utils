/* =========================================================
   D-Utils · Componente UI: Control Deslizante (DUtilsRango)
   - Actualiza la variable CSS --rango-pct para el relleno de la pista
   - Sincroniza sliders con badges informativos o inputs numéricos
   ========================================================= */
(function (global) {
  "use strict";

  function calcularPorcentaje(input) {
    if (!input) return 0;
    var min = input.min !== "" ? Number(input.min) : 0;
    var max = input.max !== "" ? Number(input.max) : 100;
    var val = Number(input.value);
    if (!isFinite(min)) min = 0;
    if (!isFinite(max) || max <= min) max = min + 100;
    if (!isFinite(val)) val = min;
    var pct = ((val - min) / (max - min)) * 100;
    return Math.max(0, Math.min(100, pct));
  }

  function actualizarProgreso(input) {
    if (!input || !input.style) return 0;
    var pct = calcularPorcentaje(input);
    input.style.setProperty("--rango-pct", pct.toFixed(2) + "%");
    return pct;
  }

  function vincularProgreso(input) {
    if (!input || input.getAttribute("data-rango-vinculado") === "1") {
      actualizarProgreso(input);
      return input;
    }
    input.setAttribute("data-rango-vinculado", "1");
    actualizarProgreso(input);

    var alCambiar = function () {
      actualizarProgreso(input);
    };
    input.addEventListener("input", alCambiar);
    input.addEventListener("change", alCambiar);
    return input;
  }

  function vincularTodos(raiz) {
    var ambito = raiz && raiz.querySelectorAll ? raiz : document;
    var nodos = ambito.querySelectorAll(".dutils-range");
    for (var i = 0; i < nodos.length; i++) {
      vincularProgreso(nodos[i]);
    }
    return nodos.length;
  }

  /**
   * Sincroniza un slider .dutils-range con un <input type="number"> o un badge de texto.
   *
   * @param {Object} opciones
   * @param {HTMLInputElement} opciones.range - Elemento <input type="range">.
   * @param {HTMLInputElement} [opciones.numero] - Elemento <input type="number"> opcional.
   * @param {HTMLElement} [opciones.badge] - Elemento visual de texto (ej. "92%").
   * @param {Function} [opciones.formatear] - Función(valor) => string para el badge.
   * @param {Function} [opciones.onInput] - Callback(valor) en cada cambio.
   * @returns {Object} Controlador con sincronizar(valor).
   */
  function vincularCombo(opciones) {
    opciones = opciones || {};
    var range = opciones.range;
    var numero = opciones.numero || null;
    var badge = opciones.badge || null;
    var formatear = typeof opciones.formatear === "function"
      ? opciones.formatear
      : function (v) { return String(v); };

    if (!range) {
      throw new Error("DUtilsRango.vincularCombo: Se requiere opciones.range.");
    }

    vincularProgreso(range);

    function ajustarValor(val) {
      var min = range.min !== "" ? Number(range.min) : 0;
      var max = range.max !== "" ? Number(range.max) : 100;
      var num = Number(val);
      if (!isFinite(num)) num = min;
      return Math.max(min, Math.min(max, num));
    }

    function pintarExtras(val) {
      if (numero && document.activeElement !== numero) {
        numero.value = String(val);
      }
      if (badge) {
        badge.textContent = formatear(val);
      }
    }

    pintarExtras(ajustarValor(range.value));

    range.addEventListener("input", function () {
      var val = ajustarValor(range.value);
      actualizarProgreso(range);
      pintarExtras(val);
      if (typeof opciones.onInput === "function") {
        opciones.onInput(val);
      }
    });

    if (numero) {
      numero.addEventListener("input", function () {
        if (String(numero.value).trim() === "") return;
        var val = ajustarValor(numero.value);
        range.value = String(val);
        actualizarProgreso(range);
        if (badge) badge.textContent = formatear(val);
        if (typeof opciones.onInput === "function") {
          opciones.onInput(val);
        }
      });

      numero.addEventListener("change", function () {
        var val = ajustarValor(numero.value);
        numero.value = String(val);
        range.value = String(val);
        actualizarProgreso(range);
        if (badge) badge.textContent = formatear(val);
        if (typeof opciones.onInput === "function") {
          opciones.onInput(val);
        }
      });
    }

    return {
      sincronizar: function (val) {
        var ajustado = ajustarValor(val);
        range.value = String(ajustado);
        actualizarProgreso(range);
        if (numero) numero.value = String(ajustado);
        if (badge) badge.textContent = formatear(ajustado);
      }
    };
  }

  global.DUtilsRango = {
    actualizarProgreso: actualizarProgreso,
    vincularProgreso: vincularProgreso,
    vincularTodos: vincularTodos,
    vincularCombo: vincularCombo
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      vincularTodos(document);
    });
  } else {
    vincularTodos(document);
  }
})(window);
