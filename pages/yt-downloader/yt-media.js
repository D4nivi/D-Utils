/* =========================================================
   D-Utils · YouTube Downloader · Motor multimedia (yt-media.js)
   Selección de streams, recodificación local a MP3 (lame.min.js),
   descarga con progreso, saneamiento de nombres y ZIP nativo.
   ========================================================= */
(function (global) {
  "use strict";

  var FRECUENCIAS_MP3 = [8000, 11025, 12000, 16000, 22050, 24000, 32000, 44100, 48000];
  var BLOQUE_LAME = 1152;
  var MUESTRAS_POR_LOTE = BLOQUE_LAME * 40;

  var OPCIONES_MP3 = [
    { valor: "original", etiqueta: "Original (audio nativo sin recodificar)" },
    { valor: "320", etiqueta: "MP3 · 320 kbps (Máxima)" },
    { valor: "256", etiqueta: "MP3 · 256 kbps (Muy alta)" },
    { valor: "192", etiqueta: "MP3 · 192 kbps (Alta)" },
    { valor: "128", etiqueta: "MP3 · 128 kbps (Estándar)" },
    { valor: "64", etiqueta: "MP3 · 64 kbps (Ligero)" }
  ];

  var OPCIONES_MP4_GLOBALES = [
    { valor: "original", etiqueta: "Original (máxima calidad con audio)" },
    { valor: "1080p", etiqueta: "Hasta 1080p (Full HD)" },
    { valor: "720p", etiqueta: "Hasta 720p (HD)" },
    { valor: "480p", etiqueta: "Hasta 480p (SD)" },
    { valor: "360p", etiqueta: "Hasta 360p (Ligero)" },
    { valor: "240p", etiqueta: "Hasta 240p (Muy ligero)" }
  ];

  // Tabla CRC-32 precalculada para el empaquetador ZIP nativo
  var TABLA_CRC = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) {
        c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      }
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    var c = 0xffffffff;
    for (var i = 0; i < bytes.length; i++) {
      c = TABLA_CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  function formatearDuracion(segs) {
    var total = Math.floor(Number(segs) || 0);
    if (total <= 0) return "";
    var h = Math.floor(total / 3600);
    var m = Math.floor((total % 3600) / 60);
    var s = total % 60;
    if (h > 0) {
      return h + ":" + (m < 10 ? "0" + m : m) + ":" + (s < 10 ? "0" + s : s);
    }
    return m + ":" + (s < 10 ? "0" + s : s);
  }

  function formatearTamano(bytes) {
    var b = Number(bytes) || 0;
    if (!isFinite(b) || b <= 0) return "";
    if (b < 1024) return b + " B";
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + " KB";
    if (b < 1024 * 1024 * 1024) return (b / (1024 * 1024)).toFixed(1) + " MB";
    return (b / (1024 * 1024 * 1024)).toFixed(2) + " GB";
  }

  function sanearNombreArchivo(texto, fallback) {
    var limpio = String(texto || fallback || "youtube_media")
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/^\.+|\.+$/g, "");
    if (!limpio) limpio = fallback || "youtube_media";
    if (limpio.length > 95) limpio = limpio.slice(0, 95).trim();
    return limpio;
  }

  function crearNombreUnico(base, extension, usados) {
    var ext = extension.charAt(0) === "." ? extension : ("." + extension);
    var candidato = base + ext;
    var idx = 2;
    while (usados[candidato]) {
      candidato = base + " (" + idx + ")" + ext;
      idx++;
    }
    usados[candidato] = true;
    return candidato;
  }

  function comprobarCancelacion(senal) {
    if (senal && senal.cancelado) {
      var err = new Error("Operación cancelada por el usuario.");
      err.esCancelacion = true;
      throw err;
    }
  }

  /**
   * Construye las opciones de calidad MP4 disponibles para un vídeo concreto.
   */
  function obtenerOpcionesMp4Video(videoInfo) {
    var streams = (videoInfo && Array.isArray(videoInfo.streamsMp4)) ? videoInfo.streamsMp4 : [];
    if (!streams.length) return [];

    var opciones = [];
    for (var i = 0; i < streams.length; i++) {
      var s = streams[i];
      var partes = [s.calidad || (s.altura ? s.altura + "p" : "MP4")];
      if (s.fps && s.fps > 30) partes.push(s.fps + "fps");
      if (!s.tieneAudio) partes.push("solo vídeo");
      if (s.tamano > 0) partes.push(formatearTamano(s.tamano));
      opciones.push({
        valor: s.calidad || String(s.altura || i),
        etiqueta: partes.join(" · "),
        tieneAudio: !!s.tieneAudio,
        altura: s.altura || 0,
        stream: s
      });
    }
    return opciones;
  }

  /**
   * Construye las opciones de audio para un vídeo concreto.
   */
  function obtenerOpcionesMp3Video(videoInfo) {
    var mejorAudio = (videoInfo && Array.isArray(videoInfo.streamsAudio) && videoInfo.streamsAudio[0])
      ? videoInfo.streamsAudio[0]
      : null;
    var etiquetaOriginal = "Original (audio nativo sin recodificar)";
    if (mejorAudio) {
      var detalle = (mejorAudio.ext || "m4a").toUpperCase();
      if (mejorAudio.bitrate) detalle += " · " + mejorAudio.bitrate + " kbps";
      if (mejorAudio.tamano > 0) detalle += " · " + formatearTamano(mejorAudio.tamano);
      etiquetaOriginal = "Original (" + detalle + ")";
    }

    return OPCIONES_MP3.map(function (opt) {
      if (opt.valor === "original") {
        return { valor: "original", etiqueta: etiquetaOriginal };
      }
      return { valor: opt.valor, etiqueta: opt.etiqueta };
    });
  }

  /**
   * Selecciona el mejor stream MP4 disponible para la calidad deseada ("original" o "720p", etc.).
   */
  function seleccionarStreamMp4(videoInfo, calidadDeseada) {
    var streams = (videoInfo && Array.isArray(videoInfo.streamsMp4)) ? videoInfo.streamsMp4 : [];
    if (!streams.length) return null;

    var conAudio = streams.filter(function (s) { return s.tieneAudio; });
    var cal = String(calidadDeseada || "original").toLowerCase();

    if (cal === "original" || cal === "max") {
      // Priorizar la máxima resolución que incluya audio integrado
      return conAudio.length ? conAudio[0] : streams[0];
    }

    var alturaObjetivo = parseInt(cal.replace(/[^\d]/g, ""), 10) || 0;
    if (!alturaObjetivo) {
      return conAudio.length ? conAudio[0] : streams[0];
    }

    // 1. Coincidencia exacta (priorizando con audio)
    var exactoAudio = conAudio.find(function (s) { return s.altura === alturaObjetivo; });
    if (exactoAudio) return exactoAudio;

    var exactoCualquiera = streams.find(function (s) { return s.altura === alturaObjetivo; });
    if (exactoCualquiera) return exactoCualquiera;

    // 2. Resolución inmediata inferior con audio
    var inferiorAudio = conAudio.find(function (s) { return s.altura > 0 && s.altura <= alturaObjetivo; });
    if (inferiorAudio) return inferiorAudio;

    // 3. Cualquier stream con audio o el más cercano disponible
    if (conAudio.length) return conAudio[0];

    var inferior = streams.find(function (s) { return s.altura > 0 && s.altura <= alturaObjetivo; });
    return inferior || streams[streams.length - 1];
  }

  /**
   * Descarga una URL como Uint8Array/Blob con progreso real vía ReadableStream.
   */
  async function descargarConProgreso(url, onProgreso, senal) {
    comprobarCancelacion(senal);
    var controlador = typeof AbortController !== "undefined" ? new AbortController() : null;
    var intervaloCancel = null;
    if (controlador && senal) {
      intervaloCancel = setInterval(function () {
        if (senal.cancelado) controlador.abort();
      }, 150);
    }

    try {
      var opts = { mode: "cors" };
      if (controlador) opts.signal = controlador.signal;
      var resp = await fetch(url, opts);
      if (!resp.ok) {
        throw new Error("El servidor devolvió HTTP " + resp.status + " al descargar el archivo.");
      }

      var tipoMime = resp.headers.get("content-type") || "application/octet-stream";
      var total = parseInt(resp.headers.get("content-length") || "0", 10) || 0;

      if (!resp.body || typeof resp.body.getReader !== "function") {
        var bufDirecto = await resp.arrayBuffer();
        comprobarCancelacion(senal);
        if (onProgreso) onProgreso(1);
        return { buffer: bufDirecto, mime: tipoMime };
      }

      var lector = resp.body.getReader();
      var fragmentos = [];
      var recibidos = 0;

      while (true) {
        comprobarCancelacion(senal);
        var lectura = await lector.read();
        if (lectura.done) break;
        fragmentos.push(lectura.value);
        recibidos += lectura.value.byteLength;
        if (onProgreso && total > 0) {
          onProgreso(Math.min(0.99, recibidos / total));
        }
      }

      var combinado = new Uint8Array(recibidos);
      var pos = 0;
      for (var i = 0; i < fragmentos.length; i++) {
        combinado.set(fragmentos[i], pos);
        pos += fragmentos[i].byteLength;
      }
      if (onProgreso) onProgreso(1);
      return { buffer: combinado.buffer, mime: tipoMime };
    } catch (e) {
      if (senal && senal.cancelado) {
        var errC = new Error("Operación cancelada por el usuario.");
        errC.esCancelacion = true;
        throw errC;
      }
      throw e;
    } finally {
      if (intervaloCancel) clearInterval(intervaloCancel);
    }
  }

  // ---------- Codificación local a MP3 (reutilizando lame.min.js) ----------

  function elegirFrecuenciaMp3(rateOriginal) {
    var origen = Number(rateOriginal) || 44100;
    if (FRECUENCIAS_MP3.indexOf(origen) !== -1) return origen;
    var mejor = 44100;
    var menorDif = Infinity;
    for (var i = 0; i < FRECUENCIAS_MP3.length; i++) {
      var dif = Math.abs(FRECUENCIAS_MP3[i] - Math.min(48000, origen));
      if (dif < menorDif) {
        menorDif = dif;
        mejor = FRECUENCIAS_MP3[i];
      }
    }
    return mejor;
  }

  async function remuestrearAudioSiNecesario(audioBuffer, canalesSalida, rateSalida) {
    if (audioBuffer.numberOfChannels === canalesSalida && audioBuffer.sampleRate === rateSalida) {
      return audioBuffer;
    }
    var OfflineCtx = global.OfflineAudioContext || global.webkitOfflineAudioContext;
    if (!OfflineCtx) return audioBuffer;
    var dur = audioBuffer.duration || (audioBuffer.length / audioBuffer.sampleRate);
    var longitud = Math.max(1, Math.ceil(dur * rateSalida));
    var offline = new OfflineCtx(canalesSalida, longitud, rateSalida);
    var fuente = offline.createBufferSource();
    fuente.buffer = audioBuffer;
    fuente.connect(offline.destination);
    fuente.start(0);
    return await offline.startRendering();
  }

  function floatAInt16(canalFloat, inicio, longitud) {
    var salida = new Int16Array(longitud);
    for (var i = 0; i < longitud; i++) {
      var v = canalFloat[inicio + i];
      if (v > 1) v = 1;
      else if (v < -1) v = -1;
      salida[i] = v < 0 ? Math.round(v * 32768) : Math.round(v * 32767);
    }
    return salida;
  }

  async function codificarBufferAMp3(arrayBuffer, bitrateKbps, onProgreso, senal) {
    if (!global.lamejs || typeof global.lamejs.Mp3Encoder !== "function") {
      throw new Error("El codificador MP3 local (lame.min.js) no está cargado.");
    }
    var AudioCtx = global.AudioContext || global.webkitAudioContext;
    if (!AudioCtx) {
      throw new Error("Tu navegador no soporta Web Audio API para codificar a MP3.");
    }

    comprobarCancelacion(senal);
    var ctx = new AudioCtx();
    var audioBuffer;
    try {
      audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
    } catch (e) {
      throw new Error("El navegador no pudo decodificar la pista de audio para convertirla a MP3.");
    } finally {
      if (typeof ctx.close === "function") {
        try { await ctx.close(); } catch (errCerrar) {}
      }
    }

    comprobarCancelacion(senal);
    var canales = Math.min(2, Math.max(1, audioBuffer.numberOfChannels || 1));
    var sampleRate = elegirFrecuenciaMp3(audioBuffer.sampleRate);
    var procesado = await remuestrearAudioSiNecesario(audioBuffer, canales, sampleRate);

    var izq = procesado.getChannelData(0);
    var der = canales === 2 ? procesado.getChannelData(1) : null;
    var totalMuestras = izq.length;
    var kbps = Number(bitrateKbps) || 192;

    var encoder = new global.lamejs.Mp3Encoder(canales, sampleRate, kbps);
    var bloquesMp3 = [];
    var procesadas = 0;

    while (procesadas < totalMuestras) {
      comprobarCancelacion(senal);
      var finLote = Math.min(totalMuestras, procesadas + MUESTRAS_POR_LOTE);
      for (var pos = procesadas; pos < finLote; pos += BLOQUE_LAME) {
        var tam = Math.min(BLOQUE_LAME, finLote - pos);
        var bufL = floatAInt16(izq, pos, tam);
        var mp3Chunk = canales === 2
          ? encoder.encodeBuffer(bufL, floatAInt16(der, pos, tam))
          : encoder.encodeBuffer(bufL);
        if (mp3Chunk && mp3Chunk.length > 0) {
          bloquesMp3.push(new Uint8Array(mp3Chunk));
        }
      }
      procesadas = finLote;
      if (onProgreso) onProgreso(procesadas / totalMuestras);
      // Ceder el hilo principal para mantener la UI fluida
      await new Promise(function (resolve) { setTimeout(resolve, 0); });
    }

    var finalChunk = encoder.flush();
    if (finalChunk && finalChunk.length > 0) {
      bloquesMp3.push(new Uint8Array(finalChunk));
    }

    return new Blob(bloquesMp3, { type: "audio/mpeg" });
  }

  // ---------- Orquestación de descarga de un vídeo ----------

  /**
   * Obtiene el Blob listo para descargar o incluir en ZIP para un vídeo dado.
   * @param {Object} videoInfo - Objeto normalizado por yt-api.js
   * @param {"mp3"|"mp4"} formato
   * @param {string} calidad - "original", "320".."64" (MP3) o "original", "1080p", "720p"... (MP4)
   * @param {Object} [opciones] - { permitirFallbackDirecto, onProgreso, senal, prefijoIndice }
   */
  async function obtenerArchivoParaVideo(videoInfo, formato, calidad, opciones) {
    opciones = opciones || {};
    var onProgreso = opciones.onProgreso || function () {};
    var senal = opciones.senal || null;
    var baseNombre = sanearNombreArchivo(videoInfo.titulo, "youtube_" + videoInfo.id);
    if (opciones.prefijoIndice) {
      baseNombre = opciones.prefijoIndice + " - " + baseNombre;
    }

    comprobarCancelacion(senal);

    // --- CASO AUDIO (MP3 o Audio Original nativo) ---
    if (formato === "mp3") {
      var esOriginal = !calidad || calidad === "original";

      // Ruta 1: Servidor propio yt-dlp con conversión directa a MP3
      if (!esOriginal && videoInfo.soportaMp3Directo && videoInfo.plantillaMp3Url) {
        var urlMp3Directa = videoInfo.plantillaMp3Url.replace("{bitrate}", encodeURIComponent(calidad));
        onProgreso(0.05, "Descargando MP3 (" + calidad + " kbps)...");
        var resDir = await descargarConProgreso(urlMp3Directa, function (f) {
          onProgreso(0.05 + f * 0.95, "Descargando MP3 (" + calidad + " kbps)...");
        }, senal);
        return {
          blob: new Blob([resDir.buffer], { type: "audio/mpeg" }),
          nombre: baseNombre + ".mp3",
          ext: "mp3",
          urlDirecta: urlMp3Directa
        };
      }

      // Ruta 2: Cobalt (propio o público)
      if (videoInfo.soportaCobaltDirecto && global.DUtilsYtApi) {
        onProgreso(0.05, "Solicitando pista de audio a Cobalt...");
        var resCob = await global.DUtilsYtApi.solicitarDescargaCobalt(videoInfo.instancia, videoInfo.id, {
          formato: "mp3",
          calidad: calidad
        });
        var extCob = esOriginal ? "m4a" : "mp3";
        try {
          var binCob = await descargarConProgreso(resCob.url, function (f) {
            onProgreso(0.1 + f * 0.9, esOriginal ? "Descargando audio original..." : "Descargando MP3...");
          }, senal);
          var mimeCob = binCob.mime || (esOriginal ? "audio/mp4" : "audio/mpeg");
          if (esOriginal && mimeCob.indexOf("webm") !== -1) extCob = "webm";
          else if (esOriginal && mimeCob.indexOf("ogg") !== -1) extCob = "ogg";
          return {
            blob: new Blob([binCob.buffer], { type: mimeCob }),
            nombre: baseNombre + "." + extCob,
            ext: extCob,
            urlDirecta: resCob.url
          };
        } catch (errCob) {
          if (opciones.permitirFallbackDirecto && resCob.url) {
            return {
              fallbackDirecto: true,
              urlDirecta: resCob.url,
              nombre: resCob.nombreSugerido || (baseNombre + "." + extCob),
              ext: extCob
            };
          }
          throw errCob;
        }
      }

      // Ruta 3: Stream de audio desde Piped / Invidious / yt-dlp
      var audioStream = (videoInfo.streamsAudio && videoInfo.streamsAudio[0]) || null;
      if (!audioStream || !audioStream.url) {
        throw new Error("No hay pista de audio disponible para este vídeo.");
      }

      var extOrig = audioStream.ext || "m4a";
      onProgreso(0.05, esOriginal ? "Descargando audio original..." : "Descargando audio base...");

      var descargado;
      try {
        descargado = await descargarConProgreso(audioStream.url, function (f) {
          var pesoFase = esOriginal ? 0.95 : 0.45;
          onProgreso(0.05 + f * pesoFase, esOriginal ? "Descargando audio original..." : "Descargando audio base...");
        }, senal);
      } catch (errAudio) {
        if (esOriginal && opciones.permitirFallbackDirecto) {
          return {
            fallbackDirecto: true,
            urlDirecta: audioStream.url,
            nombre: baseNombre + "." + extOrig,
            ext: extOrig
          };
        }
        throw new Error(
          "No se pudo descargar el audio por restricción CORS del servidor de vídeo. " +
          "Prueba con otro vídeo o usa un servidor propio en los ajustes."
        );
      }

      if (esOriginal) {
        return {
          blob: new Blob([descargado.buffer], { type: audioStream.mime || descargado.mime }),
          nombre: baseNombre + "." + extOrig,
          ext: extOrig,
          urlDirecta: audioStream.url
        };
      }

      // Codificación local en navegador a MP3 (64–320 kbps)
      onProgreso(0.52, "Codificando MP3 (" + calidad + " kbps)...");
      var blobMp3 = await codificarBufferAMp3(descargado.buffer, Number(calidad) || 192, function (f) {
        onProgreso(0.52 + f * 0.48, "Codificando MP3 (" + calidad + " kbps)...");
      }, senal);

      return {
        blob: blobMp3,
        nombre: baseNombre + ".mp3",
        ext: "mp3",
        urlDirecta: ""
      };
    }

    // --- CASO VÍDEO (MP4) ---
    if (videoInfo.soportaCobaltDirecto && global.DUtilsYtApi) {
      onProgreso(0.05, "Solicitando vídeo MP4 a Cobalt...");
      var resCobMp4 = await global.DUtilsYtApi.solicitarDescargaCobalt(videoInfo.instancia, videoInfo.id, {
        formato: "mp4",
        calidad: calidad
      });
      try {
        var binMp4 = await descargarConProgreso(resCobMp4.url, function (f) {
          onProgreso(0.1 + f * 0.9, "Descargando vídeo MP4...");
        }, senal);
        return {
          blob: new Blob([binMp4.buffer], { type: "video/mp4" }),
          nombre: baseNombre + ".mp4",
          ext: "mp4",
          urlDirecta: resCobMp4.url
        };
      } catch (errCobMp4) {
        if (opciones.permitirFallbackDirecto && resCobMp4.url) {
          return {
            fallbackDirecto: true,
            urlDirecta: resCobMp4.url,
            nombre: resCobMp4.nombreSugerido || (baseNombre + ".mp4"),
            ext: "mp4"
          };
        }
        throw errCobMp4;
      }
    }

    var streamElegido = seleccionarStreamMp4(videoInfo, calidad);
    if (!streamElegido || !streamElegido.url) {
      throw new Error("No se encontró un flujo MP4 compatible para este vídeo.");
    }

    onProgreso(0.05, "Descargando MP4 (" + streamElegido.calidad + ")...");
    try {
      var resMp4 = await descargarConProgreso(streamElegido.url, function (f) {
        onProgreso(0.05 + f * 0.95, "Descargando MP4 (" + streamElegido.calidad + ")...");
      }, senal);
      return {
        blob: new Blob([resMp4.buffer], { type: "video/mp4" }),
        nombre: baseNombre + ".mp4",
        ext: "mp4",
        calidadReal: streamElegido.calidad,
        tieneAudio: streamElegido.tieneAudio,
        urlDirecta: streamElegido.url
      };
    } catch (errMp4) {
      if (opciones.permitirFallbackDirecto) {
        return {
          fallbackDirecto: true,
          urlDirecta: streamElegido.url,
          nombre: baseNombre + ".mp4",
          ext: "mp4",
          calidadReal: streamElegido.calidad,
          tieneAudio: streamElegido.tieneAudio
        };
      }
      throw new Error(
        "El servidor de vídeo bloqueó la lectura directa (CORS) para incluirlo en el ZIP. " +
        "Puedes descargarlo de forma individual o usar un servidor propio."
      );
    }
  }

  /**
   * Crea un archivo ZIP (sin compresión STORE; MP3 y MP4 ya van comprimidos).
   * @param {Array<{ nombre: string, blob: Blob }>} archivos
   */
  async function crearZip(archivos) {
    var enc = new TextEncoder();
    var partes = [];
    var central = [];
    var offset = 0;
    var ahora = new Date();
    var hora = (ahora.getHours() << 11) | (ahora.getMinutes() << 5) | (ahora.getSeconds() >> 1);
    var fecha = ((ahora.getFullYear() - 1980) << 9) | ((ahora.getMonth() + 1) << 5) | ahora.getDate();

    for (var i = 0; i < archivos.length; i++) {
      var a = archivos[i];
      var nombre = enc.encode(a.nombre);
      var datos = new Uint8Array(await a.blob.arrayBuffer());
      var crc = crc32(datos);

      var lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true);
      lh.setUint16(4, 20, true);
      lh.setUint16(6, 0x0800, true); // UTF-8
      lh.setUint16(8, 0, true);      // STORE
      lh.setUint16(10, hora, true);
      lh.setUint16(12, fecha, true);
      lh.setUint32(14, crc, true);
      lh.setUint32(18, datos.length, true);
      lh.setUint32(22, datos.length, true);
      lh.setUint16(26, nombre.length, true);
      lh.setUint16(28, 0, true);
      partes.push(lh.buffer, nombre, datos);

      var ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true);
      ch.setUint16(4, 20, true);
      ch.setUint16(6, 20, true);
      ch.setUint16(8, 0x0800, true);
      ch.setUint16(10, 0, true);
      ch.setUint16(12, hora, true);
      ch.setUint16(14, fecha, true);
      ch.setUint32(16, crc, true);
      ch.setUint32(20, datos.length, true);
      ch.setUint32(24, datos.length, true);
      ch.setUint16(28, nombre.length, true);
      ch.setUint32(42, offset, true);
      central.push(ch.buffer, nombre);

      offset += 30 + nombre.length + datos.length;
    }

    var tamCentral = central.reduce(function (s, p) {
      return s + (p.byteLength || p.length);
    }, 0);
    var fin = new DataView(new ArrayBuffer(22));
    fin.setUint32(0, 0x06054b50, true);
    fin.setUint16(8, archivos.length, true);
    fin.setUint16(10, archivos.length, true);
    fin.setUint32(12, tamCentral, true);
    fin.setUint32(16, offset, true);

    return new Blob(partes.concat(central, [fin.buffer]), { type: "application/zip" });
  }

  function descargarBlob(blob, nombreArchivo) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = nombreArchivo || "descarga_youtube";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 10000);
  }

  function abrirDescargaDirecta(url, nombreArchivo) {
    var a = document.createElement("a");
    a.href = url;
    a.download = nombreArchivo || "";
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  /**
   * Estima el tamaño aproximado en MB de una selección para informar al usuario.
   */
  function estimarPesoLoteMB(items, formato, calidad) {
    if (!items || !items.length) return 0;
    var durTotalMin = 0;
    for (var i = 0; i < items.length; i++) {
      var seg = Number(items[i].duracion) || 210; // ~3.5 min por defecto si se desconoce
      durTotalMin += seg / 60;
    }
    if (formato === "mp3") {
      var kbps = calidad === "original" ? 160 : (parseInt(calidad, 10) || 192);
      // kbps * 60 / 8 / 1024 ≈ MB por minuto
      return Math.round(durTotalMin * (kbps * 60 / 8192));
    }
    var mbPorMin = 12;
    if (calidad === "1080p" || calidad === "original") mbPorMin = 24;
    else if (calidad === "720p") mbPorMin = 14;
    else if (calidad === "480p") mbPorMin = 7;
    else if (calidad === "360p") mbPorMin = 4.5;
    else if (calidad === "240p") mbPorMin = 2.5;
    return Math.round(durTotalMin * mbPorMin);
  }

  global.DUtilsYtMedia = {
    OPCIONES_MP3: OPCIONES_MP3,
    OPCIONES_MP4_GLOBALES: OPCIONES_MP4_GLOBALES,
    formatearDuracion: formatearDuracion,
    formatearTamano: formatearTamano,
    sanearNombreArchivo: sanearNombreArchivo,
    crearNombreUnico: crearNombreUnico,
    obtenerOpcionesMp4Video: obtenerOpcionesMp4Video,
    obtenerOpcionesMp3Video: obtenerOpcionesMp3Video,
    seleccionarStreamMp4: seleccionarStreamMp4,
    obtenerArchivoParaVideo: obtenerArchivoParaVideo,
    crearZip: crearZip,
    descargarBlob: descargarBlob,
    abrirDescargaDirecta: abrirDescargaDirecta,
    estimarPesoLoteMB: estimarPesoLoteMB
  };
})(window);
