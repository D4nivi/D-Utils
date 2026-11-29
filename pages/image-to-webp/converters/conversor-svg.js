/* =========================================================
   D-Utils · Conversor SVG a WebP
   Lee dimensiones intrínsecas / viewBox y permite rasterizar
   a resoluciones mayores sin deformar el gráfico vectorial.
   ========================================================= */
(function (global) {
  "use strict";

  var ns = (global.DUtilsImageWebp = global.DUtilsImageWebp || {});
  var Base = ns.ConversorBase;

  function ConversorSVG() {
    Base.call(this, {
      id: "svg",
      nombre: "SVG",
      extensiones: [".svg"],
      mimes: ["image/svg+xml"],
      soportaAlfa: true,
      permiteAmpliar: true
    });
  }

  ConversorSVG.prototype = Object.create(Base.prototype);
  ConversorSVG.prototype.constructor = ConversorSVG;

  function parsearDimensionesSvg(textoSvg) {
    try {
      var parser = new DOMParser();
      var doc = parser.parseFromString(textoSvg, "image/svg+xml");
      var svg = doc && doc.documentElement;
      if (!svg || svg.nodeName.toLowerCase() !== "svg") return null;

      var wAttr = parseFloat(svg.getAttribute("width"));
      var hAttr = parseFloat(svg.getAttribute("height"));
      var vb = (svg.getAttribute("viewBox") || "").trim().split(/[\s,]+/);

      var w = isFinite(wAttr) && wAttr > 0 ? wAttr : 0;
      var h = isFinite(hAttr) && hAttr > 0 ? hAttr : 0;

      if ((!w || !h) && vb.length === 4) {
        var vbw = parseFloat(vb[2]);
        var vbh = parseFloat(vb[3]);
        if (isFinite(vbw) && vbw > 0 && isFinite(vbh) && vbh > 0) {
          if (!w && !h) {
            w = vbw;
            h = vbh;
          } else if (!w) {
            w = h * (vbw / vbh);
          } else if (!h) {
            h = w * (vbh / vbw);
          }
        }
      }

      if (!w || !h) return null;
      return {
        ancho: Math.max(1, Math.round(w)),
        alto: Math.max(1, Math.round(h))
      };
    } catch (e) {
      return null;
    }
  }

  ConversorSVG.prototype.cargarImagen = async function (fuente) {
    if (typeof fuente === "string") {
      return this.cargarElementoImagen(fuente);
    }

    var dimsSvg = null;
    if (typeof fuente.text === "function") {
      try {
        var texto = await fuente.text();
        dimsSvg = parsearDimensionesSvg(texto);
      } catch (e) {}
    }

    var objUrl = URL.createObjectURL(fuente);
    try {
      var info = await this.cargarElementoImagen(objUrl);
      if (dimsSvg && dimsSvg.ancho > 0 && dimsSvg.alto > 0) {
        info.ancho = dimsSvg.ancho;
        info.alto = dimsSvg.alto;
      }
      var cerrarOrig = info.cerrar;
      info.cerrar = function () {
        cerrarOrig();
        URL.revokeObjectURL(objUrl);
      };
      return info;
    } catch (err) {
      URL.revokeObjectURL(objUrl);
      throw err;
    }
  };

  ns.ConversorSVG = ConversorSVG;
})(window);
