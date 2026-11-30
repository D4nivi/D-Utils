/* =========================================================
   D-Utils · Conversor Genérico y Registro de Conversores
   Cubre MP3 (re-codificación), AIFF y cualquier formato nativo
   ========================================================= */
(function (global) {
  "use strict";

  var ns = (global.DUtilsAudioMp3 = global.DUtilsAudioMp3 || {});
  var Base = ns.ConversorBase;

  function ConversorGenerico() {
    Base.call(this, {
      id: "generico",
      nombre: "Audio",
      extensiones: [".mp3", ".aiff", ".aif", ".aifc", ".caf", ".wma"],
      mimes: ["audio/", "video/"]
    });
  }

  ConversorGenerico.prototype = Object.create(Base.prototype);
  ConversorGenerico.prototype.constructor = ConversorGenerico;

  ns.ConversorGenerico = ConversorGenerico;

  ns.RegistroConversores = global.DUtilsConversor.crearRegistro([
    new ns.ConversorWAV(),
    {
      id: "ogg",
      nombre: "OGG",
      extensiones: [".ogg", ".oga", ".opus"],
      mimes: ["audio/ogg", "audio/opus", "application/ogg"]
    },
    {
      id: "flac",
      nombre: "FLAC",
      extensiones: [".flac"],
      mimes: ["audio/flac", "audio/x-flac"]
    },
    {
      id: "m4a",
      nombre: "M4A / AAC",
      extensiones: [".m4a", ".aac", ".mp4", ".m4b"],
      mimes: ["audio/mp4", "audio/aac", "audio/x-m4a", "audio/m4a", "video/mp4"]
    },
    {
      id: "webm",
      nombre: "WebM",
      extensiones: [".webm", ".weba"],
      mimes: ["audio/webm", "video/webm"]
    },
    new ConversorGenerico()
  ], Base);
})(window);
