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

  var listaConversores = [
    new ns.ConversorPNG(),
    new ns.ConversorJPG(),
    new ns.ConversorGIF(),
    new ns.ConversorSVG(),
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
