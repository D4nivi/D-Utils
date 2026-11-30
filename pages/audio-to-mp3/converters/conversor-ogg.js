/* =========================================================
   D-Utils · Conversor OGG / Opus a MP3
   ========================================================= */
(function (global) {
  "use strict";

  var ns = (global.DUtilsAudioMp3 = global.DUtilsAudioMp3 || {});
  var Base = ns.ConversorBase;

  function ConversorOGG() {
    Base.call(this, {
      id: "ogg",
      nombre: "OGG",
      extensiones: [".ogg", ".oga", ".opus"],
      mimes: ["audio/ogg", "audio/opus", "application/ogg"]
    });
  }

  ConversorOGG.prototype = Object.create(Base.prototype);
  ConversorOGG.prototype.constructor = ConversorOGG;

  ns.ConversorOGG = ConversorOGG;
})(window);
