/* =========================================================
   D-Utils · Conversor Genérico y Registro de Conversores
   Cubre AVIF, BMP, ICO, WebP y cualquier imagen nativa del navegador
   ========================================================= */
(function (global) {
  "use strict";

  var ns = (global.DUtilsImageWebp = global.DUtilsImageWebp || {});
  var Base = ns.ConversorBase;

  function ConversorGenerico() {
    Base.call(this, {
      id: "generico",
      nombre: "Imagen",
      extensiones: [".avif", ".bmp", ".ico", ".webp", ".tif", ".tiff"],
      mimes: ["image/"],
      soportaAlfa: true
    });
  }

  ConversorGenerico.prototype = Object.create(Base.prototype);
  ConversorGenerico.prototype.constructor = ConversorGenerico;

  ns.ConversorGenerico = ConversorGenerico;

  ns.RegistroConversores = global.DUtilsConversor.crearRegistro([
    {
      id: "png",
      nombre: "PNG",
      extensiones: [".png"],
      mimes: ["image/png"],
      soportaAlfa: true
    },
    {
      id: "jpg",
      nombre: "JPG",
      extensiones: [".jpg", ".jpeg", ".jfif"],
      mimes: ["image/jpeg", "image/jpg"],
      soportaAlfa: false
    },
    {
      id: "gif",
      nombre: "GIF",
      extensiones: [".gif"],
      mimes: ["image/gif"],
      soportaAlfa: true
    },
    new ns.ConversorSVG(),
    new ConversorGenerico()
  ], Base);
})(window);
