/* =========================================================
   D-Utils · Registro y Utilidades Comunes para Conversores
   window.DUtilsConversor:
   - puedeManejar(conversor, nombreOUrl, mime)
   - crearRegistro(definiciones, ConversorBase)
   - leerFourCC(vista, offset)
   - escalarProgresivo(recurso, origW, origH, destW, destH, fondoColor)
   ========================================================= */
(function (global) {
  "use strict";
  if (global.DUtilsConversor && global.DUtilsConversor._inicializado) return;

  function puedeManejar(instancia, nombreOUrl, mime) {
    if (!instancia) return false;
    var m = (mime || "").toLowerCase();
    var mimes = instancia.mimes || [];
    if (m && mimes.some(function (x) { return m.indexOf(x) !== -1; })) {
      return true;
    }
    var limpio = (nombreOUrl || "").split("?")[0].split("#")[0].toLowerCase();
    var extensiones = instancia.extensiones || [];
    return extensiones.some(function (ext) {
      return limpio.slice(-ext.length) === ext;
    });
  }

  /**
   * Crea un registro homogéneo de conversores a partir de instancias y/o
   * definiciones declarativas { id, nombre, extensiones, mimes, ... }.
   */
  function crearRegistro(entradas, ConstructorBase) {
    var lista = (entradas || []).map(function (item) {
      if (item && typeof item.puedeManejar === "function") {
        return item;
      }
      if (typeof ConstructorBase === "function") {
        return new ConstructorBase(item);
      }
      return item;
    }).filter(Boolean);

    return {
      obtenerPara: function (nombreOUrl, mime) {
        for (var i = 0; i < lista.length; i++) {
          if (lista[i].puedeManejar(nombreOUrl, mime)) {
            return lista[i];
          }
        }
        return lista[lista.length - 1] || null;
      },
      listar: function () {
        return lista.slice();
      }
    };
  }

  function leerFourCC(vista, offset) {
    return String.fromCharCode(
      vista.getUint8(offset),
      vista.getUint8(offset + 1),
      vista.getUint8(offset + 2),
      vista.getUint8(offset + 3)
    );
  }

  function crearCanvas(w, h) {
    var canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    return canvas;
  }

  /**
   * Reducción progresiva en mitades sucesivas para evitar aliasing
   * cuando las dimensiones de destino son mucho menores que las de origen.
   */
  function escalarProgresivo(recurso, origW, origH, destW, destH, fondoColor) {
    var fuenteActual = recurso;
    var wActual = origW;
    var hActual = origH;

    while (wActual / 2 > destW && hActual / 2 > destH) {
      var nw = Math.max(1, Math.floor(wActual / 2));
      var nh = Math.max(1, Math.floor(hActual / 2));
      var paso = crearCanvas(nw, nh);
      var pctx = paso.getContext("2d");
      pctx.imageSmoothingEnabled = true;
      pctx.imageSmoothingQuality = "high";
      pctx.drawImage(fuenteActual, 0, 0, nw, nh);
      fuenteActual = paso;
      wActual = nw;
      hActual = nh;
    }

    var finalCanvas = crearCanvas(destW, destH);
    var ctx = finalCanvas.getContext("2d");
    if (fondoColor) {
      ctx.fillStyle = fondoColor;
      ctx.fillRect(0, 0, destW, destH);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(fuenteActual, 0, 0, destW, destH);
    return finalCanvas;
  }

  global.DUtilsConversor = {
    _inicializado: true,
    puedeManejar: puedeManejar,
    crearRegistro: crearRegistro,
    leerFourCC: leerFourCC,
    escalarProgresivo: escalarProgresivo
  };
})(window);
