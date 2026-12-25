/* =========================================================
   D-Utils · Controlador principal de Estirar vídeo
   - Transformación visual con 8 tiradores (lados y esquinas)
   - Atajos rápidos (1:1, 16:9, 9:16), Shift, Alt e imán suave
   - Vista previa instantánea sobre el vídeo estirado
   - Exportación local a MP4, MOV y MKV vía FFmpeg.wasm compartido
   ========================================================= */
(function () {
  "use strict";

  var MIN_DIM = 32;
  var MAX_DIM = 3840;
  var SNAP_PX = 9;
  var LIMITE_MAX_BYTES = 250 * 1024 * 1024;
  var UMBRAL_AVISO_BYTES = 100 * 1024 * 1024;

  var INFO_FORMATOS = {
    mp4: { etiqueta: "MP4", codec: "H.264 + AAC" },
    mov: { etiqueta: "MOV", codec: "H.264 + AAC" },
    mkv: { etiqueta: "MKV", codec: "H.264 + AAC" }
  };

  var estado = {
    archivo: null,
    urlVideo: null,
    urlResultado: null,
    nombreBase: "video",
    anchoOriginal: 0,
    altoOriginal: 0,
    duracion: 0,
    anchoObjetivo: 0,
    altoObjetivo: 0,
    zoomVista: 1,
    cajaLeft: 0,
    cajaTop: 0,
    formato: "mp4",
    arrastrando: false,
    procesando: false,
    timerExportId: null,
    inicioExportMs: 0
  };

  var instanciaDropzone = null;

  function $(id) {
    return document.getElementById(id);
  }

  function obtenerIcono(id) {
    if (!window.DUtilsIconos) return "";
    if (typeof window.DUtilsIconos.obtener === "function") {
      return window.DUtilsIconos.obtener(id);
    }
    return window.DUtilsIconos[id] || "";
  }

  function reproducirSonido(tipo) {
    if (window.DUtils && window.DUtils.audio && typeof window.DUtils.audio[tipo] === "function") {
      try {
        window.DUtils.audio[tipo]();
      } catch (e) { /* audio no disponible */ }
    }
  }

  function notificarToast(mensaje, tipo) {
    if (window.DUtilsToast && typeof window.DUtilsToast.mostrar === "function") {
      window.DUtilsToast.mostrar(mensaje, tipo || "info");
    }
  }

  function mostrarError(mensaje) {
    var caja = $("aviso-error");
    var texto = $("aviso-error-texto");
    if (!caja || !texto) return;
    if (!mensaje) {
      texto.textContent = "";
      caja.classList.add("oculto");
      return;
    }
    texto.textContent = mensaje;
    caja.classList.remove("oculto");
  }

  function mostrarAvisoInfo(mensaje) {
    var caja = $("aviso-info");
    var texto = $("aviso-info-texto");
    if (!caja || !texto) return;
    if (!mensaje) {
      texto.textContent = "";
      caja.classList.add("oculto");
      return;
    }
    texto.textContent = mensaje;
    caja.classList.remove("oculto");
  }

  function redondearPar(valor) {
    var limitado = Math.max(MIN_DIM, Math.min(MAX_DIM, Number(valor) || MIN_DIM));
    return Math.max(MIN_DIM, Math.round(limitado / 2) * 2);
  }

  function formatearTiempo(segundos) {
    var s = Math.max(0, Math.floor(Number(segundos) || 0));
    var min = Math.floor(s / 60);
    var resto = s % 60;
    return min + ":" + (resto < 10 ? "0" : "") + resto;
  }

  function formatearTamano(bytes) {
    if (window.DUtilsUtil && typeof window.DUtilsUtil.formatearBytes === "function") {
      return window.DUtilsUtil.formatearBytes(bytes);
    }
    if (bytes >= 1024 * 1024) {
      return (bytes / (1024 * 1024)).toFixed(2) + " MB";
    }
    return (bytes / 1024).toFixed(1) + " KB";
  }

  function calcularRelacionTexto(w, h) {
    if (!w || !h) return "—";
    function mcd(a, b) {
      while (b) {
        var t = b;
        b = a % b;
        a = t;
      }
      return a;
    }
    var d = mcd(Math.round(w), Math.round(h));
    var rw = Math.round(w / d);
    var rh = Math.round(h / d);
    if (rw <= 21 && rh <= 21) {
      return rw + ":" + rh;
    }
    return (w / h).toFixed(2) + ":1";
  }

  function inyectarIconosEstaticos() {
    var nodos = document.querySelectorAll("[data-icono]");
    for (var i = 0; i < nodos.length; i++) {
      var id = nodos[i].getAttribute("data-icono");
      if (id) nodos[i].innerHTML = obtenerIcono(id);
    }
    actualizarEstadoBotonPlay(false);
    actualizarEstadoBotonSonido(true);
  }

  function actualizarEstadoBotonPlay(reproduciendo) {
    var ico = $("ico-play");
    var txt = $("txt-play");
    if (ico) ico.innerHTML = obtenerIcono(reproduciendo ? "radioPause" : "radioPlay");
    if (txt) txt.textContent = reproduciendo ? "Pausar" : "Reproducir";
  }

  function actualizarEstadoBotonSonido(silenciado) {
    var ico = $("ico-sonido");
    var txt = $("txt-sonido");
    if (ico) ico.innerHTML = obtenerIcono(silenciado ? "radioMute" : "sonido");
    if (txt) txt.textContent = silenciado ? "Silenciado" : "Con sonido";
  }

  function actualizarTextosFormato() {
    var info = INFO_FORMATOS[estado.formato] || INFO_FORMATOS.mp4;
    var chkAudio = $("chk-audio");
    var conAudio = !chkAudio || chkAudio.checked;
    var pista = $("pista-codec-salida");
    var txtBtn = $("txt-btn-exportar");

    if (pista) {
      pista.textContent = conAudio ? info.codec : "H.264 (sin audio)";
    }
    if (txtBtn) {
      txtBtn.textContent = "Exportar " + info.etiqueta;
    }
  }

  /* ---------- Cálculo de zoom y renderizado visual ---------- */
  function calcularZoomAjustado(factorAncho, factorAlto) {
    var escenario = $("escenario");
    if (!escenario) return 1;
    var rect = escenario.getBoundingClientRect();
    var wEsc = Math.max(200, rect.width);
    var hEsc = Math.max(200, rect.height);
    var wObj = Math.max(estado.anchoObjetivo, estado.anchoOriginal, 1);
    var hObj = Math.max(estado.altoObjetivo, estado.altoOriginal, 1);

    var zx = (wEsc * (factorAncho || 0.6)) / wObj;
    var zy = (hEsc * (factorAlto || 0.72)) / hObj;
    return Math.max(0.08, Math.min(2.0, Math.min(zx, zy)));
  }

  function centrarCaja(animar) {
    var escenario = $("escenario");
    if (!escenario) return;
    var rect = escenario.getBoundingClientRect();
    var wVis = estado.anchoObjetivo * estado.zoomVista;
    var hVis = estado.altoObjetivo * estado.zoomVista;
    estado.cajaLeft = (rect.width - wVis) / 2;
    estado.cajaTop = (rect.height - hVis) / 2;
    renderizarTransformacion(animar);
  }

  function ajustarZoomSiDesborda() {
    var escenario = $("escenario");
    if (!escenario) return;
    var rect = escenario.getBoundingClientRect();
    var wVis = estado.anchoObjetivo * estado.zoomVista;
    var hVis = estado.altoObjetivo * estado.zoomVista;
    var limiteW = rect.width - 56;
    var limiteH = rect.height - 76;

    if (wVis > limiteW || hVis > limiteH) {
      var nuevoZoom = Math.min(limiteW / estado.anchoObjetivo, limiteH / estado.altoObjetivo);
      estado.zoomVista = Math.max(0.06, Math.min(2.0, nuevoZoom));
    }
    centrarCaja(true);
  }

  function renderizarTransformacion(animar, estadoIman) {
    var caja = $("caja-video");
    var guia = $("guia-original");
    var escenario = $("escenario");
    var etiqueta = $("etiqueta-dimensiones");
    var chipCuadrado = $("chip-cuadrado");
    var inputAncho = $("input-ancho");
    var inputAlto = $("input-alto");
    var chkGuia = $("chk-guia");
    if (!caja || !escenario) return;

    var wVis = estado.anchoObjetivo * estado.zoomVista;
    var hVis = estado.altoObjetivo * estado.zoomVista;

    caja.classList.toggle("animar-posicion", !!animar);
    caja.style.left = estado.cajaLeft + "px";
    caja.style.top = estado.cajaTop + "px";
    caja.style.width = wVis + "px";
    caja.style.height = hVis + "px";

    if (etiqueta) {
      etiqueta.style.top = estado.cajaTop < 40 ? "8px" : "-36px";
    }

    var esCuadrado = estado.anchoObjetivo === estado.altoObjetivo;
    caja.classList.toggle("iman-activo", !!estadoIman);
    if (chipCuadrado) chipCuadrado.classList.toggle("oculto", !esCuadrado);

    if (guia) {
      if (chkGuia && chkGuia.checked) {
        var rect = escenario.getBoundingClientRect();
        var wOrigVis = estado.anchoOriginal * estado.zoomVista;
        var hOrigVis = estado.altoOriginal * estado.zoomVista;
        guia.classList.remove("oculto");
        guia.style.left = ((rect.width - wOrigVis) / 2) + "px";
        guia.style.top = ((rect.height - hOrigVis) / 2) + "px";
        guia.style.width = wOrigVis + "px";
        guia.style.height = hOrigVis + "px";
      } else {
        guia.classList.add("oculto");
      }
    }

    var escalaX = estado.anchoOriginal ? Math.round((estado.anchoObjetivo / estado.anchoOriginal) * 100) : 100;
    var escalaY = estado.altoOriginal ? Math.round((estado.altoObjetivo / estado.altoOriginal) * 100) : 100;
    var textoRel = calcularRelacionTexto(estado.anchoObjetivo, estado.altoObjetivo);

    if (etiqueta) {
      var sufijoIman = estadoIman ? (" · " + estadoIman) : (esCuadrado ? " · 1:1" : "");
      etiqueta.textContent =
        estado.anchoObjetivo + " × " + estado.altoObjetivo + " px (" + escalaX + "% × " + escalaY + "%)" + sufijoIman;
    }

    if (inputAncho && document.activeElement !== inputAncho) {
      inputAncho.value = estado.anchoObjetivo;
    }
    if (inputAlto && document.activeElement !== inputAlto) {
      inputAlto.value = estado.altoObjetivo;
    }

    var infoEscala = $("info-escala");
    var infoRel = $("info-relacion");
    var txtZoom = $("texto-zoom");
    if (infoEscala) infoEscala.textContent = "Escala: " + escalaX + "% × " + escalaY + "%";
    if (infoRel) infoRel.textContent = textoRel;
    if (txtZoom) txtZoom.textContent = Math.round(estado.zoomVista * 100) + "%";
  }

  /* ---------- Gestión de archivos ---------- */
  function liberarUrlResultado() {
    if (estado.urlResultado) {
      URL.revokeObjectURL(estado.urlResultado);
      estado.urlResultado = null;
    }
    var videoRes = $("video-resultado");
    if (videoRes) {
      videoRes.pause();
      videoRes.removeAttribute("src");
      videoRes.load();
    }
    var panelRes = $("panel-resultado");
    if (panelRes) panelRes.classList.add("oculto");
  }

  function volverASeleccionarVideo() {
    if (estado.procesando && window.DUtilsFfmpeg) {
      window.DUtilsFfmpeg.cancelar();
    }
    mostrarError("");
    mostrarAvisoInfo("");
    liberarUrlResultado();

    var videoVisor = $("video-visor");
    if (videoVisor) {
      videoVisor.pause();
      videoVisor.removeAttribute("src");
      videoVisor.load();
    }
    if (estado.urlVideo) {
      URL.revokeObjectURL(estado.urlVideo);
      estado.urlVideo = null;
    }

    estado.archivo = null;
    estado.anchoOriginal = 0;
    estado.altoOriginal = 0;
    estado.duracion = 0;

    $("panel-editor").classList.add("oculto");
    $("panel-carga").classList.remove("oculto");
  }

  function cargarArchivoVideo(archivo) {
    if (!archivo) return;
    mostrarError("");
    mostrarAvisoInfo("");

    if (archivo.size > LIMITE_MAX_BYTES) {
      mostrarError(
        "El archivo supera el límite recomendado de 250 MB (" + formatearTamano(archivo.size) + "). " +
        "Prueba con un vídeo más ligero para evitar falta de memoria en el navegador."
      );
      return;
    }
    if (archivo.size > UMBRAL_AVISO_BYTES) {
      mostrarAvisoInfo(
        "El archivo es grande (" + formatearTamano(archivo.size) + "). " +
        "La codificación local con FFmpeg puede tardar varios minutos."
      );
    }

    if (estado.procesando && window.DUtilsFfmpeg) {
      window.DUtilsFfmpeg.cancelar();
    }
    liberarUrlResultado();

    if (estado.urlVideo) {
      URL.revokeObjectURL(estado.urlVideo);
    }

    estado.archivo = archivo;
    estado.nombreBase = (archivo.name || "video").replace(/\.[^.]+$/, "");
    estado.urlVideo = URL.createObjectURL(archivo);

    var videoVisor = $("video-visor");
    videoVisor.pause();
    videoVisor.muted = true;
    actualizarEstadoBotonPlay(false);
    actualizarEstadoBotonSonido(true);

    videoVisor.onloadeddata = function () {
      var w = videoVisor.videoWidth;
      var h = videoVisor.videoHeight;
      if (!w || !h) {
        mostrarError("No se pudieron leer las dimensiones de este archivo de vídeo.");
        return;
      }

      estado.anchoOriginal = w;
      estado.altoOriginal = h;
      estado.duracion = isFinite(videoVisor.duration) && videoVisor.duration > 0 ? videoVisor.duration : 1;
      estado.anchoObjetivo = redondearPar(w);
      estado.altoObjetivo = redondearPar(h);

      var elNombre = $("nombre-archivo");
      if (elNombre) {
        elNombre.textContent = archivo.name;
        elNombre.title = archivo.name;
      }
      var chipOrig = $("chip-original");
      if (chipOrig) chipOrig.textContent = "Original: " + w + " × " + h;
      var chipDur = $("chip-duracion");
      if (chipDur) chipDur.textContent = formatearTiempo(estado.duracion);

      $("panel-carga").classList.add("oculto");
      $("panel-editor").classList.remove("oculto");

      try { videoVisor.currentTime = 0; } catch (e) {}

      requestAnimationFrame(function () {
        estado.zoomVista = calcularZoomAjustado(0.55, 0.72);
        centrarCaja(false);
      });
    };

    videoVisor.onerror = function () {
      mostrarError("El navegador no puede previsualizar este formato de vídeo. Prueba con MP4, WebM o MOV compatible.");
    };

    videoVisor.src = estado.urlVideo;
    videoVisor.load();
  }

  /* ---------- Interacción de arrastre en los 8 tiradores ---------- */
  function iniciarArrastreTiradores() {
    var caja = $("caja-video");
    if (!caja) return;
    var tiradores = caja.querySelectorAll(".ev-tirador");

    tiradores.forEach(function (tirador) {
      tirador.addEventListener("pointerdown", function (ev) {
        if (ev.button !== 0 || estado.procesando) return;
        ev.preventDefault();
        ev.stopPropagation();

        var dir = tirador.dataset.dir;
        var esEsquina = dir.length === 2;
        var startX = ev.clientX;
        var startY = ev.clientY;
        var startLeft = estado.cajaLeft;
        var startTop = estado.cajaTop;
        var startW = estado.anchoObjetivo * estado.zoomVista;
        var startH = estado.altoObjetivo * estado.zoomVista;
        var ratioInicio = estado.anchoObjetivo / Math.max(1, estado.altoObjetivo);

        estado.arrastrando = true;
        tirador.classList.add("activo");
        tirador.setPointerCapture(ev.pointerId);

        function onMove(e) {
          var dx = e.clientX - startX;
          var dy = e.clientY - startY;
          var desdeCentro = e.altKey;
          var chkProp = $("chk-proporcion");
          var chkIman = $("chk-iman");
          var mantenerProporcion = esEsquina && ((chkProp && chkProp.checked) !== e.shiftKey);
          var mult = desdeCentro ? 2 : 1;

          var nuevoW = startW;
          var nuevoH = startH;

          if (dir.indexOf("e") !== -1) nuevoW = startW + dx * mult;
          if (dir.indexOf("w") !== -1) nuevoW = startW - dx * mult;
          if (dir.indexOf("s") !== -1) nuevoH = startH + dy * mult;
          if (dir.indexOf("n") !== -1) nuevoH = startH - dy * mult;

          var realW = nuevoW / estado.zoomVista;
          var realH = nuevoH / estado.zoomVista;

          if (mantenerProporcion) {
            var cambioX = Math.abs(nuevoW - startW) / Math.max(1, startW);
            var cambioY = Math.abs(nuevoH - startH) / Math.max(1, startH);
            if (cambioX >= cambioY) {
              realW = Math.max(MIN_DIM, Math.min(MAX_DIM, realW));
              realH = realW / ratioInicio;
            } else {
              realH = Math.max(MIN_DIM, Math.min(MAX_DIM, realH));
              realW = realH * ratioInicio;
            }
            if (realH > MAX_DIM) { realH = MAX_DIM; realW = realH * ratioInicio; }
            if (realH < MIN_DIM) { realH = MIN_DIM; realW = realH * ratioInicio; }
            if (realW > MAX_DIM) { realW = MAX_DIM; realH = realW / ratioInicio; }
            if (realW < MIN_DIM) { realW = MIN_DIM; realH = realW / ratioInicio; }
          }

          realW = Math.max(MIN_DIM, Math.min(MAX_DIM, realW));
          realH = Math.max(MIN_DIM, Math.min(MAX_DIM, realH));

          // Imán suave hacia cuadrado (1:1) o tamaño original
          var etiquetaIman = "";
          if (chkIman && chkIman.checked && !mantenerProporcion) {
            var visW = realW * estado.zoomVista;
            var visH = realH * estado.zoomVista;
            var visOrigW = estado.anchoOriginal * estado.zoomVista;
            var visOrigH = estado.altoOriginal * estado.zoomVista;

            if (Math.abs(visW - visH) <= SNAP_PX) {
              if (dir === "e" || dir === "w") {
                realW = realH;
              } else if (dir === "n" || dir === "s") {
                realH = realW;
              } else {
                var media = (realW + realH) / 2;
                realW = media;
                realH = media;
              }
              etiquetaIman = "1:1";
            } else if ((dir === "e" || dir === "w") && Math.abs(visW - visOrigW) <= SNAP_PX) {
              realW = estado.anchoOriginal;
              etiquetaIman = "Ancho original";
            } else if ((dir === "n" || dir === "s") && Math.abs(visH - visOrigH) <= SNAP_PX) {
              realH = estado.altoOriginal;
              etiquetaIman = "Alto original";
            }
          }

          estado.anchoObjetivo = redondearPar(realW);
          estado.altoObjetivo = redondearPar(realH);

          var finalW = estado.anchoObjetivo * estado.zoomVista;
          var finalH = estado.altoObjetivo * estado.zoomVista;

          if (desdeCentro) {
            estado.cajaLeft = startLeft + (startW - finalW) / 2;
            estado.cajaTop = startTop + (startH - finalH) / 2;
          } else {
            estado.cajaLeft = dir.indexOf("w") !== -1 ? (startLeft + startW - finalW) : startLeft;
            estado.cajaTop = dir.indexOf("n") !== -1 ? (startTop + startH - finalH) : startTop;
          }

          renderizarTransformacion(false, etiquetaIman);
        }

        function onUp(e) {
          estado.arrastrando = false;
          tirador.classList.remove("activo");
          try { tirador.releasePointerCapture(e.pointerId); } catch (err) {}
          tirador.removeEventListener("pointermove", onMove);
          tirador.removeEventListener("pointerup", onUp);
          tirador.removeEventListener("pointercancel", onUp);
          ajustarZoomSiDesborda();
        }

        tirador.addEventListener("pointermove", onMove);
        tirador.addEventListener("pointerup", onUp);
        tirador.addEventListener("pointercancel", onUp);
      });
    });
  }

  /* ---------- Exportación vía motor compartido FFmpeg.wasm ---------- */
  function detenerTimerExport() {
    if (estado.timerExportId !== null) {
      clearInterval(estado.timerExportId);
      estado.timerExportId = null;
    }
  }

  function alternarControlesBloqueados(bloqueado) {
    var ids = [
      "btn-cambiar-video", "input-ancho", "input-alto",
      "chk-proporcion", "chk-iman", "chk-guia", "chk-audio",
      "btn-cuadrado-alto", "btn-cuadrado-ancho", "btn-16-9", "btn-9-16",
      "btn-restablecer", "btn-exportar"
    ];
    for (var i = 0; i < ids.length; i++) {
      var el = $(ids[i]);
      if (el) el.disabled = !!bloqueado;
    }
    var segs = document.querySelectorAll("#selector-formato .btn-segmento");
    for (var j = 0; j < segs.length; j++) {
      segs[j].disabled = !!bloqueado;
    }
  }

  function construirArgumentosEstirado(rutaEntrada, archivoSalida, opciones) {
    var w = redondearPar(opciones.ancho);
    var h = redondearPar(opciones.alto);
    var formato = opciones.formato || "mp4";
    var conservarAudio = opciones.conservarAudio !== false;

    var args = [
      "-i", rutaEntrada,
      "-map", "0:v:0",
      "-vf", "scale=" + w + ":" + h + ":flags=lanczos,setsar=1",
      "-c:v", "libx264",
      "-preset", "ultrafast",
      "-crf", "22",
      "-pix_fmt", "yuv420p"
    ];

    if (conservarAudio) {
      args.push("-map", "0:a?", "-c:a", "aac", "-b:a", "192k");
    } else {
      args.push("-an");
    }

    args.push("-avoid_negative_ts", "make_zero");

    if (formato === "mp4" || formato === "mov") {
      args.push("-movflags", "+faststart");
    }

    args.push(archivoSalida);
    return args;
  }

  function mostrarResultadoExportacion(res, anchoSalida, altoSalida) {
    liberarUrlResultado();

    var info = INFO_FORMATOS[estado.formato] || INFO_FORMATOS.mp4;
    var nombreSalida = estado.nombreBase + "_" + anchoSalida + "x" + altoSalida + "." + res.ext;
    estado.urlResultado = URL.createObjectURL(res.blob);

    $("res-formato").textContent = info.etiqueta;
    $("res-dims").textContent = anchoSalida + " × " + altoSalida + " px";
    $("res-peso").textContent = formatearTamano(res.blob.size);

    var videoRes = $("video-resultado");
    var notaCompat = $("res-nota-compat");
    videoRes.src = estado.urlResultado;

    if (estado.formato === "mkv") {
      notaCompat.textContent = "Nota: algunos navegadores no reproducen archivos MKV directamente, pero el archivo descargado funcionará en VLC u otros reproductores.";
      notaCompat.classList.remove("oculto");
    } else {
      notaCompat.classList.add("oculto");
    }

    var btnDescarga = $("btn-descargar-resultado");
    btnDescarga.href = estado.urlResultado;
    btnDescarga.download = nombreSalida;
    $("txt-descargar-resultado").textContent = "Descargar " + info.etiqueta;

    var panelRes = $("panel-resultado");
    panelRes.classList.remove("oculto");
    panelRes.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  async function iniciarExportacion() {
    if (!estado.archivo || estado.procesando) return;
    if (!window.DUtilsFfmpeg) {
      mostrarError("El motor compartido de FFmpeg no está disponible.");
      return;
    }

    if (window.location.protocol === "file:") {
      mostrarError(
        "No se puede ejecutar FFmpeg WebAssembly desde file://. " +
        "Abre la herramienta desde GitHub Pages o mediante un servidor HTTP local."
      );
      return;
    }

    mostrarError("");
    liberarUrlResultado();

    var anchoSalida = redondearPar(estado.anchoObjetivo);
    var altoSalida = redondearPar(estado.altoObjetivo);
    estado.anchoObjetivo = anchoSalida;
    estado.altoObjetivo = altoSalida;
    renderizarTransformacion(false);

    var videoVisor = $("video-visor");
    if (videoVisor && !videoVisor.paused) {
      videoVisor.pause();
      actualizarEstadoBotonPlay(false);
    }

    var chkAudio = $("chk-audio");
    var conservarAudio = !chkAudio || chkAudio.checked;
    var infoFmt = INFO_FORMATOS[estado.formato] || INFO_FORMATOS.mp4;

    estado.procesando = true;
    alternarControlesBloqueados(true);

    var btnCancelar = $("btn-cancelar");
    var cajaProgreso = $("caja-progreso");
    var elTexto = $("progreso-texto");
    var elPct = $("progreso-pct");
    var elTiempo = $("progreso-tiempo");
    var elRelleno = $("progreso-relleno");

    if (btnCancelar) btnCancelar.classList.remove("oculto");
    if (cajaProgreso) cajaProgreso.classList.remove("oculto");
    if (elTexto) elTexto.textContent = "Preparando exportación...";
    if (elPct) elPct.textContent = "0%";
    if (elTiempo) elTiempo.textContent = "0.0 s";
    if (elRelleno) {
      elRelleno.style.width = "0%";
      elRelleno.removeAttribute("data-completo");
    }

    estado.inicioExportMs = performance.now();
    detenerTimerExport();
    estado.timerExportId = setInterval(function () {
      if (elTiempo) {
        elTiempo.textContent = ((performance.now() - estado.inicioExportMs) / 1000).toFixed(1) + " s";
      }
    }, 100);

    try {
      var res = await window.DUtilsFfmpeg.ejecutar(estado.archivo, {
        formato: estado.formato,
        duracionObjetivo: estado.duracion,
        textoInicio: "Iniciando estirado de vídeo (" + infoFmt.etiqueta + ")...",
        textoProceso: "Estirando y codificando vídeo (" + anchoSalida + " × " + altoSalida + ")...",
        construirArgs: function (rutaEntrada, archivoSalida) {
          return construirArgumentosEstirado(rutaEntrada, archivoSalida, {
            ancho: anchoSalida,
            alto: altoSalida,
            formato: estado.formato,
            conservarAudio: conservarAudio
          });
        },
        onProgreso: function (fraccion, mensaje) {
          var pct = Math.max(0, Math.min(100, Math.round((Number(fraccion) || 0) * 100)));
          if (elRelleno) {
            elRelleno.style.width = pct + "%";
            if (pct >= 100) elRelleno.setAttribute("data-completo", "1");
          }
          if (elPct) elPct.textContent = pct + "%";
          if (elTexto && mensaje) elTexto.textContent = mensaje;
        }
      });

      mostrarResultadoExportacion(res, anchoSalida, altoSalida);
      reproducirSonido("accion");
      notificarToast("Vídeo estirado listo (" + anchoSalida + " × " + altoSalida + " px)", "ok");
    } catch (err) {
      if (err && err.esCancelacion) {
        mostrarAvisoInfo("Exportación cancelada.");
      } else {
        mostrarError((err && err.message) ? err.message : "Error inesperado durante la exportación.");
      }
    } finally {
      detenerTimerExport();
      estado.procesando = false;
      alternarControlesBloqueados(false);
      if (btnCancelar) btnCancelar.classList.add("oculto");
      setTimeout(function () {
        if (!estado.procesando && cajaProgreso) {
          cajaProgreso.classList.add("oculto");
        }
      }, 1200);
    }
  }

  /* ---------- Inicialización y eventos ---------- */
  function aplicarDimensionesManual(nuevoAncho, nuevoAlto) {
    estado.anchoObjetivo = redondearPar(nuevoAncho);
    estado.altoObjetivo = redondearPar(nuevoAlto);
    ajustarZoomSiDesborda();
  }

  function alternarReproduccion() {
    var videoVisor = $("video-visor");
    if (!videoVisor || !estado.archivo) return;
    if (videoVisor.paused) {
      videoVisor.play();
      actualizarEstadoBotonPlay(true);
    } else {
      videoVisor.pause();
      actualizarEstadoBotonPlay(false);
    }
  }

  function iniciar() {
    if (window.location.protocol === "file:") {
      var avisoProto = $("aviso-protocolo");
      if (avisoProto) avisoProto.classList.remove("oculto");
    }

    if (window.DUtilsFooter && typeof window.DUtilsFooter.montar === "function") {
      var baseAtajos = Array.isArray(window.DUtilsFooter.atajosPorDefecto)
        ? window.DUtilsFooter.atajosPorDefecto
        : [];
      window.DUtilsFooter.montar("#footer-host", {
        reemplazar: true,
        atajos: baseAtajos.concat([
          { tecla: "Espacio", descripcion: "Reproducir / pausar", titulo: "Reproducir o pausar la vista previa" }
        ])
      });
    }

    inyectarIconosEstaticos();
    actualizarTextosFormato();

    if (window.DUtilsDropzone && typeof window.DUtilsDropzone.crear === "function") {
      instanciaDropzone = window.DUtilsDropzone.crear({
        contenedor: "#drop-video",
        id: "drop-estirar-video",
        idInput: "input-video",
        accept: "video/*,.mp4,.webm,.mov,.mkv,.avi,.m4v",
        multiple: false,
        icono: "video",
        texto: "Arrastra un vídeo aquí o <strong>haz clic para elegirlo</strong>",
        pista: "MP4, WebM, MOV, MKV · Procesado 100% local en tu navegador (máx. 250 MB)",
        ariaLabel: "Seleccionar o soltar un archivo de vídeo",
        onArchivos: function (archivos) {
          if (archivos && archivos[0]) {
            cargarArchivoVideo(archivos[0]);
          }
        },
        onError: function (msg) {
          mostrarError(msg || "El archivo seleccionado no parece ser un vídeo válido.");
        }
      });
    }

    iniciarArrastreTiradores();

    // Soltar otro vídeo directamente sobre el escenario
    var escenario = $("escenario");
    if (escenario) {
      escenario.addEventListener("dragover", function (ev) {
        ev.preventDefault();
        escenario.classList.add("drag-sobre");
      });
      escenario.addEventListener("dragleave", function () {
        escenario.classList.remove("drag-sobre");
      });
      escenario.addEventListener("drop", function (ev) {
        ev.preventDefault();
        escenario.classList.remove("drag-sobre");
        if (ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0]) {
          cargarArchivoVideo(ev.dataTransfer.files[0]);
        }
      });
      escenario.addEventListener("wheel", function (ev) {
        if (!estado.anchoOriginal) return;
        ev.preventDefault();
        var factor = ev.deltaY < 0 ? 1.1 : 0.9;
        estado.zoomVista = Math.max(0.06, Math.min(2.5, estado.zoomVista * factor));
        centrarCaja(false);
      }, { passive: false });
    }

    // Controles de vista previa y zoom
    $("btn-play").addEventListener("click", alternarReproduccion);
    $("btn-sonido-preview").addEventListener("click", function () {
      var videoVisor = $("video-visor");
      if (!videoVisor) return;
      videoVisor.muted = !videoVisor.muted;
      actualizarEstadoBotonSonido(videoVisor.muted);
    });
    $("btn-primer-frame").addEventListener("click", function () {
      var videoVisor = $("video-visor");
      if (!videoVisor) return;
      videoVisor.pause();
      videoVisor.currentTime = 0;
      actualizarEstadoBotonPlay(false);
    });

    $("btn-zoom-menos").addEventListener("click", function () {
      estado.zoomVista = Math.max(0.06, estado.zoomVista * 0.8);
      centrarCaja(true);
    });
    $("btn-zoom-mas").addEventListener("click", function () {
      estado.zoomVista = Math.min(2.5, estado.zoomVista * 1.25);
      centrarCaja(true);
    });
    $("btn-zoom-ajustar").addEventListener("click", function () {
      estado.zoomVista = calcularZoomAjustado(0.65, 0.75);
      centrarCaja(true);
    });

    // Inputs numéricos y checkboxes
    $("input-ancho").addEventListener("change", function () {
      var val = parseFloat(this.value);
      if (!isFinite(val)) return;
      var chkProp = $("chk-proporcion");
      if (chkProp && chkProp.checked && estado.anchoObjetivo && estado.altoObjetivo) {
        var ratio = estado.anchoObjetivo / Math.max(1, estado.altoObjetivo);
        aplicarDimensionesManual(val, val / ratio);
      } else {
        aplicarDimensionesManual(val, estado.altoObjetivo);
      }
    });

    $("input-alto").addEventListener("change", function () {
      var val = parseFloat(this.value);
      if (!isFinite(val)) return;
      var chkProp = $("chk-proporcion");
      if (chkProp && chkProp.checked && estado.anchoObjetivo && estado.altoObjetivo) {
        var ratio = estado.anchoObjetivo / Math.max(1, estado.altoObjetivo);
        aplicarDimensionesManual(val * ratio, val);
      } else {
        aplicarDimensionesManual(estado.anchoObjetivo, val);
      }
    });

    $("chk-guia").addEventListener("change", function () {
      renderizarTransformacion(false);
    });
    $("chk-audio").addEventListener("change", actualizarTextosFormato);

    // Atajos rápidos de dimensión
    $("btn-cuadrado-alto").addEventListener("click", function () {
      aplicarDimensionesManual(estado.altoObjetivo, estado.altoObjetivo);
    });
    $("btn-cuadrado-ancho").addEventListener("click", function () {
      aplicarDimensionesManual(estado.anchoObjetivo, estado.anchoObjetivo);
    });
    $("btn-16-9").addEventListener("click", function () {
      aplicarDimensionesManual(Math.round(estado.altoObjetivo * (16 / 9)), estado.altoObjetivo);
    });
    $("btn-9-16").addEventListener("click", function () {
      aplicarDimensionesManual(Math.round(estado.altoObjetivo * (9 / 16)), estado.altoObjetivo);
    });
    $("btn-restablecer").addEventListener("click", function () {
      estado.anchoObjetivo = redondearPar(estado.anchoOriginal);
      estado.altoObjetivo = redondearPar(estado.altoOriginal);
      estado.zoomVista = calcularZoomAjustado(0.55, 0.72);
      centrarCaja(true);
      notificarToast("Dimensiones originales restablecidas");
    });

    // Selector segmentado de formato
    var botonesFormato = document.querySelectorAll("#selector-formato .btn-segmento");
    botonesFormato.forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (estado.procesando) return;
        var fmt = btn.getAttribute("data-formato");
        if (!INFO_FORMATOS[fmt]) return;
        estado.formato = fmt;
        botonesFormato.forEach(function (b) {
          var activo = b === btn;
          b.classList.toggle("activo", activo);
          b.setAttribute("aria-checked", activo ? "true" : "false");
        });
        actualizarTextosFormato();
      });
    });

    // Cambio de vídeo y exportación
    $("btn-cambiar-video").addEventListener("click", volverASeleccionarVideo);
    $("btn-nuevo-video").addEventListener("click", volverASeleccionarVideo);
    $("btn-exportar").addEventListener("click", iniciarExportacion);
    $("btn-cancelar").addEventListener("click", function () {
      if (window.DUtilsFfmpeg) {
        window.DUtilsFfmpeg.cancelar();
      }
    });

    // Atajo Espacio
    window.addEventListener("keydown", function (e) {
      if (!estado.archivo || estado.procesando) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
      if (tag === "input" || tag === "textarea" || tag === "select" || tag === "button") return;
      if (e.code === "Space") {
        e.preventDefault();
        alternarReproduccion();
      }
    });

    window.addEventListener("resize", function () {
      if (estado.anchoOriginal && !estado.arrastrando) {
        centrarCaja(false);
      }
    });

    window.addEventListener("beforeunload", function () {
      if (estado.urlVideo) URL.revokeObjectURL(estado.urlVideo);
      if (estado.urlResultado) URL.revokeObjectURL(estado.urlResultado);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
