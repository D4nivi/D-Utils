/* =========================================================
   D-Utils · Editor de imágenes · Controlador Principal
   Conecta DOM, Dropzone, Zoom, Operaciones, Anotaciones,
   Edición in situ de texto, Recorte interactivo y Exportación
   ========================================================= */
(function (global) {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    var Motor = global.DUtilsEditorMotor;
    var Anot = global.DUtilsEditorAnotaciones;
    var Util = global.DUtilsUtil;

    if (!Motor || !Anot) return;

    // ---------- Referencias DOM ----------
    var elAvisoError = document.getElementById("aviso-error");
    var elAvisoErrorTexto = document.getElementById("aviso-error-texto");
    var elZonaCarga = document.getElementById("zona-carga");
    var elZonaVisor = document.getElementById("zona-visor");
    var elPanelHerramientas = document.getElementById("panel-herramientas");

    var elInfoNombre = document.getElementById("info-nombre-archivo");
    var elInfoDims = document.getElementById("info-dimensiones");
    var elInfoAnot = document.getElementById("info-anotaciones");

    var btnDeshacer = document.getElementById("btn-deshacer");
    var btnRehacer = document.getElementById("btn-rehacer");
    var btnRestablecer = document.getElementById("btn-restablecer");
    var btnCambiarImagen = document.getElementById("btn-cambiar-imagen");
    var inputCambiarImagen = document.getElementById("input-cambiar-imagen");

    var elEscenario = document.getElementById("escenario-visor");
    var elCanvasWrap = document.getElementById("canvas-wrap");
    var elCanvas = document.getElementById("canvas-editor");
    var ctxVisor = elCanvas.getContext("2d");

    var btnZoomMenos = document.getElementById("btn-zoom-menos");
    var btnZoomMas = document.getElementById("btn-zoom-mas");
    var btnZoomAjustar = document.getElementById("btn-zoom-ajustar");
    var btnZoom100 = document.getElementById("btn-zoom-100");
    var elZoomValor = document.getElementById("zoom-valor");
    var elPistaVisor = document.getElementById("pista-visor");

    // Pestañas
    var btnTabOperaciones = document.getElementById("btn-tab-operaciones");
    var btnTabAnotar = document.getElementById("btn-tab-anotar");
    var panelOperaciones = document.getElementById("panel-operaciones");
    var panelAnotar = document.getElementById("panel-anotar");

    // Operaciones
    var btnRotarIzq = document.getElementById("btn-rotar-izq");
    var btnRotarDer = document.getElementById("btn-rotar-der");
    var btnReflejarH = document.getElementById("btn-reflejar-h");
    var btnVoltearV = document.getElementById("btn-voltear-v");

    var btnProporcion = document.getElementById("btn-proporcion");
    var icoCandado = document.getElementById("ico-candado");
    var inputResizeW = document.getElementById("input-resize-w");
    var inputResizeH = document.getElementById("input-resize-h");
    var btnsEscala = document.querySelectorAll(".ei-btn-escala");
    var btnAplicarResize = document.getElementById("btn-aplicar-resize");

    // Recorte
    var btnIniciarRecorte = document.getElementById("btn-iniciar-recorte");
    var badgeRecorteEstado = document.getElementById("badge-recorte-estado");
    var controlesRecorte = document.getElementById("controles-recorte");
    var overlayRecorte = document.getElementById("overlay-recorte");
    var recorteCaja = document.getElementById("recorte-caja");
    var recorteEtiqueta = document.getElementById("recorte-etiqueta-tamano");
    var btnsRatio = document.querySelectorAll(".ei-btn-ratio");
    var inputCropX = document.getElementById("input-crop-x");
    var inputCropY = document.getElementById("input-crop-y");
    var inputCropW = document.getElementById("input-crop-w");
    var inputCropH = document.getElementById("input-crop-h");
    var btnAplicarRecorte = document.getElementById("btn-aplicar-recorte");
    var btnCancelarRecorte = document.getElementById("btn-cancelar-recorte");

    // Anotaciones
    var btnsHerramienta = document.querySelectorAll(".ei-tool-btn");
    var btnsSwatch = document.querySelectorAll(".ei-swatch");
    var inputColorLibre = document.getElementById("input-color-libre");
    var elColorHexLabel = document.getElementById("color-hex-label");

    var propModoForma = document.getElementById("prop-modo-forma");
    var btnsRelleno = document.querySelectorAll("[data-relleno]");
    var propGrosor = document.getElementById("prop-grosor");
    var labelGrosor = document.getElementById("label-grosor");
    var inputGrosor = document.getElementById("input-grosor");
    var valorGrosor = document.getElementById("valor-grosor");

    var propNumero = document.getElementById("prop-numero");
    var inputSiguienteNumero = document.getElementById("input-siguiente-numero");
    var btnReiniciarNumero = document.getElementById("btn-reiniciar-numero");

    var propTexto = document.getElementById("prop-texto");
    var selectFuenteTexto = document.getElementById("select-fuente-texto");
    var inputTamanoTexto = document.getElementById("input-tamano-texto");
    var checkTextoContorno = document.getElementById("check-texto-contorno");
    var inputDesenfoqueTexto = document.getElementById("input-desenfoque-texto");
    var inputTextoFlotante = document.getElementById("input-texto-flotante");

    var btnEliminarSeleccion = document.getElementById("btn-eliminar-seleccion");
    var btnLimpiarAnotaciones = document.getElementById("btn-limpiar-anotaciones");

    // Exportar
    var btnsFormato = document.querySelectorAll("[data-formato]");
    var cajaCalidadExportar = document.getElementById("caja-calidad-exportar");
    var inputCalidadExportar = document.getElementById("input-calidad-exportar");
    var elCalidadValor = document.getElementById("calidad-valor");
    var btnDescargar = document.getElementById("btn-descargar");
    var btnCopiarImagen = document.getElementById("btn-copiar-imagen");

    // ---------- Estado de interfaz ----------
    var ui = {
      pestana: "operaciones",
      zoomModo: "ajustar", // "ajustar" | "manual"
      zoomEscala: 1,
      escalaActualCss: 1,
      mantenerProporcion: true,

      // Recorte
      recorteActivo: false,
      recorteRatio: "libre", // "libre" o número
      recorteRect: { x: 0, y: 0, w: 100, h: 100 },
      recorteArrastre: null,

      // Anotación
      herramienta: "rectangulo",
      color: "#e62020",
      modoRelleno: "borde",
      grosor: 5,
      radioNumero: 22,
      fuenteTexto: "Rubik, sans-serif",
      tamanoTexto: 32,
      textoContorno: true,
      textoDesenfoque: 0,

      idSeleccionada: null,
      borrador: null,
      interaccionCanvas: null,
      editandoTexto: null,

      formatoSalida: "png",
      calidadSalida: 92
    };

    // ---------- Utilidades de interfaz ----------
    function notificar(mensaje, tipo) {
      if (global.DUtilsToast && typeof global.DUtilsToast.mostrar === "function") {
        global.DUtilsToast.mostrar(mensaje, tipo || "info");
      }
    }

    function sonido(tipo) {
      if (Util && typeof Util.reproducirSonido === "function") {
        Util.reproducirSonido(tipo);
      }
    }

    function mostrarError(msg) {
      if (!msg) {
        elAvisoError.classList.add("oculto");
        elAvisoErrorTexto.textContent = "";
        return;
      }
      elAvisoErrorTexto.textContent = msg;
      elAvisoError.classList.remove("oculto");
    }

    function poblarIconos() {
      if (!global.DUtilsIconos) return;
      var nodos = document.querySelectorAll("[data-icono]");
      for (var i = 0; i < nodos.length; i++) {
        var el = nodos[i];
        var id = el.getAttribute("data-icono");
        var html = global.DUtilsIconos.obtener ? global.DUtilsIconos.obtener(id) : (global.DUtilsIconos[id] || "");
        if (html) el.innerHTML = html;
      }
    }

    // ---------- Renderizado y escala del visor ----------
    function actualizarEscalaCanvas() {
      if (!Motor.estado.cargada || !Motor.estado.lienzoBase) return;
      var w = Motor.estado.lienzoBase.width;
      var h = Motor.estado.lienzoBase.height;

      var escala = 1;
      if (ui.zoomModo === "ajustar") {
        // Ocultar momentáneamente el tamaño del canvas y el desbordamiento para medir
        // el espacio útil exacto del escenario sin barras de scroll residuales ni retroalimentación.
        var prevOverflow = elEscenario.style.overflow;
        elEscenario.style.overflow = "hidden";
        elCanvas.style.width = "0px";
        elCanvas.style.height = "0px";

        var dispW = Math.max(180, elEscenario.clientWidth - 40);
        var dispH = Math.max(180, elEscenario.clientHeight - 40);
        elEscenario.style.overflow = prevOverflow;

        escala = Math.min(dispW / w, dispH / h, 1);
        if (escala <= 0) escala = 1;
      } else {
        escala = ui.zoomEscala;
      }

      ui.escalaActualCss = escala;
      elCanvas.style.width = Math.max(1, Math.round(w * escala)) + "px";
      elCanvas.style.height = Math.max(1, Math.round(h * escala)) + "px";

      elZoomValor.textContent = Math.round(escala * 100) + "%";

      if (ui.recorteActivo) {
        actualizarOverlayRecorteDOM();
      }
      if (ui.editandoTexto) {
        posicionarTextareaFlotante();
      }
    }

    function renderizarVisor(forzarEscala) {
      if (!Motor.estado.cargada || !Motor.estado.lienzoBase) return;
      var base = Motor.estado.lienzoBase;

      var cambioTamano = elCanvas.width !== base.width || elCanvas.height !== base.height;
      if (cambioTamano) {
        elCanvas.width = base.width;
        elCanvas.height = base.height;
      }

      if (cambioTamano || forzarEscala || !elCanvas.style.width) {
        actualizarEscalaCanvas();
      }

      ctxVisor.clearRect(0, 0, elCanvas.width, elCanvas.height);
      ctxVisor.drawImage(base, 0, 0);

      // Si estamos editando un texto existente, lo ocultamos temporalmente del canvas
      var listaVisible = Motor.estado.anotaciones;
      if (ui.editandoTexto && ui.editandoTexto.idExistente) {
        listaVisible = Motor.estado.anotaciones.filter(function (item) {
          return item.id !== ui.editandoTexto.idExistente;
        });
      }

      var idSel = (ui.pestana === "anotar" && !ui.recorteActivo) ? ui.idSeleccionada : null;
      Anot.renderizarLista(ctxVisor, listaVisible, idSel, ui.escalaActualCss);

      if (ui.borrador) {
        Anot.dibujarUna(ctxVisor, ui.borrador);
      }
    }

    function actualizarCabeceraYControles() {
      var cargado = Motor.estado.cargada;
      elPanelHerramientas.classList.toggle("ei-sin-imagen", !cargado);
      elZonaCarga.classList.toggle("oculto", cargado);
      elZonaVisor.classList.toggle("oculto", !cargado);

      if (!cargado) return;

      var w = Motor.estado.lienzoBase.width;
      var h = Motor.estado.lienzoBase.height;

      elInfoNombre.textContent = Motor.estado.nombreArchivo;
      elInfoNombre.title = Motor.estado.nombreArchivo;
      elInfoDims.textContent = w + " × " + h + " px";

      var numAnot = Motor.estado.anotaciones.length;
      elInfoAnot.textContent = numAnot + (numAnot === 1 ? " anotación" : " anotaciones");
      elInfoAnot.classList.toggle("oculto", numAnot === 0);

      btnDeshacer.disabled = Motor.estado.historialDeshacer.length === 0;
      btnRehacer.disabled = Motor.estado.historialRehacer.length === 0;
      btnRestablecer.disabled = Motor.estado.historialDeshacer.length === 0 && numAnot === 0;
      btnLimpiarAnotaciones.disabled = numAnot === 0;

      inputResizeW.value = w;
      inputResizeH.value = h;
      inputSiguienteNumero.value = Motor.estado.siguienteNumero;

      actualizarPanelPropiedadesAnotar();
      actualizarCursorYPista();
    }

    function actualizarCursorYPista() {
      elCanvas.classList.remove("cursor-mover", "cursor-mano", "cursor-mano-arrastrando", "cursor-texto", "cursor-por-defecto");
      if (ui.pestana === "operaciones") {
        if (!ui.recorteActivo) {
          elCanvas.classList.add("cursor-mano");
        } else {
          elCanvas.classList.add("cursor-por-defecto");
        }
        elPistaVisor.textContent = ui.recorteActivo
          ? "Arrastra los tiradores para ajustar el recorte. Pulsa Enter para aplicar o Esc para cancelar."
          : "Usa el panel derecho para operar o arrastra el lienzo si has hecho zoom. Ctrl+V pega otra imagen.";
        return;
      }

      var pistas = {
        seleccion: "Haz clic para seleccionar una anotación, arrastra para moverla o pulsa Supr para borrarla.",
        mano: "Arrastra sobre la imagen para desplazarte libremente por el lienzo (atajo H).",
        rectangulo: "Arrastra sobre la imagen para dibujar un rectángulo (mantén Shift para cuadrado 1:1).",
        circulo: "Arrastra sobre la imagen para dibujar un círculo o elipse (mantén Shift para círculo 1:1).",
        flecha: "Arrastra desde el origen hasta la punta de la flecha (mantén Shift para alinear cada 45°).",
        lapiz: "Dibuja libremente con el ratón o dedo sobre la imagen.",
        numero: "Haz clic sobre la imagen para colocar el paso numerado #" + Motor.estado.siguienteNumero + ".",
        texto: "Haz clic para escribir texto nuevo o haz doble clic sobre un texto existente para editarlo."
      };

      if (ui.herramienta === "seleccion") elCanvas.classList.add("cursor-mover");
      else if (ui.herramienta === "mano") elCanvas.classList.add("cursor-mano");
      else if (ui.herramienta === "texto") elCanvas.classList.add("cursor-texto");

      elPistaVisor.textContent = pistas[ui.herramienta] || "";
    }

    // ---------- Carga de archivos ----------
    function procesarArchivoImagen(archivo) {
      if (!archivo) return;
      mostrarError("");
      cancelarEdicionTexto();
      cancelarModoRecorte();

      Motor.cargarArchivo(archivo).then(function (info) {
        var ladoMax = Math.max(info.ancho, info.alto);
        ui.grosor = Math.max(2, Math.min(40, Math.round(ladoMax * 0.005)));
        ui.radioNumero = Math.max(14, Math.min(64, Math.round(ladoMax * 0.022)));
        ui.tamanoTexto = Math.max(18, Math.min(140, Math.round(ladoMax * 0.036)));
        ui.idSeleccionada = null;
        ui.borrador = null;
        ui.zoomModo = "ajustar";

        actualizarCabeceraYControles();
        renderizarVisor(true);
        // Recalcular una vez el layout del visor sea visible
        global.requestAnimationFrame(function () {
          renderizarVisor(true);
        });
        notificar("Imagen cargada (" + info.ancho + " × " + info.alto + " px)", "ok");
      }).catch(function (err) {
        mostrarError(err && err.message ? err.message : "No se pudo cargar la imagen.");
      });
    }

    if (global.DUtilsDropzone) {
      global.DUtilsDropzone.crear({
        contenedor: "#drop-imagen",
        id: "drop-editor-imagen",
        idInput: "fichero-editor-imagen",
        accept: "image/png,image/jpeg,image/webp,image/gif,image/bmp",
        multiple: false,
        icono: "imagen",
        texto: "Arrastra una imagen aquí o <strong>haz clic para elegirla</strong>",
        pista: "PNG, JPG, WebP, GIF o BMP · También puedes pegar con <kbd>Ctrl</kbd>+<kbd>V</kbd>",
        soportaPegado: true,
        onArchivos: function (archivos) {
          if (archivos && archivos[0]) {
            procesarArchivoImagen(archivos[0]);
          }
        },
        onError: function (msg) {
          mostrarError(msg);
        }
      });
    }

    // Permitir soltar otra imagen directamente encima del visor activo
    elEscenario.addEventListener("dragover", function (e) {
      if (!Motor.estado.cargada) return;
      e.preventDefault();
      elEscenario.classList.add("drag-sobre");
    });

    elEscenario.addEventListener("dragleave", function () {
      elEscenario.classList.remove("drag-sobre");
    });

    elEscenario.addEventListener("drop", function (e) {
      if (!Motor.estado.cargada) return;
      e.preventDefault();
      elEscenario.classList.remove("drag-sobre");
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f && /^image\//i.test(f.type || "")) {
        procesarArchivoImagen(f);
      } else if (f) {
        notificar("Formato no compatible. Usa PNG, JPG, WebP, GIF o BMP.", "warn");
      }
    });

    btnCambiarImagen.addEventListener("click", function () {
      sonido("click");
      inputCambiarImagen.click();
    });

    inputCambiarImagen.addEventListener("change", function () {
      if (this.files && this.files[0]) {
        procesarArchivoImagen(this.files[0]);
        this.value = "";
      }
    });

    // ---------- Cambio de pestaña (Operaciones / Anotar) ----------
    function activarPestana(nombre) {
      ui.pestana = nombre;
      var esOp = nombre === "operaciones";

      btnTabOperaciones.classList.toggle("activo", esOp);
      btnTabOperaciones.setAttribute("aria-selected", esOp ? "true" : "false");
      btnTabAnotar.classList.toggle("activo", !esOp);
      btnTabAnotar.setAttribute("aria-selected", !esOp ? "true" : "false");

      panelOperaciones.classList.toggle("oculto", !esOp);
      panelAnotar.classList.toggle("oculto", esOp);

      if (!esOp && ui.recorteActivo) {
        cancelarModoRecorte();
      }
      if (esOp) {
        confirmarEdicionTexto();
        ui.idSeleccionada = null;
      }

      renderizarVisor();
      actualizarCursorYPista();
    }

    btnTabOperaciones.addEventListener("click", function () {
      sonido("click");
      activarPestana("operaciones");
    });

    btnTabAnotar.addEventListener("click", function () {
      sonido("click");
      activarPestana("anotar");
    });

    // ---------- Operaciones geométricas ----------
    function renderParaHornear(ctx, lista) {
      Anot.renderizarLista(ctx, lista, null, 1);
    }

    function trasOperacionGeometrica(teniaAnotaciones, mensajeToast) {
      ui.idSeleccionada = null;
      ui.borrador = null;
      actualizarCabeceraYControles();
      renderizarVisor();
      if (teniaAnotaciones) {
        notificar("Anotaciones integradas tras transformar (Ctrl+Z para deshacer)", "info");
      } else if (mensajeToast) {
        notificar(mensajeToast, "ok");
      }
    }

    btnRotarIzq.addEventListener("click", function () {
      if (!Motor.estado.cargada) return;
      cancelarModoRecorte();
      var hadAnot = Motor.estado.anotaciones.length > 0;
      sonido("accion");
      Motor.rotar(-90, renderParaHornear);
      trasOperacionGeometrica(hadAnot);
    });

    btnRotarDer.addEventListener("click", function () {
      if (!Motor.estado.cargada) return;
      cancelarModoRecorte();
      var hadAnot = Motor.estado.anotaciones.length > 0;
      sonido("accion");
      Motor.rotar(90, renderParaHornear);
      trasOperacionGeometrica(hadAnot);
    });

    btnReflejarH.addEventListener("click", function () {
      if (!Motor.estado.cargada) return;
      cancelarModoRecorte();
      var hadAnot = Motor.estado.anotaciones.length > 0;
      sonido("accion");
      Motor.reflejarHorizontal(renderParaHornear);
      trasOperacionGeometrica(hadAnot);
    });

    btnVoltearV.addEventListener("click", function () {
      if (!Motor.estado.cargada) return;
      cancelarModoRecorte();
      var hadAnot = Motor.estado.anotaciones.length > 0;
      sonido("accion");
      Motor.voltearVertical(renderParaHornear);
      trasOperacionGeometrica(hadAnot);
    });

    // ---------- Cambiar tamaño ----------
    btnProporcion.addEventListener("click", function () {
      ui.mantenerProporcion = !ui.mantenerProporcion;
      btnProporcion.classList.toggle("activo", ui.mantenerProporcion);
      btnProporcion.setAttribute("aria-pressed", ui.mantenerProporcion ? "true" : "false");
      if (global.DUtilsIconos) {
        icoCandado.innerHTML = global.DUtilsIconos[ui.mantenerProporcion ? "candado" : "candadoAbierto"] || "";
      }
      sonido("click");
    });

    inputResizeW.addEventListener("input", function () {
      if (!Motor.estado.cargada || !ui.mantenerProporcion) return;
      var w = parseInt(inputResizeW.value, 10);
      if (w > 0) {
        var ratio = Motor.estado.lienzoBase.height / Motor.estado.lienzoBase.width;
        inputResizeH.value = Math.max(1, Math.round(w * ratio));
      }
    });

    inputResizeH.addEventListener("input", function () {
      if (!Motor.estado.cargada || !ui.mantenerProporcion) return;
      var h = parseInt(inputResizeH.value, 10);
      if (h > 0) {
        var ratio = Motor.estado.lienzoBase.width / Motor.estado.lienzoBase.height;
        inputResizeW.value = Math.max(1, Math.round(h * ratio));
      }
    });

    for (var ie = 0; ie < btnsEscala.length; ie++) {
      btnsEscala[ie].addEventListener("click", function () {
        if (!Motor.estado.cargada) return;
        var factor = parseFloat(this.getAttribute("data-escala")) || 1;
        inputResizeW.value = Math.max(1, Math.round(Motor.estado.lienzoBase.width * factor));
        inputResizeH.value = Math.max(1, Math.round(Motor.estado.lienzoBase.height * factor));
        sonido("click");
      });
    }

    function aplicarCambioTamano() {
      if (!Motor.estado.cargada) return;
      var nw = parseInt(inputResizeW.value, 10);
      var nh = parseInt(inputResizeH.value, 10);
      if (!nw || !nh || nw < 1 || nh < 1) {
        notificar("Introduce dimensiones válidas mayores que 0.", "warn");
        return;
      }
      cancelarModoRecorte();
      var hadAnot = Motor.estado.anotaciones.length > 0;
      if (Motor.redimensionar(nw, nh, renderParaHornear)) {
        sonido("accion");
        trasOperacionGeometrica(hadAnot, "Tamaño actualizado a " + nw + " × " + nh + " px");
      }
    }

    btnAplicarResize.addEventListener("click", aplicarCambioTamano);
    inputResizeW.addEventListener("keydown", function (e) { if (e.key === "Enter") aplicarCambioTamano(); });
    inputResizeH.addEventListener("keydown", function (e) { if (e.key === "Enter") aplicarCambioTamano(); });

    // ---------- Recorte interactivo ----------
    function limitarRectRecorte(r) {
      if (!Motor.estado.cargada) return r;
      var maxW = Motor.estado.lienzoBase.width;
      var maxH = Motor.estado.lienzoBase.height;
      var w = Math.max(10, Math.min(maxW, Math.round(r.w)));
      var h = Math.max(10, Math.min(maxH, Math.round(r.h)));
      var x = Math.max(0, Math.min(maxW - w, Math.round(r.x)));
      var y = Math.max(0, Math.min(maxH - h, Math.round(r.y)));
      return { x: x, y: y, w: w, h: h };
    }

    function actualizarOverlayRecorteDOM() {
      if (!ui.recorteActivo || !Motor.estado.cargada) return;
      var r = ui.recorteRect;
      var esc = ui.escalaActualCss;

      recorteCaja.style.left = (r.x * esc) + "px";
      recorteCaja.style.top = (r.y * esc) + "px";
      recorteCaja.style.width = Math.max(4, r.w * esc) + "px";
      recorteCaja.style.height = Math.max(4, r.h * esc) + "px";

      recorteEtiqueta.textContent = r.w + " × " + r.h + " px";

      inputCropX.value = r.x;
      inputCropY.value = r.y;
      inputCropW.value = r.w;
      inputCropH.value = r.h;
    }

    function iniciarModoRecorte() {
      if (!Motor.estado.cargada) return;
      confirmarEdicionTexto();
      ui.recorteActivo = true;
      var w = Motor.estado.lienzoBase.width;
      var h = Motor.estado.lienzoBase.height;
      var margenX = Math.round(w * 0.1);
      var margenY = Math.round(h * 0.1);

      ui.recorteRect = limitarRectRecorte({
        x: margenX,
        y: margenY,
        w: Math.max(20, w - margenX * 2),
        h: Math.max(20, h - margenY * 2)
      });

      if (ui.recorteRatio !== "libre") {
        ajustarRecorteARatio(parseFloat(ui.recorteRatio));
      }

      overlayRecorte.classList.remove("oculto");
      controlesRecorte.classList.remove("oculto");
      badgeRecorteEstado.classList.remove("oculto");
      btnIniciarRecorte.classList.add("oculto");

      renderizarVisor();
      actualizarOverlayRecorteDOM();
      actualizarCursorYPista();
      sonido("click");
    }

    function cancelarModoRecorte() {
      if (!ui.recorteActivo) return;
      ui.recorteActivo = false;
      ui.recorteArrastre = null;
      overlayRecorte.classList.add("oculto");
      controlesRecorte.classList.add("oculto");
      badgeRecorteEstado.classList.add("oculto");
      btnIniciarRecorte.classList.remove("oculto");
      renderizarVisor();
      actualizarCursorYPista();
    }

    function ajustarRecorteARatio(ratio) {
      if (!ratio || !Motor.estado.cargada) return;
      var maxW = Motor.estado.lienzoBase.width;
      var maxH = Motor.estado.lienzoBase.height;
      var r = ui.recorteRect;
      var cx = r.x + r.w / 2;
      var cy = r.y + r.h / 2;

      var nuevoW = r.w;
      var nuevoH = Math.round(nuevoW / ratio);
      if (nuevoH > maxH) {
        nuevoH = maxH;
        nuevoW = Math.round(nuevoH * ratio);
      }
      if (nuevoW > maxW) {
        nuevoW = maxW;
        nuevoH = Math.round(nuevoW / ratio);
      }
      ui.recorteRect = limitarRectRecorte({
        x: cx - nuevoW / 2,
        y: cy - nuevoH / 2,
        w: nuevoW,
        h: nuevoH
      });
    }

    btnIniciarRecorte.addEventListener("click", iniciarModoRecorte);
    btnCancelarRecorte.addEventListener("click", function () {
      sonido("click");
      cancelarModoRecorte();
    });

    btnAplicarRecorte.addEventListener("click", function () {
      if (!ui.recorteActivo || !Motor.estado.cargada) return;
      var r = ui.recorteRect;
      var hadAnot = Motor.estado.anotaciones.length > 0;
      if (Motor.recortar(r.x, r.y, r.w, r.h, renderParaHornear)) {
        sonido("accion");
        cancelarModoRecorte();
        trasOperacionGeometrica(hadAnot, "Recorte aplicado (" + r.w + " × " + r.h + " px)");
      }
    });

    for (var ir = 0; ir < btnsRatio.length; ir++) {
      btnsRatio[ir].addEventListener("click", function () {
        for (var j = 0; j < btnsRatio.length; j++) btnsRatio[j].classList.remove("activo");
        this.classList.add("activo");
        ui.recorteRatio = this.getAttribute("data-ratio");
        if (ui.recorteRatio !== "libre" && ui.recorteActivo) {
          ajustarRecorteARatio(parseFloat(ui.recorteRatio));
          actualizarOverlayRecorteDOM();
        }
        sonido("click");
      });
    }

    [inputCropX, inputCropY, inputCropW, inputCropH].forEach(function (inp) {
      inp.addEventListener("change", function () {
        if (!ui.recorteActivo) return;
        ui.recorteRect = limitarRectRecorte({
          x: parseInt(inputCropX.value, 10) || 0,
          y: parseInt(inputCropY.value, 10) || 0,
          w: parseInt(inputCropW.value, 10) || 10,
          h: parseInt(inputCropH.value, 10) || 10
        });
        actualizarOverlayRecorteDOM();
      });
    });

    // Eventos de arrastre en overlay de recorte
    overlayRecorte.addEventListener("pointerdown", function (e) {
      if (!ui.recorteActivo || !Motor.estado.cargada) return;
      e.preventDefault();
      var rectCanvas = elCanvas.getBoundingClientRect();
      var px = (e.clientX - rectCanvas.left) / ui.escalaActualCss;
      var py = (e.clientY - rectCanvas.top) / ui.escalaActualCss;

      var handleEl = e.target.closest ? e.target.closest(".ei-handle") : null;
      var dentroCaja = e.target === recorteCaja || (e.target.closest && e.target.closest("#recorte-caja") && !handleEl);

      var modo = handleEl ? handleEl.getAttribute("data-handle") : (dentroCaja ? "mover" : "nuevo");
      overlayRecorte.setPointerCapture(e.pointerId);

      ui.recorteArrastre = {
        modo: modo,
        inicioX: px,
        inicioY: py,
        rectInicial: {
          x: ui.recorteRect.x,
          y: ui.recorteRect.y,
          w: ui.recorteRect.w,
          h: ui.recorteRect.h
        }
      };
    });

    overlayRecorte.addEventListener("pointermove", function (e) {
      if (!ui.recorteArrastre || !Motor.estado.cargada) return;
      var rectCanvas = elCanvas.getBoundingClientRect();
      var px = Math.max(0, Math.min(Motor.estado.lienzoBase.width, (e.clientX - rectCanvas.left) / ui.escalaActualCss));
      var py = Math.max(0, Math.min(Motor.estado.lienzoBase.height, (e.clientY - rectCanvas.top) / ui.escalaActualCss));

      var st = ui.recorteArrastre;
      var ini = st.rectInicial;
      var maxW = Motor.estado.lienzoBase.width;
      var maxH = Motor.estado.lienzoBase.height;
      var ratio = ui.recorteRatio === "libre" ? null : parseFloat(ui.recorteRatio);

      if (st.modo === "mover") {
        var dx = px - st.inicioX;
        var dy = py - st.inicioY;
        ui.recorteRect = {
          x: Math.max(0, Math.min(maxW - ini.w, Math.round(ini.x + dx))),
          y: Math.max(0, Math.min(maxH - ini.h, Math.round(ini.y + dy))),
          w: ini.w,
          h: ini.h
        };
      } else if (st.modo === "nuevo") {
        var rNuevo = Anot.normalizarRect(st.inicioX, st.inicioY, px, py, false);
        if (ratio) {
          rNuevo.h = rNuevo.w / ratio;
        }
        ui.recorteRect = limitarRectRecorte(rNuevo);
      } else {
        // Redimensionar desde alguno de los 8 tiradores
        var left = ini.x;
        var top = ini.y;
        var right = ini.x + ini.w;
        var bottom = ini.y + ini.h;
        var minSize = 12;

        if (st.modo.indexOf("w") !== -1) left = Math.min(right - minSize, px);
        if (st.modo.indexOf("e") !== -1) right = Math.max(left + minSize, px);
        if (st.modo.indexOf("n") !== -1) top = Math.min(bottom - minSize, py);
        if (st.modo.indexOf("s") !== -1) bottom = Math.max(top + minSize, py);

        var nw = right - left;
        var nh = bottom - top;

        if (ratio) {
          if (st.modo === "n" || st.modo === "s") {
            nw = nh * ratio;
          } else {
            nh = nw / ratio;
            if (st.modo.indexOf("n") !== -1) {
              top = bottom - nh;
            }
          }
          if (top < 0) {
            top = 0;
            nh = bottom;
            nw = nh * ratio;
          }
          if (left < 0) {
            left = 0;
            nw = right;
            nh = nw / ratio;
          }
          if (left + nw > maxW) {
            nw = maxW - left;
            nh = nw / ratio;
          }
          if (top + nh > maxH) {
            nh = maxH - top;
            nw = nh * ratio;
          }
        }

        ui.recorteRect = limitarRectRecorte({ x: left, y: top, w: nw, h: nh });
      }

      actualizarOverlayRecorteDOM();
    });

    function finalizarArrastreRecorte(e) {
      if (!ui.recorteArrastre) return;
      ui.recorteArrastre = null;
      if (overlayRecorte.hasPointerCapture && overlayRecorte.hasPointerCapture(e.pointerId)) {
        overlayRecorte.releasePointerCapture(e.pointerId);
      }
    }

    overlayRecorte.addEventListener("pointerup", finalizarArrastreRecorte);
    overlayRecorte.addEventListener("pointercancel", finalizarArrastreRecorte);

    // ---------- Controles de Anotación ----------
    function obtenerAnotacionSeleccionada() {
      if (!ui.idSeleccionada) return null;
      for (var i = 0; i < Motor.estado.anotaciones.length; i++) {
        if (Motor.estado.anotaciones[i].id === ui.idSeleccionada) {
          return Motor.estado.anotaciones[i];
        }
      }
      return null;
    }

    function actualizarPanelPropiedadesAnotar() {
      var sel = obtenerAnotacionSeleccionada();
      var tipoActivo = sel ? sel.tipo : ui.herramienta;

      var muestraForma = tipoActivo === "rectangulo" || tipoActivo === "circulo";
      var muestraGrosor = tipoActivo === "rectangulo" || tipoActivo === "circulo" || tipoActivo === "flecha" || tipoActivo === "lapiz" || tipoActivo === "numero";
      var muestraNumero = tipoActivo === "numero";
      var muestraTexto = tipoActivo === "texto";

      propModoForma.classList.toggle("oculto", !muestraForma);
      propGrosor.classList.toggle("oculto", !muestraGrosor);
      propNumero.classList.toggle("oculto", !muestraNumero);
      propTexto.classList.toggle("oculto", !muestraTexto);
      btnEliminarSeleccion.classList.toggle("oculto", !sel);

      // Sincronizar valores mostrados con la selección o con el estado por defecto
      var colorMostrar = sel ? sel.color : ui.color;
      actualizarColorUI(colorMostrar, false);

      if (muestraForma) {
        var modo = sel ? sel.modoRelleno : ui.modoRelleno;
        for (var i = 0; i < btnsRelleno.length; i++) {
          btnsRelleno[i].classList.toggle("activo", btnsRelleno[i].getAttribute("data-relleno") === modo);
        }
      }

      if (tipoActivo === "numero") {
        labelGrosor.textContent = "Tamaño del círculo";
        inputGrosor.min = 12;
        inputGrosor.max = 70;
        var radio = sel ? sel.radio : ui.radioNumero;
        inputGrosor.value = radio;
        valorGrosor.textContent = radio + " px";
      } else if (muestraGrosor) {
        labelGrosor.textContent = "Grosor de trazo";
        inputGrosor.min = 1;
        inputGrosor.max = 50;
        var grosor = sel ? sel.grosor : ui.grosor;
        inputGrosor.value = grosor;
        valorGrosor.textContent = grosor + " px";
      }

      if (muestraTexto) {
        selectFuenteTexto.value = sel ? sel.fuente : ui.fuenteTexto;
        var tam = sel ? sel.tamano : ui.tamanoTexto;
        inputTamanoTexto.value = tam;
        if (comboTamano) comboTamano.sincronizar(tam);
        checkTextoContorno.checked = sel ? !!sel.conFondo : ui.textoContorno;
        var desenfoque = sel ? (Number(sel.desenfoque) || 0) : ui.textoDesenfoque;
        inputDesenfoqueTexto.value = desenfoque;
        if (comboDesenfoque) comboDesenfoque.sincronizar(desenfoque);
      }
    }

    function seleccionarHerramienta(tool) {
      confirmarEdicionTexto();
      ui.herramienta = tool;
      if (tool !== "seleccion") {
        ui.idSeleccionada = null;
      }
      for (var i = 0; i < btnsHerramienta.length; i++) {
        btnsHerramienta[i].classList.toggle("activo", btnsHerramienta[i].getAttribute("data-tool") === tool);
      }
      actualizarPanelPropiedadesAnotar();
      actualizarCursorYPista();
      renderizarVisor();
    }

    for (var ih = 0; ih < btnsHerramienta.length; ih++) {
      btnsHerramienta[ih].addEventListener("click", function () {
        sonido("click");
        seleccionarHerramienta(this.getAttribute("data-tool"));
      });
    }

    function actualizarColorUI(hex, aplicarASeleccion) {
      var limpio = String(hex || "#e62020").toLowerCase();
      elColorHexLabel.textContent = limpio.toUpperCase();
      inputColorLibre.value = limpio;

      for (var i = 0; i < btnsSwatch.length; i++) {
        var c = (btnsSwatch[i].getAttribute("data-color") || "").toLowerCase();
        btnsSwatch[i].classList.toggle("activo", c === limpio);
      }

      if (aplicarASeleccion) {
        ui.color = limpio;
        var sel = obtenerAnotacionSeleccionada();
        if (sel && sel.color !== limpio) {
          Motor.guardarEstadoEnHistorial(false);
          sel.color = limpio;
          actualizarCabeceraYControles();
          renderizarVisor();
        }
        if (ui.editandoTexto) {
          inputTextoFlotante.style.color = limpio;
        }
      }
    }

    for (var isw = 0; isw < btnsSwatch.length; isw++) {
      btnsSwatch[isw].addEventListener("click", function () {
        sonido("click");
        actualizarColorUI(this.getAttribute("data-color"), true);
      });
    }

    inputColorLibre.addEventListener("input", function () {
      actualizarColorUI(this.value, true);
    });

    for (var irf = 0; irf < btnsRelleno.length; irf++) {
      btnsRelleno[irf].addEventListener("click", function () {
        var modo = this.getAttribute("data-relleno");
        ui.modoRelleno = modo;
        var sel = obtenerAnotacionSeleccionada();
        if (sel && (sel.tipo === "rectangulo" || sel.tipo === "circulo") && sel.modoRelleno !== modo) {
          Motor.guardarEstadoEnHistorial(false);
          sel.modoRelleno = modo;
          renderizarVisor();
        }
        actualizarPanelPropiedadesAnotar();
        sonido("click");
      });
    }

    var historialDeslizadorGuardado = false;
    inputGrosor.addEventListener("pointerdown", function () { historialDeslizadorGuardado = false; });
    inputGrosor.addEventListener("input", function () {
      var val = parseInt(this.value, 10) || 4;
      valorGrosor.textContent = val + " px";

      var sel = obtenerAnotacionSeleccionada();
      var esNum = (sel ? sel.tipo : ui.herramienta) === "numero";

      if (esNum) {
        ui.radioNumero = val;
      } else {
        ui.grosor = val;
      }

      if (sel) {
        if (!historialDeslizadorGuardado) {
          Motor.guardarEstadoEnHistorial(false);
          historialDeslizadorGuardado = true;
        }
        if (sel.tipo === "numero") sel.radio = val;
        else sel.grosor = val;
        actualizarCabeceraYControles();
        renderizarVisor();
      }
    });

    inputSiguienteNumero.addEventListener("change", function () {
      var n = Math.max(1, Math.min(999, parseInt(this.value, 10) || 1));
      Motor.estado.siguienteNumero = n;
      this.value = n;
      actualizarCursorYPista();
    });

    btnReiniciarNumero.addEventListener("click", function () {
      Motor.estado.siguienteNumero = 1;
      inputSiguienteNumero.value = 1;
      actualizarCursorYPista();
      sonido("click");
    });

    selectFuenteTexto.addEventListener("change", function () {
      ui.fuenteTexto = this.value;
      var sel = obtenerAnotacionSeleccionada();
      if (sel && sel.tipo === "texto") {
        Motor.guardarEstadoEnHistorial(false);
        sel.fuente = this.value;
        actualizarCabeceraYControles();
        renderizarVisor();
      }
      if (ui.editandoTexto) {
        inputTextoFlotante.style.fontFamily = this.value;
        autoajustarTextareaFlotante();
      }
    });

    function cerrarMenusCombo(exceptoMenu) {
      var menus = propTexto.querySelectorAll(".ei-combo-menu");
      for (var i = 0; i < menus.length; i++) {
        if (menus[i] === exceptoMenu) continue;
        menus[i].classList.add("oculto");
        var toggle = menus[i].parentNode && menus[i].parentNode.querySelector(".ei-combo-toggle");
        if (toggle) toggle.setAttribute("aria-expanded", "false");
      }
    }

    function inicializarComboNumerico(cfg) {
      var input = cfg.input;
      var caja = input ? input.closest(".ei-combo-caja") : null;
      var toggle = caja ? caja.querySelector(".ei-combo-toggle") : null;
      var menu = caja ? caja.querySelector(".ei-combo-menu") : null;
      var opciones = menu ? menu.querySelectorAll(".ei-combo-opcion") : [];

      function sincronizar(val) {
        for (var i = 0; i < opciones.length; i++) {
          var v = Number(opciones[i].getAttribute("data-valor"));
          opciones[i].classList.toggle("activo", v === val);
        }
      }

      function confirmarManual() {
        var texto = String(input.value || "").trim();
        var raw = Number(texto);
        var val = (texto === "" || !isFinite(raw))
          ? cfg.obtenerActual()
          : Math.max(cfg.min, Math.min(cfg.max, Math.round(raw)));
        input.value = val;
        cfg.aplicar(val);
        sincronizar(val);
      }

      if (input) {
        input.addEventListener("pointerdown", function () { historialDeslizadorGuardado = false; });
        input.addEventListener("input", function () {
          var texto = String(this.value || "").trim();
          if (texto === "") return;
          var raw = Number(texto);
          if (!isFinite(raw)) return;
          var val = Math.round(raw);
          if (val < cfg.min) return;
          if (val > cfg.max) {
            val = cfg.max;
            this.value = val;
          }
          cfg.aplicar(val);
          sincronizar(val);
        });
        input.addEventListener("change", confirmarManual);
        input.addEventListener("blur", confirmarManual);
      }

      if (toggle && menu) {
        toggle.addEventListener("click", function (e) {
          e.stopPropagation();
          var abrir = menu.classList.contains("oculto");
          cerrarMenusCombo(abrir ? menu : null);
          menu.classList.toggle("oculto", !abrir);
          toggle.setAttribute("aria-expanded", abrir ? "true" : "false");
          if (abrir) {
            sincronizar(cfg.obtenerActual());
          }
          sonido("click");
        });
      }

      for (var i = 0; i < opciones.length; i++) {
        opciones[i].addEventListener("click", function (e) {
          e.stopPropagation();
          var val = Math.max(cfg.min, Math.min(cfg.max, Number(this.getAttribute("data-valor")) || 0));
          historialDeslizadorGuardado = false;
          input.value = val;
          cfg.aplicar(val);
          sincronizar(val);
          cerrarMenusCombo(null);
          sonido("click");
        });
      }

      return { sincronizar: sincronizar };
    }

    function aplicarPropiedadTexto(propUi, propAnot, val) {
      ui[propUi] = val;
      var sel = obtenerAnotacionSeleccionada();
      if (sel && sel.tipo === "texto" && sel[propAnot] !== val) {
        if (!historialDeslizadorGuardado) {
          Motor.guardarEstadoEnHistorial(false);
          historialDeslizadorGuardado = true;
        }
        sel[propAnot] = val;
        actualizarCabeceraYControles();
        renderizarVisor();
      }
      if (ui.editandoTexto) {
        posicionarTextareaFlotante();
      }
    }

    var comboTamano = inicializarComboNumerico({
      input: inputTamanoTexto,
      min: 8,
      max: 240,
      obtenerActual: function () {
        var sel = obtenerAnotacionSeleccionada();
        return (sel && sel.tipo === "texto") ? sel.tamano : ui.tamanoTexto;
      },
      aplicar: function (val) { aplicarPropiedadTexto("tamanoTexto", "tamano", val); }
    });

    var comboDesenfoque = inicializarComboNumerico({
      input: inputDesenfoqueTexto,
      min: 0,
      max: 48,
      obtenerActual: function () {
        var sel = obtenerAnotacionSeleccionada();
        return (sel && sel.tipo === "texto") ? (Number(sel.desenfoque) || 0) : ui.textoDesenfoque;
      },
      aplicar: function (val) { aplicarPropiedadTexto("textoDesenfoque", "desenfoque", val); }
    });

    document.addEventListener("click", function (e) {
      if (!propTexto.contains(e.target)) {
        cerrarMenusCombo(null);
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        cerrarMenusCombo(null);
      }
    });

    checkTextoContorno.addEventListener("change", function () {
      ui.textoContorno = !!this.checked;
      var sel = obtenerAnotacionSeleccionada();
      if (sel && sel.tipo === "texto") {
        Motor.guardarEstadoEnHistorial(false);
        sel.conFondo = ui.textoContorno;
        actualizarCabeceraYControles();
        renderizarVisor();
      }
    });

    function eliminarAnotacionSeleccionada() {
      if (!ui.idSeleccionada) return false;
      var idx = -1;
      for (var i = 0; i < Motor.estado.anotaciones.length; i++) {
        if (Motor.estado.anotaciones[i].id === ui.idSeleccionada) {
          idx = i;
          break;
        }
      }
      if (idx === -1) return false;
      Motor.guardarEstadoEnHistorial(false);
      Motor.estado.anotaciones.splice(idx, 1);
      ui.idSeleccionada = null;
      actualizarCabeceraYControles();
      renderizarVisor();
      sonido("accion");
      return true;
    }

    btnEliminarSeleccion.addEventListener("click", eliminarAnotacionSeleccionada);

    btnLimpiarAnotaciones.addEventListener("click", function () {
      if (!Motor.estado.anotaciones.length) return;
      Motor.guardarEstadoEnHistorial(false);
      Motor.estado.anotaciones = [];
      ui.idSeleccionada = null;
      actualizarCabeceraYControles();
      renderizarVisor();
      sonido("accion");
      notificar("Anotaciones eliminadas", "info");
    });

    // ---------- Edición flotante de texto ----------
    function posicionarTextareaFlotante() {
      if (!ui.editandoTexto) return;
      var ed = ui.editandoTexto;
      var esc = ui.escalaActualCss;
      inputTextoFlotante.style.left = Math.round(ed.x * esc) + "px";
      inputTextoFlotante.style.top = Math.round(ed.y * esc) + "px";
      inputTextoFlotante.style.fontFamily = ui.fuenteTexto;
      inputTextoFlotante.style.fontSize = Math.max(12, Math.round(ui.tamanoTexto * esc)) + "px";
      inputTextoFlotante.style.fontWeight = "700";
      inputTextoFlotante.style.color = ui.color;
      var blurCss = ui.textoDesenfoque > 0 ? "blur(" + Math.max(1, Math.round(ui.textoDesenfoque * esc)) + "px)" : "";
      inputTextoFlotante.style.backdropFilter = blurCss;
      inputTextoFlotante.style.webkitBackdropFilter = blurCss;
      autoajustarTextareaFlotante();
    }

    function autoajustarTextareaFlotante() {
      inputTextoFlotante.style.height = "auto";
      inputTextoFlotante.style.width = "auto";
      inputTextoFlotante.style.width = Math.max(120, inputTextoFlotante.scrollWidth + 18) + "px";
      inputTextoFlotante.style.height = Math.max(36, inputTextoFlotante.scrollHeight + 8) + "px";
    }

    function abrirEdicionTexto(xImg, yImg, anotacionExistente) {
      confirmarEdicionTexto();

      if (anotacionExistente) {
        ui.color = anotacionExistente.color;
        ui.fuenteTexto = anotacionExistente.fuente;
        ui.tamanoTexto = anotacionExistente.tamano;
        ui.textoContorno = !!anotacionExistente.conFondo;
        ui.textoDesenfoque = Number(anotacionExistente.desenfoque) || 0;
        actualizarColorUI(ui.color, false);
        actualizarPanelPropiedadesAnotar();
      }

      ui.editandoTexto = {
        x: anotacionExistente ? anotacionExistente.x : xImg,
        y: anotacionExistente ? anotacionExistente.y : yImg,
        idExistente: anotacionExistente ? anotacionExistente.id : null
      };

      inputTextoFlotante.value = anotacionExistente ? anotacionExistente.texto : "";
      inputTextoFlotante.classList.remove("oculto");
      posicionarTextareaFlotante();
      renderizarVisor();

      global.setTimeout(function () {
        inputTextoFlotante.focus();
        if (anotacionExistente) {
          inputTextoFlotante.select();
        }
      }, 10);
    }

    function confirmarEdicionTexto() {
      if (!ui.editandoTexto) return;
      var ed = ui.editandoTexto;
      var contenido = inputTextoFlotante.value.replace(/\s+$/g, "");
      ui.editandoTexto = null;
      inputTextoFlotante.classList.add("oculto");
      inputTextoFlotante.value = "";

      if (ed.idExistente) {
        for (var i = 0; i < Motor.estado.anotaciones.length; i++) {
          if (Motor.estado.anotaciones[i].id === ed.idExistente) {
            Motor.guardarEstadoEnHistorial(false);
            if (!contenido.trim()) {
              Motor.estado.anotaciones.splice(i, 1);
              ui.idSeleccionada = null;
            } else {
              Motor.estado.anotaciones[i].texto = contenido;
              Motor.estado.anotaciones[i].color = ui.color;
              Motor.estado.anotaciones[i].fuente = ui.fuenteTexto;
              Motor.estado.anotaciones[i].tamano = ui.tamanoTexto;
              Motor.estado.anotaciones[i].conFondo = ui.textoContorno;
              Motor.estado.anotaciones[i].desenfoque = ui.textoDesenfoque;
              ui.idSeleccionada = ed.idExistente;
            }
            break;
          }
        }
      } else if (contenido.trim()) {
        Motor.guardarEstadoEnHistorial(false);
        var nueva = {
          id: Anot.generarId(),
          tipo: "texto",
          x: ed.x,
          y: ed.y,
          texto: contenido,
          color: ui.color,
          fuente: ui.fuenteTexto,
          tamano: ui.tamanoTexto,
          conFondo: ui.textoContorno,
          desenfoque: ui.textoDesenfoque
        };
        Motor.estado.anotaciones.push(nueva);
        ui.idSeleccionada = nueva.id;
        sonido("accion");
      }

      actualizarCabeceraYControles();
      renderizarVisor();
    }

    function cancelarEdicionTexto() {
      if (!ui.editandoTexto) return;
      ui.editandoTexto = null;
      inputTextoFlotante.classList.add("oculto");
      inputTextoFlotante.value = "";
      renderizarVisor();
    }

    inputTextoFlotante.addEventListener("input", autoajustarTextareaFlotante);
    inputTextoFlotante.addEventListener("blur", function () {
      // Pequeño retardo por si el foco pasó al selector de fuente/color en el panel derecho
      global.setTimeout(function () {
        if (!ui.editandoTexto) return;
        var activo = document.activeElement;
        if (activo && (propTexto.contains(activo) || activo === inputColorLibre)) {
          return;
        }
        confirmarEdicionTexto();
      }, 120);
    });

    inputTextoFlotante.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        e.preventDefault();
        cancelarEdicionTexto();
      } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        confirmarEdicionTexto();
      }
    });

    // ---------- Interacción sobre el Canvas (Pointer Events) ----------
    function obtenerCoordsImagen(e) {
      var rect = elCanvas.getBoundingClientRect();
      var esc = ui.escalaActualCss || 1;
      return {
        x: (e.clientX - rect.left) / esc,
        y: (e.clientY - rect.top) / esc
      };
    }

    elCanvas.addEventListener("dblclick", function (e) {
      if (!Motor.estado.cargada || ui.pestana !== "anotar" || ui.recorteActivo) return;
      var pt = obtenerCoordsImagen(e);
      var tol = 10 / (ui.escalaActualCss || 1);
      var hit = Anot.impactarLista(Motor.estado.anotaciones, pt.x, pt.y, ctxVisor, tol);
      if (hit && hit.tipo === "texto") {
        abrirEdicionTexto(hit.x, hit.y, hit);
      }
    });

    elCanvas.addEventListener("pointerdown", function (e) {
      if (!Motor.estado.cargada || ui.recorteActivo) return;

      // Modo mano: herramienta explícita, pestaña Operaciones (sin recorte) o botón central del ratón
      var esMano = (ui.pestana === "operaciones" && e.button === 0)
        || (ui.pestana === "anotar" && ui.herramienta === "mano" && e.button === 0)
        || e.button === 1;

      if (esMano) {
        e.preventDefault();
        elCanvas.setPointerCapture(e.pointerId);
        elCanvas.classList.add("cursor-mano-arrastrando");
        ui.interaccionCanvas = {
          tipo: "mano",
          clientX: e.clientX,
          clientY: e.clientY,
          scrollLeft: elEscenario.scrollLeft,
          scrollTop: elEscenario.scrollTop
        };
        return;
      }

      if (ui.pestana !== "anotar" || e.button !== 0) return;

      if (ui.editandoTexto) {
        confirmarEdicionTexto();
        return;
      }

      var pt = obtenerCoordsImagen(e);
      var tol = 10 / (ui.escalaActualCss || 1);

      if (ui.herramienta === "seleccion") {
        var selActual = obtenerAnotacionSeleccionada();
        if (selActual) {
          var idTirador = Anot.impactarTirador(selActual, pt.x, pt.y, tol * 1.25);
          if (idTirador) {
            e.preventDefault();
            elCanvas.setPointerCapture(e.pointerId);
            Motor.guardarEstadoEnHistorial(false);
            ui.interaccionCanvas = {
              tipo: "redimensionar",
              anotacion: selActual,
              tirador: idTirador
            };
            return;
          }
        }

        var hit = Anot.impactarLista(Motor.estado.anotaciones, pt.x, pt.y, ctxVisor, tol);
        if (hit) {
          e.preventDefault();
          elCanvas.setPointerCapture(e.pointerId);
          ui.idSeleccionada = hit.id;
          ui.interaccionCanvas = {
            tipo: "mover",
            anotacion: hit,
            ultimoX: pt.x,
            ultimoY: pt.y,
            historialGuardado: false
          };
        } else {
          ui.idSeleccionada = null;
        }
        actualizarPanelPropiedadesAnotar();
        renderizarVisor();
        return;
      }

      if (ui.herramienta === "numero") {
        e.preventDefault();
        Motor.guardarEstadoEnHistorial(false);
        var nuevoNum = {
          id: Anot.generarId(),
          tipo: "numero",
          x: pt.x,
          y: pt.y,
          valor: Motor.estado.siguienteNumero,
          color: ui.color,
          radio: ui.radioNumero
        };
        Motor.estado.anotaciones.push(nuevoNum);
        Motor.estado.siguienteNumero += 1;
        ui.idSeleccionada = nuevoNum.id;
        sonido("click");
        actualizarCabeceraYControles();
        renderizarVisor();
        return;
      }

      if (ui.herramienta === "texto") {
        e.preventDefault();
        abrirEdicionTexto(pt.x, pt.y, null);
        return;
      }

      // Herramientas de arrastre: rectángulo, círculo, flecha, lápiz
      e.preventDefault();
      elCanvas.setPointerCapture(e.pointerId);

      if (ui.herramienta === "rectangulo" || ui.herramienta === "circulo") {
        ui.borrador = {
          id: Anot.generarId(),
          tipo: ui.herramienta,
          x: pt.x,
          y: pt.y,
          w: 0,
          h: 0,
          color: ui.color,
          grosor: ui.grosor,
          modoRelleno: ui.modoRelleno
        };
      } else if (ui.herramienta === "flecha") {
        ui.borrador = {
          id: Anot.generarId(),
          tipo: "flecha",
          x1: pt.x,
          y1: pt.y,
          x2: pt.x,
          y2: pt.y,
          color: ui.color,
          grosor: ui.grosor
        };
      } else if (ui.herramienta === "lapiz") {
        ui.borrador = {
          id: Anot.generarId(),
          tipo: "lapiz",
          puntos: [{ x: pt.x, y: pt.y }],
          color: ui.color,
          grosor: ui.grosor
        };
      }

      ui.interaccionCanvas = {
        tipo: "dibujar",
        inicioX: pt.x,
        inicioY: pt.y
      };
      renderizarVisor();
    });

    elCanvas.addEventListener("pointermove", function (e) {
      if (!ui.interaccionCanvas) return;
      var inter = ui.interaccionCanvas;

      if (inter.tipo === "mano") {
        elEscenario.scrollLeft = inter.scrollLeft - (e.clientX - inter.clientX);
        elEscenario.scrollTop = inter.scrollTop - (e.clientY - inter.clientY);
        return;
      }

      var pt = obtenerCoordsImagen(e);

      if (inter.tipo === "mover") {
        var dx = pt.x - inter.ultimoX;
        var dy = pt.y - inter.ultimoY;
        if (Math.abs(dx) > 0.2 || Math.abs(dy) > 0.2) {
          if (!inter.historialGuardado) {
            Motor.guardarEstadoEnHistorial(false);
            inter.historialGuardado = true;
            actualizarCabeceraYControles();
          }
          Anot.moverAnotacion(inter.anotacion, dx, dy);
          inter.ultimoX = pt.x;
          inter.ultimoY = pt.y;
          renderizarVisor();
        }
        return;
      }

      if (inter.tipo === "redimensionar") {
        Anot.redimensionarPorTirador(inter.anotacion, inter.tirador, pt.x, pt.y, e.shiftKey);
        renderizarVisor();
        return;
      }

      if (inter.tipo === "dibujar" && ui.borrador) {
        if (ui.borrador.tipo === "rectangulo" || ui.borrador.tipo === "circulo") {
          var rect = Anot.normalizarRect(inter.inicioX, inter.inicioY, pt.x, pt.y, e.shiftKey);
          ui.borrador.x = rect.x;
          ui.borrador.y = rect.y;
          ui.borrador.w = rect.w;
          ui.borrador.h = rect.h;
        } else if (ui.borrador.tipo === "flecha") {
          var pFin = e.shiftKey
            ? Anot.alinearFlecha45(inter.inicioX, inter.inicioY, pt.x, pt.y)
            : pt;
          ui.borrador.x2 = pFin.x;
          ui.borrador.y2 = pFin.y;
        } else if (ui.borrador.tipo === "lapiz") {
          var pts = ui.borrador.puntos;
          var ult = pts[pts.length - 1];
          if (Math.hypot(pt.x - ult.x, pt.y - ult.y) >= 2) {
            pts.push({ x: pt.x, y: pt.y });
          }
        }
        renderizarVisor();
      }
    });

    function finalizarInteraccionCanvas(e) {
      if (!ui.interaccionCanvas) return;
      var inter = ui.interaccionCanvas;
      ui.interaccionCanvas = null;
      elCanvas.classList.remove("cursor-mano-arrastrando");

      if (elCanvas.hasPointerCapture && elCanvas.hasPointerCapture(e.pointerId)) {
        elCanvas.releasePointerCapture(e.pointerId);
      }

      if (inter.tipo === "mano") return;

      if (inter.tipo === "dibujar" && ui.borrador) {
        var b = ui.borrador;
        ui.borrador = null;

        var valido = false;
        if (b.tipo === "rectangulo" || b.tipo === "circulo") {
          valido = b.w >= 4 && b.h >= 4;
        } else if (b.tipo === "flecha") {
          valido = Math.hypot(b.x2 - b.x1, b.y2 - b.y1) >= 6;
        } else if (b.tipo === "lapiz") {
          valido = b.puntos.length >= 1;
        }

        if (valido) {
          Motor.guardarEstadoEnHistorial(false);
          Motor.estado.anotaciones.push(b);
          ui.idSeleccionada = b.tipo === "lapiz" ? null : b.id;
          sonido("click");
        }
        actualizarCabeceraYControles();
        renderizarVisor();
      } else if (inter.tipo === "mover" || inter.tipo === "redimensionar") {
        actualizarCabeceraYControles();
        renderizarVisor();
      }
    }

    elCanvas.addEventListener("pointerup", finalizarInteraccionCanvas);
    elCanvas.addEventListener("pointercancel", finalizarInteraccionCanvas);

    // ---------- Historial (Deshacer / Rehacer / Restablecer) ----------
    function ejecutarDeshacer() {
      cancelarEdicionTexto();
      cancelarModoRecorte();
      if (Motor.deshacer()) {
        ui.idSeleccionada = null;
        sonido("click");
        actualizarCabeceraYControles();
        renderizarVisor();
      }
    }

    function ejecutarRehacer() {
      cancelarEdicionTexto();
      cancelarModoRecorte();
      if (Motor.rehacer()) {
        ui.idSeleccionada = null;
        sonido("click");
        actualizarCabeceraYControles();
        renderizarVisor();
      }
    }

    btnDeshacer.addEventListener("click", ejecutarDeshacer);
    btnRehacer.addEventListener("click", ejecutarRehacer);

    btnRestablecer.addEventListener("click", function () {
      if (!Motor.estado.cargada) return;
      cancelarEdicionTexto();
      cancelarModoRecorte();
      if (Motor.restablecerOriginal()) {
        ui.idSeleccionada = null;
        sonido("accion");
        actualizarCabeceraYControles();
        renderizarVisor();
        notificar("Imagen restablecida al original", "info");
      }
    });

    // ---------- Controles de Zoom ----------
    function aplicarZoomManual(nuevoFactor) {
      ui.zoomModo = "manual";
      ui.zoomEscala = Math.max(0.1, Math.min(4, nuevoFactor));
      renderizarVisor(true);
      sonido("click");
    }

    btnZoomMenos.addEventListener("click", function () {
      aplicarZoomManual((ui.escalaActualCss || 1) / 1.25);
    });

    btnZoomMas.addEventListener("click", function () {
      aplicarZoomManual((ui.escalaActualCss || 1) * 1.25);
    });

    btnZoomAjustar.addEventListener("click", function () {
      ui.zoomModo = "ajustar";
      renderizarVisor(true);
      sonido("click");
    });

    btnZoom100.addEventListener("click", function () {
      aplicarZoomManual(1);
    });

    window.addEventListener("resize", function () {
      if (ui.zoomModo === "ajustar") {
        renderizarVisor(true);
      }
    });

    // ---------- Exportación y portapapeles ----------
    for (var ifm = 0; ifm < btnsFormato.length; ifm++) {
      btnsFormato[ifm].addEventListener("click", function () {
        for (var j = 0; j < btnsFormato.length; j++) btnsFormato[j].classList.remove("activo");
        this.classList.add("activo");
        ui.formatoSalida = this.getAttribute("data-formato") || "png";
        var usaCalidad = ui.formatoSalida === "jpeg" || ui.formatoSalida === "webp";
        cajaCalidadExportar.classList.toggle("oculto", !usaCalidad);
        elCalidadValor.classList.toggle("oculto", !usaCalidad);
        sonido("click");
      });
    }

    inputCalidadExportar.addEventListener("input", function () {
      ui.calidadSalida = parseInt(this.value, 10) || 92;
      elCalidadValor.textContent = ui.calidadSalida + "%";
    });

    btnDescargar.addEventListener("click", function () {
      if (!Motor.estado.cargada) return;
      confirmarEdicionTexto();
      Motor.exportarBlob(ui.formatoSalida, ui.calidadSalida, renderParaHornear)
        .then(function (blob) {
          var nombre = Motor.obtenerNombreExportacion(ui.formatoSalida);
          if (Util && Util.descargarBlob) {
            Util.descargarBlob(blob, nombre);
          }
          sonido("accion");
          notificar("Descargando " + nombre, "ok");
        })
        .catch(function (err) {
          notificar(err && err.message ? err.message : "Error al exportar.", "error");
        });
    });

    btnCopiarImagen.addEventListener("click", function () {
      if (!Motor.estado.cargada) return;
      confirmarEdicionTexto();
      if (!navigator.clipboard || typeof navigator.clipboard.write !== "function" || typeof ClipboardItem === "undefined") {
        notificar("Tu navegador no permite copiar imágenes al portapapeles en este contexto.", "warn");
        return;
      }
      Motor.exportarBlob("png", 100, renderParaHornear)
        .then(function (blob) {
          return navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        })
        .then(function () {
          sonido("accion");
          notificar("Imagen copiada al portapapeles", "ok");
        })
        .catch(function () {
          notificar("No se pudo copiar la imagen al portapapeles.", "warn");
        });
    });

    // ---------- Atajos de teclado del Editor ----------
    window.addEventListener("keydown", function (e) {
      if (!Motor.estado.cargada) return;

      var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : "";
      var enInput = tag === "input" || tag === "textarea" || tag === "select";

      // Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z funcionan incluso fuera de texto flotante
      if ((e.ctrlKey || e.metaKey) && !enInput) {
        var tecla = (e.key || "").toLowerCase();
        if (tecla === "z") {
          e.preventDefault();
          if (e.shiftKey) ejecutarRehacer();
          else ejecutarDeshacer();
          return;
        }
        if (tecla === "y") {
          e.preventDefault();
          ejecutarRehacer();
          return;
        }
      }

      if (enInput) return;

      if (e.key === "Escape") {
        if (ui.recorteActivo) {
          e.preventDefault();
          cancelarModoRecorte();
          return;
        }
        if (ui.idSeleccionada) {
          ui.idSeleccionada = null;
          actualizarPanelPropiedadesAnotar();
          renderizarVisor();
        }
        return;
      }

      if (e.key === "Enter" && ui.recorteActivo) {
        e.preventDefault();
        btnAplicarRecorte.click();
        return;
      }

      if ((e.key === "Delete" || e.key === "Backspace") && ui.idSeleccionada && ui.pestana === "anotar") {
        e.preventDefault();
        eliminarAnotacionSeleccionada();
        return;
      }

      if (ui.pestana === "anotar" && (e.key === "v" || e.key === "V")) {
        seleccionarHerramienta("seleccion");
        return;
      }

      if (ui.pestana === "anotar" && (e.key === "h" || e.key === "H")) {
        seleccionarHerramienta("mano");
      }
    });

    // ---------- Inicialización ----------
    poblarIconos();
  });
})(window);
