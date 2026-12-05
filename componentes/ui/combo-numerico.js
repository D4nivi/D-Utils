/* =========================================================
   D-Utils · Componente Reutilizable de Caja Numérica con Presets
   - Edición manual directa en input numérico con validación de rango
   - Botón desplegable con valores predefinidos seleccionables
   - Cierre automático al elegir opción, pulsar Esc o hacer clic fuera
   - Compatible con el motor de audio de D-Utils
   ========================================================= */
(function (global) {
  "use strict";

  var instancias = [];
  var listenersGlobalesInstalados = false;

  function reproducirSonido(tipo) {
    if (global.DUtils && global.DUtils.audio && typeof global.DUtils.audio[tipo] === "function") {
      try {
        global.DUtils.audio[tipo]();
      } catch (e) {
        /* audio no disponible o silenciado */
      }
    }
  }

  function cerrarTodos(excepto) {
    for (var i = 0; i < instancias.length; i++) {
      if (instancias[i] !== excepto) {
        instancias[i].cerrar();
      }
    }
  }

  function instalarListenersGlobales() {
    if (listenersGlobalesInstalados) return;
    listenersGlobalesInstalados = true;

    document.addEventListener("click", function (e) {
      for (var i = 0; i < instancias.length; i++) {
        if (instancias[i].elemento && instancias[i].elemento.contains(e.target)) {
          return;
        }
      }
      cerrarTodos(null);
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        cerrarTodos(null);
      }
    });
  }

  function normalizarPresets(lista, unidad) {
    var sufijo = unidad ? (" " + unidad) : "";
    return (lista || []).map(function (item) {
      if (item && typeof item === "object") {
        return {
          valor: Number(item.valor),
          etiqueta: item.etiqueta || (String(item.valor) + sufijo)
        };
      }
      return {
        valor: Number(item),
        etiqueta: String(item) + sufijo
      };
    }).filter(function (p) { return isFinite(p.valor); });
  }

  /**
   * Crea un control numérico con menú desplegable de valores predefinidos.
   *
   * @param {Object} opciones
   * @param {HTMLElement|string} opciones.contenedor - Host DOM o selector CSS.
   * @param {string} [opciones.idInput] - ID para el elemento <input type="number">.
   * @param {string} [opciones.etiqueta] - Texto visible de la etiqueta.
   * @param {number} [opciones.min=0] - Valor mínimo permitido.
   * @param {number} [opciones.max=9999] - Valor máximo permitido.
   * @param {number} [opciones.step=1] - Incremento del control numérico.
   * @param {number} [opciones.valorInicial=0] - Valor inicial.
   * @param {string} [opciones.unidad="px"] - Unidad mostrada en las opciones predefinidas.
   * @param {Array<number|{valor:number,etiqueta?:string}>} [opciones.presets] - Valores predefinidos.
   * @param {string} [opciones.ariaLabelToggle] - Etiqueta accesible del botón desplegable.
   * @param {string} [opciones.ariaLabelMenu] - Etiqueta accesible del menú de opciones.
   * @param {Function} [opciones.obtenerValorActual] - Función para recuperar el valor actual si el input queda inválido.
   * @param {Function} [opciones.onPointerDown] - Callback al iniciar interacción con el input.
   * @param {Function} [opciones.onInput] - Callback(valor, meta) al escribir o seleccionar un valor.
   * @param {Function} [opciones.onChange] - Callback(valor) al confirmar cambio.
   * @returns {Object} API de la instancia.
   */
  function crear(opciones) {
    opciones = opciones || {};

    var host = typeof opciones.contenedor === "string"
      ? document.querySelector(opciones.contenedor)
      : opciones.contenedor;

    if (!host) {
      throw new Error("DUtilsComboNumerico: Se requiere un contenedor válido.");
    }

    instalarListenersGlobales();

    var min = typeof opciones.min === "number" ? opciones.min : 0;
    var max = typeof opciones.max === "number" ? opciones.max : 9999;
    var step = typeof opciones.step === "number" ? opciones.step : 1;
    var unidad = opciones.unidad !== undefined ? opciones.unidad : "px";
    var valorInicial = typeof opciones.valorInicial === "number"
      ? Math.max(min, Math.min(max, Math.round(opciones.valorInicial)))
      : min;
    var presets = normalizarPresets(opciones.presets, unidad);

    var idInput = opciones.idInput || ("combo-num-" + Math.random().toString(36).slice(2, 9));
    var estadoValor = valorInicial;

    host.innerHTML = "";
    host.classList.add("dutils-combo-num");

    if (opciones.etiqueta) {
      var label = document.createElement("label");
      label.className = "dutils-combo-label";
      label.setAttribute("for", idInput);
      label.textContent = opciones.etiqueta;
      host.appendChild(label);
    }

    var caja = document.createElement("div");
    caja.className = "dutils-combo-caja";

    var input = document.createElement("input");
    input.type = "number";
    input.id = idInput;
    input.className = "dutils-combo-input";
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(valorInicial);
    caja.appendChild(input);

    var toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "dutils-combo-toggle";
    toggle.innerHTML = (global.DUtilsIconos && global.DUtilsIconos.chevronAbajo) || "▾";
    toggle.setAttribute("aria-label", opciones.ariaLabelToggle || "Valores predefinidos");
    toggle.setAttribute("aria-expanded", "false");
    if (global.DUtilsInputNumero && typeof global.DUtilsInputNumero.crearColumnaPasos === "function") {
      caja.appendChild(global.DUtilsInputNumero.crearColumnaPasos(input));
    }
    caja.appendChild(toggle);

    var menu = document.createElement("div");
    menu.className = "dutils-combo-menu dutils-scroll-sm";
    menu.hidden = true;
    menu.setAttribute("role", "listbox");
    menu.setAttribute("aria-label", opciones.ariaLabelMenu || opciones.etiqueta || "Valores predefinidos");

    var botonesOpcion = [];
    for (var i = 0; i < presets.length; i++) {
      var btnOp = document.createElement("button");
      btnOp.type = "button";
      btnOp.className = "dutils-combo-opcion";
      btnOp.setAttribute("data-valor", String(presets[i].valor));
      btnOp.textContent = presets[i].etiqueta;
      menu.appendChild(btnOp);
      botonesOpcion.push(btnOp);
    }
    caja.appendChild(menu);
    host.appendChild(caja);

    function sincronizarOpciones(val) {
      for (var j = 0; j < botonesOpcion.length; j++) {
        var v = Number(botonesOpcion[j].getAttribute("data-valor"));
        botonesOpcion[j].classList.toggle("activo", v === val);
      }
    }

    function obtenerFallback() {
      if (typeof opciones.obtenerValorActual === "function") {
        var ext = Number(opciones.obtenerValorActual());
        if (isFinite(ext)) return Math.max(min, Math.min(max, Math.round(ext)));
      }
      return estadoValor;
    }

    function aplicarInterno(val, emitir, origen) {
      var ajustado = Math.max(min, Math.min(max, Math.round(val)));
      estadoValor = ajustado;
      input.value = String(ajustado);
      sincronizarOpciones(ajustado);
      if (emitir) {
        if (typeof opciones.onInput === "function") {
          opciones.onInput(ajustado, { origen: origen });
        }
        if ((origen === "confirmar" || origen === "preset") && typeof opciones.onChange === "function") {
          opciones.onChange(ajustado);
        }
      }
    }

    function confirmarManual() {
      var texto = String(input.value || "").trim();
      var raw = Number(texto);
      var val = (texto === "" || !isFinite(raw))
        ? obtenerFallback()
        : Math.max(min, Math.min(max, Math.round(raw)));
      aplicarInterno(val, true, "confirmar");
    }

    function cerrar() {
      menu.hidden = true;
      toggle.setAttribute("aria-expanded", "false");
    }

    var instancia = {
      elemento: host,
      input: input,
      toggle: toggle,
      menu: menu,
      cerrar: cerrar,
      obtenerValor: function () {
        return estadoValor;
      },
      establecerValor: function (val, emitir) {
        var num = Number(val);
        if (!isFinite(num)) return;
        aplicarInterno(num, !!emitir, "api");
      },
      sincronizar: function (val) {
        var num = Number(val);
        if (!isFinite(num)) return;
        estadoValor = Math.max(min, Math.min(max, Math.round(num)));
        input.value = String(estadoValor);
        sincronizarOpciones(estadoValor);
      },
      destruir: function () {
        var idx = instancias.indexOf(instancia);
        if (idx !== -1) instancias.splice(idx, 1);
      }
    };

    instancias.push(instancia);
    sincronizarOpciones(valorInicial);

    input.addEventListener("pointerdown", function () {
      if (typeof opciones.onPointerDown === "function") {
        opciones.onPointerDown();
      }
    });

    input.addEventListener("input", function () {
      var texto = String(this.value || "").trim();
      if (texto === "") return;
      var raw = Number(texto);
      if (!isFinite(raw)) return;
      var val = Math.round(raw);
      if (val < min) return;
      if (val > max) {
        val = max;
        this.value = String(val);
      }
      estadoValor = val;
      sincronizarOpciones(val);
      if (typeof opciones.onInput === "function") {
        opciones.onInput(val, { origen: "input" });
      }
    });

    input.addEventListener("change", confirmarManual);
    input.addEventListener("blur", confirmarManual);

    toggle.addEventListener("click", function (e) {
      e.stopPropagation();
      var abrir = menu.hidden;
      cerrarTodos(abrir ? instancia : null);
      menu.hidden = !abrir;
      toggle.setAttribute("aria-expanded", abrir ? "true" : "false");
      if (abrir) {
        sincronizarOpciones(obtenerFallback());
      }
      reproducirSonido("click");
    });

    for (var k = 0; k < botonesOpcion.length; k++) {
      botonesOpcion[k].addEventListener("click", function (e) {
        e.stopPropagation();
        var val = Number(this.getAttribute("data-valor"));
        if (!isFinite(val)) return;
        aplicarInterno(val, true, "preset");
        cerrar();
        reproducirSonido("click");
      });
    }

    return instancia;
  }

  global.DUtilsComboNumerico = {
    crear: crear
  };
})(window);
