/* =========================================================
   D-Utils · Conversor JPG / JPEG a WebP
   ========================================================= */
(function (global) {
  "use strict";

  var ns = (global.DUtilsImageWebp = global.DUtilsImageWebp || {});
  var Base = ns.ConversorBase;

  function ConversorJPG() {
    Base.call(this, {
      id: "jpg",
      nombre: "JPG",
      extensiones: [".jpg", ".jpeg", ".jfif"],
      mimes: ["image/jpeg", "image/jpg"],
      soportaAlfa: false
    });
  }

  ConversorJPG.prototype = Object.create(Base.prototype);
  ConversorJPG.prototype.constructor = ConversorJPG;

  ns.ConversorJPG = ConversorJPG;
})(window);
