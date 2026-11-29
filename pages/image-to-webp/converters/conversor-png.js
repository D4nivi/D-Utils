/* =========================================================
   D-Utils · Conversor PNG a WebP
   ========================================================= */
(function (global) {
  "use strict";

  var ns = (global.DUtilsImageWebp = global.DUtilsImageWebp || {});
  var Base = ns.ConversorBase;

  function ConversorPNG() {
    Base.call(this, {
      id: "png",
      nombre: "PNG",
      extensiones: [".png"],
      mimes: ["image/png"],
      soportaAlfa: true
    });
  }

  ConversorPNG.prototype = Object.create(Base.prototype);
  ConversorPNG.prototype.constructor = ConversorPNG;

  ns.ConversorPNG = ConversorPNG;
})(window);
