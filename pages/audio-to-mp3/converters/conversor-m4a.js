/* =========================================================
   D-Utils · Conversor M4A / AAC / MP4 a MP3
   ========================================================= */
(function (global) {
  "use strict";

  var ns = (global.DUtilsAudioMp3 = global.DUtilsAudioMp3 || {});
  var Base = ns.ConversorBase;

  function ConversorM4A() {
    Base.call(this, {
      id: "m4a",
      nombre: "M4A / AAC",
      extensiones: [".m4a", ".aac", ".mp4", ".m4b"],
      mimes: ["audio/mp4", "audio/aac", "audio/x-m4a", "audio/m4a", "video/mp4"]
    });
  }

  ConversorM4A.prototype = Object.create(Base.prototype);
  ConversorM4A.prototype.constructor = ConversorM4A;

  ns.ConversorM4A = ConversorM4A;
})(window);
