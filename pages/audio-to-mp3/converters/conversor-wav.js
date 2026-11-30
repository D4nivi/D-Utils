/* =========================================================
   D-Utils · Conversor WAV a MP3
   Incluye decodificador RIFF/WAVE PCM puro (8/16/24/32 bits)
   como respaldo si decodeAudioData falla con cabeceras atípicas.
   ========================================================= */
(function (global) {
  "use strict";

  var ns = (global.DUtilsAudioMp3 = global.DUtilsAudioMp3 || {});
  var Base = ns.ConversorBase;

  function ConversorWAV() {
    Base.call(this, {
      id: "wav",
      nombre: "WAV",
      extensiones: [".wav", ".wave"],
      mimes: ["audio/wav", "audio/wave", "audio/x-wav", "audio/vnd.wave"]
    });
  }

  ConversorWAV.prototype = Object.create(Base.prototype);
  ConversorWAV.prototype.constructor = ConversorWAV;

  function leerFourCC(vista, offset) {
    return String.fromCharCode(
      vista.getUint8(offset),
      vista.getUint8(offset + 1),
      vista.getUint8(offset + 2),
      vista.getUint8(offset + 3)
    );
  }

  /**
   * Decodifica un archivo WAV PCM/IEEE-Float estándar mediante lectura RIFF directa.
   */
  function decodificarWavPcm(arrayBuffer) {
    if (!arrayBuffer || arrayBuffer.byteLength < 44) return null;
    var vista = new DataView(arrayBuffer);
    if (leerFourCC(vista, 0) !== "RIFF" || leerFourCC(vista, 8) !== "WAVE") return null;

    var formato = 0;
    var canales = 0;
    var sampleRate = 0;
    var bitsPorMuestra = 0;
    var offsetDatos = -1;
    var tamDatos = 0;
    var pos = 12;

    while (pos + 8 <= arrayBuffer.byteLength) {
      var chunkId = leerFourCC(vista, pos);
      var chunkTam = vista.getUint32(pos + 4, true);
      var datosInicio = pos + 8;

      if (chunkId === "fmt " && chunkTam >= 16 && datosInicio + 16 <= arrayBuffer.byteLength) {
        formato = vista.getUint16(datosInicio, true);
        canales = vista.getUint16(datosInicio + 2, true);
        sampleRate = vista.getUint32(datosInicio + 4, true);
        bitsPorMuestra = vista.getUint16(datosInicio + 14, true);
      } else if (chunkId === "data") {
        offsetDatos = datosInicio;
        tamDatos = Math.min(chunkTam, arrayBuffer.byteLength - datosInicio);
        break;
      }

      pos = datosInicio + chunkTam + (chunkTam & 1);
    }

    // 1 = PCM entero, 3 = IEEE float
    if ((formato !== 1 && formato !== 3) || !canales || !sampleRate || offsetDatos < 0 || !tamDatos) {
      return null;
    }

    var bytesMuestra = bitsPorMuestra / 8;
    if (bytesMuestra !== 1 && bytesMuestra !== 2 && bytesMuestra !== 3 && bytesMuestra !== 4) {
      return null;
    }

    var bytesPorFrame = bytesMuestra * canales;
    var totalFrames = Math.floor(tamDatos / bytesPorFrame);
    if (totalFrames <= 0) return null;

    var canalesFloat = [];
    for (var c = 0; c < canales; c++) {
      canalesFloat.push(new Float32Array(totalFrames));
    }

    var p = offsetDatos;
    for (var i = 0; i < totalFrames; i++) {
      for (var ch = 0; ch < canales; ch++) {
        var val = 0;
        if (formato === 3 && bitsPorMuestra === 32) {
          val = vista.getFloat32(p, true);
        } else if (bitsPorMuestra === 8) {
          val = (vista.getUint8(p) - 128) / 128;
        } else if (bitsPorMuestra === 16) {
          val = vista.getInt16(p, true) / 32768;
        } else if (bitsPorMuestra === 24) {
          var b0 = vista.getUint8(p);
          var b1 = vista.getUint8(p + 1);
          var b2 = vista.getUint8(p + 2);
          var entero = (b2 << 16) | (b1 << 8) | b0;
          if (entero & 0x800000) entero |= ~0xffffff;
          val = entero / 8388608;
        } else if (bitsPorMuestra === 32) {
          val = vista.getInt32(p, true) / 2147483648;
        }
        canalesFloat[ch][i] = Math.max(-1, Math.min(1, val));
        p += bytesMuestra;
      }
    }

    var OfflineCtx = global.OfflineAudioContext || global.webkitOfflineAudioContext;
    if (!OfflineCtx) return null;
    var sampleRateSeguro = Math.max(8000, Math.min(192000, sampleRate));
    var ctx = new OfflineCtx(canales, 1, sampleRateSeguro);
    var buf = ctx.createBuffer(canales, totalFrames, sampleRateSeguro);
    for (var k = 0; k < canales; k++) {
      buf.copyToChannel(canalesFloat[k], k);
    }
    return buf;
  }

  ConversorWAV.prototype.decodificarBufferAudio = async function (arrayBuffer) {
    try {
      return await Base.prototype.decodificarBufferAudio.call(this, arrayBuffer);
    } catch (errNativo) {
      var respaldo = decodificarWavPcm(arrayBuffer);
      if (respaldo) return respaldo;
      throw errNativo;
    }
  };

  ns.ConversorWAV = ConversorWAV;
})(window);
