/* =========================================================
   D-Utils · Conversor FLAC a MP3
   ========================================================= */
(function (global) {
  "use strict";

  var ns = (global.DUtilsAudioMp3 = global.DUtilsAudioMp3 || {});
  var Base = ns.ConversorBase;

  function ConversorFLAC() {
    Base.call(this, {
      id: "flac",
      nombre: "FLAC",
      extensiones: [".flac"],
      mimes: ["audio/flac", "audio/x-flac"]
    });
  }

  ConversorFLAC.prototype = Object.create(Base.prototype);
  ConversorFLAC.prototype.constructor = ConversorFLAC;

  ns.ConversorFLAC = ConversorFLAC;
})(window);
