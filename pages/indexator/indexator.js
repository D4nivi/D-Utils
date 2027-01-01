/* =========================================================
   D-Utils · Indexator para notas de Obsidian
   Portado fielmente de Python a JavaScript para ejecución 100% estática.
   Funciones principales: Indexator, Quasi-Indexator, Re-Indexator y De-Indexator.
   ========================================================= */
(function () {
  "use strict";

  /* =========================================================
     1. FUNCIONES PRINCIPALES Y ALGORITMOS DE INDEXACIÓN
     ========================================================= */

  /**
   * Normaliza los saltos de línea procedentes del navegador (\r\n o \r) a \n estándar.
   */
  function normalizarSaltosLinea(texto) {
    return (texto || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  }

  /**
   * Devuelve la línea de índice (con tabulaciones de profundidad) para un encabezado dado.
   * Soporta tanto enlaces estándar Markdown como wikilinks anidados de Obsidian.
   */
  function construirEnlaceIndice(profundidad, textoEncabezado, pilaEncabezados, usarWikilinks) {
    var tabs = "\t".repeat(Math.max(0, profundidad));
    if (usarWikilinks) {
      var rutaEncabezado = pilaEncabezados.join("#");
      return tabs + "- [[#" + rutaEncabezado + "|" + textoEncabezado + "]]";
    }
    var tituloFormateado = textoEncabezado.replace(/ /g, "%20").replace(/:/g, "");
    return tabs + "- [" + textoEncabezado + "](#" + tituloFormateado + ")";
  }

  /**
   * Borra el índice existente de contenidos delimitado entre líneas "---".
   * Detecta '# Índice de contenidos' en los primeros caracteres y descarta
   * el bloque hasta la segunda línea '---'.
   */
  function eliminarIndice(texto) {
    var normalizado = normalizarSaltosLinea(texto);
    var posIndice = normalizado.indexOf("# Índice de contenidos");

    // Si no hay índice al inicio del documento, se devuelve intacto
    if (posIndice === -1 || posIndice > 500) {
      return normalizado;
    }

    var lineas = normalizado.split("\n");
    var contMarcadores = 0;
    var lineasResultado = [];

    for (var i = 0; i < lineas.length; i++) {
      var linea = lineas[i];

      // Cuando encontramos la primera ---, iniciamos el bloque de índice
      if (linea === "---") {
        contMarcadores += 1;
      }

      // Mientras estemos dentro del índice (contMarcadores === 1), no escribimos;
      // al llegar a la segunda --- (contMarcadores >= 2) y en adelante, sí escribimos
      if (contMarcadores !== 1) {
        lineasResultado.push(linea);
      }
    }

    return lineasResultado.join("\n");
  }

  /**
   * Inserta las líneas del índice tras la primera línea "---" del texto procesado.
   * Aplica el filtrado de encabezados ignorados contando las tabulaciones iniciales.
   */
  function insertarIndice(lineasSalida, lineasIndice, ignorarEncabezados) {
    var indiceFiltrado = [];
    var ignorarH = Number(ignorarEncabezados) || 0;

    if (ignorarH > 0) {
      for (var k = 0; k < lineasIndice.length; k++) {
        var lineaIdx = lineasIndice[k];
        var contTabs = 0;
        var limite = Math.min(4, lineaIdx.length);
        for (var t = 0; t < limite; t++) {
          if (lineaIdx[t] === "\t") contTabs++;
        }

        if (contTabs < ignorarH - 2) {
          indiceFiltrado.push(lineaIdx);
        }
      }
    } else {
      indiceFiltrado = lineasIndice.slice();
    }

    var indiceCopiado = false;
    var lineasResultado = [];

    for (var i = 0; i < lineasSalida.length; i++) {
      var linea = lineasSalida[i];
      if (!indiceCopiado && linea === "---") {
        lineasResultado.push(linea);
        for (var j = 0; j < indiceFiltrado.length; j++) {
          lineasResultado.push(indiceFiltrado[j]);
        }
        indiceCopiado = true;
      } else {
        lineasResultado.push(linea);
      }
    }

    return lineasResultado.join("\n");
  }

  /**
   * Función 'Indexator':
   * Numera jerárquicamente encabezados h2-h6 a partir de títulos en bruto
   * y construye el índice de contenidos correspondiente.
   */
  function indexar(texto, opciones) {
    var opts = opciones || {};
    var usarWikilinks = !!(opts.usarWikilinks || opts.useWikilinks || opts.use_wikilinks);
    var subdivision = !!(opts.subdivision);
    var indicePrincipal = opts.indice !== undefined
      ? Number(opts.indice)
      : (opts.index !== undefined ? Number(opts.index) : 1);
    var ignorarEncabezados = opts.ignorarEncabezados !== undefined
      ? Number(opts.ignorarEncabezados)
      : Number(opts.ignoreHeaders || opts.ignore_headers || 0);
    var sinNumerarEncabezados = opts.sinNumerarEncabezados !== undefined
      ? Number(opts.sinNumerarEncabezados)
      : Number(opts.noIndexHeaders || opts.no_index_headers || 0);

    var lineasCrudas = normalizarSaltosLinea(texto).split("\n");
    var subindices = [0, 0, 0, 0, 0, 0];
    var nivelPrevio = 2;
    var dentroBloqueCodigo = false;
    var pilaEncabezados = [];

    var lineasIndice = ["# Índice de contenidos"];
    var lineasSalida = [];

    for (var idx = 0; idx < lineasCrudas.length; idx++) {
      var linea = lineasCrudas[idx];

      var cantComillasInv = (linea.match(/`/g) || []).length;
      if (linea.startsWith("```") && cantComillasInv % 2 !== 0) {
        dentroBloqueCodigo = !dentroBloqueCodigo;
      }

      if (linea.startsWith("##") && !dentroBloqueCodigo) {
        var coincAlmohadillas = linea.match(/^#+/);
        var nivel = coincAlmohadillas ? coincAlmohadillas[0].length : 0;
        var profundidad = nivel - 2;

        if (nivel > nivelPrevio) {
          for (var s = profundidad; s < subindices.length; s++) {
            subindices[s] = 0;
          }
        }

        subindices[profundidad] = (subindices[profundidad] || 0) + 1;

        var subindice = "";
        for (var i = 0; i <= profundidad; i++) {
          subindice += "." + subindices[i];
        }

        var tituloCrudo = linea.length > nivel + 1 ? linea.slice(nivel + 1) : "";
        var titulo = tituloCrudo.replace(/\s+$/, "");

        var textoEncabezado = "";
        if (sinNumerarEncabezados > 0 && sinNumerarEncabezados <= nivel) {
          textoEncabezado = titulo;
        } else if (subdivision) {
          textoEncabezado = indicePrincipal + subindice + " " + titulo;
        } else {
          subindice = profundidad === 0 ? subindice.slice(1) + "." : subindice.slice(1);
          textoEncabezado = subindice + " " + titulo;
        }

        pilaEncabezados = pilaEncabezados.slice(0, profundidad);
        pilaEncabezados.push(textoEncabezado);

        lineasIndice.push(construirEnlaceIndice(profundidad, textoEncabezado, pilaEncabezados, usarWikilinks));
        lineasSalida.push("#".repeat(nivel) + " " + textoEncabezado);

        nivelPrevio = nivel;
      } else {
        lineasSalida.push(linea);
      }
    }

    lineasIndice.push("---");

    return insertarIndice(lineasSalida, lineasIndice, ignorarEncabezados);
  }

  /**
   * Función 'Quasi-Indexator':
   * Genera el índice a partir de los encabezados existentes sin modificarlos ni añadir números.
   */
  function quasiIndexar(texto, opciones) {
    var opts = opciones || {};
    var ignorarEncabezados = opts.ignorarEncabezados !== undefined
      ? Number(opts.ignorarEncabezados)
      : Number(opts.ignoreHeaders || opts.ignore_headers || 0);
    var lineasCrudas = normalizarSaltosLinea(texto).split("\n");

    var lineasIndice = ["# Índice de contenidos"];
    var lineasSalida = [];
    var dentroBloqueCodigo = false;

    for (var idx = 0; idx < lineasCrudas.length; idx++) {
      var linea = lineasCrudas[idx];

      var cantComillasInv = (linea.match(/`/g) || []).length;
      if (linea.startsWith("```") && cantComillasInv % 2 !== 0) {
        dentroBloqueCodigo = !dentroBloqueCodigo;
      }

      if (linea.startsWith("##") && !dentroBloqueCodigo) {
        var coincAlmohadillas = linea.match(/^#+/);
        var nivel = coincAlmohadillas ? coincAlmohadillas[0].length : 0;
        var profundidad = nivel - 2;

        var tituloCrudo = linea.length > nivel + 1 ? linea.slice(nivel + 1) : "";
        var titulo = tituloCrudo.replace(/\s+$/, "");

        lineasIndice.push(construirEnlaceIndice(profundidad, titulo, [], false));
      }
      lineasSalida.push(linea);
    }

    lineasIndice.push("---");
    return insertarIndice(lineasSalida, lineasIndice, ignorarEncabezados);
  }

  /**
   * Función 'Re-Indexator':
   * Borra el índice previo (si existe), retira la numeración anterior de los
   * encabezados y vuelve a generar el índice y los apartados desde cero.
   */
  function reIndexar(texto, opciones) {
    var sinIndice = eliminarIndice(texto);
    var lineas = sinIndice.split("\n");
    var lineasLimpias = [];

    for (var i = 0; i < lineas.length; i++) {
      var linea = lineas[i];

      var coincNumerada = linea.match(/^#{2,6} (?:\d+\.)+\d* /);
      var coincSimple = linea.match(/^#{2,6} /);

      if (coincNumerada || coincSimple) {
        var coinc = coincNumerada ? coincNumerada[0] : coincSimple[0];
        var hashMatch = linea.match(/^#+/);
        var nivel = hashMatch ? hashMatch[0].length : 2;
        var titulo = linea.slice(coinc.length - 1);
        lineasLimpias.push("#".repeat(nivel) + titulo);
      } else {
        lineasLimpias.push(linea);
      }
    }

    return indexar(lineasLimpias.join("\n"), opciones);
  }

  /**
   * Función 'De-Indexator':
   * Elimina el índice de contenidos y cualquier numeración de los encabezados,
   * restaurando la nota a su estado completamente limpio.
   */
  function desindexar(texto, opciones) {
    var opts = Object.assign({}, opciones, {
      ignorarEncabezados: 2,
      sinNumerarEncabezados: 2
    });
    return reIndexar(texto, opts);
  }

  /* =========================================================
     2. PREAJUSTES POR DEFECTO
     ========================================================= */

  var VALORES_DEFECTO = {
    usarWikilinks: false,
    subdivision: false,
    indice: 1,
    ignorarEncabezados: 0,
    sinNumerarEncabezados: 0
  };

  var PREAJUSTES_DEFECTO = [
    {
      id: "software",
      nombre: "Software",
      valores: { usarWikilinks: false, subdivision: false, indice: 1, ignorarEncabezados: 3, sinNumerarEncabezados: 2 }
    }
  ];
  for (var nSub = 1; nSub <= 10; nSub++) {
    PREAJUSTES_DEFECTO.push({
      id: "subdivision_" + nSub,
      nombre: "Subdivisión " + nSub + " (" + nSub + ".1, " + nSub + ".2, " + nSub + ".2.1...)",
      valores: { usarWikilinks: false, subdivision: true, indice: nSub, ignorarEncabezados: 0, sinNumerarEncabezados: 0 }
    });
  }

  /* =========================================================
     3. CONTROLADOR DE INTERFAZ DE USUARIO
     ========================================================= */

  function inicializarUI() {
    if (typeof document === "undefined" || typeof document.getElementById !== "function") {
      return;
    }
    var hostEntrada = document.getElementById("host-bloque-entrada");
    var hostSalida = document.getElementById("host-bloque-salida");

    if (!hostEntrada || !hostSalida || !window.DUtilsBloqueTexto) {
      setTimeout(inicializarUI, 60);
      return;
    }

    var estado = {
      funcionActiva: "re_indexator",
      usarWikilinks: VALORES_DEFECTO.usarWikilinks,
      subdivision: VALORES_DEFECTO.subdivision,
      indice: VALORES_DEFECTO.indice,
      ignorarEncabezados: VALORES_DEFECTO.ignorarEncabezados,
      sinNumerarEncabezados: VALORES_DEFECTO.sinNumerarEncabezados
    };

    var selectPreset = document.getElementById("select-preset");
    var checkWikilinks = document.getElementById("check-wikilinks");
    var checkSubdivision = document.getElementById("check-subdivision");
    var inputIndice = document.getElementById("input-index");
    var selectIgnorarEncabezados = document.getElementById("select-ignore-headers");
    var selectSinNumerarEncabezados = document.getElementById("select-no-index-headers");
    var btnReset = document.getElementById("btn-reset-vars");
    var avisoSeparador = document.getElementById("aviso-separador");
    var contenedorIndice = document.getElementById("contenedor-index");

    function actualizarIconosEstaticos() {
      if (!window.DUtilsIconos) return;
      var slots = document.querySelectorAll("[data-icono]");
      for (var i = 0; i < slots.length; i++) {
        var idIcono = slots[i].getAttribute("data-icono");
        var svg = window.DUtilsIconos.obtener ? window.DUtilsIconos.obtener(idIcono) : (window.DUtilsIconos[idIcono] || "");
        if (svg) {
          slots[i].innerHTML = svg;
        }
      }
    }

    actualizarIconosEstaticos();

    if (selectPreset) {
      selectPreset.innerHTML = "";
      for (var p = 0; p < PREAJUSTES_DEFECTO.length; p++) {
        var opt = document.createElement("option");
        opt.value = PREAJUSTES_DEFECTO[p].id;
        opt.textContent = PREAJUSTES_DEFECTO[p].nombre;
        selectPreset.appendChild(opt);
      }
      var optPersonalizado = document.createElement("option");
      optPersonalizado.value = "personalizado";
      optPersonalizado.textContent = "— Personalizado (configuración manual) —";
      selectPreset.appendChild(optPersonalizado);
    }

    var bloqueEntrada = window.DUtilsBloqueTexto.crear({
      contenedor: hostEntrada,
      id: "editor-entrada",
      titulo: "Nota original (bruto)",
      placeholder:
        "Escribe o pega aquí tu nota de Obsidian en bruto...\n\n" +
        "CONVENCIÓN IMPORTANTE: Coloca una línea con '---' exactamente donde quieras que se inserte el índice de contenidos.\n\n" +
        "Ejemplo:\n" +
        "---\n" +
        "## Primer apartado\n" +
        "### Subapartado\n" +
        "## Segundo apartado",
      soloLectura: false,
      acciones: ["pegar", "subir", "copiar", "borrar"],
      pista: "Usa una línea con '---' para marcar la posición del índice",
      autofocus: true,
      onChange: function () {
        procesarIndexacion();
      }
    });

    var bloqueSalida = window.DUtilsBloqueTexto.crear({
      contenedor: hostSalida,
      id: "editor-salida",
      titulo: "Nota indexada (resultado)",
      placeholder: "Aquí aparecerá tu nota indexada junto con el índice de contenidos generado...",
      soloLectura: true,
      acciones: ["copiar"],
      pista: "Listo para transferir y pegar directamente en Obsidian"
    });

    function verificarSeparador(texto) {
      if (!avisoSeparador) return;
      var tieneSeparador = false;
      if (texto) {
        var lineas = normalizarSaltosLinea(texto).split("\n");
        for (var i = 0; i < lineas.length; i++) {
          if (lineas[i] === "---") {
            tieneSeparador = true;
            break;
          }
        }
      }

      if (texto && !tieneSeparador && estado.funcionActiva !== "de_indexator") {
        avisoSeparador.classList.remove("oculto");
      } else {
        avisoSeparador.classList.add("oculto");
      }
    }

    function procesarIndexacion() {
      var textoEntrada = bloqueEntrada.obtenerTexto();
      verificarSeparador(textoEntrada);

      if (!textoEntrada || !textoEntrada.trim()) {
        bloqueSalida.establecerTexto("", false);
        return;
      }

      var opciones = {
        usarWikilinks: estado.usarWikilinks,
        subdivision: estado.subdivision,
        indice: estado.indice,
        ignorarEncabezados: estado.ignorarEncabezados,
        sinNumerarEncabezados: estado.sinNumerarEncabezados
      };

      var resultado = "";
      switch (estado.funcionActiva) {
        case "indexator":
          resultado = indexar(textoEntrada, opciones);
          break;
        case "quasi_indexator":
          resultado = quasiIndexar(textoEntrada, opciones);
          break;
        case "de_indexator":
          resultado = desindexar(textoEntrada, opciones);
          break;
        case "re_indexator":
        default:
          resultado = reIndexar(textoEntrada, opciones);
          break;
      }

      bloqueSalida.establecerTexto(resultado, false);
    }

    function sincronizarControles() {
      if (checkWikilinks) checkWikilinks.checked = estado.usarWikilinks;
      if (checkSubdivision) {
        checkSubdivision.checked = estado.subdivision;
        if (contenedorIndice) {
          contenedorIndice.style.opacity = estado.subdivision ? "1" : "0.55";
        }
      }
      if (inputIndice) inputIndice.value = estado.indice;
      if (selectIgnorarEncabezados) selectIgnorarEncabezados.value = String(estado.ignorarEncabezados);
      if (selectSinNumerarEncabezados) selectSinNumerarEncabezados.value = String(estado.sinNumerarEncabezados);

      var coincidencia = "personalizado";
      for (var p = 0; p < PREAJUSTES_DEFECTO.length; p++) {
        var v = PREAJUSTES_DEFECTO[p].valores;
        if (
          v.usarWikilinks === estado.usarWikilinks &&
          v.subdivision === estado.subdivision &&
          v.indice === estado.indice &&
          v.ignorarEncabezados === estado.ignorarEncabezados &&
          v.sinNumerarEncabezados === estado.sinNumerarEncabezados
        ) {
          coincidencia = PREAJUSTES_DEFECTO[p].id;
          break;
        }
      }
      if (selectPreset) selectPreset.value = coincidencia;
    }

    function aplicarPreajuste(idPreset) {
      if (idPreset === "personalizado") return;
      for (var i = 0; i < PREAJUSTES_DEFECTO.length; i++) {
        if (PREAJUSTES_DEFECTO[i].id === idPreset) {
          var vals = PREAJUSTES_DEFECTO[i].valores;
          estado.usarWikilinks = vals.usarWikilinks;
          estado.subdivision = vals.subdivision;
          estado.indice = vals.indice;
          estado.ignorarEncabezados = vals.ignorarEncabezados;
          estado.sinNumerarEncabezados = vals.sinNumerarEncabezados;
          sincronizarControles();
          procesarIndexacion();
          break;
        }
      }
    }

    var botonesFuncion = document.querySelectorAll(".btn-funcion");
    for (var b = 0; b < botonesFuncion.length; b++) {
      botonesFuncion[b].addEventListener("click", function () {
        var fn = this.getAttribute("data-funcion");
        if (!fn) return;

        estado.funcionActiva = fn;
        for (var j = 0; j < botonesFuncion.length; j++) {
          var esActivo = botonesFuncion[j] === this;
          botonesFuncion[j].classList.toggle("activo", esActivo);
          botonesFuncion[j].setAttribute("aria-checked", esActivo ? "true" : "false");
        }

        procesarIndexacion();
      });
    }

    if (selectPreset) {
      selectPreset.addEventListener("change", function () {
        aplicarPreajuste(this.value);
      });
    }

    if (checkWikilinks) {
      checkWikilinks.addEventListener("change", function () {
        estado.usarWikilinks = this.checked;
        sincronizarControles();
        procesarIndexacion();
      });
    }

    if (checkSubdivision) {
      checkSubdivision.addEventListener("change", function () {
        estado.subdivision = this.checked;
        sincronizarControles();
        procesarIndexacion();
      });
    }

    if (inputIndice) {
      inputIndice.addEventListener("input", function () {
        var val = parseInt(this.value, 10);
        estado.indice = isNaN(val) || val < 0 ? 0 : val;
        sincronizarControles();
        procesarIndexacion();
      });
    }

    if (selectIgnorarEncabezados) {
      selectIgnorarEncabezados.addEventListener("change", function () {
        estado.ignorarEncabezados = parseInt(this.value, 10) || 0;
        sincronizarControles();
        procesarIndexacion();
      });
    }

    if (selectSinNumerarEncabezados) {
      selectSinNumerarEncabezados.addEventListener("change", function () {
        estado.sinNumerarEncabezados = parseInt(this.value, 10) || 0;
        sincronizarControles();
        procesarIndexacion();
      });
    }

    if (btnReset) {
      btnReset.addEventListener("click", function () {
        estado.usarWikilinks = VALORES_DEFECTO.usarWikilinks;
        estado.subdivision = VALORES_DEFECTO.subdivision;
        estado.indice = VALORES_DEFECTO.indice;
        estado.ignorarEncabezados = VALORES_DEFECTO.ignorarEncabezados;
        estado.sinNumerarEncabezados = VALORES_DEFECTO.sinNumerarEncabezados;
        sincronizarControles();
        procesarIndexacion();
        bloqueEntrada.mostrarToast("Variables restablecidas", true);
        if (window.DUtilsUtil) window.DUtilsUtil.reproducirSonido("accion");
      });
    }

    sincronizarControles();

    if (bloqueEntrada.obtenerTexto()) {
      procesarIndexacion();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", inicializarUI);
  } else {
    inicializarUI();
  }

  window.DUtilsIndexator = {
    normalizarSaltosLinea: normalizarSaltosLinea,
    construirEnlaceIndice: construirEnlaceIndice,
    indexar: indexar,
    quasiIndexar: quasiIndexar,
    reIndexar: reIndexar,
    desindexar: desindexar,
    eliminarIndice: eliminarIndice,
    insertarIndice: insertarIndice,
    PREAJUSTES_DEFECTO: PREAJUSTES_DEFECTO
  };
})();
