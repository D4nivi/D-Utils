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

  var listaConversores = [
    new ns.ConversorWAV(),
    new ns.ConversorOGG(),
    new ns.ConversorFLAC(),
    new ns.ConversorM4A(),
    new ns.ConversorWebM(),
    new ConversorGenerico()
  ];

  ns.ConversorGenerico = ConversorGenerico;

  ns.RegistroConversores = {
    obtenerPara: function (nombreOUrl, mime) {
      for (var i = 0; i < listaConversores.length; i++) {
        if (listaConversores[i].puedeManejar(nombreOUrl, mime)) {
          return listaConversores[i];
        }
      }
      return listaConversores[listaConversores.length - 1];
    },
    listar: function () {
      return listaConversores.slice();
    }
  };
})(window);
