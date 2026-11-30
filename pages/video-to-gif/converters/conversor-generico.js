/* =========================================================
   D-Utils · Conversor Genérico y Registro de Conversores
   Maneja WMV, MKV, OGV, 3GP y selecciona el conversor óptimo
   ========================================================= */
(function (global) {
  "use strict";

  var ns = (global.DUtilsVideoGif = global.DUtilsVideoGif || {});
  var Base = ns.ConversorBase;

  function ConversorGenerico() {
    Base.call(this, {
      id: "generico",
      nombre: "Vídeo multimedia",
      extensiones: [".wmv", ".ogv", ".ogg", ".mkv", ".3gp", ".mpeg", ".mpg"],
      mimes: ["video/"],
      soportaAlfa: false
    });
  }

  ConversorGenerico.prototype = Object.create(Base.prototype);
  ConversorGenerico.prototype.constructor = ConversorGenerico;

  ns.ConversorGenerico = ConversorGenerico;

  ns.RegistroConversores = global.DUtilsConversor.crearRegistro([
    {
      id: "webm",
      nombre: "WebM",
      extensiones: [".webm"],
      mimes: ["video/webm"],
      soportaAlfa: true
    },
    {
      id: "mp4",
      nombre: "MP4",
      extensiones: [".mp4", ".m4v"],
      mimes: ["video/mp4", "video/x-m4v"],
      soportaAlfa: false
    },
    new ns.ConversorMOV(),
    new ns.ConversorAVI(),
    new ns.ConversorFLV(),
    new ConversorGenerico()
  ], Base);
})(window);
