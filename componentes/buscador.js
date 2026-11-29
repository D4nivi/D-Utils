/* =========================================================
   D-Utils · Lógica del buscador, normalización, filtros rápidos
   y agrupación por vistas de burbujas en portada
   ========================================================= */
(function () {
  "use strict";

  // Distribución simétrica en el arco según cantidad visible en la vista (1..6)
  var SLOTS_POR_CANTIDAD = {
    1: ["cima"],
    2: ["2", "3"],
    3: ["1", "cima", "4"],
    4: ["1", "2", "3", "4"],
    5: ["0", "1", "cima", "4", "5"],
    6: ["0", "1", "2", "3", "4", "5"]
  };

  // Normalización estricta: ignora mayúsculas, tildes y diacríticos
  function normalizar(s) {
    return (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  }

  function inicializarBuscador() {
    var listaEl = document.getElementById("lista");
    var inputBuscador = document.getElementById("buscador");
    var contenedorVacio = document.getElementById("vacio");
    var contadorVisibles = document.getElementById("contador-visibles");
    var chipsFiltro = Array.prototype.slice.call(document.querySelectorAll(".filter-chip"));
    var btnReset = document.getElementById("btnResetSearch");

    var paginadorVistas = document.getElementById("paginador-vistas");
    var btnVistaPrev = document.getElementById("btn-vista-prev");
    var btnVistaNext = document.getElementById("btn-vista-next");
    var indicadorVista = document.getElementById("indicador-vista");

    var tamanoVista = listaEl ? parseInt(listaEl.getAttribute("data-vista-tamano") || "0", 10) : 0;
    var vistaActual = 0;

    // Indexar elementos con su texto y metadatos
    var elementosLi = Array.prototype.slice.call(document.querySelectorAll("#lista > li"));
    var items = elementosLi.map(function (li) {
      var estado = li.getAttribute("data-estado") || "";
      var categoria = li.getAttribute("data-categoria") || "";
      var keywords = li.getAttribute("data-keywords") || "";
      var contenidoTexto = li.textContent || "";

      return {
        li: li,
        estado: estado,
        categoria: categoria,
        textoBusqueda: normalizar(contenidoTexto + " " + keywords)
      };
    });

    // Sincronizar contadores reales en chips de filtro
    function actualizarContadoresChips() {
      chipsFiltro.forEach(function (chip) {
        var filtro = chip.getAttribute("data-filtro") || "todos";
        var cuenta = 0;
        if (filtro === "todos") {
          cuenta = items.length;
        } else if (filtro === "disponibles" || filtro === "construccion") {
          cuenta = items.filter(function (it) { return it.estado === filtro; }).length;
        } else if (filtro.indexOf("cat-") === 0) {
          cuenta = items.filter(function (it) { return it.categoria === filtro; }).length;
        }

        var badgeCuenta = chip.querySelector(".chip-count");
        if (badgeCuenta) {
          badgeCuenta.textContent = String(cuenta);
        }
        if (chip.getAttribute("data-ocultar-si-cero") === "true") {
          chip.hidden = cuenta === 0;
        }
      });
    }

    var filtroActual = "todos";
    var coincidencias = [];

    function renderizarVista() {
      var total = coincidencias.length;
      var totalVistas = (tamanoVista > 0 && total > 0) ? Math.ceil(total / tamanoVista) : 1;
      if (vistaActual >= totalVistas) vistaActual = Math.max(0, totalVistas - 1);

      var inicio = tamanoVista > 0 ? vistaActual * tamanoVista : 0;
      var fin = tamanoVista > 0 ? inicio + tamanoVista : total;

      for (var i = 0; i < items.length; i++) {
        items[i].li.hidden = true;
        items[i].li.removeAttribute("data-slot");
      }

      var visiblesEnVista = coincidencias.slice(inicio, fin);
      var mapaSlots = SLOTS_POR_CANTIDAD[visiblesEnVista.length] || SLOTS_POR_CANTIDAD[6];

      for (var j = 0; j < visiblesEnVista.length; j++) {
        var item = visiblesEnVista[j];
        item.li.hidden = false;
        if (tamanoVista > 0) {
          item.li.setAttribute("data-slot", mapaSlots[j] || String(j));
        }
      }

      if (paginadorVistas) {
        paginadorVistas.hidden = !(tamanoVista > 0 && totalVistas > 1);
      }
      if (indicadorVista) {
        indicadorVista.textContent = (vistaActual + 1) + " / " + totalVistas;
      }
      if (btnVistaPrev) {
        btnVistaPrev.disabled = vistaActual <= 0;
      }
      if (btnVistaNext) {
        btnVistaNext.disabled = vistaActual >= totalVistas - 1;
      }
    }

    function aplicarFiltros(reiniciarVista) {
      if (reiniciarVista !== false) {
        vistaActual = 0;
      }

      var consulta = inputBuscador ? normalizar(inputBuscador.value) : "";
      var palabras = consulta.split(/\s+/).filter(Boolean);

      coincidencias = [];

      for (var i = 0; i < items.length; i++) {
        var item = items[i];

        var pasaFiltro = true;
        if (filtroActual === "disponibles") {
          pasaFiltro = item.estado === "disponibles";
        } else if (filtroActual === "construccion") {
          pasaFiltro = item.estado === "construccion";
        } else if (filtroActual.indexOf("cat-") === 0) {
          pasaFiltro = item.categoria === filtroActual;
        }

        var pasaTexto = true;
        if (palabras.length > 0) {
          pasaTexto = palabras.every(function (p) {
            return item.textoBusqueda.indexOf(p) !== -1;
          });
        }

        if (pasaFiltro && pasaTexto) {
          coincidencias.push(item);
        }
      }

      renderizarVista();

      if (contadorVisibles) {
        contadorVisibles.textContent = coincidencias.length + " de " + items.length + " utilidades";
      }
      if (contenedorVacio) {
        contenedorVacio.classList.toggle("visible", coincidencias.length === 0);
      }
    }

    if (inputBuscador) {
      inputBuscador.addEventListener("input", function () {
        aplicarFiltros(true);
        if (window.DUtils && window.DUtils.audio) {
          window.DUtils.audio.tecleo();
        }
      });
    }

    chipsFiltro.forEach(function (chip) {
      chip.addEventListener("click", function () {
        chipsFiltro.forEach(function (c) { c.classList.remove("active"); });
        chip.classList.add("active");
        filtroActual = chip.getAttribute("data-filtro") || "todos";
        aplicarFiltros(true);
        if (window.DUtils && window.DUtils.audio) {
          window.DUtils.audio.accion();
        }
      });
    });

    if (btnVistaPrev) {
      btnVistaPrev.addEventListener("click", function () {
        if (vistaActual > 0) {
          vistaActual--;
          renderizarVista();
        }
      });
    }

    if (btnVistaNext) {
      btnVistaNext.addEventListener("click", function () {
        var totalVistas = tamanoVista > 0 ? Math.ceil(coincidencias.length / tamanoVista) : 1;
        if (vistaActual < totalVistas - 1) {
          vistaActual++;
          renderizarVista();
        }
      });
    }

    if (btnReset) {
      btnReset.addEventListener("click", function () {
        if (inputBuscador) inputBuscador.value = "";
        filtroActual = "todos";
        chipsFiltro.forEach(function (c) { c.classList.remove("active"); });
        var chipTodos = chipsFiltro.filter(function (c) {
          return c.getAttribute("data-filtro") === "todos";
        })[0];
        if (chipTodos) chipTodos.classList.add("active");
        aplicarFiltros(true);
        if (inputBuscador) inputBuscador.focus();
        if (window.DUtils && window.DUtils.audio) {
          window.DUtils.audio.accion();
        }
      });
    }

    actualizarContadoresChips();
    aplicarFiltros(true);
  }

  window.DUtilsInicializarBuscador = inicializarBuscador;
})();
