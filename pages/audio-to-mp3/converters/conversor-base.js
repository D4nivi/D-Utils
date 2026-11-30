/* =========================================================
   D-Utils · Conversor Base Abstracto (Audio -> MP3)
   Define el contrato y la lógica compartida para todos los
   conversores de formato en pages/audio-to-mp3/converters/
   ========================================================= */
(function (global) {
  "use strict";

  var ns = (global.DUtilsAudioMp3 = global.DUtilsAudioMp3 || {});

  var FRECUENCIAS_MP3 = [8000, 11025, 12000, 16000, 22050, 24000, 32000, 44100, 48000];
  var BITRATES_MP3 = [64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
  var BLOQUE_MUESTRAS_LAME = 1152;
  var MUESTRAS_POR_LOTE = BLOQUE_MUESTRAS_LAME * 40; // ~1 segundo a 44.1 kHz
  var OBJETIVO_PICO_NORM = 0.89125; // -1 dBFS para evitar saturación (clipping)

  /**
   * Clase base abstracta para conversores de audio a MP3.
   * @param {Object} config
   */
  function ConversorBase(config) {
    if (this.constructor === ConversorBase) {
      throw new Error("ConversorBase es una clase abstracta y no debe instanciarse directamente.");
    }
    config = config || {};
    this.id = config.id || "base";
    this.nombre = config.nombre || "Audio";
    this.extensiones = config.extensiones || [];
    this.mimes = config.mimes || [];
  }

  /**
   * Comprueba si este conversor puede manejar el archivo o URL indicado.
   */
  ConversorBase.prototype.puedeManejar = function (nombreOUrl, mime) {
    var m = (mime || "").toLowerCase();
    if (m && this.mimes.some(function (x) { return m.indexOf(x) !== -1; })) {
      return true;
    }
    var limpio = (nombreOUrl || "").split("?")[0].split("#")[0].toLowerCase();
    return this.extensiones.some(function (ext) {
      return limpio.slice(-ext.length) === ext;
    });
  };

  /**
   * Obtiene los bytes del recurso desde File/Blob o URL remota (CORS).
   */
  ConversorBase.prototype.obtenerArrayBuffer = async function (fuente) {
    if (typeof fuente === "string") {
      var resp = await fetch(fuente);
      if (!resp.ok) {
        throw new Error("Error HTTP " + resp.status + " al descargar el audio (" + this.nombre + ").");
      }
      return await resp.arrayBuffer();
    }
    if (fuente && typeof fuente.arrayBuffer === "function") {
      return await fuente.arrayBuffer();
    }
    throw new Error("Fuente de audio no válida (" + this.nombre + ").");
  };

  /**
   * Decodifica un ArrayBuffer usando Web Audio API.
   * Las subclases pueden sobrescribirlo para añadir respaldos propios.
   */
  ConversorBase.prototype.decodificarBufferAudio = async function (arrayBuffer) {
    var AudioCtx = global.AudioContext || global.webkitAudioContext;
    if (!AudioCtx) {
      throw new Error("Este navegador no soporta Web Audio API para decodificar audio.");
    }
    var ctx = new AudioCtx();
    try {
      // Copiamos el buffer para evitar que decodeAudioData lo invalide si hiciera falta respaldo
      var copia = arrayBuffer.slice(0);
      return await ctx.decodeAudioData(copia);
    } catch (e) {
      throw new Error(this.mensajeErrorFormato());
    } finally {
      if (typeof ctx.close === "function") {
        try { await ctx.close(); } catch (errCerrar) {}
      }
    }
  };

  /**
   * Carga y decodifica la fuente devolviendo el AudioBuffer y sus metadatos.
   */
  ConversorBase.prototype.cargarAudio = async function (fuente) {
    var bufferCrudo = await this.obtenerArrayBuffer(fuente);
    var audioBuffer = await this.decodificarBufferAudio(bufferCrudo);
    if (!audioBuffer || !audioBuffer.length || !audioBuffer.numberOfChannels) {
      throw new Error(this.mensajeErrorFormato());
    }
    return {
      audioBuffer: audioBuffer,
      duracion: audioBuffer.duration || (audioBuffer.length / audioBuffer.sampleRate),
      sampleRate: audioBuffer.sampleRate,
      canales: audioBuffer.numberOfChannels
    };
  };

  ConversorBase.prototype.mensajeErrorFormato = function () {
    return "Tu navegador no pudo decodificar este audio " + this.nombre +
      " (códec no soportado, archivo dañado o bloqueado por CORS).";
  };

  function elegirFrecuenciaCompatible(rateOriginal, modoFrecuencia) {
    if (modoFrecuencia && modoFrecuencia !== "original") {
      var fija = Number(modoFrecuencia);
      if (FRECUENCIAS_MP3.indexOf(fija) !== -1) return fija;
    }

    var origen = Number(rateOriginal) || 44100;
    if (FRECUENCIAS_MP3.indexOf(origen) !== -1) return origen;

    // Seleccionar la frecuencia estándar más cercana (sin superar 48000 Hz)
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

  function elegirBitrateValido(valor) {
    var num = Number(valor) || 192;
    var mejor = 192;
    var menorDif = Infinity;
    for (var i = 0; i < BITRATES_MP3.length; i++) {
      var dif = Math.abs(BITRATES_MP3[i] - num);
      if (dif < menorDif) {
        menorDif = dif;
        mejor = BITRATES_MP3[i];
      }
    }
    return mejor;
  }

  /**
   * Calcula los parámetros finales compatibles con MPEG Layer III.
   */
  ConversorBase.prototype.calcularParametrosSalida = function (sampleRateOrig, canalesOrig, opciones) {
    opciones = opciones || {};
    var modoCanales = opciones.canales || "original";
    var canales = Math.min(2, Math.max(1, canalesOrig || 1));
    if (modoCanales === "mono") canales = 1;
    else if (modoCanales === "estereo") canales = 2;

    var sampleRate = elegirFrecuenciaCompatible(sampleRateOrig, opciones.frecuencia || "original");
    var kbps = elegirBitrateValido(opciones.bitrate);

    return {
      canales: canales,
      sampleRate: sampleRate,
      kbps: kbps
    };
  };

  /**
   * Remuestrea o remezcla canales mediante OfflineAudioContext cuando difieren del original.
   */
  async function remuestrearSiNecesario(audioBuffer, canalesSalida, sampleRateSalida) {
    if (audioBuffer.numberOfChannels === canalesSalida && audioBuffer.sampleRate === sampleRateSalida) {
      return audioBuffer;
    }

    var OfflineCtx = global.OfflineAudioContext || global.webkitOfflineAudioContext;
    if (!OfflineCtx) {
      throw new Error("Tu navegador no soporta OfflineAudioContext para remuestrear el audio.");
    }

    var duracion = audioBuffer.duration || (audioBuffer.length / audioBuffer.sampleRate);
    var longitudSalida = Math.max(1, Math.ceil(duracion * sampleRateSalida));
    var offline = new OfflineCtx(canalesSalida, longitudSalida, sampleRateSalida);

    var fuente = offline.createBufferSource();
    fuente.buffer = audioBuffer;
    fuente.connect(offline.destination);
    fuente.start(0);

    return await offline.startRendering();
  }

  function calcularGananciaNormalizacion(canalesFloat) {
    var pico = 0;
    for (var c = 0; c < canalesFloat.length; c++) {
      var canal = canalesFloat[c];
      for (var i = 0; i < canal.length; i++) {
        var abs = Math.abs(canal[i]);
        if (abs > pico) pico = abs;
      }
    }
    if (pico < 0.0001) return 1;
    return OBJETIVO_PICO_NORM / pico;
  }

  function float32AInt16(floatArr, ganancia) {
    var salida = new Int16Array(floatArr.length);
    for (var i = 0; i < floatArr.length; i++) {
      var muestra = floatArr[i] * ganancia;
      if (muestra > 1) muestra = 1;
      else if (muestra < -1) muestra = -1;
      salida[i] = muestra < 0 ? (muestra * 0x8000) : (muestra * 0x7fff);
    }
    return salida;
  }

  function cederHilo() {
    return new Promise(function (resolve) {
      global.setTimeout(resolve, 0);
    });
  }

  /**
   * Flujo completo de conversión de una fuente de audio a MP3.
   * @param {Blob|File|string} fuente
   * @param {Object} opciones
   * @param {Function} [onProgreso] - Recibe valor entre 0 y 1
   * @param {Object} [senalCancelacion] - Objeto { cancelado: boolean }
   * @returns {Promise<{blob: Blob, duracion: number, sampleRate: number, canales: number, kbps: number, duracionOriginal: number}>}
   */
  ConversorBase.prototype.convertir = async function (fuente, opciones, onProgreso, senalCancelacion) {
    opciones = opciones || {};
    if (!global.lamejs || typeof global.lamejs.Mp3Encoder !== "function") {
      throw new Error("No se encontró el codificador local lame.min.js.");
    }

    if (typeof onProgreso === "function") onProgreso(0.05);
    var info = await this.cargarAudio(fuente);
    if (senalCancelacion && senalCancelacion.cancelado) {
      throw new Error("Conversión cancelada.");
    }

    if (typeof onProgreso === "function") onProgreso(0.18);
    var params = this.calcularParametrosSalida(info.sampleRate, info.canales, opciones);
    var bufferProcesado = await remuestrearSiNecesario(info.audioBuffer, params.canales, params.sampleRate);
    if (senalCancelacion && senalCancelacion.cancelado) {
      throw new Error("Conversión cancelada.");
    }

    var canalesFloat = [];
    for (var c = 0; c < params.canales; c++) {
      var idxCanal = Math.min(c, bufferProcesado.numberOfChannels - 1);
      canalesFloat.push(bufferProcesado.getChannelData(idxCanal));
    }

    var ganancia = opciones.normalizar ? calcularGananciaNormalizacion(canalesFloat) : 1;
    var izquierdo = float32AInt16(canalesFloat[0], ganancia);
    var derecho = params.canales === 2 ? float32AInt16(canalesFloat[1], ganancia) : undefined;

    if (typeof onProgreso === "function") onProgreso(0.28);

    var encoder = new global.lamejs.Mp3Encoder(params.canales, params.sampleRate, params.kbps);
    var partesMp3 = [];
    var totalMuestras = izquierdo.length;

    for (var offset = 0; offset < totalMuestras; offset += MUESTRAS_POR_LOTE) {
      if (senalCancelacion && senalCancelacion.cancelado) {
        throw new Error("Conversión cancelada.");
      }

      var fin = Math.min(totalMuestras, offset + MUESTRAS_POR_LOTE);
      var trozoIzq = izquierdo.subarray(offset, fin);
      var trozoDer = derecho ? derecho.subarray(offset, fin) : undefined;
      var mp3Buf = encoder.encodeBuffer(trozoIzq, trozoDer);
      if (mp3Buf && mp3Buf.length > 0) {
        partesMp3.push(new Uint8Array(mp3Buf));
      }

      if (typeof onProgreso === "function") {
        var avance = 0.28 + 0.68 * (fin / totalMuestras);
        onProgreso(avance);
      }
      await cederHilo();
    }

    var colaMp3 = encoder.flush();
    if (colaMp3 && colaMp3.length > 0) {
      partesMp3.push(new Uint8Array(colaMp3));
    }

    if (typeof onProgreso === "function") onProgreso(1);

    var blob = new Blob(partesMp3, { type: "audio/mpeg" });
    return {
      blob: blob,
      duracion: bufferProcesado.duration || info.duracion,
      sampleRate: params.sampleRate,
      canales: params.canales,
      kbps: params.kbps,
      duracionOriginal: info.duracion
    };
  };

  ns.ConversorBase = ConversorBase;
})(window);
