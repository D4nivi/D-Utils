/* =========================================================
   D-Utils · Lógica del buscador, filtros rápidos, vistas de 6
   burbujas e interacciones (deriva, hover, explosión y transición)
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

  // Tiempos de interacción de burbujas (ajustables)
  var RETARDO_HOVER_EXPANSION_MS = 220; // Espera antes de abrir el detalle al pasar el ratón
  var DURACION_EXPLOSION_MS = 190;      // Tiempo del estallido antes de entrar en la utilidad

  var mediaReducirMovimiento = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

  function esEscritorioArco() {
    return window.innerWidth >= 960 && window.innerHeight >= 640;
  }

  function reducirMovimiento() {
    return !!(mediaReducirMovimiento && mediaReducirMovimiento.matches);
  }

  // Normalización estricta: ignora mayúsculas, tildes y diacríticos
  function normalizar(s) {
    return (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  }

  function inicializarInteraccionesConstelacion(listaEl, items) {
    if (!listaEl || !items.length) return;

    var mediaReducir = mediaReducirMovimiento;
    var soportaHover = window.matchMedia ? window.matchMedia("(hover: hover) and (pointer: fine)").matches : true;
    var itemExpandido = null;
    var navegando = false;
    var pausado = false;
    var timerNavegacion = null;
    var timerEsquiva = new WeakMap();
    var timerHoverExpansion = new WeakMap();

    // Parámetros orgánicos independientes por burbuja para la deriva caótica
    var semillasDeriva = items.map(function (it, idx) {
      var enlace = it.li.querySelector(".burbuja-card");
      return {
        li: it.li,
        card: enlace,
        fx1: 0.00072 + ((idx * 17) % 11) * 0.00007,
        fx2: 0.00131 + ((idx * 23) % 9) * 0.00009,
        fy1: 0.00084 + ((idx * 13) % 10) * 0.00008,
        fy2: 0.00147 + ((idx * 19) % 7) * 0.00011,
        px1: idx * 1.37,
        px2: idx * 2.51 + 0.8,
        py1: idx * 1.93 + 0.4,
        py2: idx * 2.89 + 1.2
      };
    });
    var animDerivaId = null;

    function pasoDeriva(marcaTiempo) {
      animDerivaId = null;
      if (pausado || reducirMovimiento() || document.hidden || !esEscritorioArco()) {
        return;
      }

      for (var i = 0; i < semillasDeriva.length; i++) {
        var s = semillasDeriva[i];
        if (!s.card || s.li.hidden) continue;

        if (s.li === itemExpandido || s.li.classList.contains("explotando")) {
          s.card.style.setProperty("--flotar-x", "0px");
          s.card.style.setProperty("--flotar-y", "0px");
          continue;
        }

        var dx = Math.sin(marcaTiempo * s.fx1 + s.px1) * 7.5 + Math.sin(marcaTiempo * s.fx2 + s.px2) * 3.8;
        var dy = Math.cos(marcaTiempo * s.fy1 + s.py1) * 8.5 + Math.sin(marcaTiempo * s.fy2 + s.py2) * 4.2;
        s.card.style.setProperty("--flotar-x", dx.toFixed(2) + "px");
        s.card.style.setProperty("--flotar-y", dy.toFixed(2) + "px");
      }

      animDerivaId = window.requestAnimationFrame(pasoDeriva);
    }

    function asegurarDeriva() {
      if (pausado || reducirMovimiento() || document.hidden || !esEscritorioArco()) {
        if (animDerivaId) {
          window.cancelAnimationFrame(animDerivaId);
          animDerivaId = null;
        }
        for (var i = 0; i < semillasDeriva.length; i++) {
          if (semillasDeriva[i].card) {
            semillasDeriva[i].card.style.setProperty("--flotar-x", "0px");
            semillasDeriva[i].card.style.setProperty("--flotar-y", "0px");
          }
        }
        return;
      }
      if (!animDerivaId) {
        animDerivaId = window.requestAnimationFrame(pasoDeriva);
      }
    }

    function limpiarRepulsion() {
      for (var i = 0; i < items.length; i++) {
        var li = items[i].li;
        li.style.setProperty("--rep-x", "0px");
        li.style.setProperty("--rep-y", "0px");
      }
    }

    function aplicarRepulsionVecinas(origenLi) {
      if (!esEscritorioArco() || !origenLi) {
        limpiarRepulsion();
        return;
      }

      var escenario = listaEl.closest(".escenario-constelacion");
      var escRect = escenario ? escenario.getBoundingClientRect() : null;
      var origRect = origenLi.getBoundingClientRect();
      var ox = origRect.left + origRect.width * 0.5;
      var oy = origRect.top + origRect.height * 0.5;
      var radioInfluencia = Math.max(290, origRect.width * 2.15);

      for (var i = 0; i < items.length; i++) {
        var vecino = items[i].li;
        if (vecino.hidden || vecino === origenLi) {
          vecino.style.setProperty("--rep-x", "0px");
          vecino.style.setProperty("--rep-y", "0px");
          continue;
        }

        var repActualX = parseFloat(vecino.style.getPropertyValue("--rep-x")) || 0;
        var repActualY = parseFloat(vecino.style.getPropertyValue("--rep-y")) || 0;
        var rect = vecino.getBoundingClientRect();
        var bx = (rect.left + rect.width * 0.5) - repActualX;
        var by = (rect.top + rect.height * 0.5) - repActualY;

        var dx = bx - ox;
        var dy = by - oy;
        var dist = Math.hypot(dx, dy);

        if (dist < 1 || dist > radioInfluencia) {
          vecino.style.setProperty("--rep-x", "0px");
          vecino.style.setProperty("--rep-y", "0px");
          continue;
        }

        var factor = 1 - (dist / radioInfluencia);
        var empuje = 18 + factor * 52;
        var rx = (dx / dist) * empuje;
        var ry = (dy / dist) * empuje;

        if (escRect) {
          var margen = rect.width * 0.45;
          var minX = (escRect.left + margen) - bx;
          var maxX = (escRect.right - margen) - bx;
          var minY = (escRect.top + margen * 0.65) - by;
          var maxY = (escRect.bottom - margen * 0.85) - by;
          rx = Math.max(minX, Math.min(maxX, rx));
          ry = Math.max(minY, Math.min(maxY, ry));
        }

        vecino.style.setProperty("--rep-x", rx.toFixed(1) + "px");
        vecino.style.setProperty("--rep-y", ry.toFixed(1) + "px");
      }
    }

    function activarRetrocesoSuave(li, clientX, clientY) {
      if (reducirMovimiento() || !esEscritorioArco()) return;
      if (typeof clientX !== "number" || typeof clientY !== "number") return;

      var rect = li.getBoundingClientRect();
      var cx = rect.left + rect.width * 0.5;
      var cy = rect.top + rect.height * 0.5;
      var dx = cx - clientX;
      var dy = cy - clientY;
      var dist = Math.hypot(dx, dy) || 1;

      var ex = (dx / dist) * 13;
      var ey = (dy / dist) * 11;

      var previo = timerEsquiva.get(li);
      if (previo) window.clearTimeout(previo);

      li.classList.add("esquivando");
      li.style.setProperty("--esquiva-x", ex.toFixed(1) + "px");
      li.style.setProperty("--esquiva-y", ey.toFixed(1) + "px");

      var t = window.setTimeout(function () {
        li.classList.remove("esquivando");
        li.style.setProperty("--esquiva-x", "0px");
        li.style.setProperty("--esquiva-y", "0px");
      }, 150);
      timerEsquiva.set(li, t);
    }

    function cancelarHoverPendiente(li) {
      var timer = timerHoverExpansion.get(li);
      if (timer) {
        window.clearTimeout(timer);
        timerHoverExpansion.delete(li);
      }
    }

    function expandirBurbuja(li) {
      if (!esEscritorioArco() || navegando) return;
      if (itemExpandido && itemExpandido !== li) {
        itemExpandido.classList.remove("expandida");
      }
      itemExpandido = li;
      li.classList.add("expandida");
      aplicarRepulsionVecinas(li);
    }

    function contraerBurbuja(li) {
      if (li) {
        cancelarHoverPendiente(li);
        li.classList.remove("expandida");
        if (itemExpandido === li) {
          itemExpandido = null;
          limpiarRepulsion();
        }
      } else {
        for (var i = 0; i < items.length; i++) {
          cancelarHoverPendiente(items[i].li);
          items[i].li.classList.remove("expandida");
        }
        itemExpandido = null;
        limpiarRepulsion();
      }
    }

    function irADestino(urlDestino) {
      if (
        window.DUtilsRouter &&
        typeof window.DUtilsRouter.puedeNavegar === "function" &&
        window.DUtilsRouter.puedeNavegar(urlDestino)
      ) {
        window.DUtilsRouter.navegarDesdeUrl(urlDestino);
        return;
      }
      window.location.href = urlDestino;
    }

    function explotarYNavegar(li, urlDestino) {
      if (navegando || !urlDestino) return;
      navegando = true;

      // Al explotar, las demás burbujas se reacomodan suavemente como si se hubiera dejado de tocar
      contraerBurbuja(null);
      li.style.setProperty("--esquiva-x", "0px");
      li.style.setProperty("--esquiva-y", "0px");
      li.classList.add("explotando");

      if (window.DUtils && window.DUtils.audio && typeof window.DUtils.audio.pop === "function") {
        window.DUtils.audio.pop();
      }

      if (reducirMovimiento()) {
        irADestino(urlDestino);
        return;
      }

      if (timerNavegacion) {
        window.clearTimeout(timerNavegacion);
      }
      timerNavegacion = window.setTimeout(function () {
        timerNavegacion = null;
        irADestino(urlDestino);
      }, DURACION_EXPLOSION_MS);
    }

    items.forEach(function (item) {
      var li = item.li;
      var enlace = li.querySelector(".burbuja-card");
      if (!enlace) return;

      if (soportaHover) {
        li.addEventListener("pointerenter", function (e) {
          if (li.hidden || navegando) return;

          if (window.DUtils && window.DUtils.audio && typeof window.DUtils.audio.burbujaHover === "function") {
            window.DUtils.audio.burbujaHover();
          }

          activarRetrocesoSuave(li, e.clientX, e.clientY);
          cancelarHoverPendiente(li);

          var timer = window.setTimeout(function () {
            timerHoverExpansion.delete(li);
            expandirBurbuja(li);
          }, RETARDO_HOVER_EXPANSION_MS);
          timerHoverExpansion.set(li, timer);
        });

        li.addEventListener("pointerleave", function () {
          if (navegando) return;
          contraerBurbuja(li);
        });
      }

      enlace.addEventListener("focus", function () {
        if (!li.hidden && !navegando) expandirBurbuja(li);
      });

      enlace.addEventListener("blur", function () {
        if (!navegando) contraerBurbuja(li);
      });

      enlace.addEventListener("click", function (e) {
        if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) {
          return;
        }
        var destino = enlace.getAttribute("href");
        if (!destino) return;
        e.preventDefault();
        explotarYNavegar(li, destino);
      });
    });

    window.addEventListener("resize", function () {
      asegurarDeriva();
      if (!esEscritorioArco()) {
        contraerBurbuja(null);
      } else if (itemExpandido) {
        aplicarRepulsionVecinas(itemExpandido);
      }
    }, { passive: true });

    document.addEventListener("visibilitychange", asegurarDeriva);
    if (mediaReducir && mediaReducir.addEventListener) {
      mediaReducir.addEventListener("change", asegurarDeriva);
    }

    asegurarDeriva();

    return {
      pausar: function () {
        pausado = true;
        if (timerNavegacion) {
          window.clearTimeout(timerNavegacion);
          timerNavegacion = null;
        }
        contraerBurbuja(null);
        asegurarDeriva();
      },
      reanudar: function () {
        if (!pausado) return;
        pausado = false;
        asegurarDeriva();
      },
      reiniciar: function () {
        if (timerNavegacion) {
          window.clearTimeout(timerNavegacion);
          timerNavegacion = null;
        }
        navegando = false;
        contraerBurbuja(null);
        for (var i = 0; i < items.length; i++) {
          var li = items[i].li;
          var timerElEsquiva = timerEsquiva.get(li);
          if (timerElEsquiva) {
            window.clearTimeout(timerElEsquiva);
            timerEsquiva.delete(li);
          }
          li.classList.remove("explotando", "esquivando");
          li.style.setProperty("--esquiva-x", "0px");
          li.style.setProperty("--esquiva-y", "0px");
          if (semillasDeriva[i] && semillasDeriva[i].card) {
            semillasDeriva[i].card.style.setProperty("--flotar-x", "0px");
            semillasDeriva[i].card.style.setProperty("--flotar-y", "0px");
          }
        }
        asegurarDeriva();
      }
    };
  }

  function inicializarBuscador() {
    var listaEl = document.getElementById("lista");
    var escenarioEl = listaEl ? listaEl.closest(".escenario-constelacion") : null;
    var inputBuscador = document.getElementById("buscador");
    var contenedorVacio = document.getElementById("vacio");
    var contadorVisibles = document.getElementById("contador-visibles");
    var chipsFiltro = Array.prototype.slice.call(document.querySelectorAll(".filter-chip"));
    var btnReset = document.getElementById("btnResetSearch");

    var paginadorVistas = document.getElementById("paginador-vistas");
    var btnVistaPrev = document.getElementById("btn-vista-prev");
    var btnVistaNext = document.getElementById("btn-vista-next");
    var btnCartelPrev = document.getElementById("btn-cartel-prev");
    var btnCartelNext = document.getElementById("btn-cartel-next");
    var indicadorVista = document.getElementById("indicador-vista");

    var tamanoVista = listaEl ? parseInt(listaEl.getAttribute("data-vista-tamano") || "0", 10) : 0;
    var vistaActual = 0;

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

    var controladorConstelacion = (tamanoVista > 0)
      ? inicializarInteraccionesConstelacion(listaEl, items)
      : null;

    function actualizarContadoresChips() {
      chipsFiltro.forEach(function (chip) {
        var filtro = chip.getAttribute("data-filtro") || "todos";
        var cuenta = 0;
        if (filtro === "todos") {
          cuenta = items.length;
        } else if (filtro.indexOf("cat-") === 0) {
          cuenta = items.filter(function (it) { return it.categoria === filtro; }).length;
        }

        var badgeCuenta = chip.querySelector(".chip-count");
        if (badgeCuenta) {
          badgeCuenta.textContent = String(cuenta);
        }
      });
    }

    var filtroActual = "todos";
    var coincidencias = [];
    var enTransicionVista = false;
    var buscadorPausado = false;
    var haInicializadoFiltros = false;
    var timerTransicionVista = null;
    var timerLimpiezaEntrada = null;
    var timerLimpiezaFiltro = null;

    function obtenerTotalVistas() {
      var total = coincidencias.length;
      return (tamanoVista > 0 && total > 0) ? Math.ceil(total / tamanoVista) : 1;
    }

    function emitirCambioVista(direccion, motivo) {
      var textoActual = inputBuscador ? normalizar(inputBuscador.value) : "";
      window.dispatchEvent(new CustomEvent("dutils:vista-cambiada", {
        detail: {
          vista: vistaActual,
          totalVistas: obtenerTotalVistas(),
          direccion: direccion || 0,
          motivo: motivo || "paginacion",
          busquedaActiva: textoActual.length > 0
        }
      }));
    }

    function limpiarClasesOleada() {
      if (!listaEl) return;
      listaEl.classList.remove("oleada-saliendo", "oleada-entrando", "filtro-entrando");
      for (var i = 0; i < items.length; i++) {
        items[i].li.style.removeProperty("--oleada-delay");
      }
    }

    function animarEntradaFiltro() {
      if (!listaEl || reducirMovimiento() || !esEscritorioArco()) return;
      if (timerLimpiezaFiltro) {
        window.clearTimeout(timerLimpiezaFiltro);
        timerLimpiezaFiltro = null;
      }
      listaEl.classList.remove("filtro-entrando");
      var visibles = items
        .filter(function (it) { return !it.li.hidden; })
        .map(function (it) { return it.li; });
      if (!visibles.length) return;

      asignarRetardosOleada(visibles, 1);
      void listaEl.offsetWidth;
      listaEl.classList.add("filtro-entrando");

      var duracion = (visibles.length - 1) * 26 + 360;
      timerLimpiezaFiltro = window.setTimeout(function () {
        timerLimpiezaFiltro = null;
        if (listaEl) listaEl.classList.remove("filtro-entrando");
        for (var k = 0; k < items.length; k++) {
          items[k].li.style.removeProperty("--oleada-delay");
        }
      }, duracion);
    }

    function asignarRetardosOleada(elementosLi, direccion) {
      var total = elementosLi.length;
      for (var j = 0; j < total; j++) {
        var orden = direccion < 0 ? (total - 1 - j) : j;
        elementosLi[j].style.setProperty("--oleada-delay", (orden * 26) + "ms");
      }
    }

    function renderizarVista(direccion, omitirEventoVista, motivo) {
      if (controladorConstelacion) {
        controladorConstelacion.reiniciar();
      }

      var total = coincidencias.length;
      var totalVistas = obtenerTotalVistas();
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

      if (escenarioEl) {
        escenarioEl.classList.toggle("pocos-resultados", visiblesEnVista.length < 6);
      }

      var hayMultiplesVistas = tamanoVista > 0 && totalVistas > 1;
      if (paginadorVistas) {
        paginadorVistas.hidden = !hayMultiplesVistas;
      }
      if (indicadorVista) {
        indicadorVista.textContent = (vistaActual + 1) + " / " + totalVistas;
      }
      if (btnVistaPrev) {
        btnVistaPrev.disabled = totalVistas <= 1;
      }
      if (btnVistaNext) {
        btnVistaNext.disabled = totalVistas <= 1;
      }
      if (btnCartelPrev) {
        btnCartelPrev.hidden = !hayMultiplesVistas;
        btnCartelPrev.disabled = !hayMultiplesVistas;
      }
      if (btnCartelNext) {
        btnCartelNext.hidden = !hayMultiplesVistas;
        btnCartelNext.disabled = !hayMultiplesVistas;
      }

      if (!omitirEventoVista) {
        emitirCambioVista(direccion || 0, motivo);
      }
    }

    function cambiarVista(nuevaVista, direccion) {
      var totalVistas = obtenerTotalVistas();
      if (totalVistas <= 1 || enTransicionVista) {
        return false;
      }

      var vistaDestino = ((nuevaVista % totalVistas) + totalVistas) % totalVistas;
      if (vistaDestino === vistaActual) {
        return false;
      }

      var dir = direccion || (nuevaVista > vistaActual ? 1 : -1);

      if (window.DUtils && window.DUtils.audio && typeof window.DUtils.audio.burbujaHover === "function") {
        window.DUtils.audio.burbujaHover();
      }

      if (!listaEl || reducirMovimiento() || !esEscritorioArco()) {
        vistaActual = vistaDestino;
        renderizarVista(dir, false);
        return true;
      }

      var visiblesSalientes = items
        .filter(function (it) { return !it.li.hidden; })
        .map(function (it) { return it.li; });

      enTransicionVista = true;
      if (timerTransicionVista) window.clearTimeout(timerTransicionVista);
      if (timerLimpiezaEntrada) window.clearTimeout(timerLimpiezaEntrada);

      if (controladorConstelacion) {
        controladorConstelacion.reiniciar();
      }

      limpiarClasesOleada();
      asignarRetardosOleada(visiblesSalientes, dir);
      void listaEl.offsetWidth;
      listaEl.classList.add("oleada-saliendo");

      vistaActual = vistaDestino;
      emitirCambioVista(dir);

      var esperaSalida = Math.max(140, Math.min(260, (visiblesSalientes.length - 1) * 26 + 130));
      timerTransicionVista = window.setTimeout(function () {
        timerTransicionVista = null;
        listaEl.classList.remove("oleada-saliendo");
        renderizarVista(dir, true);

        var visiblesEntrantes = items
          .filter(function (it) { return !it.li.hidden; })
          .map(function (it) { return it.li; });

        asignarRetardosOleada(visiblesEntrantes, dir);
        void listaEl.offsetWidth;
        listaEl.classList.add("oleada-entrando");

        var duracionEntrada = (visiblesEntrantes.length > 0 ? (visiblesEntrantes.length - 1) * 26 : 0) + 290;
        enTransicionVista = false;

        timerLimpiezaEntrada = window.setTimeout(function () {
          timerLimpiezaEntrada = null;
          limpiarClasesOleada();
        }, duracionEntrada);
      }, esperaSalida);

      return true;
    }

    function aplicarFiltros(reiniciarVista) {
      if (timerTransicionVista) {
        window.clearTimeout(timerTransicionVista);
        timerTransicionVista = null;
      }
      if (timerLimpiezaEntrada) {
        window.clearTimeout(timerLimpiezaEntrada);
        timerLimpiezaEntrada = null;
      }
      if (timerLimpiezaFiltro) {
        window.clearTimeout(timerLimpiezaFiltro);
        timerLimpiezaFiltro = null;
      }
      enTransicionVista = false;
      limpiarClasesOleada();

      if (reiniciarVista !== false) {
        vistaActual = 0;
      }

      var consulta = inputBuscador ? normalizar(inputBuscador.value) : "";
      var palabras = consulta.split(/\s+/).filter(Boolean);
      var hayFiltroActivo = consulta.length > 0 || filtroActual !== "todos";

      if (escenarioEl) {
        escenarioEl.classList.toggle("filtro-activo", hayFiltroActivo);
      }

      coincidencias = [];

      for (var i = 0; i < items.length; i++) {
        var item = items[i];

        var pasaFiltro = true;
        if (filtroActual.indexOf("cat-") === 0) {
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

      renderizarVista(0, false, "filtro");

      if (haInicializadoFiltros) {
        animarEntradaFiltro();
      }
      haInicializadoFiltros = true;

      if (contadorVisibles) {
        if (tamanoVista > 0) {
          contadorVisibles.hidden = !hayFiltroActivo;
          if (hayFiltroActivo) {
            contadorVisibles.textContent = coincidencias.length === 1
              ? "1 resultado"
              : (coincidencias.length + " resultados");
            contadorVisibles.classList.remove("actualizado");
            void contadorVisibles.offsetWidth;
            contadorVisibles.classList.add("actualizado");
          }
        } else {
          contadorVisibles.textContent = coincidencias.length + " de " + items.length + " utilidades";
        }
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
        chipsFiltro.forEach(function (c) {
          c.classList.remove("active");
          c.setAttribute("aria-selected", "false");
        });
        chip.classList.add("active");
        chip.setAttribute("aria-selected", "true");
        filtroActual = chip.getAttribute("data-filtro") || "todos";
        aplicarFiltros(true);
        if (window.DUtils && window.DUtils.audio) {
          window.DUtils.audio.accion();
        }
      });
    });

    if (btnVistaPrev) {
      btnVistaPrev.addEventListener("click", function () {
        cambiarVista(vistaActual - 1, -1);
      });
    }

    if (btnVistaNext) {
      btnVistaNext.addEventListener("click", function () {
        cambiarVista(vistaActual + 1, 1);
      });
    }

    if (btnCartelPrev) {
      btnCartelPrev.addEventListener("click", function () {
        cambiarVista(vistaActual - 1, -1);
      });
    }

    if (btnCartelNext) {
      btnCartelNext.addEventListener("click", function () {
        cambiarVista(vistaActual + 1, 1);
      });
    }

    var ultimoScrollVistaMs = 0;
    var acumuladorDeltaScroll = 0;
    var timerResetAcumulador = null;

    if (escenarioEl) {
      escenarioEl.addEventListener("wheel", function (e) {
        if (buscadorPausado) return;
        if (tamanoVista <= 0 || !esEscritorioArco()) return;
        if (obtenerTotalVistas() <= 1) return;

        var deltaPrincipal = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        if (!deltaPrincipal) return;

        e.preventDefault();

        var ahora = Date.now();
        if (enTransicionVista || (ahora - ultimoScrollVistaMs) < 420) {
          return;
        }

        if ((acumuladorDeltaScroll > 0 && deltaPrincipal < 0) || (acumuladorDeltaScroll < 0 && deltaPrincipal > 0)) {
          acumuladorDeltaScroll = 0;
        }
        acumuladorDeltaScroll += deltaPrincipal;

        if (timerResetAcumulador) window.clearTimeout(timerResetAcumulador);
        timerResetAcumulador = window.setTimeout(function () {
          acumuladorDeltaScroll = 0;
        }, 160);

        if (Math.abs(acumuladorDeltaScroll) < 20) return;

        var dir = acumuladorDeltaScroll > 0 ? 1 : -1;
        acumuladorDeltaScroll = 0;
        if (cambiarVista(vistaActual + dir, dir)) {
          ultimoScrollVistaMs = ahora;
        }
      }, { passive: false });
    }

    window.addEventListener("keydown", function (e) {
      if (buscadorPausado) return;
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (tamanoVista <= 0 || obtenerTotalVistas() <= 1) return;

      var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : "";
      if (tag === "input" || tag === "textarea" || tag === "select" || (e.target && e.target.isContentEditable)) {
        return;
      }

      if (e.key === "ArrowRight") {
        if (cambiarVista(vistaActual + 1, 1)) e.preventDefault();
      } else if (e.key === "ArrowLeft") {
        if (cambiarVista(vistaActual - 1, -1)) e.preventDefault();
      }
    });

    if (btnReset) {
      btnReset.addEventListener("click", function () {
        if (inputBuscador) inputBuscador.value = "";
        filtroActual = "todos";
        chipsFiltro.forEach(function (c) {
          c.classList.remove("active");
          c.setAttribute("aria-selected", "false");
        });
        var chipTodos = chipsFiltro.filter(function (c) {
          return c.getAttribute("data-filtro") === "todos";
        })[0];
        if (chipTodos) {
          chipTodos.classList.add("active");
          chipTodos.setAttribute("aria-selected", "true");
        }
        aplicarFiltros(true);
        if (inputBuscador) inputBuscador.focus();
        if (window.DUtils && window.DUtils.audio) {
          window.DUtils.audio.accion();
        }
      });
    }

    // Restaurar burbujas e interacción al volver desde el historial (bfcache)
    window.addEventListener("pageshow", function (e) {
      if (timerTransicionVista) {
        window.clearTimeout(timerTransicionVista);
        timerTransicionVista = null;
      }
      if (timerLimpiezaEntrada) {
        window.clearTimeout(timerLimpiezaEntrada);
        timerLimpiezaEntrada = null;
      }
      enTransicionVista = false;
      limpiarClasesOleada();

      if (e && e.persisted) {
        renderizarVista(0, true);
      } else if (controladorConstelacion) {
        controladorConstelacion.reiniciar();
      }
    });

    window.DUtilsBuscador = {
      pausar: function () {
        buscadorPausado = true;
        if (controladorConstelacion && controladorConstelacion.pausar) {
          controladorConstelacion.pausar();
        }
      },
      reanudar: function () {
        buscadorPausado = false;
        if (controladorConstelacion && controladorConstelacion.reanudar) {
          controladorConstelacion.reanudar();
        }
      },
      reiniciar: function () {
        if (controladorConstelacion && controladorConstelacion.reiniciar) {
          controladorConstelacion.reiniciar();
        }
      }
    };

    actualizarContadoresChips();
    aplicarFiltros(true);
  }

  window.DUtilsInicializarBuscador = inicializarBuscador;
})();
