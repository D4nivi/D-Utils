/* =========================================================
   D-Utils · Componente UI: Flechas Cartoon para Inputs Numéricos
   - Sustituye los spinners nativos sin estilo por botones ▲ / ▼
   - Soporta pulsación continua, decimales sin errores de coma flotante y límites min/max
   ========================================================= */
(function (global) {
  "use strict";

  function contarDecimales(numStr) {
    var s = String(numStr || "");
    var idx = s.indexOf(".");
    return idx === -1 ? 0 : (s.length - idx - 1);
  }

  function obtenerIconoChevron(fallback) {
    if (global.DUtilsIconos && global.DUtilsIconos.chevronAbajo) {
      return global.DUtilsIconos.chevronAbajo;
    }
    return fallback;
  }

  function reproducirTecleo() {
    if (global.DUtils && global.DUtils.audio && typeof global.DUtils.audio.tecleo === "function") {
      try {
        global.DUtils.audio.tecleo();
      } catch (e) {
        /* audio no disponible */
      }
    }
  }

  function darPaso(input, direccion) {
    if (!input || input.disabled || input.readOnly) return;

    var stepAttr = input.getAttribute("step");
    var step = (stepAttr && stepAttr !== "any") ? Number(stepAttr) : 1;
    if (!isFinite(step) || step <= 0) step = 1;

    var minAttr = input.getAttribute("min");
    var maxAttr = input.getAttribute("max");
    var tieneMin = minAttr !== null && minAttr !== "" && isFinite(Number(minAttr));
    var tieneMax = maxAttr !== null && maxAttr !== "" && isFinite(Number(maxAttr));
    var min = tieneMin ? Number(minAttr) : -Infinity;
    var max = tieneMax ? Number(maxAttr) : Infinity;

    var texto = String(input.value || "").trim();
    var actual = texto === "" ? (tieneMin ? min : 0) : Number(texto);
    if (!isFinite(actual)) actual = tieneMin ? min : 0;

    var decimales = Math.max(contarDecimales(step), contarDecimales(texto));
    var factor = Math.pow(10, Math.min(decimales, 6));
    var siguiente = Math.round((actual + direccion * step) * factor) / factor;

    if (tieneMin && siguiente < min) siguiente = min;
    if (tieneMax && siguiente > max) siguiente = max;

    var valorNuevo = decimales > 0 ? siguiente.toFixed(Math.min(decimales, 6)) : String(siguiente);
    if (input.value === valorNuevo) return;

    input.value = valorNuevo;
    reproducirTecleo();
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function crearBotonPaso(input, direccion, claseExtra, etiqueta, fallback) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "dutils-num-paso " + claseExtra;
    btn.setAttribute("tabindex", "-1");
    btn.setAttribute("aria-label", etiqueta);
    btn.setAttribute("data-sonido-propio", "true");
    btn.innerHTML = obtenerIconoChevron(fallback);

    var timerEspera = null;
    var timerRepeticion = null;

    function detenerRepeticion() {
      if (timerEspera) {
        global.clearTimeout(timerEspera);
        timerEspera = null;
      }
      if (timerRepeticion) {
        global.clearInterval(timerRepeticion);
        timerRepeticion = null;
      }
    }

    btn.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      e.preventDefault();
      if (input.disabled || input.readOnly) return;
      darPaso(input, direccion);
      detenerRepeticion();
      timerEspera = global.setTimeout(function () {
        timerRepeticion = global.setInterval(function () {
          if (input.disabled || input.readOnly) {
            detenerRepeticion();
            return;
          }
          darPaso(input, direccion);
        }, 70);
      }, 360);
    });

    btn.addEventListener("pointerup", detenerRepeticion);
    btn.addEventListener("pointerleave", detenerRepeticion);
    btn.addEventListener("pointercancel", detenerRepeticion);
    btn.addEventListener("blur", detenerRepeticion);

    // Accesibilidad si recibe activación por teclado
    btn.addEventListener("click", function (e) {
      if (e.detail === 0) {
        darPaso(input, direccion);
      }
    });

    return btn;
  }

  function crearColumnaPasos(input) {
    var col = document.createElement("div");
    col.className = "dutils-num-pasos";
    col.appendChild(crearBotonPaso(input, 1, "dutils-num-paso-subir", "Incrementar valor", "▲"));
    col.appendChild(crearBotonPaso(input, -1, "dutils-num-paso-bajar", "Disminuir valor", "▼"));
    return col;
  }

  function mejorar(input) {
    if (!input || input.getAttribute("data-num-mejorado") === "1") return null;
    input.setAttribute("data-num-mejorado", "1");

    var padre = input.parentNode;
    if (!padre) return null;

    var wrap = document.createElement("div");
    wrap.className = "dutils-num-wrap" + (input.classList.contains("dutils-input-num-sm") ? " dutils-num-wrap-sm" : "");

    padre.insertBefore(wrap, input);
    wrap.appendChild(input);
    wrap.appendChild(crearColumnaPasos(input));
    return wrap;
  }

  function vincularTodos(raiz) {
    var ambito = raiz && raiz.querySelectorAll ? raiz : document;
    var nodos = ambito.querySelectorAll(".dutils-input-num");
    var total = 0;
    for (var i = 0; i < nodos.length; i++) {
      if (mejorar(nodos[i])) total++;
    }
    return total;
  }

  global.DUtilsInputNumero = {
    mejorar: mejorar,
    vincularTodos: vincularTodos,
    crearColumnaPasos: crearColumnaPasos
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      vincularTodos(document);
    });
  } else {
    vincularTodos(document);
  }
})(window);
