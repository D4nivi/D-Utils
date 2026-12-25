/* =========================================================
   D-Utils · Controlador principal de Recortar y girar vídeo
   - Reproducción en vivo sincronizada con línea de tiempo dual
   - Sección "Avanzado" con precisión exacta al milisegundo
   - Giro en tiempo real (0° / 90° / 180° / 270°) con escalado
   - Exportación local a MP4, MOV, MKV y MP3 vía FFmpeg.wasm
   ========================================================= */
(function () {
  "use strict";

  var LIMITE_MAX_BYTES = 250 * 1024 * 1024;   // 250 MB máximo
  var UMBRAL_AVISO_BYTES = 100 * 1024 * 1024; // 100 MB aviso preventivo
  var DURACION_MINIMA = 0.05;                 // 50 ms mínimo de tramo

  var INFO_FORMATOS = {
    mp4: {
      etiqueta: "MP4",
      codec: "H.264 + AAC"
    },
    mov: {
      etiqueta: "MOV",
      codec: "H.264 + AAC"
    },
    mkv: {
      etiqueta: "MKV",
      codec: "H.264 + AAC"
    },
    mp3: {
      etiqueta: "MP3",
      codec: "Audio MP3 (LAME)"
    }
  };

  var estado = {
    archivo: null,
    urlOrigen: null,
    urlResultado: null,
    nombreBase: "video",
    anchoOriginal: 0,
    altoOriginal: 0,
    duracion: 0,
    inicio: 0,
    fin: 0,
    rotacion: 0, // 0, 90, 180, 270
    formato: "mp4",
    bitrateMp3: 192,
    sinPreviewNativo: false,
    procesando: false,
    rafId: null,
    timerExportId: null,
    inicioExportMs: 0,
    ultimoVolumen: 1
  };

  var instanciaDropzone = null;
  var resizeObserverVisor = null;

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

  function ponerIcono(idElemento, idIcono) {
    var el = $(idElemento);
    if (el) el.innerHTML = obtenerIcono(idIcono);
  }

  function reproducirSonido(tipo) {
    if (window.DUtils && window.DUtils.audio && typeof window.DUtils.audio[tipo] === "function") {
      try {
        window.DUtils.audio[tipo]();
      } catch (e) { /* audio silenciado */ }
    }
  }

  function redondearMs(seg) {
    return Math.round((Number(seg) || 0) * 1000) / 1000;
  }

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function pad3(n) {
    if (n < 10) return "00" + n;
    if (n < 100) return "0" + n;
    return String(n);
  }

  /**
   * Formatea segundos a HH:MM:SS.mmm (siempre con horas, para inputs de Avanzado).
   */
  function formatearTiempoLargo(segundos) {
    var totalMs = Math.max(0, Math.round((Number(segundos) || 0) * 1000));
    var ms = totalMs % 1000;
    var totalSeg = Math.floor(totalMs / 1000);
    var s = totalSeg % 60;
    var totalMin = Math.floor(totalSeg / 60);
    var m = totalMin % 60;
    var h = Math.floor(totalMin / 60);
    return pad2(h) + ":" + pad2(m) + ":" + pad2(s) + "." + pad3(ms);
  }

  /**
   * Formatea segundos a MM:SS.mmm (o HH:MM:SS.mmm si supera una hora).
   */
  function formatearTiempoCorto(segundos) {
    var totalMs = Math.max(0, Math.round((Number(segundos) || 0) * 1000));
    var ms = totalMs % 1000;
    var totalSeg = Math.floor(totalMs / 1000);
    var s = totalSeg % 60;
    var totalMin = Math.floor(totalSeg / 60);
    var m = totalMin % 60;
    var h = Math.floor(totalMin / 60);
    if (h > 0) {
      return pad2(h) + ":" + pad2(m) + ":" + pad2(s) + "." + pad3(ms);
    }
    return pad2(m) + ":" + pad2(s) + "." + pad3(ms);
  }

  /**
   * Parsea cadenas HH:MM:SS.mmm, MM:SS.mmm o SS.mmm a segundos decimales.
   */
  function parsearTiempoUsuario(texto) {
    var limpio = String(texto || "").trim().replace(",", ".");
    if (!limpio) return NaN;

    if (/^\d+(?:\.\d+)?$/.test(limpio)) {
      return redondearMs(parseFloat(limpio));
    }

    var partes = limpio.split(":");
    if (partes.length === 2) {
      var min = parseInt(partes[0], 10);
      var seg = parseFloat(partes[1]);
      if (isNaN(min) || isNaN(seg) || min < 0 || seg < 0 || seg >= 60) return NaN;
      return redondearMs(min * 60 + seg);
    }

    if (partes.length === 3) {
      var h = parseInt(partes[0], 10);
      var m = parseInt(partes[1], 10);
      var s = parseFloat(partes[2]);
      if (isNaN(h) || isNaN(m) || isNaN(s) || h < 0 || m < 0 || m >= 60 || s < 0 || s >= 60) return NaN;
      return redondearMs(h * 3600 + m * 60 + s);
    }

    return NaN;
  }

  function formatearTamano(bytes) {
    return window.DUtilsUtil.formatearTamano(bytes);
  }

  function extraerNombreBase(nombre) {
    var limpio = String(nombre || "video").replace(/\.[^.]+$/, "");
    limpio = limpio.replace(/[\\/:*?"<>|]+/g, "_").trim();
    return limpio || "video";
  }

  function extraerExtension(nombre) {
    var m = String(nombre || "").match(/\.([a-zA-Z0-9]{2,5})$/);
    return m ? m[1].toUpperCase() : "VIDEO";
  }

  function mostrarError(mensaje) {
    var caja = $("aviso-error");
    var texto = $("aviso-error-texto");
    if (!caja || !texto) return;
    if (!mensaje) {
      caja.classList.add("oculto");
      texto.textContent = "";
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
      caja.classList.add("oculto");
      texto.textContent = "";
      return;
    }
    texto.textContent = mensaje;
    caja.classList.remove("oculto");
  }

  function liberarUrlOrigen() {
    if (estado.urlOrigen) {
      URL.revokeObjectURL(estado.urlOrigen);
      estado.urlOrigen = null;
    }
  }

  function liberarUrlResultado() {
    if (estado.urlResultado) {
      URL.revokeObjectURL(estado.urlResultado);
      estado.urlResultado = null;
    }
  }

  function dimensionesResultantes() {
    if (!estado.anchoOriginal || !estado.altoOriginal) {
      return { ancho: 0, alto: 0 };
    }
    if (estado.rotacion === 90 || estado.rotacion === 270) {
      return { ancho: estado.altoOriginal, alto: estado.anchoOriginal };
    }
    return { ancho: estado.anchoOriginal, alto: estado.altoOriginal };
  }

  /**
   * Aplica la rotación CSS en vivo escalando el <video> para que quepa sin recortarse.
   */
  function aplicarRotacionVisor() {
    var video = $("video-preview");
    var marco = $("visor-video-marco");
    var badgeVisor = $("badge-giro-visor");
    var badgePanel = $("badge-angulo-actual");

    if (badgePanel) {
      badgePanel.textContent = estado.rotacion + "°";
    }
    if (badgeVisor) {
      badgeVisor.textContent = estado.rotacion + "°";
      badgeVisor.classList.toggle("oculto", estado.rotacion === 0 || estado.sinPreviewNativo);
    }

    if (!video || !marco) return;

    if (estado.rotacion === 0 || estado.rotacion === 180) {
      video.style.transform = estado.rotacion === 180 ? "rotate(180deg)" : "none";
      return;
    }

    var cw = marco.clientWidth || 1;
    var ch = marco.clientHeight || 1;
    var vw = estado.anchoOriginal || video.videoWidth || 16;
    var vh = estado.altoOriginal || video.videoHeight || 9;
    var aspect = vw / vh;

    var rw, rh;
    if (cw / ch > aspect) {
      rh = ch;
      rw = ch * aspect;
    } else {
      rw = cw;
      rh = cw / aspect;
    }

    var escala = Math.min(cw / rh, ch / rw);
    if (!isFinite(escala) || escala <= 0) escala = 1;
    video.style.transform = "rotate(" + estado.rotacion + "deg) scale(" + escala.toFixed(4) + ")";
  }

  function actualizarCabeceraInfo() {
    var info = $("info-origen");
    if (!info || !estado.archivo) return;
    var partes = [];
    if (estado.anchoOriginal && estado.altoOriginal) {
      partes.push(estado.anchoOriginal + " × " + estado.altoOriginal + " px");
    }
    if (estado.duracion > 0) {
      partes.push(formatearTiempoCorto(estado.duracion));
    }
    partes.push(formatearTamano(estado.archivo.size));
    info.textContent = partes.join(" · ");
  }

  /**
   * Sincroniza la línea de tiempo visual, el resumen y los inputs de "Avanzado".
   */
  function sincronizarInterfazTramo(omitirInputId) {
    var durTotal = estado.duracion > 0 ? estado.duracion : Math.max(estado.fin, 1);
    var pctInicio = Math.max(0, Math.min(100, (estado.inicio / durTotal) * 100));
    var pctFin = Math.max(pctInicio, Math.min(100, (estado.fin / durTotal) * 100));

    var elSel = $("timeline-seleccion");
    var elOscIzq = $("timeline-oscuro-izq");
    var elOscDer = $("timeline-oscuro-der");
    var hInicio = $("handle-inicio");
    var hFin = $("handle-fin");

    if (elSel) {
      elSel.style.left = pctInicio + "%";
      elSel.style.width = Math.max(0, pctFin - pctInicio) + "%";
    }
    if (elOscIzq) elOscIzq.style.width = pctInicio + "%";
    if (elOscDer) elOscDer.style.width = Math.max(0, 100 - pctFin) + "%";
    if (hInicio) {
      hInicio.style.left = pctInicio + "%";
      hInicio.setAttribute("aria-valuenow", String(Math.round(pctInicio)));
      hInicio.setAttribute("aria-valuetext", formatearTiempoLargo(estado.inicio));
    }
    if (hFin) {
      hFin.style.left = pctFin + "%";
      hFin.setAttribute("aria-valuenow", String(Math.round(pctFin)));
      hFin.setAttribute("aria-valuetext", formatearTiempoLargo(estado.fin));
    }

    var durTramo = Math.max(0, estado.fin - estado.inicio);
    var elResInicio = $("resumen-inicio");
    var elResFin = $("resumen-fin");
    var elResDur = $("resumen-duracion");
    if (elResInicio) elResInicio.textContent = formatearTiempoCorto(estado.inicio);
    if (elResFin) elResFin.textContent = formatearTiempoCorto(estado.fin);
    if (elResDur) elResDur.textContent = formatearTiempoCorto(durTramo);

    var inpInicioTxt = $("input-inicio-texto");
    var inpInicioSeg = $("input-inicio-seg");
    var inpFinTxt = $("input-fin-texto");
    var inpFinSeg = $("input-fin-seg");

    if (inpInicioTxt && omitirInputId !== "input-inicio-texto") {
      inpInicioTxt.value = formatearTiempoLargo(estado.inicio);
      inpInicioTxt.classList.remove("invalido");
    }
    if (inpInicioSeg && omitirInputId !== "input-inicio-seg") {
      inpInicioSeg.value = estado.inicio.toFixed(3);
    }
    if (inpFinTxt && omitirInputId !== "input-fin-texto") {
      inpFinTxt.value = formatearTiempoLargo(estado.fin);
      inpFinTxt.classList.remove("invalido");
    }
    if (inpFinSeg && omitirInputId !== "input-fin-seg") {
      inpFinSeg.value = estado.fin.toFixed(3);
    }
  }

  function actualizarCabezalTiempo(segundos) {
    var durTotal = estado.duracion > 0 ? estado.duracion : Math.max(estado.fin, 1);
    var actual = Math.max(0, Math.min(durTotal, Number(segundos) || 0));
    var pct = (actual / durTotal) * 100;

    var cabezal = $("timeline-cabezal");
    var display = $("tiempo-actual-display");
    if (cabezal) cabezal.style.left = pct + "%";
    if (display) display.textContent = formatearTiempoCorto(actual);
  }

  function establecerInicio(nuevoInicio, moverCabezal, omitirInputId) {
    var maxInicio = Math.max(0, estado.fin - DURACION_MINIMA);
    var valor = redondearMs(Math.max(0, Math.min(maxInicio, Number(nuevoInicio) || 0)));
    estado.inicio = valor;
    sincronizarInterfazTramo(omitirInputId);

    var video = $("video-preview");
    if (moverCabezal && video && !estado.sinPreviewNativo) {
      video.currentTime = valor;
      actualizarCabezalTiempo(valor);
    }
  }

  function establecerFin(nuevoFin, moverCabezal, omitirInputId) {
    var minFin = estado.inicio + DURACION_MINIMA;
    var tope = estado.duracion > 0 ? estado.duracion : Math.max(minFin, Number(nuevoFin) || minFin);
    var valor = redondearMs(Math.max(minFin, Math.min(tope, Number(nuevoFin) || minFin)));
    estado.fin = valor;
    sincronizarInterfazTramo(omitirInputId);

    var video = $("video-preview");
    if (moverCabezal && video && !estado.sinPreviewNativo) {
      video.currentTime = valor;
      actualizarCabezalTiempo(valor);
    }
  }

  function actualizarBotonPlay() {
    var video = $("video-preview");
    var btn = $("btn-play-pause");
    var pausado = !video || video.paused || video.ended;
    ponerIcono("ico-play-pause", pausado ? "radioPlay" : "radioPause");
    if (btn) {
      btn.setAttribute("aria-label", pausado ? "Reproducir" : "Pausar");
      btn.setAttribute("title", pausado ? "Reproducir (Espacio)" : "Pausar (Espacio)");
    }
  }

  function actualizarIconoVolumen() {
    var video = $("video-preview");
    var silenciado = !video || video.muted || video.volume === 0;
    ponerIcono("ico-volumen", silenciado ? "radioMute" : "radioVol");
  }

  function detenerBucleAnimacion() {
    if (estado.rafId !== null) {
      cancelAnimationFrame(estado.rafId);
      estado.rafId = null;
    }
  }

  function pasoReproduccion() {
    estado.rafId = null;
    var video = $("video-preview");
    if (!video || video.paused || video.ended) {
      actualizarBotonPlay();
      return;
    }

    var checkBucle = $("check-bucle-tramo");
    if (checkBucle && checkBucle.checked && estado.fin > estado.inicio) {
      if (video.currentTime >= estado.fin - 0.015) {
        video.currentTime = estado.inicio;
      }
    }

    actualizarCabezalTiempo(video.currentTime);
    estado.rafId = requestAnimationFrame(pasoReproduccion);
  }

  function iniciarBucleAnimacion() {
    if (estado.rafId === null) {
      estado.rafId = requestAnimationFrame(pasoReproduccion);
    }
  }

  function alternarReproduccion() {
    var video = $("video-preview");
    if (!video || estado.sinPreviewNativo) return;

    if (video.paused || video.ended) {
      var checkBucle = $("check-bucle-tramo");
      if (checkBucle && checkBucle.checked) {
        if (video.currentTime < estado.inicio || video.currentTime >= estado.fin - 0.025) {
          video.currentTime = estado.inicio;
        }
      }
      var prom = video.play();
      if (prom && typeof prom.catch === "function") {
        prom.catch(function () { /* interacción bloqueada */ });
      }
    } else {
      video.pause();
    }
  }

  function actualizarFormatoUI(formato) {
    if (!INFO_FORMATOS[formato]) return;
    estado.formato = formato;

    var botones = document.querySelectorAll("#selector-formato [data-formato]");
    for (var i = 0; i < botones.length; i++) {
      var btn = botones[i];
      var activo = btn.getAttribute("data-formato") === formato;
      btn.classList.toggle("activo", activo);
      btn.setAttribute("aria-checked", activo ? "true" : "false");
    }

    var meta = INFO_FORMATOS[formato];
    var pistaCodec = $("pista-codec-salida");
    var cajaMp3 = $("caja-opciones-mp3");
    var txtExportar = $("txt-btn-exportar");

    if (pistaCodec) pistaCodec.textContent = meta.codec;
    if (cajaMp3) cajaMp3.classList.toggle("oculto", formato !== "mp3");
    if (txtExportar) txtExportar.textContent = "Exportar " + meta.etiqueta;

    aplicarRotacionVisor();
  }

  function cargarArchivoVideo(archivo) {
    mostrarError("");
    mostrarAvisoInfo("");

    if (!archivo) return;

    if (archivo.size > LIMITE_MAX_BYTES) {
      mostrarError(
        "El archivo pesa " + formatearTamano(archivo.size) + " y supera el límite de 250 MB " +
        "para procesarlo de forma segura en el navegador."
      );
      return;
    }

    var avisos = [];
    if (archivo.size > UMBRAL_AVISO_BYTES) {
      avisos.push(
        "El vídeo pesa " + formatearTamano(archivo.size) + ". Al procesarse 100% en tu navegador, " +
        "exportar tramos largos puede tardar varios minutos; recortar tramos cortos agiliza mucho el proceso."
      );
    }
    if (window.innerWidth <= 760) {
      avisos.push("En dispositivos móviles con memoria limitada se recomienda exportar clips cortos.");
    }
    if (avisos.length) {
      mostrarAvisoInfo(avisos.join(" "));
    }

    detenerBucleAnimacion();
    liberarUrlOrigen();
    liberarUrlResultado();
    $("panel-resultado").classList.add("oculto");

    estado.archivo = archivo;
    estado.nombreBase = extraerNombreBase(archivo.name);
    estado.urlOrigen = URL.createObjectURL(archivo);
    estado.rotacion = 0;
    estado.anchoOriginal = 0;
    estado.altoOriginal = 0;
    estado.duracion = 0;
    estado.inicio = 0;
    estado.fin = 0;
    estado.sinPreviewNativo = false;

    var badgeArchivo = $("badge-archivo");
    if (badgeArchivo) badgeArchivo.textContent = extraerExtension(archivo.name);

    var video = $("video-preview");
    var sinPreview = $("visor-sin-preview");
    if (sinPreview) sinPreview.classList.add("oculto");
    if (video) {
      video.classList.remove("oculto");
      video.pause();
      video.style.transform = "none";
    }

    $("panel-carga").classList.add("oculto");
    $("panel-editor").classList.remove("oculto");

    video.onloadedmetadata = function () {
      estado.anchoOriginal = video.videoWidth || 0;
      estado.altoOriginal = video.videoHeight || 0;
      estado.duracion = (isFinite(video.duration) && video.duration > 0) ? redondearMs(video.duration) : 0;
      estado.inicio = 0;
      estado.fin = estado.duracion > 0 ? estado.duracion : 10;

      var totalDisp = $("tiempo-total-display");
      if (totalDisp) totalDisp.textContent = formatearTiempoCorto(estado.duracion);

      var inpInicioSeg = $("input-inicio-seg");
      var inpFinSeg = $("input-fin-seg");
      if (inpInicioSeg && estado.duracion > 0) inpInicioSeg.max = estado.duracion.toFixed(3);
      if (inpFinSeg && estado.duracion > 0) inpFinSeg.max = estado.duracion.toFixed(3);

      actualizarCabeceraInfo();
      sincronizarInterfazTramo();
      actualizarCabezalTiempo(0);
      aplicarRotacionVisor();
      actualizarBotonPlay();
      reproducirSonido("accion");
    };

    video.onerror = function () {
      // Permitir continuar para contenedores (ej. MKV) que el navegador no reproduce pero FFmpeg sí procesa
      estado.sinPreviewNativo = true;
      estado.anchoOriginal = 0;
      estado.altoOriginal = 0;
      estado.duracion = 0;
      estado.inicio = 0;
      estado.fin = 30;

      video.classList.add("oculto");
      if (sinPreview) sinPreview.classList.remove("oculto");

      var detallesAv = $("detalles-avanzado");
      if (detallesAv) detallesAv.open = true;

      var totalDisp = $("tiempo-total-display");
      if (totalDisp) totalDisp.textContent = "--:--.---";

      mostrarAvisoInfo(
        "Tu navegador no puede previsualizar este formato directamente, pero FFmpeg intentará procesarlo. " +
        "Introduce el rango exacto en la sección Avanzado."
      );
      actualizarCabeceraInfo();
      sincronizarInterfazTramo();
      aplicarRotacionVisor();
    };

    video.src = estado.urlOrigen;
    video.load();
  }

  function volverASeleccionarVideo() {
    if (estado.procesando) return;
    detenerBucleAnimacion();
    var video = $("video-preview");
    if (video) {
      video.pause();
      video.removeAttribute("src");
      video.load();
    }
    liberarUrlOrigen();
    liberarUrlResultado();
    estado.archivo = null;
    mostrarError("");
    mostrarAvisoInfo("");
    $("panel-editor").classList.add("oculto");
    $("panel-resultado").classList.add("oculto");
    $("panel-carga").classList.remove("oculto");
  }

  function alternarControlesBloqueados(bloqueado) {
    var selectores = [
      "#btn-cambiar-video",
      "#btn-marcar-inicio",
      "#btn-marcar-fin",
      "#btn-reset-tramo",
      "#btn-girar-izq",
      "#btn-girar-der",
      "#btn-girar-180",
      "#btn-girar-reset",
      "#btn-exportar",
      "#select-bitrate-mp3",
      "#input-inicio-texto",
      "#input-inicio-seg",
      "#input-fin-texto",
      "#input-fin-seg"
    ];
    for (var i = 0; i < selectores.length; i++) {
      var el = document.querySelector(selectores[i]);
      if (el) el.disabled = bloqueado;
    }

    var btnsFormato = document.querySelectorAll("#selector-formato .btn-segmento, .rv-ms-pasos button");
    for (var j = 0; j < btnsFormato.length; j++) {
      btnsFormato[j].disabled = bloqueado;
    }
  }

  function detenerTimerExport() {
    if (estado.timerExportId !== null) {
      clearInterval(estado.timerExportId);
      estado.timerExportId = null;
    }
  }

  function formatearSegundosFfmpeg(seg) {
    var n = Math.max(0, Number(seg) || 0);
    return n.toFixed(3);
  }

  function construirArgumentosRecorte(rutaEntrada, archivoSalida, opciones) {
    var inicio = Math.max(0, Number(opciones.inicio) || 0);
    var fin = Math.max(inicio + 0.05, Number(opciones.fin) || (inicio + 0.05));
    var duracion = Math.max(0.05, fin - inicio);
    var rotacion = ((Number(opciones.rotacion) || 0) % 360 + 360) % 360;
    var formato = opciones.formato || "mp4";
    var bitrateMp3 = Number(opciones.bitrateMp3) || 192;

    var args = [];

    // Seek híbrido: salto rápido hasta 2 s antes y recorte preciso al milisegundo
    if (inicio > 2.0) {
      var saltoPrevio = inicio - 2.0;
      args.push("-ss", formatearSegundosFfmpeg(saltoPrevio));
      args.push("-i", rutaEntrada);
      args.push("-ss", "2.000");
      args.push("-t", formatearSegundosFfmpeg(duracion));
    } else {
      args.push("-i", rutaEntrada);
      if (inicio > 0.0005) {
        args.push("-ss", formatearSegundosFfmpeg(inicio));
      }
      args.push("-t", formatearSegundosFfmpeg(duracion));
    }

    if (formato === "mp3") {
      args.push(
        "-vn",
        "-c:a", "libmp3lame",
        "-b:a", String(bitrateMp3) + "k",
        "-map_metadata", "-1",
        archivoSalida
      );
      return args;
    }

    // Cadena de filtros de vídeo: rotación horneada + dimensiones pares para H.264 yuv420p
    var filtros = [];
    if (rotacion === 90) {
      filtros.push("transpose=1");
    } else if (rotacion === 180) {
      filtros.push("transpose=1,transpose=1");
    } else if (rotacion === 270) {
      filtros.push("transpose=2");
    }
    filtros.push("scale=trunc(iw/2)*2:trunc(ih/2)*2");

    args.push(
      "-vf", filtros.join(","),
      "-c:v", "libx264",
      "-preset", "ultrafast",
      "-crf", "22",
      "-pix_fmt", "yuv420p",
      "-c:a", "aac",
      "-b:a", "192k",
      "-avoid_negative_ts", "make_zero"
    );

    if (formato === "mp4" || formato === "mov") {
      args.push("-movflags", "+faststart");
    }

    args.push(archivoSalida);
    return args;
  }

  async function iniciarExportacion() {
    if (!estado.archivo || estado.procesando) return;
    if (!window.DUtilsFfmpeg) {
      mostrarError("El motor de exportación no está disponible.");
      return;
    }

    if (window.location.protocol === "file:") {
      mostrarError(
        "No se puede ejecutar FFmpeg WebAssembly desde file://. " +
        "Abre la herramienta desde GitHub Pages o mediante un servidor HTTP local."
      );
      return;
    }

    if (estado.fin - estado.inicio < DURACION_MINIMA) {
      mostrarError("El tramo seleccionado es demasiado corto (mínimo 50 ms).");
      return;
    }

    mostrarError("");
    liberarUrlResultado();
    $("panel-resultado").classList.add("oculto");

    var videoPreview = $("video-preview");
    if (videoPreview && !videoPreview.paused) {
      videoPreview.pause();
    }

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
    if (elRelleno) elRelleno.style.width = "0%";

    estado.inicioExportMs = performance.now();
    detenerTimerExport();
    estado.timerExportId = setInterval(function () {
      if (elTiempo) {
        elTiempo.textContent = ((performance.now() - estado.inicioExportMs) / 1000).toFixed(1) + " s";
      }
    }, 100);

    try {
      var infoFmt = INFO_FORMATOS[estado.formato] || INFO_FORMATOS.mp4;
      var duracionObjetivo = Math.max(DURACION_MINIMA, estado.fin - estado.inicio);
      var res = await window.DUtilsFfmpeg.ejecutar(estado.archivo, {
        formato: estado.formato,
        duracionObjetivo: duracionObjetivo,
        textoInicio: estado.formato === "mp3"
          ? "Iniciando extracción de audio MP3..."
          : "Procesando vídeo (" + infoFmt.etiqueta + ")...",
        textoProceso: estado.formato === "mp3"
          ? "Extrayendo y codificando audio MP3..."
          : "Recortando y codificando vídeo (" + infoFmt.etiqueta + ")...",
        construirArgs: function (rutaEntrada, archivoSalida) {
          return construirArgumentosRecorte(rutaEntrada, archivoSalida, {
            inicio: estado.inicio,
            fin: estado.fin,
            rotacion: estado.rotacion,
            formato: estado.formato,
            bitrateMp3: estado.bitrateMp3
          });
        },
        onProgreso: function (fraccion, mensaje) {
          var pct = Math.max(0, Math.min(100, Math.round((Number(fraccion) || 0) * 100)));
          if (elRelleno) elRelleno.style.width = pct + "%";
          if (elPct) elPct.textContent = pct + "%";
          if (elTexto && mensaje) elTexto.textContent = mensaje;
        }
      });

      mostrarResultadoExportacion(res);
      reproducirSonido("accion");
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

  function mostrarResultadoExportacion(res) {
    liberarUrlResultado();
    estado.urlResultado = URL.createObjectURL(res.blob);

    var esAudio = res.ext === "mp3";
    var fmtLabel = (INFO_FORMATOS[res.ext] && INFO_FORMATOS[res.ext].etiqueta) || res.ext.toUpperCase();
    var durFinal = Math.max(0, estado.fin - estado.inicio);
    var dims = dimensionesResultantes();

    var sufijo = estado.rotacion !== 0 && !esAudio ? ("_recortado_" + estado.rotacion + "deg") : "_recortado";
    var nombreDescarga = estado.nombreBase + sufijo + "." + res.ext;

    $("res-formato").textContent = fmtLabel;
    $("res-duracion").textContent = formatearTiempoCorto(durFinal);
    $("res-peso").textContent = formatearTamano(res.blob.size);

    var badgeDims = $("res-dims");
    if (badgeDims) {
      if (esAudio || !dims.ancho || !dims.alto) {
        badgeDims.classList.add("oculto");
      } else {
        badgeDims.textContent = dims.ancho + " × " + dims.alto + " px";
        badgeDims.classList.remove("oculto");
      }
    }

    var cajaVideo = $("res-visor-video-caja");
    var cajaAudio = $("res-visor-audio-caja");
    var videoRes = $("video-resultado");
    var audioRes = $("audio-resultado");
    var notaCompat = $("res-nota-compat");

    if (notaCompat) {
      notaCompat.classList.add("oculto");
      notaCompat.textContent = "";
    }

    if (esAudio) {
      cajaVideo.classList.add("oculto");
      cajaAudio.classList.remove("oculto");
      videoRes.removeAttribute("src");
      audioRes.src = estado.urlResultado;
      audioRes.load();
    } else {
      cajaAudio.classList.add("oculto");
      cajaVideo.classList.remove("oculto");
      audioRes.removeAttribute("src");
      videoRes.onerror = function () {
        if (notaCompat) {
          notaCompat.textContent =
            "Tu navegador no reproduce directamente el contenedor " + fmtLabel +
            " en la vista previa, pero el archivo se ha generado correctamente y está listo para descargar (ej. en VLC).";
          notaCompat.classList.remove("oculto");
        }
      };
      videoRes.src = estado.urlResultado;
      videoRes.load();
    }

    var btnDescarga = $("btn-descargar-resultado");
    var txtDescarga = $("txt-descargar-resultado");
    if (btnDescarga) {
      btnDescarga.href = estado.urlResultado;
      btnDescarga.download = nombreDescarga;
    }
    if (txtDescarga) {
      txtDescarga.textContent = "Descargar " + fmtLabel;
    }

    var panelRes = $("panel-resultado");
    panelRes.classList.remove("oculto");
    panelRes.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  /**
   * Configura interacción táctil/ratón/teclado para la línea de tiempo y sus tiradores.
   */
  function configurarTimeline() {
    var pista = $("timeline-pista");
    var hInicio = $("handle-inicio");
    var hFin = $("handle-fin");
    if (!pista || !hInicio || !hFin) return;

    function tiempoDesdeClientX(clientX) {
      var rect = pista.getBoundingClientRect();
      if (!rect.width) return 0;
      var frac = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      var total = estado.duracion > 0 ? estado.duracion : Math.max(estado.fin, 1);
      return redondearMs(frac * total);
    }

    function vincularArrastreHandle(elHandle, tipo) {
      elHandle.addEventListener("pointerdown", function (e) {
        if (estado.procesando || estado.sinPreviewNativo) return;
        e.preventDefault();
        e.stopPropagation();
        elHandle.classList.add("arrastrando");
        if (typeof elHandle.setPointerCapture === "function") {
          try { elHandle.setPointerCapture(e.pointerId); } catch (errCap) {}
        }

        var onMove = function (ev) {
          var t = tiempoDesdeClientX(ev.clientX);
          if (tipo === "inicio") {
            establecerInicio(t, true);
          } else {
            establecerFin(t, true);
          }
        };

        var onUp = function (ev) {
          elHandle.classList.remove("arrastrando");
          if (typeof elHandle.releasePointerCapture === "function") {
            try { elHandle.releasePointerCapture(ev.pointerId); } catch (errRel) {}
          }
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          window.removeEventListener("pointercancel", onUp);
        };

        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
        window.addEventListener("pointercancel", onUp);
      });

      elHandle.addEventListener("keydown", function (e) {
        if (estado.procesando || estado.sinPreviewNativo) return;
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        var paso = e.altKey ? 0.001 : (e.shiftKey ? 0.01 : 0.1);
        var delta = e.key === "ArrowRight" ? paso : -paso;
        if (tipo === "inicio") {
          establecerInicio(estado.inicio + delta, true);
        } else {
          establecerFin(estado.fin + delta, true);
        }
      });
    }

    vincularArrastreHandle(hInicio, "inicio");
    vincularArrastreHandle(hFin, "fin");

    // Scrubbing al pulsar/arrastrar directamente sobre la pista
    pista.addEventListener("pointerdown", function (e) {
      if (estado.sinPreviewNativo) return;
      if (e.target === hInicio || e.target === hFin || e.target.closest(".rv-handle")) return;

      var video = $("video-preview");
      if (!video) return;

      var aplicarScrub = function (ev) {
        var t = tiempoDesdeClientX(ev.clientX);
        video.currentTime = t;
        actualizarCabezalTiempo(t);
      };

      aplicarScrub(e);

      var onMove = function (ev) {
        aplicarScrub(ev);
      };
      var onUp = function () {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    });
  }

  /**
   * Configura los controles de precisión al milisegundo en la sección Avanzado.
   */
  function configurarControlesAvanzados() {
    var inpInicioTxt = $("input-inicio-texto");
    var inpInicioSeg = $("input-inicio-seg");
    var inpFinTxt = $("input-fin-texto");
    var inpFinSeg = $("input-fin-seg");

    function vincularInputTexto(el, esInicio) {
      if (!el) return;
      el.addEventListener("input", function () {
        var parsed = parsearTiempoUsuario(el.value);
        if (isNaN(parsed)) {
          el.classList.add("invalido");
          return;
        }
        el.classList.remove("invalido");
        if (esInicio) {
          establecerInicio(parsed, true, el.id);
        } else {
          establecerFin(parsed, true, el.id);
        }
      });
      el.addEventListener("blur", function () {
        sincronizarInterfazTramo();
      });
    }

    function vincularInputSegundos(el, esInicio) {
      if (!el) return;
      el.addEventListener("input", function () {
        var val = parseFloat(el.value);
        if (isNaN(val)) return;
        if (esInicio) {
          establecerInicio(val, true, el.id);
        } else {
          establecerFin(val, true, el.id);
        }
      });
      el.addEventListener("blur", function () {
        sincronizarInterfazTramo();
      });
    }

    vincularInputTexto(inpInicioTxt, true);
    vincularInputTexto(inpFinTxt, false);
    vincularInputSegundos(inpInicioSeg, true);
    vincularInputSegundos(inpFinSeg, false);

    // Botones de ajuste fino ±1 / ±10 / ±100 ms
    var gruposPasos = document.querySelectorAll(".rv-ms-pasos");
    for (var i = 0; i < gruposPasos.length; i++) {
      (function (grupo) {
        var objetivo = grupo.getAttribute("data-objetivo");
        grupo.addEventListener("click", function (e) {
          var btn = e.target.closest("[data-delta-ms]");
          if (!btn || estado.procesando) return;
          var deltaSeg = (parseInt(btn.getAttribute("data-delta-ms"), 10) || 0) / 1000;
          if (objetivo === "inicio") {
            establecerInicio(estado.inicio + deltaSeg, true);
          } else {
            establecerFin(estado.fin + deltaSeg, true);
          }
        });
      })(gruposPasos[i]);
    }

    var btnVerInicio = $("btn-ver-inicio");
    if (btnVerInicio) {
      btnVerInicio.addEventListener("click", function () {
        var video = $("video-preview");
        if (video && !estado.sinPreviewNativo) {
          video.pause();
          video.currentTime = estado.inicio;
          actualizarCabezalTiempo(estado.inicio);
        }
      });
    }

    var btnVerFin = $("btn-ver-fin");
    if (btnVerFin) {
      btnVerFin.addEventListener("click", function () {
        var video = $("video-preview");
        if (video && !estado.sinPreviewNativo) {
          video.pause();
          video.currentTime = estado.fin;
          actualizarCabezalTiempo(estado.fin);
        }
      });
    }
  }

  function inicializarIconos() {
    ponerIcono("ico-ir-inicio", "radioPrev");
    ponerIcono("ico-play-pause", "radioPlay");
    ponerIcono("ico-ir-fin", "radioNext");
    ponerIcono("ico-bucle", "radioRepetir");
    ponerIcono("ico-volumen", "radioVol");
    ponerIcono("ico-marcar-inicio", "tijeras");
    ponerIcono("ico-marcar-fin", "tijeras");
    ponerIcono("ico-reset-tramo", "reiniciar");
    ponerIcono("ico-avanzado", "ajustes");
    ponerIcono("ico-rotar-izq", "rotarIzq");
    ponerIcono("ico-rotar-der", "rotarDer");
    ponerIcono("ico-rotar-180", "rotar180");
    ponerIcono("ico-fmt-mp4", "video");
    ponerIcono("ico-fmt-mov", "video");
    ponerIcono("ico-fmt-mkv", "video");
    ponerIcono("ico-fmt-mp3", "musica");
    ponerIcono("ico-exportar", "descarga");
    ponerIcono("ico-descargar-resultado", "descarga");
  }

  function inicializar() {
    if (window.location && window.location.protocol === "file:") {
      var avisoProto = $("aviso-protocolo");
      if (avisoProto) avisoProto.classList.remove("oculto");
    }

    inicializarIconos();

    // Zona de carga (Dropzone reutilizable)
    var hostDrop = $("drop-video");
    if (hostDrop && window.DUtilsDropzone) {
      instanciaDropzone = window.DUtilsDropzone.crear({
        contenedor: hostDrop,
        id: "drop-video",
        idInput: "input-archivo-video",
        accept: "video/*,.mp4,.mov,.mkv,.webm,.avi,.m4v",
        multiple: false,
        texto: "Arrastra un vídeo aquí o <strong>haz clic para elegirlo</strong>",
        pista: "MP4, MOV, MKV, WebM, AVI · Procesado 100% en tu navegador · Límite máximo: 250 MB",
        icono: "video",
        ariaLabel: "Seleccionar o soltar archivo de vídeo",
        onArchivos: function (archivos) {
          if (archivos && archivos[0]) {
            cargarArchivoVideo(archivos[0]);
          }
        },
        onError: function (msg) {
          mostrarError(msg || "Formato de archivo no soportado. Selecciona un archivo de vídeo.");
        }
      });
    }

    // Reproductor
    var video = $("video-preview");
    if (video) {
      video.addEventListener("play", function () {
        actualizarBotonPlay();
        iniciarBucleAnimacion();
      });
      video.addEventListener("pause", function () {
        actualizarBotonPlay();
        detenerBucleAnimacion();
        actualizarCabezalTiempo(video.currentTime);
      });
      video.addEventListener("ended", function () {
        var checkBucle = $("check-bucle-tramo");
        if (checkBucle && checkBucle.checked) {
          video.currentTime = estado.inicio;
          var p = video.play();
          if (p && typeof p.catch === "function") p.catch(function () {});
        } else {
          actualizarBotonPlay();
          detenerBucleAnimacion();
        }
      });
      video.addEventListener("seeked", function () {
        actualizarCabezalTiempo(video.currentTime);
      });
      video.addEventListener("click", function () {
        alternarReproduccion();
      });
    }

    // Observer para recalcular el escalado al redimensionar la ventana
    var marco = $("visor-video-marco");
    if (marco && typeof ResizeObserver === "function") {
      resizeObserverVisor = new ResizeObserver(function () {
        aplicarRotacionVisor();
      });
      resizeObserverVisor.observe(marco);
    }

    // Controles de transporte
    var btnPlay = $("btn-play-pause");
    if (btnPlay) btnPlay.addEventListener("click", alternarReproduccion);

    var btnIrInicio = $("btn-ir-inicio-tramo");
    if (btnIrInicio) {
      btnIrInicio.addEventListener("click", function () {
        if (video && !estado.sinPreviewNativo) {
          video.currentTime = estado.inicio;
          actualizarCabezalTiempo(estado.inicio);
        }
      });
    }

    var btnIrFin = $("btn-ir-fin-tramo");
    if (btnIrFin) {
      btnIrFin.addEventListener("click", function () {
        if (video && !estado.sinPreviewNativo) {
          video.pause();
          video.currentTime = estado.fin;
          actualizarCabezalTiempo(estado.fin);
        }
      });
    }

    var btnSilenciar = $("btn-silenciar");
    var rangoVol = $("rango-volumen");
    if (btnSilenciar && video) {
      btnSilenciar.addEventListener("click", function () {
        if (video.muted || video.volume === 0) {
          video.muted = false;
          video.volume = estado.ultimoVolumen > 0 ? estado.ultimoVolumen : 1;
          if (rangoVol) rangoVol.value = String(video.volume);
        } else {
          estado.ultimoVolumen = video.volume || 1;
          video.muted = true;
          if (rangoVol) rangoVol.value = "0";
        }
        actualizarIconoVolumen();
        if (rangoVol && window.DUtilsRango) window.DUtilsRango.actualizarProgreso(rangoVol);
      });
    }
    if (rangoVol && video) {
      rangoVol.addEventListener("input", function () {
        var v = parseFloat(rangoVol.value);
        if (isNaN(v)) v = 1;
        video.volume = Math.max(0, Math.min(1, v));
        video.muted = video.volume === 0;
        if (video.volume > 0) estado.ultimoVolumen = video.volume;
        actualizarIconoVolumen();
        if (rangoVol && window.DUtilsRango) window.DUtilsRango.actualizarProgreso(rangoVol);
      });
    }

    // Botones rápidos del tramo
    var btnMarcarInicio = $("btn-marcar-inicio");
    if (btnMarcarInicio) {
      btnMarcarInicio.addEventListener("click", function () {
        if (!video || estado.sinPreviewNativo || estado.procesando) return;
        establecerInicio(video.currentTime, false);
      });
    }

    var btnMarcarFin = $("btn-marcar-fin");
    if (btnMarcarFin) {
      btnMarcarFin.addEventListener("click", function () {
        if (!video || estado.sinPreviewNativo || estado.procesando) return;
        establecerFin(video.currentTime, false);
      });
    }

    var btnResetTramo = $("btn-reset-tramo");
    if (btnResetTramo) {
      btnResetTramo.addEventListener("click", function () {
        if (estado.procesando) return;
        estado.inicio = 0;
        estado.fin = estado.duracion > 0 ? estado.duracion : 30;
        sincronizarInterfazTramo();
        if (video && !estado.sinPreviewNativo) {
          video.currentTime = 0;
          actualizarCabezalTiempo(0);
        }
      });
    }

    // Botones de giro
    function cambiarRotacion(nuevaRotacion) {
      if (estado.procesando) return;
      estado.rotacion = ((nuevaRotacion % 360) + 360) % 360;
      aplicarRotacionVisor();
    }

    var btnIzq = $("btn-girar-izq");
    var btnDer = $("btn-girar-der");
    var btn180 = $("btn-girar-180");
    var btnRotReset = $("btn-girar-reset");
    if (btnIzq) btnIzq.addEventListener("click", function () { cambiarRotacion(estado.rotacion - 90); });
    if (btnDer) btnDer.addEventListener("click", function () { cambiarRotacion(estado.rotacion + 90); });
    if (btn180) btn180.addEventListener("click", function () { cambiarRotacion(estado.rotacion + 180); });
    if (btnRotReset) btnRotReset.addEventListener("click", function () { cambiarRotacion(0); });

    // Selector de formato
    var selectorFmt = $("selector-formato");
    if (selectorFmt) {
      selectorFmt.addEventListener("click", function (e) {
        var btn = e.target.closest("[data-formato]");
        if (!btn || estado.procesando) return;
        actualizarFormatoUI(btn.getAttribute("data-formato"));
      });
    }

    var selectBitrate = $("select-bitrate-mp3");
    if (selectBitrate) {
      selectBitrate.addEventListener("change", function () {
        estado.bitrateMp3 = parseInt(selectBitrate.value, 10) || 192;
      });
    }

    // Botones de cambio de vídeo, exportación y cancelación
    var btnCambiar = $("btn-cambiar-video");
    if (btnCambiar) btnCambiar.addEventListener("click", volverASeleccionarVideo);

    var btnNuevo = $("btn-nuevo-video");
    if (btnNuevo) btnNuevo.addEventListener("click", volverASeleccionarVideo);

    var btnExportar = $("btn-exportar");
    if (btnExportar) btnExportar.addEventListener("click", iniciarExportacion);

    var btnCancelar = $("btn-cancelar");
    if (btnCancelar) {
      btnCancelar.addEventListener("click", function () {
        if (window.DUtilsFfmpeg) {
          window.DUtilsFfmpeg.cancelar();
        }
      });
    }

    // Atajos de teclado del editor (Espacio, I, O)
    window.addEventListener("keydown", function (e) {
      if (!estado.archivo || estado.sinPreviewNativo) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
      if (tag === "input" || tag === "textarea" || tag === "select" || (e.target && e.target.isContentEditable)) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        alternarReproduccion();
      } else if ((e.key === "i" || e.key === "I") && !estado.procesando && video) {
        e.preventDefault();
        establecerInicio(video.currentTime, false);
        reproducirSonido("click");
      } else if ((e.key === "o" || e.key === "O") && !estado.procesando && video) {
        e.preventDefault();
        establecerFin(video.currentTime, false);
        reproducirSonido("click");
      }
    });

    configurarTimeline();
    configurarControlesAvanzados();
    actualizarFormatoUI("mp4");

    // Limpieza de Object URLs al salir
    window.addEventListener("beforeunload", function () {
      detenerBucleAnimacion();
      detenerTimerExport();
      liberarUrlOrigen();
      liberarUrlResultado();
      if (instanciaDropzone && typeof instanciaDropzone.destruir === "function") {
        instanciaDropzone.destruir();
      }
      if (resizeObserverVisor) {
        resizeObserverVisor.disconnect();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", inicializar);
  } else {
    inicializar();
  }
})();
