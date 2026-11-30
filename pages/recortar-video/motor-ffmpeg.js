/* =========================================================
   D-Utils · Recortar vídeo · Motor FFmpeg.wasm monohilo
   - Carga perezosa de activos locales en ./assets/
   - Montaje de archivos con WORKERFS sin duplicar entrada en RAM
   - Recorte exacto al milisegundo (seek híbrido) + giro (transpose)
   - Exportación a MP4, MOV, MKV (H.264 + AAC) y MP3 (libmp3lame)
   - Progreso en tiempo real y cancelación limpia del Worker
   ========================================================= */
(function (global) {
  "use strict";

  var FORMATOS_SALIDA = {
    mp4: { ext: "mp4", mime: "video/mp4", etiqueta: "MP4" },
    mov: { ext: "mov", mime: "video/quicktime", etiqueta: "MOV" },
    mkv: { ext: "mkv", mime: "video/x-matroska", etiqueta: "MKV" },
    mp3: { ext: "mp3", mime: "audio/mpeg", etiqueta: "MP3" }
  };

  var ffmpegInstancia = null;
  var scriptCargado = false;
  var promScript = null;
  var cacheCoreBlobUrl = null;
  var cacheWasmBlobUrl = null;
  var enEjecucion = false;
  var cancelacionActiva = false;

  function resolverAsset(nombreArchivo) {
    return new URL("assets/" + nombreArchivo, global.location.href).href;
  }

  function cargarScriptFfmpeg() {
    if (scriptCargado && global.FFmpegWASM && typeof global.FFmpegWASM.FFmpeg === "function") {
      return Promise.resolve();
    }
    if (promScript) return promScript;

    promScript = new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      script.src = resolverAsset("ffmpeg.js");
      script.async = true;
      script.onload = function () {
        if (global.FFmpegWASM && typeof global.FFmpegWASM.FFmpeg === "function") {
          scriptCargado = true;
          resolve();
        } else {
          promScript = null;
          reject(new Error("El módulo local de FFmpeg no expuso FFmpegWASM."));
        }
      };
      script.onerror = function () {
        promScript = null;
        reject(new Error(
          "No se encontraron los activos locales de FFmpeg en pages/recortar-video/assets/. " +
          "En desarrollo local ejecuta primero el script de preparación de activos."
        ));
      };
      document.head.appendChild(script);
    });

    return promScript;
  }

  async function descargarComoBlobUrl(url, mime, onProgreso) {
    var resp = await fetch(url);
    if (!resp.ok) {
      throw new Error("Error HTTP " + resp.status + " al cargar " + url);
    }

    var total = parseInt(resp.headers.get("content-length") || "0", 10) || 0;
    if (!resp.body || typeof resp.body.getReader !== "function") {
      var bufDirecto = await resp.arrayBuffer();
      if (onProgreso) onProgreso(1);
      return URL.createObjectURL(new Blob([bufDirecto], { type: mime }));
    }

    var lector = resp.body.getReader();
    var fragmentos = [];
    var recibidos = 0;

    while (true) {
      if (cancelacionActiva) {
        try { await lector.cancel(); } catch (e) {}
        var errCancel = new Error("Operación cancelada por el usuario.");
        errCancel.esCancelacion = true;
        throw errCancel;
      }
      var lectura = await lector.read();
      if (lectura.done) break;
      fragmentos.push(lectura.value);
      recibidos += lectura.value.byteLength;
      if (onProgreso && total > 0) {
        onProgreso(Math.min(0.99, recibidos / total));
      }
    }

    if (onProgreso) onProgreso(1);
    return URL.createObjectURL(new Blob(fragmentos, { type: mime }));
  }

  async function asegurarInstanciaCargada(onProgreso) {
    if (ffmpegInstancia && ffmpegInstancia.loaded) {
      return ffmpegInstancia;
    }

    if (onProgreso) onProgreso(0.02, "Cargando módulo de FFmpeg...");
    await cargarScriptFfmpeg();

    if (cancelacionActiva) {
      var errC = new Error("Operación cancelada por el usuario.");
      errC.esCancelacion = true;
      throw errC;
    }

    if (!cacheCoreBlobUrl) {
      if (onProgreso) onProgreso(0.05, "Descargando núcleo JS de FFmpeg...");
      cacheCoreBlobUrl = await descargarComoBlobUrl(
        resolverAsset("ffmpeg-core.js"),
        "text/javascript",
        null
      );
    }

    if (!cacheWasmBlobUrl) {
      if (onProgreso) onProgreso(0.08, "Descargando motor WebAssembly (~31 MB, solo una vez)...");
      cacheWasmBlobUrl = await descargarComoBlobUrl(
        resolverAsset("ffmpeg-core.wasm"),
        "application/wasm",
        function (fraccion) {
          if (onProgreso) {
            var pctDescarga = 0.08 + fraccion * 0.72;
            var mbRecibidos = (fraccion * 30.7).toFixed(1);
            onProgreso(pctDescarga, "Descargando motor WebAssembly (" + mbRecibidos + " / 30.7 MB)...");
          }
        }
      );
    }

    if (cancelacionActiva) {
      var errC2 = new Error("Operación cancelada por el usuario.");
      errC2.esCancelacion = true;
      throw errC2;
    }

    if (onProgreso) onProgreso(0.85, "Inicializando Worker WebAssembly...");
    var instancia = new global.FFmpegWASM.FFmpeg();
    await instancia.load({
      coreURL: cacheCoreBlobUrl,
      wasmURL: cacheWasmBlobUrl
    });

    ffmpegInstancia = instancia;
    if (onProgreso) onProgreso(1, "Motor FFmpeg listo");
    return instancia;
  }

  function obtenerExtensionSegura(nombreArchivo) {
    var limpio = String(nombreArchivo || "").split("?")[0].split("#")[0];
    var m = limpio.match(/\.([a-zA-Z0-9]{2,5})$/);
    return m ? ("." + m[1].toLowerCase()) : ".mp4";
  }

  function formatearSegundosFfmpeg(seg) {
    var n = Math.max(0, Number(seg) || 0);
    return n.toFixed(3);
  }

  function parsearTiempoLogFfmpeg(mensaje) {
    if (!mensaje || typeof mensaje !== "string") return -1;
    var m = mensaje.match(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/);
    if (!m) return -1;
    var h = parseInt(m[1], 10) || 0;
    var min = parseInt(m[2], 10) || 0;
    var s = parseFloat(m[3]) || 0;
    return h * 3600 + min * 60 + s;
  }

  function construirArgumentos(rutaEntrada, archivoSalida, opciones) {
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

  function interpretarErrorFfmpeg(logs, formato, codigoSalida) {
    var texto = (logs || []).join("\n").toLowerCase();
    if (formato === "mp3" && (
      texto.indexOf("does not contain any stream") !== -1 ||
      texto.indexOf("matches no streams") !== -1 ||
      texto.indexOf("output file #0 does not contain any stream") !== -1
    )) {
      return "Este vídeo no contiene pista de audio para exportar a MP3.";
    }
    if (texto.indexOf("out of memory") !== -1 || texto.indexOf("oom") !== -1) {
      return "El navegador se quedó sin memoria durante la exportación. Prueba recortando un tramo más corto.";
    }
    if (texto.indexOf("invalid data found") !== -1 || texto.indexOf("moov atom not found") !== -1) {
      return "El archivo de vídeo parece estar dañado o utiliza un formato incompatible.";
    }
    return "No se pudo completar la exportación del archivo (código FFmpeg " + codigoSalida + ").";
  }

  /**
   * Procesa el vídeo aplicando recorte exacto, giro y exportación al formato elegido.
   * @param {File} archivo
   * @param {Object} opciones - { inicio, fin, rotacion, formato, bitrateMp3, onProgreso }
   * @returns {Promise<{ blob: Blob, ext: string, mime: string }>}
   */
  async function procesarVideo(archivo, opciones) {
    if (enEjecucion) {
      throw new Error("Ya hay una exportación en curso.");
    }
    if (!archivo) {
      throw new Error("No se ha seleccionado ningún archivo de vídeo.");
    }

    opciones = opciones || {};
    var onProgreso = typeof opciones.onProgreso === "function" ? opciones.onProgreso : function () {};
    var formato = FORMATOS_SALIDA[opciones.formato] ? opciones.formato : "mp4";
    var infoFormato = FORMATOS_SALIDA[formato];
    var inicio = Math.max(0, Number(opciones.inicio) || 0);
    var fin = Math.max(inicio + 0.05, Number(opciones.fin) || (inicio + 0.05));
    var duracionObjetivo = Math.max(0.05, fin - inicio);

    enEjecucion = true;
    cancelacionActiva = false;

    var ffmpeg = null;
    var montadoWorkerFs = false;
    var rutaEntradaMemfs = null;
    var archivoSalida = "salida_" + Date.now() + "." + infoFormato.ext;
    var puntoMontaje = "/entrada";
    var logsRecientes = [];

    try {
      var yaCargado = !!(ffmpegInstancia && ffmpegInstancia.loaded);
      ffmpeg = await asegurarInstanciaCargada(function (fracCarga, textoCarga) {
        if (!yaCargado) {
          onProgreso(fracCarga * 0.25, textoCarga);
        }
      });

      if (cancelacionActiva) {
        var errCancel1 = new Error("Operación cancelada por el usuario.");
        errCancel1.esCancelacion = true;
        throw errCancel1;
      }

      onProgreso(yaCargado ? 0.04 : 0.27, "Preparando archivo de entrada...");

      var extEntrada = obtenerExtensionSegura(archivo.name);
      var nombreEntradaSeguro = "entrada" + extEntrada;
      var archivoSeguro = new File([archivo], nombreEntradaSeguro, { type: archivo.type || "video/mp4" });
      var rutaEntrada = puntoMontaje + "/" + nombreEntradaSeguro;

      // Intentar montaje WORKERFS (solo lectura, cero copias del archivo completo en RAM)
      try {
        try { await ffmpeg.createDir(puntoMontaje); } catch (eDir) { /* el directorio ya existe */ }
        montadoWorkerFs = !!(await ffmpeg.mount("WORKERFS", { files: [archivoSeguro] }, puntoMontaje));
      } catch (eMount) {
        montadoWorkerFs = false;
      }

      if (!montadoWorkerFs) {
        // Respaldo MEMFS si el navegador no expuso WORKERFS
        rutaEntradaMemfs = nombreEntradaSeguro;
        rutaEntrada = rutaEntradaMemfs;
        var bytesEntrada = new Uint8Array(await archivo.arrayBuffer());
        await ffmpeg.writeFile(rutaEntradaMemfs, bytesEntrada);
      }

      if (cancelacionActiva) {
        var errCancel2 = new Error("Operación cancelada por el usuario.");
        errCancel2.esCancelacion = true;
        throw errCancel2;
      }

      var baseProg = yaCargado ? 0.05 : 0.28;
      var escalaProg = 0.96 - baseProg;
      var envolverProgreso = function (fracProc, textoProc) {
        onProgreso(baseProg + fracProc * escalaProg, textoProc);
      };

      var onLogEnvuelto = function (ev) {
        var msg = ev && ev.message ? String(ev.message) : "";
        if (!msg) return;
        logsRecientes.push(msg);
        if (logsRecientes.length > 60) logsRecientes.shift();
        var segs = parsearTiempoLogFfmpeg(msg);
        if (segs >= 0 && duracionObjetivo > 0) {
          var frac = Math.max(0, Math.min(0.98, segs / duracionObjetivo));
          envolverProgreso(
            frac,
            formato === "mp3"
              ? "Extrayendo y codificando audio MP3..."
              : "Recortando y codificando vídeo (" + infoFormato.etiqueta + ")..."
          );
        }
      };

      var onProgressEnvuelto = function (ev) {
        if (!ev) return;
        var frac = -1;
        if (typeof ev.time === "number" && isFinite(ev.time) && ev.time >= 0 && duracionObjetivo > 0) {
          frac = (ev.time / 1000000) / duracionObjetivo;
        } else if (typeof ev.progress === "number" && isFinite(ev.progress) && ev.progress >= 0 && ev.progress <= 1) {
          frac = ev.progress;
        }
        if (frac >= 0) {
          envolverProgreso(
            Math.max(0, Math.min(0.98, frac)),
            formato === "mp3"
              ? "Extrayendo y codificando audio MP3..."
              : "Recortando y codificando vídeo (" + infoFormato.etiqueta + ")..."
          );
        }
      };

      ffmpeg.on("log", onLogEnvuelto);
      ffmpeg.on("progress", onProgressEnvuelto);

      try {
        envolverProgreso(
          0.02,
          formato === "mp3"
            ? "Iniciando extracción de audio MP3..."
            : "Procesando vídeo (" + infoFormato.etiqueta + ")..."
        );

        var args = construirArgumentos(rutaEntrada, archivoSalida, {
          inicio: inicio,
          fin: fin,
          rotacion: opciones.rotacion,
          formato: formato,
          bitrateMp3: opciones.bitrateMp3
        });

        var codigo = await ffmpeg.exec(args);

        if (cancelacionActiva) {
          var errCancel3 = new Error("Operación cancelada por el usuario.");
          errCancel3.esCancelacion = true;
          throw errCancel3;
        }

        if (codigo !== 0) {
          throw new Error(interpretarErrorFfmpeg(logsRecientes, formato, codigo));
        }

        onProgreso(0.97, "Empaquetando archivo final...");
        var datosSalida = await ffmpeg.readFile(archivoSalida);
        if (!datosSalida || !datosSalida.byteLength) {
          throw new Error("El archivo resultante está vacío. Comprueba el rango seleccionado.");
        }

        var blob = new Blob([datosSalida.buffer], { type: infoFormato.mime });
        onProgreso(1, "Exportación completada");

        return {
          blob: blob,
          ext: infoFormato.ext,
          mime: infoFormato.mime
        };
      } finally {
        try { ffmpeg.off("log", onLogEnvuelto); } catch (eOff1) {}
        try { ffmpeg.off("progress", onProgressEnvuelto); } catch (eOff2) {}
      }
    } catch (err) {
      if (cancelacionActiva || (err && String(err.message || err).indexOf("terminate") !== -1)) {
        var errUsuario = new Error("Exportación cancelada por el usuario.");
        errUsuario.esCancelacion = true;
        throw errUsuario;
      }
      throw err;
    } finally {
      if (ffmpeg && ffmpeg.loaded && !cancelacionActiva) {
        if (montadoWorkerFs) {
          try { await ffmpeg.unmount(puntoMontaje); } catch (eU) {}
        }
        if (rutaEntradaMemfs) {
          try { await ffmpeg.deleteFile(rutaEntradaMemfs); } catch (eD1) {}
        }
        try { await ffmpeg.deleteFile(archivoSalida); } catch (eD2) {}
      }
      enEjecucion = false;
    }
  }

  function cancelar() {
    cancelacionActiva = true;
    if (ffmpegInstancia) {
      try {
        ffmpegInstancia.terminate();
      } catch (e) {
        /* ignorar */
      }
      ffmpegInstancia = null;
    }
  }

  function estaCargado() {
    return !!(ffmpegInstancia && ffmpegInstancia.loaded);
  }

  global.DUtilsRecortarVideoMotor = {
    FORMATOS_SALIDA: FORMATOS_SALIDA,
    procesarVideo: procesarVideo,
    cancelar: cancelar,
    estaCargado: estaCargado
  };
})(window);
