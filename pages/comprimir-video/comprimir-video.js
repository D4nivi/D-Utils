/* =========================================================
   D-Utils · Controlador principal de Comprimir vídeo
   - Modo dual: Tamaño objetivo (MB con VBV) y Calidad (CRF)
   - Reducción proporcional de resolución (lado corto, pares H.264)
   - Límite de FPS, ajuste de audio AAC y eficiencia x264
   - Estimación previa en vivo, recomendación automática y comparativa
   - Compresión 100% local vía motor compartido FFmpeg.wasm
   ========================================================= */
(function () {
  "use strict";

  var LIMITE_MAX_BYTES = 250 * 1024 * 1024;
  var UMBRAL_AVISO_BYTES = 100 * 1024 * 1024;
  var OBJETIVO_MIN_MB = 0.1;
  var MARGEN_OBJETIVO = 0.92;
  var BITRATE_VIDEO_MIN_KBPS = 32;
  var BPP_UMBRAL_AVISO = 0.045;
  var BPP_OBJETIVO_SUGERENCIA = 0.055;

  var INFO_FORMATOS = {
    mp4: { etiqueta: "MP4", codec: "H.264 + AAC" },
    mov: { etiqueta: "MOV", codec: "H.264 + AAC" },
    mkv: { etiqueta: "MKV", codec: "H.264 + AAC" }
  };

  var INFO_PRESETS = {
    ultrafast: {
      etiqueta: "Rápido",
      pista: "Rápido (ultrafast): codifica en el menor tiempo posible; el archivo puede ocupar algo más en modo CRF."
    },
    veryfast: {
      etiqueta: "Equilibrado",
      pista: "Equilibrado (veryfast): buena relación entre velocidad en navegador y tamaño final."
    },
    fast: {
      etiqueta: "Máxima compresión",
      pista: "Máxima compresión (fast): mejor calidad por MB, pero tarda aproximadamente el doble en el navegador."
    }
  };

  var estado = {
    archivo: null,
    urlVideo: null,
    urlResultado: null,
    nombreBase: "video",
    tamanoOriginal: 0,
    anchoOriginal: 0,
    altoOriginal: 0,
    duracion: 0,
    sinPreviewNativo: false,

    modo: "objetivo", // "objetivo" | "crf"
    objetivoMB: 10,
    crf: 28,
    resolucionMax: 0, // 0 = original, 1080, 720, 480, 360
    fpsMax: 0,        // 0 = original, 30, 24, 15
    audioKbps: 128,   // 0 = sin audio, 64, 96, 128, 192
    presetX264: "veryfast",
    formato: "mp4",

    sugerenciaActual: null,
    procesando: false,
    timerExportId: null,
    inicioExportMs: 0
  };

  var comboCrf = null;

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
      } catch (e) { /* audio silenciado o no disponible */ }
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

  function formatearTamano(bytes) {
    if (window.DUtilsUtil && typeof window.DUtilsUtil.formatearTamano === "function") {
      return window.DUtilsUtil.formatearTamano(bytes);
    }
    var b = Number(bytes) || 0;
    if (b >= 1024 * 1024) return (b / (1024 * 1024)).toFixed(2) + " MB";
    if (b >= 1024) return (b / 1024).toFixed(1) + " KB";
    return Math.round(b) + " B";
  }

  function formatearDuracion(segundos) {
    if (window.DUtilsUtil && typeof window.DUtilsUtil.formatearDuracion === "function") {
      return window.DUtilsUtil.formatearDuracion(segundos, { conHoras: true });
    }
    var s = Math.max(0, Math.floor(Number(segundos) || 0));
    var min = Math.floor(s / 60);
    var resto = s % 60;
    return min + ":" + (resto < 10 ? "0" : "") + resto;
  }

  function formatearBitrate(kbps) {
    var val = Math.max(0, Math.round(Number(kbps) || 0));
    if (val >= 1000) {
      return (val / 1000).toFixed(2).replace(/\.?0+$/, "") + " Mbps";
    }
    return val + " kbps";
  }

  function extraerNombreBase(nombre) {
    var limpio = String(nombre || "video").replace(/\.[^.]+$/, "");
    limpio = limpio.replace(/[\\/:*?"<>|]+/g, "_").trim();
    return limpio || "video";
  }

  function redondearPar(valor) {
    var n = Math.max(16, Math.round((Number(valor) || 16) / 2) * 2);
    return n;
  }

  function inyectarIconosEstaticos() {
    var nodos = document.querySelectorAll("[data-icono]");
    for (var i = 0; i < nodos.length; i++) {
      var id = nodos[i].getAttribute("data-icono");
      if (id) nodos[i].innerHTML = obtenerIcono(id);
    }
  }

  /* ---------- Cálculo de dimensiones, bitrate y estimación ---------- */
  function calcularDimensionesSalida(resolucionMaxOpcional) {
    var lim = resolucionMaxOpcional !== undefined ? resolucionMaxOpcional : estado.resolucionMax;
    var wOrig = estado.anchoOriginal;
    var hOrig = estado.altoOriginal;

    if (!wOrig || !hOrig) {
      return { ancho: 0, alto: 0, escalado: false, limiteAplicado: lim };
    }

    var wPar = redondearPar(wOrig);
    var hPar = redondearPar(hOrig);

    if (!lim || lim <= 0) {
      return { ancho: wPar, alto: hPar, escalado: false, limiteAplicado: 0 };
    }

    var ladoCorto = Math.min(wOrig, hOrig);
    if (ladoCorto <= lim) {
      return { ancho: wPar, alto: hPar, escalado: false, limiteAplicado: 0 };
    }

    var factor = lim / ladoCorto;
    var ancho = redondearPar(wOrig * factor);
    var alto = redondearPar(hOrig * factor);
    return { ancho: ancho, alto: alto, escalado: true, limiteAplicado: lim };
  }

  function calcularAudioEfectivo(totalKbps, audioSolicitado) {
    if (audioSolicitado <= 0) {
      return { kbps: 0, ajustado: false };
    }
    if (totalKbps <= 0) {
      return { kbps: audioSolicitado, ajustado: false };
    }
    var topeAudio = totalKbps * 0.35;
    if (audioSolicitado <= topeAudio) {
      return { kbps: audioSolicitado, ajustado: false };
    }
    var escalones = [128, 96, 64, 48];
    for (var i = 0; i < escalones.length; i++) {
      if (escalones[i] <= topeAudio && escalones[i] < audioSolicitado) {
        return { kbps: escalones[i], ajustado: true };
      }
    }
    if (totalKbps < 120) {
      return { kbps: 0, ajustado: true };
    }
    return { kbps: 48, ajustado: true };
  }

  function calcularSugerenciaObjetivo(videoKbpsBase, totalKbps, dimsActuales) {
    if (!dimsActuales.ancho || !dimsActuales.alto) return null;

    var fpsRefActual = estado.fpsMax > 0 ? estado.fpsMax : 30;
    var bppActual = (videoKbpsBase * 1000) / (dimsActuales.ancho * dimsActuales.alto * fpsRefActual);
    if (bppActual >= BPP_UMBRAL_AVISO) return null;

    var resolucionesCandidatas = [estado.resolucionMax, 720, 480, 360].filter(function (v, idx, arr) {
      return arr.indexOf(v) === idx;
    });
    var fpsCandidatos = estado.fpsMax > 0 ? [estado.fpsMax, 24, 15] : [0, 24, 15];
    fpsCandidatos = fpsCandidatos.filter(function (v, idx, arr) {
      return arr.indexOf(v) === idx;
    });
    var audioSugerido = estado.audioKbps > 0 ? Math.min(estado.audioKbps, 96) : 0;
    if (totalKbps < 320 && audioSugerido > 64) audioSugerido = 64;

    var audioInfo = calcularAudioEfectivo(totalKbps, audioSugerido);
    var videoKbpsSug = Math.max(BITRATE_VIDEO_MIN_KBPS, totalKbps - audioInfo.kbps);

    var mejor = null;
    for (var r = 0; r < resolucionesCandidatas.length; r++) {
      var resCand = resolucionesCandidatas[r];
      var dimsCand = calcularDimensionesSalida(resCand);
      if (!dimsCand.ancho || !dimsCand.alto) continue;

      for (var f = 0; f < fpsCandidatos.length; f++) {
        var fpsCand = fpsCandidatos[f];
        var fpsNum = fpsCand > 0 ? fpsCand : 30;
        var bppCand = (videoKbpsSug * 1000) / (dimsCand.ancho * dimsCand.alto * fpsNum);
        mejor = {
          resolucionMax: resCand,
          fpsMax: fpsCand,
          audioKbps: audioSugerido,
          dims: dimsCand,
          bpp: bppCand
        };
        if (bppCand >= BPP_OBJETIVO_SUGERENCIA) {
          break;
        }
      }
      if (mejor && mejor.bpp >= BPP_OBJETIVO_SUGERENCIA) {
        break;
      }
    }

    if (!mejor) return null;

    var cambiaAlgo =
      mejor.resolucionMax !== estado.resolucionMax ||
      mejor.fpsMax !== estado.fpsMax ||
      mejor.audioKbps !== estado.audioKbps;

    return cambiaAlgo ? mejor : null;
  }

  function calcularPlanCompresion() {
    var dims = calcularDimensionesSalida();
    var duracionValida = estado.duracion > 0 ? estado.duracion : 0;
    var bitrateOrigKbps = duracionValida > 0
      ? Math.round((estado.tamanoOriginal * 8) / duracionValida / 1000)
      : 0;

    if (estado.modo === "objetivo" && duracionValida > 0) {
      var objetivoMB = Math.max(OBJETIVO_MIN_MB, Number(estado.objetivoMB) || 10);
      var bytesObjetivo = objetivoMB * 1024 * 1024;
      var totalKbps = Math.floor((bytesObjetivo * 8 * MARGEN_OBJETIVO) / duracionValida / 1000);
      var audioRes = calcularAudioEfectivo(totalKbps, estado.audioKbps);
      var videoKbps = Math.max(BITRATE_VIDEO_MIN_KBPS, totalKbps - audioRes.kbps);
      var minimoExcedeObjetivo = (videoKbps + audioRes.kbps) > totalKbps + 24;
      var bytesEstimados = minimoExcedeObjetivo
        ? Math.round(((videoKbps + audioRes.kbps) * 1000 / 8) * duracionValida / MARGEN_OBJETIVO)
        : Math.round(bytesObjetivo);

      var sugerencia = calcularSugerenciaObjetivo(videoKbps, totalKbps, dims);

      return {
        modo: "objetivo",
        dims: dims,
        bitrateOrigKbps: bitrateOrigKbps,
        videoKbps: videoKbps,
        audioKbps: audioRes.kbps,
        audioAjustadoAuto: audioRes.ajustado,
        bytesEstimados: bytesEstimados,
        objetivoSuperaOriginal: bytesObjetivo >= estado.tamanoOriginal && estado.tamanoOriginal > 0,
        minimoExcedeObjetivo: minimoExcedeObjetivo,
        sugerencia: sugerencia
      };
    }

    // Modo Calidad (CRF) o fallback sin duración nativa
    var areaOrig = Math.max(1, (estado.anchoOriginal || 1280) * (estado.altoOriginal || 720));
    var areaOut = Math.max(1, (dims.ancho || 1280) * (dims.alto || 720));
    var factorArea = Math.pow(areaOut / areaOrig, 0.72);
    var factorFps = estado.fpsMax > 0 ? Math.min(1, estado.fpsMax / 30) : 1;
    var factorCrf = Math.pow(2, (25 - estado.crf) / 6.2);
    var factorPreset = estado.presetX264 === "ultrafast" ? 1.18 : (estado.presetX264 === "fast" ? 0.90 : 1.0);

    var baseVideoOrig = Math.max(180, bitrateOrigKbps - 128);
    var videoKbpsEst = Math.round(baseVideoOrig * factorCrf * factorArea * factorFps * factorPreset);
    if (bitrateOrigKbps > 0) {
      videoKbpsEst = Math.max(
        Math.round(bitrateOrigKbps * 0.06),
        Math.min(Math.round(bitrateOrigKbps * 1.15), videoKbpsEst)
      );
    }
    videoKbpsEst = Math.max(BITRATE_VIDEO_MIN_KBPS, videoKbpsEst);

    var bytesEstCrf = duracionValida > 0
      ? Math.round(((videoKbpsEst + estado.audioKbps) * 1000 / 8) * duracionValida)
      : Math.round(estado.tamanoOriginal * Math.min(1, factorCrf * factorArea * 0.75));

    return {
      modo: "crf",
      dims: dims,
      bitrateOrigKbps: bitrateOrigKbps,
      videoKbps: videoKbpsEst,
      audioKbps: estado.audioKbps,
      audioAjustadoAuto: false,
      bytesEstimados: Math.max(1024, bytesEstCrf),
      objetivoSuperaOriginal: false,
      minimoExcedeObjetivo: false,
      sugerencia: null
    };
  }

  /* ---------- Sincronización de interfaz ---------- */
  function actualizarTextosFormatoYModo() {
    var infoFmt = INFO_FORMATOS[estado.formato] || INFO_FORMATOS.mp4;
    var infoPreset = INFO_PRESETS[estado.presetX264] || INFO_PRESETS.veryfast;
    var pistaPreset = $("pista-preset");
    var txtBtn = $("txt-btn-comprimir");

    if (pistaPreset) {
      pistaPreset.textContent = infoPreset.pista;
    }
    if (txtBtn) {
      txtBtn.textContent = "Comprimir a " + infoFmt.etiqueta;
    }

    // Resaltar chip activo en atajos MB
    var btnsMb = document.querySelectorAll("#atajos-mb [data-mb]");
    for (var i = 0; i < btnsMb.length; i++) {
      var valMb = Number(btnsMb[i].getAttribute("data-mb"));
      btnsMb[i].classList.toggle("activo-chip", Math.abs(valMb - estado.objetivoMB) < 0.01);
    }

    // Resaltar chip activo en atajos CRF
    var btnsCrf = document.querySelectorAll("#atajos-crf [data-crf]");
    for (var j = 0; j < btnsCrf.length; j++) {
      var valCrf = Number(btnsCrf[j].getAttribute("data-crf"));
      btnsCrf[j].classList.toggle("activo-chip", valCrf === estado.crf);
    }
  }

  function actualizarEstimacionUI() {
    actualizarTextosFormatoYModo();
    if (!estado.archivo) return;

    var plan = calcularPlanCompresion();
    estado.sugerenciaActual = plan.sugerencia;

    var elTipoEst = $("etiqueta-tipo-estimacion");
    var elPesoOrig = $("est-peso-original");
    var elPesoSal = $("est-peso-salida");
    var elAhorro = $("est-ahorro-texto");
    var elRes = $("est-resolucion");
    var elFps = $("est-fps-texto");
    var elTasa = $("est-tasa");
    var elAudio = $("est-audio-texto");
    var pistaMb = $("pista-objetivo-mb");

    if (elPesoOrig) elPesoOrig.textContent = formatearTamano(estado.tamanoOriginal);

    if (plan.modo === "objetivo") {
      if (elTipoEst) elTipoEst.textContent = "Límite objetivo";
      if (elPesoSal) {
        elPesoSal.textContent = plan.minimoExcedeObjetivo
          ? ("~" + formatearTamano(plan.bytesEstimados))
          : ("≤ " + estado.objetivoMB + " MB");
      }
      if (pistaMb) {
        if (plan.objetivoSuperaOriginal) {
          pistaMb.textContent =
            "Aviso: el tamaño objetivo (" + estado.objetivoMB + " MB) es igual o mayor que el vídeo original (" +
            formatearTamano(estado.tamanoOriginal) + "). Reduce el objetivo para comprimirlo.";
          pistaMb.classList.remove("oculto");
        } else if (plan.minimoExcedeObjetivo) {
          pistaMb.textContent =
            "Este vídeo es muy largo para " + estado.objetivoMB + " MB: incluso al bitrate mínimo (" +
            BITRATE_VIDEO_MIN_KBPS + " kbps) pesará alrededor de " +
            formatearTamano(plan.bytesEstimados) + ".";
          pistaMb.classList.remove("oculto");
        } else {
          pistaMb.textContent = "";
          pistaMb.classList.add("oculto");
        }
      }
    } else {
      if (elTipoEst) elTipoEst.textContent = "Estimación orientativa";
      if (elPesoSal) elPesoSal.textContent = "~" + formatearTamano(plan.bytesEstimados);
    }

    if (elAhorro) {
      if (estado.tamanoOriginal > 0) {
        var ahorroPct = Math.round((1 - plan.bytesEstimados / estado.tamanoOriginal) * 100);
        if (ahorroPct > 0) {
          elAhorro.textContent = "Ahorro est.: -" + ahorroPct + "%";
        } else {
          elAhorro.textContent = "Sin reducción estimada";
        }
      } else {
        elAhorro.textContent = "Ahorro est.: —";
      }
    }

    if (elRes) {
      if (plan.dims.ancho && plan.dims.alto) {
        elRes.textContent = plan.dims.ancho + " × " + plan.dims.alto;
      } else {
        elRes.textContent = estado.resolucionMax > 0 ? ("Máx. " + estado.resolucionMax + "p") : "Original";
      }
    }

    if (elFps) {
      var textoEscalado = plan.dims.escalado ? ("Reducida (" + plan.dims.limiteAplicado + "p)") : "Tamaño original";
      var textoFps = estado.fpsMax > 0 ? (estado.fpsMax + " fps") : "FPS orig.";
      elFps.textContent = textoEscalado + " · " + textoFps;
    }

    if (elTasa) {
      elTasa.textContent = plan.modo === "objetivo"
        ? formatearBitrate(plan.videoKbps)
        : ("CRF " + estado.crf);
    }

    if (elAudio) {
      if (plan.audioKbps <= 0) {
        elAudio.textContent = plan.audioAjustadoAuto ? "Sin audio (auto)" : "Sin audio";
      } else {
        elAudio.textContent = "Audio: " + plan.audioKbps + " kbps" + (plan.audioAjustadoAuto ? " (auto)" : "");
      }
    }

    // Mostrar u ocultar aviso de sugerencia inteligente
    var cajaSug = $("aviso-sugerencia");
    var txtSug = $("texto-sugerencia");
    if (cajaSug && txtSug) {
      if (plan.sugerencia) {
        var partes = [];
        if (plan.sugerencia.resolucionMax > 0) partes.push(plan.sugerencia.resolucionMax + "p");
        if (plan.sugerencia.fpsMax > 0) partes.push(plan.sugerencia.fpsMax + " fps");
        if (plan.sugerencia.audioKbps !== estado.audioKbps) {
          partes.push(plan.sugerencia.audioKbps > 0 ? ("audio " + plan.sugerencia.audioKbps + " kbps") : "sin audio");
        }
        txtSug.textContent =
          "Para caber en " + estado.objetivoMB + " MB (" + formatearBitrate(plan.videoKbps) +
          ") con buena nitidez, conviene bajar a " + partes.join(", ") + ".";
        cajaSug.classList.remove("oculto");
      } else {
        cajaSug.classList.add("oculto");
      }
    }
  }

  function cambiarModo(nuevoModo) {
    if (nuevoModo === "objetivo" && estado.archivo && estado.duracion <= 0) {
      mostrarAvisoInfo(
        "No se pudo detectar la duración nativa de este vídeo en el navegador; usa el modo Calidad (CRF) para comprimirlo."
      );
      nuevoModo = "crf";
    }
    estado.modo = nuevoModo === "crf" ? "crf" : "objetivo";

    var segs = document.querySelectorAll("#selector-modo .btn-segmento");
    for (var i = 0; i < segs.length; i++) {
      var activo = segs[i].getAttribute("data-modo") === estado.modo;
      segs[i].classList.toggle("activo", activo);
      segs[i].setAttribute("aria-checked", activo ? "true" : "false");
    }

    $("bloque-modo-objetivo").classList.toggle("oculto", estado.modo !== "objetivo");
    $("bloque-modo-crf").classList.toggle("oculto", estado.modo !== "crf");

    actualizarEstimacionUI();
  }

  /* ---------- Gestión de archivo cargado y resultado ---------- */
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
      videoVisor.classList.remove("oculto");
    }
    var sinPrev = $("visor-sin-preview");
    if (sinPrev) sinPrev.classList.add("oculto");

    if (estado.urlVideo) {
      URL.revokeObjectURL(estado.urlVideo);
      estado.urlVideo = null;
    }

    estado.archivo = null;
    estado.tamanoOriginal = 0;
    estado.anchoOriginal = 0;
    estado.altoOriginal = 0;
    estado.duracion = 0;
    estado.sinPreviewNativo = false;
    estado.sugerenciaActual = null;

    $("panel-editor").classList.add("oculto");
    $("panel-carga").classList.remove("oculto");
  }

  function elegirObjetivoInicial(tamanoBytes) {
    var mbOrig = tamanoBytes / (1024 * 1024);
    if (mbOrig > 10.5) return 10;
    if (mbOrig > 1) {
      return Math.max(OBJETIVO_MIN_MB, Math.round((mbOrig * 0.5) * 2) / 2);
    }
    return Math.max(OBJETIVO_MIN_MB, Math.round((mbOrig * 0.5) * 10) / 10);
  }

  function mostrarEditorConMetadatos(archivo) {
    var elNombre = $("nombre-archivo");
    if (elNombre) {
      elNombre.textContent = archivo.name;
      elNombre.title = archivo.name;
    }

    var chipDims = $("chip-original-dims");
    if (chipDims) {
      chipDims.textContent = (estado.anchoOriginal && estado.altoOriginal)
        ? (estado.anchoOriginal + " × " + estado.altoOriginal)
        : "Sin vista previa";
    }

    var chipDur = $("chip-duracion");
    if (chipDur) {
      chipDur.textContent = estado.duracion > 0 ? formatearDuracion(estado.duracion) : "Duración desc.";
    }

    var chipBitrate = $("chip-bitrate-orig");
    if (chipBitrate) {
      if (estado.duracion > 0) {
        var kbps = Math.round((estado.tamanoOriginal * 8) / estado.duracion / 1000);
        chipBitrate.textContent = formatearBitrate(kbps);
        chipBitrate.classList.remove("oculto");
      } else {
        chipBitrate.classList.add("oculto");
      }
    }

    var objetivoInicial = elegirObjetivoInicial(archivo.size);
    estado.objetivoMB = objetivoInicial;
    var inputMb = $("input-objetivo-mb");
    if (inputMb) inputMb.value = String(objetivoInicial);

    $("panel-carga").classList.add("oculto");
    $("panel-editor").classList.remove("oculto");

    if (estado.sinPreviewNativo && estado.duracion <= 0) {
      cambiarModo("crf");
    } else {
      actualizarEstimacionUI();
    }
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
        "La compresión local con FFmpeg puede tardar varios minutos."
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
    estado.nombreBase = extraerNombreBase(archivo.name);
    estado.tamanoOriginal = archivo.size;
    estado.anchoOriginal = 0;
    estado.altoOriginal = 0;
    estado.duracion = 0;
    estado.sinPreviewNativo = false;
    estado.urlVideo = URL.createObjectURL(archivo);

    var videoVisor = $("video-visor");
    var sinPrev = $("visor-sin-preview");
    videoVisor.pause();
    videoVisor.classList.remove("oculto");
    if (sinPrev) sinPrev.classList.add("oculto");

    var manejado = false;

    videoVisor.onloadedmetadata = function () {
      if (manejado) return;
      manejado = true;
      estado.anchoOriginal = videoVisor.videoWidth || 0;
      estado.altoOriginal = videoVisor.videoHeight || 0;
      estado.duracion = isFinite(videoVisor.duration) && videoVisor.duration > 0 ? videoVisor.duration : 0;
      mostrarEditorConMetadatos(archivo);
    };

    videoVisor.onerror = function () {
      if (manejado) return;
      manejado = true;
      estado.sinPreviewNativo = true;
      videoVisor.classList.add("oculto");
      if (sinPrev) sinPrev.classList.remove("oculto");
      mostrarAvisoInfo(
        "El navegador no puede previsualizar este formato directamente, pero puedes comprimirlo en modo Calidad (CRF) con FFmpeg."
      );
      mostrarEditorConMetadatos(archivo);
    };

    videoVisor.src = estado.urlVideo;
    videoVisor.load();
  }

  /* ---------- Construcción de argumentos FFmpeg y ejecución ---------- */
  function construirArgumentosCompresion(rutaEntrada, archivoSalida, plan) {
    var filtros = [];
    if (plan.dims.escalado && plan.dims.ancho && plan.dims.alto) {
      filtros.push("scale=" + plan.dims.ancho + ":" + plan.dims.alto + ":flags=lanczos,setsar=1");
    } else if (estado.resolucionMax > 0 && !plan.dims.ancho) {
      // Respaldo cuando no hay vista previa nativa: reducir lado corto manteniendo aspecto y pares
      var lim = estado.resolucionMax;
      filtros.push(
        "scale='if(gt(min(iw,ih)," + lim + "),if(lt(iw,ih)," + lim + ",trunc(iw*" + lim + "/ih/2)*2),trunc(iw/2)*2)':" +
        "'if(gt(min(iw,ih)," + lim + "),if(lt(iw,ih),trunc(ih*" + lim + "/iw/2)*2," + lim + "),trunc(ih/2)*2)':flags=lanczos,setsar=1"
      );
    } else {
      filtros.push("scale=trunc(iw/2)*2:trunc(ih/2)*2");
    }

    if (estado.fpsMax > 0) {
      filtros.push("fps=" + estado.fpsMax);
    }

    var args = [
      "-i", rutaEntrada,
      "-map", "0:v:0",
      "-vf", filtros.join(","),
      "-c:v", "libx264",
      "-preset", estado.presetX264,
      "-pix_fmt", "yuv420p"
    ];

    if (plan.modo === "objetivo") {
      var maxrate = Math.round(plan.videoKbps * 1.25);
      var bufsize = Math.round(plan.videoKbps * 2);
      args.push(
        "-b:v", plan.videoKbps + "k",
        "-maxrate", maxrate + "k",
        "-bufsize", bufsize + "k"
      );
    } else {
      args.push("-crf", String(estado.crf));
    }

    if (plan.audioKbps > 0) {
      args.push("-map", "0:a?", "-c:a", "aac", "-b:a", plan.audioKbps + "k");
    } else {
      args.push("-an");
    }

    args.push("-avoid_negative_ts", "make_zero");

    if (estado.formato === "mp4" || estado.formato === "mov") {
      args.push("-movflags", "+faststart");
    }

    args.push(archivoSalida);
    return args;
  }

  function detenerTimerExport() {
    if (estado.timerExportId !== null) {
      clearInterval(estado.timerExportId);
      estado.timerExportId = null;
    }
  }

  function alternarControlesBloqueados(bloqueado) {
    var ids = [
      "btn-cambiar-video", "input-objetivo-mb", "rango-crf", "input-crf",
      "select-resolucion", "select-fps", "select-audio",
      "btn-aplicar-sugerencia", "btn-comprimir"
    ];
    for (var i = 0; i < ids.length; i++) {
      var el = $(ids[i]);
      if (el) el.disabled = !!bloqueado;
    }

    var botonesGrupo = document.querySelectorAll(
      "#selector-modo .btn-segmento, #selector-preset .btn-segmento, #selector-formato .btn-segmento, #atajos-mb button, #atajos-crf button"
    );
    for (var j = 0; j < botonesGrupo.length; j++) {
      botonesGrupo[j].disabled = !!bloqueado;
    }
  }

  function mostrarResultadoCompresion(res, plan, duracionProcesoSeg) {
    liberarUrlResultado();

    var infoFmt = INFO_FORMATOS[estado.formato] || INFO_FORMATOS.mp4;
    var nombreSalida = estado.nombreBase + "_comprimido." + res.ext;
    estado.urlResultado = URL.createObjectURL(res.blob);

    var pesoOrig = estado.tamanoOriginal;
    var pesoFinal = res.blob.size;
    var diffBytes = pesoOrig - pesoFinal;
    var pctAhorro = pesoOrig > 0 ? Math.round((diffBytes / pesoOrig) * 100) : 0;

    $("res-formato").textContent = infoFmt.etiqueta;
    $("res-dims").textContent = (plan.dims.ancho && plan.dims.alto)
      ? (plan.dims.ancho + " × " + plan.dims.alto + " px")
      : (estado.resolucionMax > 0 ? ("Máx. " + estado.resolucionMax + "p") : "Original");

    var badgeAhorro = $("res-badge-ahorro");
    var elAhorroVal = $("res-ahorro-valor");
    var elAhorroBytes = $("res-ahorro-bytes");
    var avisoSinAhorro = $("aviso-sin-ahorro");
    var textoSinAhorro = $("texto-sin-ahorro");

    if (diffBytes > 0) {
      badgeAhorro.textContent = "-" + pctAhorro + "%";
      badgeAhorro.className = "hud-badge hud-badge-ok";
      elAhorroVal.textContent = "-" + pctAhorro + "%";
      elAhorroVal.className = "metrica-valor cv-tile-valor cv-valor-ok";
      elAhorroBytes.textContent = formatearTamano(diffBytes) + " ahorrados";
      avisoSinAhorro.classList.add("oculto");
    } else {
      var subidaPct = Math.abs(pctAhorro);
      badgeAhorro.textContent = "+" + subidaPct + "%";
      badgeAhorro.className = "hud-badge hud-badge-warn";
      elAhorroVal.textContent = "+" + subidaPct + "%";
      elAhorroVal.className = "metrica-valor cv-tile-valor cv-valor-warn";
      elAhorroBytes.textContent = formatearTamano(Math.abs(diffBytes)) + " más";
      textoSinAhorro.textContent =
        "El vídeo resultante no pesó menos que el original (es habitual si ya venía muy comprimido). " +
        "Puedes subir el CRF, bajar el tamaño objetivo o reducir la resolución arriba y volver a comprimir.";
      avisoSinAhorro.classList.remove("oculto");
    }

    $("res-peso-original").textContent = formatearTamano(pesoOrig);
    $("res-peso-final").textContent = formatearTamano(pesoFinal);
    $("res-tiempo").textContent = duracionProcesoSeg.toFixed(1) + " s";
    $("res-perfil").textContent =
      (plan.modo === "objetivo" ? (formatearBitrate(plan.videoKbps)) : ("CRF " + estado.crf)) +
      " · " + estado.presetX264;

    var videoRes = $("video-resultado");
    var notaCompat = $("res-nota-compat");
    videoRes.src = estado.urlResultado;

    if (estado.formato === "mkv") {
      notaCompat.textContent =
        "Nota: algunos navegadores no reproducen archivos MKV directamente, pero el archivo descargado funcionará en VLC u otros reproductores.";
      notaCompat.classList.remove("oculto");
    } else {
      notaCompat.classList.add("oculto");
    }

    var btnDescarga = $("btn-descargar-resultado");
    btnDescarga.href = estado.urlResultado;
    btnDescarga.download = nombreSalida;
    $("txt-descargar-resultado").textContent = "Descargar " + infoFmt.etiqueta;

    var panelRes = $("panel-resultado");
    panelRes.classList.remove("oculto");
    panelRes.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  async function iniciarCompresion() {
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

    var videoVisor = $("video-visor");
    if (videoVisor && !videoVisor.paused) {
      videoVisor.pause();
    }

    var plan = calcularPlanCompresion();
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
    if (elTexto) elTexto.textContent = "Preparando compresión...";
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

    var etiquetaProceso = plan.modo === "objetivo"
      ? ("Comprimiendo a ≤ " + estado.objetivoMB + " MB (" + infoFmt.etiqueta + ")...")
      : ("Comprimiendo con CRF " + estado.crf + " (" + infoFmt.etiqueta + ")...");

    try {
      var res = await window.DUtilsFfmpeg.ejecutar(estado.archivo, {
        formato: estado.formato,
        duracionObjetivo: estado.duracion > 0 ? estado.duracion : 1,
        textoInicio: "Iniciando compresión de vídeo (" + infoFmt.etiqueta + ")...",
        textoProceso: etiquetaProceso,
        construirArgs: function (rutaEntrada, archivoSalida) {
          return construirArgumentosCompresion(rutaEntrada, archivoSalida, plan);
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

      var duracionProcesoSeg = (performance.now() - estado.inicioExportMs) / 1000;
      mostrarResultadoCompresion(res, plan, duracionProcesoSeg);
      reproducirSonido("accion");
      notificarToast("Vídeo comprimido: " + formatearTamano(res.blob.size), "ok");
    } catch (err) {
      if (err && err.esCancelacion) {
        mostrarAvisoInfo("Compresión cancelada.");
      } else {
        mostrarError((err && err.message) ? err.message : "Error inesperado durante la compresión.");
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
  function vincularDragEnVisor() {
    var marco = $("marco-visor");
    if (!marco) return;

    marco.addEventListener("dragover", function (ev) {
      if (estado.procesando) return;
      ev.preventDefault();
      marco.classList.add("drag-sobre");
    });

    marco.addEventListener("dragleave", function () {
      marco.classList.remove("drag-sobre");
    });

    marco.addEventListener("drop", function (ev) {
      ev.preventDefault();
      marco.classList.remove("drag-sobre");
      if (estado.procesando) return;
      var archivos = ev.dataTransfer && ev.dataTransfer.files;
      if (archivos && archivos[0]) {
        cargarArchivoVideo(archivos[0]);
      }
    });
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
          { tecla: "Espacio", descripcion: "Reproducir / pausar", titulo: "Reproducir o pausar el vídeo original" }
        ])
      });
    }

    inyectarIconosEstaticos();

    if (window.DUtilsDropzone && typeof window.DUtilsDropzone.crear === "function") {
      window.DUtilsDropzone.crear({
        contenedor: "#drop-video",
        id: "drop-comprimir-video",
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

    // Combo slider + input numérico para CRF
    if (window.DUtilsRango && typeof window.DUtilsRango.vincularCombo === "function") {
      comboCrf = window.DUtilsRango.vincularCombo({
        range: $("rango-crf"),
        numero: $("input-crf"),
        onInput: function (val) {
          estado.crf = Math.round(val);
          actualizarEstimacionUI();
        }
      });
    }

    // Selector de modo (Objetivo MB / Calidad CRF)
    var segsModo = document.querySelectorAll("#selector-modo .btn-segmento");
    for (var i = 0; i < segsModo.length; i++) {
      segsModo[i].addEventListener("click", function () {
        cambiarModo(this.getAttribute("data-modo"));
        reproducirSonido("click");
      });
    }

    // Input tamaño objetivo MB
    var inputMb = $("input-objetivo-mb");
    if (inputMb) {
      inputMb.addEventListener("input", function () {
        var val = parseFloat(String(this.value || "").replace(",", "."));
        if (!isFinite(val) || val <= 0) return;
        estado.objetivoMB = Math.max(OBJETIVO_MIN_MB, Math.min(250, Math.round(val * 100) / 100));
        actualizarEstimacionUI();
      });
      inputMb.addEventListener("change", function () {
        var val = parseFloat(String(this.value || "").replace(",", "."));
        estado.objetivoMB = isFinite(val) ? Math.max(OBJETIVO_MIN_MB, Math.min(250, Math.round(val * 100) / 100)) : 10;
        this.value = String(estado.objetivoMB);
        actualizarEstimacionUI();
      });
    }

    // Atajos de tamaño MB
    var btnsMb = document.querySelectorAll("#atajos-mb [data-mb]");
    for (var m = 0; m < btnsMb.length; m++) {
      btnsMb[m].addEventListener("click", function () {
        var val = Number(this.getAttribute("data-mb"));
        if (!isFinite(val) || val <= 0) return;
        estado.objetivoMB = val;
        if (inputMb) inputMb.value = String(val);
        actualizarEstimacionUI();
        reproducirSonido("click");
      });
    }

    // Atajos de CRF
    var btnsCrf = document.querySelectorAll("#atajos-crf [data-crf]");
    for (var c = 0; c < btnsCrf.length; c++) {
      btnsCrf[c].addEventListener("click", function () {
        var val = Number(this.getAttribute("data-crf"));
        if (!isFinite(val)) return;
        estado.crf = Math.round(val);
        if (comboCrf) {
          comboCrf.sincronizar(estado.crf);
        } else {
          $("rango-crf").value = String(estado.crf);
          $("input-crf").value = String(estado.crf);
        }
        actualizarEstimacionUI();
        reproducirSonido("click");
      });
    }

    // Selects de resolución, FPS y audio
    $("select-resolucion").addEventListener("change", function () {
      estado.resolucionMax = parseInt(this.value, 10) || 0;
      actualizarEstimacionUI();
    });

    $("select-fps").addEventListener("change", function () {
      estado.fpsMax = parseInt(this.value, 10) || 0;
      actualizarEstimacionUI();
    });

    $("select-audio").addEventListener("change", function () {
      estado.audioKbps = parseInt(this.value, 10) || 0;
      actualizarEstimacionUI();
    });

    // Selector de preset x264 (velocidad vs eficiencia)
    var segsPreset = document.querySelectorAll("#selector-preset .btn-segmento");
    for (var p = 0; p < segsPreset.length; p++) {
      segsPreset[p].addEventListener("click", function () {
        var preset = this.getAttribute("data-preset");
        if (!INFO_PRESETS[preset]) return;
        estado.presetX264 = preset;
        for (var k = 0; k < segsPreset.length; k++) {
          var act = segsPreset[k] === this;
          segsPreset[k].classList.toggle("activo", act);
          segsPreset[k].setAttribute("aria-checked", act ? "true" : "false");
        }
        actualizarEstimacionUI();
        reproducirSonido("click");
      });
    }

    // Selector de formato de salida (MP4 / MOV / MKV)
    var segsFmt = document.querySelectorAll("#selector-formato .btn-segmento");
    for (var f = 0; f < segsFmt.length; f++) {
      segsFmt[f].addEventListener("click", function () {
        var fmt = this.getAttribute("data-formato");
        if (!INFO_FORMATOS[fmt]) return;
        estado.formato = fmt;
        for (var k = 0; k < segsFmt.length; k++) {
          var act = segsFmt[k] === this;
          segsFmt[k].classList.toggle("activo", act);
          segsFmt[k].setAttribute("aria-checked", act ? "true" : "false");
        }
        actualizarEstimacionUI();
        reproducirSonido("click");
      });
    }

    // Botón aplicar sugerencia inteligente
    $("btn-aplicar-sugerencia").addEventListener("click", function () {
      var sug = estado.sugerenciaActual;
      if (!sug) return;
      estado.resolucionMax = sug.resolucionMax;
      estado.fpsMax = sug.fpsMax;
      estado.audioKbps = sug.audioKbps;

      $("select-resolucion").value = String(estado.resolucionMax);
      $("select-fps").value = String(estado.fpsMax);
      $("select-audio").value = String(estado.audioKbps);

      actualizarEstimacionUI();
      reproducirSonido("accion");
      notificarToast("Ajuste recomendado aplicado", "ok");
    });

    // Acciones principales
    $("btn-cambiar-video").addEventListener("click", volverASeleccionarVideo);
    $("btn-nuevo-video").addEventListener("click", volverASeleccionarVideo);
    $("btn-comprimir").addEventListener("click", iniciarCompresion);
    $("btn-cancelar").addEventListener("click", function () {
      if (window.DUtilsFfmpeg) {
        window.DUtilsFfmpeg.cancelar();
      }
    });

    // Atajo de teclado Espacio para reproducir/pausar el visor principal
    document.addEventListener("keydown", function (ev) {
      if (ev.code !== "Space" || !estado.archivo || estado.sinPreviewNativo) return;
      var tag = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : "";
      if (tag === "input" || tag === "textarea" || tag === "select" || tag === "button" || tag === "a") {
        return;
      }
      var videoVisor = $("video-visor");
      if (!videoVisor) return;
      ev.preventDefault();
      if (videoVisor.paused) {
        videoVisor.play();
      } else {
        videoVisor.pause();
      }
    });

    vincularDragEnVisor();
    actualizarTextosFormatoYModo();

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
