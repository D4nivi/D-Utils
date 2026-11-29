/* =========================================================
   D-Utils · Conversor GIF a WebP (fotograma estático)
   ========================================================= */
(function (global) {
  "use strict";

  var ns = (global.DUtilsImageWebp = global.DUtilsImageWebp || {});
  var Base = ns.ConversorBase;

  function ConversorGIF() {
    Base.call(this, {
      id: "gif",
      nombre: "GIF",
      extensiones: [".gif"],
      mimes: ["image/gif"],
      soportaAlfa: true
    });
  }

  ConversorGIF.prototype = Object.create(Base.prototype);
  ConversorGIF.prototype.constructor = ConversorGIF;

  ns.ConversorGIF = ConversorGIF;
})(window);
