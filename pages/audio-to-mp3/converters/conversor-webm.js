/* =========================================================
   D-Utils · Conversor WebM / WebA a MP3
   ========================================================= */
(function (global) {
  "use strict";

  var ns = (global.DUtilsAudioMp3 = global.DUtilsAudioMp3 || {});
  var Base = ns.ConversorBase;

  function ConversorWebM() {
    Base.call(this, {
      id: "webm",
      nombre: "WebM",
      extensiones: [".webm", ".weba"],
      mimes: ["audio/webm", "video/webm"]
    });
  }

  ConversorWebM.prototype = Object.create(Base.prototype);
  ConversorWebM.prototype.constructor = ConversorWebM;

  ns.ConversorWebM = ConversorWebM;
})(window);
