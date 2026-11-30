/* =========================================================
   D-Utils · Conversor Base Abstracto (Imagen -> WebP)
   Define el contrato y la lógica compartida para todos los
   conversores de formato en pages/image-to-webp/converters/
   ========================================================= */
(function (global) {
  "use strict";

  var ns = (global.DUtilsImageWebp = global.DUtilsImageWebp || {});

  /**
   * Clase base para conversores de imagen a WebP (instanciar directamente para formatos nativos).
   * @param {Object} config
   */
  function ConversorBase(config) {
    config = config || {};
    this.id = config.id || "base";
    this.nombre = config.nombre || "Imagen";
    this.extensiones = config.extensiones || [];
    this.mimes = config.mimes || [];
    this.soportaAlfa = !!config.soportaAlfa;
    this.permiteAmpliar = !!config.permiteAmpliar;
  }

  /**
   * Comprueba si este conversor puede manejar el archivo o URL indicado.
   */
  ConversorBase.prototype.puedeManejar = function (nombreOUrl, mime) {
    return global.DUtilsConversor.puedeManejar(this, nombreOUrl, mime);
  };

  /**
   * Calcula las dimensiones finales respetando la relación de aspecto.
   * En formatos raster nunca amplía respecto al original.
   */
  ConversorBase.prototype.calcularDimensiones = function (origW, origH, opciones) {
    opciones = opciones || {};
    var modo = opciones.modoDimension || "original";
    var valor = Number(opciones.valorDimension);

    if (!origW || !origH) return { ancho: 512, alto: 512 };

    if (modo === "ancho" && isFinite(valor) && valor > 0) {
      var objetivoAncho = Math.max(16, Math.round(valor));
      var w = this.permiteAmpliar ? objetivoAncho : Math.min(origW, objetivoAncho);
      var h = Math.max(1, Math.round(origH * (w / origW)));
      return { ancho: w, alto: h };
    }

    if (modo === "alto" && isFinite(valor) && valor > 0) {
      var objetivoAlto = Math.max(16, Math.round(valor));
      var altoObj = this.permiteAmpliar ? objetivoAlto : Math.min(origH, objetivoAlto);
      var anchoObj = Math.max(1, Math.round(origW * (altoObj / origH)));
      return { ancho: anchoObj, alto: altoObj };
    }

    return { ancho: origW, alto: origH };
  };

  /**
   * Carga un HTMLImageElement a partir de una URL (ObjectURL o remota con CORS).
   */
  ConversorBase.prototype.cargarElementoImagen = function (urlFuente) {
    var self = this;
    return new Promise(function (resolve, reject) {
      var img = new Image();
      if (!/^blob:|^data:/i.test(urlFuente)) {
        img.crossOrigin = "anonymous";
      }

      var terminado = false;
      var timer = setTimeout(function () {
        if (terminado) return;
        terminado = true;
        reject(new Error("Tiempo de espera agotado al cargar la imagen (" + self.nombre + ")."));
      }, 20000);

      img.onload = function () {
        if (terminado) return;
        terminado = true;
        clearTimeout(timer);
        var w = img.naturalWidth || img.width || 0;
        var h = img.naturalHeight || img.height || 0;
        if (!w || !h) {
          reject(new Error("No se pudieron leer las dimensiones de la imagen " + self.nombre + "."));
          return;
        }
        resolve({
          recurso: img,
          ancho: w,
          alto: h,
          cerrar: function () {}
        });
      };

      img.onerror = function () {
        if (terminado) return;
        terminado = true;
        clearTimeout(timer);
        reject(new Error(self.mensajeErrorFormato()));
      };

      img.src = urlFuente;
    });
  };

  /**
   * Carga y decodifica la imagen desde un Blob/File o URL respetando orientación EXIF.
   */
  ConversorBase.prototype.cargarImagen = async function (fuente) {
    var self = this;
    if (fuente && typeof fuente !== "string" && typeof createImageBitmap === "function") {
      try {
        var bitmap = await createImageBitmap(fuente, { imageOrientation: "from-image" });
        return {
          recurso: bitmap,
          ancho: bitmap.width,
          alto: bitmap.height,
          cerrar: function () {
            try { bitmap.close(); } catch (e) {}
          }
        };
      } catch (e) {
        // Fallback a <img> si createImageBitmap falla con algún subformato
      }
    }

    if (typeof fuente === "string") {
      return self.cargarElementoImagen(fuente);
    }

    var objUrl = URL.createObjectURL(fuente);
    try {
      var info = await self.cargarElementoImagen(objUrl);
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

  ConversorBase.prototype.mensajeErrorFormato = function () {
    return "Tu navegador no pudo decodificar esta imagen " + this.nombre +
      " (formato dañado, no soportado o bloqueado por CORS).";
  };

  /**
   * Reducción progresiva en mitades sucesivas para evitar aliasing cuando
   * la imagen de salida es mucho menor que la original.
   */
  function dibujarEscalado(recurso, origW, origH, destW, destH, fondoColor) {
    return global.DUtilsConversor.escalarProgresivo(recurso, origW, origH, destW, destH, fondoColor);
  }

  function canvasAWebpBlob(canvas, calidad) {
    return new Promise(function (resolve, reject) {
      if (!canvas || typeof canvas.toBlob !== "function") {
        reject(new Error("Tu navegador no soporta la exportación de Canvas a WebP."));
        return;
      }
      canvas.toBlob(function (blob) {
        if (!blob) {
          reject(new Error("No se pudo generar el archivo WebP."));
          return;
        }
        if (blob.type && blob.type !== "image/webp") {
          reject(new Error("Este navegador no soporta codificar imágenes en formato WebP."));
          return;
        }
        resolve(blob);
      }, "image/webp", calidad);
    });
  }

  /**
   * Flujo completo de conversión de una imagen a WebP.
   * @param {Blob|File|string} fuente
   * @param {Object} opciones
   * @returns {Promise<{blob: Blob, ancho: number, alto: number, anchoOriginal: number, altoOriginal: number}>}
   */
  ConversorBase.prototype.convertir = async function (fuente, opciones) {
    opciones = opciones || {};
    var info = await this.cargarImagen(fuente);
    try {
      var dims = this.calcularDimensiones(info.ancho, info.alto, opciones);
      var preservarAlfa = !!(opciones.transparencia && this.soportaAlfa);
      var fondo = preservarAlfa ? null : (opciones.colorFondo || "#ffffff");

      var calidadParam;
      if (opciones.modoCalidad === "maxima") {
        calidadParam = 1;
      } else {
        var q = Number(opciones.calidad);
        if (!isFinite(q)) q = 85;
        calidadParam = Math.min(1, Math.max(0.01, q / 100));
      }

      var canvas = dibujarEscalado(info.recurso, info.ancho, info.alto, dims.ancho, dims.alto, fondo);
      var blob = await canvasAWebpBlob(canvas, calidadParam);

      return {
        blob: blob,
        ancho: dims.ancho,
        alto: dims.alto,
        anchoOriginal: info.ancho,
        altoOriginal: info.alto
      };
    } finally {
      if (typeof info.cerrar === "function") {
        info.cerrar();
      }
    }
  };

  ns.ConversorBase = ConversorBase;
})(window);
