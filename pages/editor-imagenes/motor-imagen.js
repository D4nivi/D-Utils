/* =========================================================
   D-Utils · Editor de imágenes · Motor de Imagen y Operaciones
   - Carga local 100% cliente (PNG, JPG, WebP, GIF, BMP)
   - Historial unificado (imagen base + capa de anotaciones)
   - Operaciones geométricas: rotar ±90°, reflejar, voltear,
     redimensionar y recortar con aplanado previo opcional
   - Exportación en resolución nativa a PNG, JPG y WebP
   ========================================================= */
(function (global) {
  "use strict";

  var MAX_HISTORIAL = 30;
  var MAX_LADO_CANVAS = 12000;

  var estado = {
    cargada: false,
    nombreArchivo: "imagen.png",
    tipoOriginal: "image/png",
    lienzoOriginal: null,
    lienzoBase: null,
    anotaciones: [],
    siguienteNumero: 1,
    historialDeshacer: [],
    historialRehacer: []
  };

  function crearLienzo(ancho, alto) {
    var c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(ancho));
    c.height = Math.max(1, Math.round(alto));
    return c;
  }

  function clonarLienzo(origen) {
    var copia = crearLienzo(origen.width, origen.height);
    var ctx = copia.getContext("2d");
    ctx.drawImage(origen, 0, 0);
    return copia;
  }

  function clonarAnotaciones(lista) {
    return JSON.parse(JSON.stringify(lista || []));
  }

  function crearInstantanea(copiarLienzo) {
    return {
      lienzo: copiarLienzo ? clonarLienzo(estado.lienzoBase) : estado.lienzoBase,
      anotaciones: clonarAnotaciones(estado.anotaciones),
      siguienteNumero: estado.siguienteNumero
    };
  }

  function guardarEstadoEnHistorial(copiarLienzo) {
    if (!estado.cargada || !estado.lienzoBase) return;
    estado.historialDeshacer.push(crearInstantanea(!!copiarLienzo));
    if (estado.historialDeshacer.length > MAX_HISTORIAL) {
      estado.historialDeshacer.shift();
    }
    estado.historialRehacer = [];
  }

  function restaurarInstantanea(snap) {
    estado.lienzoBase = snap.lienzo;
    estado.anotaciones = clonarAnotaciones(snap.anotaciones);
    estado.siguienteNumero = snap.siguienteNumero || 1;
  }

  function cargarArchivo(archivo) {
    return new Promise(function (resolve, reject) {
      if (!archivo) {
        reject(new Error("No se proporcionó ningún archivo."));
        return;
      }

      var url = URL.createObjectURL(archivo);
      var img = new Image();

      img.onload = function () {
        try {
          var w = img.naturalWidth || img.width;
          var h = img.naturalHeight || img.height;
          if (!w || !h) {
            throw new Error("La imagen no tiene dimensiones válidas.");
          }

          var lienzo = crearLienzo(w, h);
          var ctx = lienzo.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);

          estado.cargada = true;
          estado.nombreArchivo = archivo.name || "imagen.png";
          estado.tipoOriginal = archivo.type || "image/png";
          estado.lienzoOriginal = clonarLienzo(lienzo);
          estado.lienzoBase = lienzo;
          estado.anotaciones = [];
          estado.siguienteNumero = 1;
          estado.historialDeshacer = [];
          estado.historialRehacer = [];

          URL.revokeObjectURL(url);
          resolve({
            ancho: w,
            alto: h,
            nombre: estado.nombreArchivo
          });
        } catch (err) {
          URL.revokeObjectURL(url);
          reject(err);
        }
      };

      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error("No se pudo decodificar la imagen seleccionada."));
      };

      img.src = url;
    });
  }

  /**
   * Devuelve un lienzo listo para aplicar una operación geométrica:
   * si hay anotaciones activas, las hornea primero sobre una copia.
   */
  function prepararLienzoParaOperacion(renderAnotacionesFn) {
    var base = clonarLienzo(estado.lienzoBase);
    if (estado.anotaciones.length > 0 && typeof renderAnotacionesFn === "function") {
      var ctx = base.getContext("2d");
      renderAnotacionesFn(ctx, estado.anotaciones, null);
    }
    return base;
  }

  function aplicarResultadoGeometrico(nuevoLienzo, renderAnotacionesFn) {
    // Guardamos el estado actual intacto (con sus anotaciones editables) antes de mutar
    estado.historialDeshacer.push(crearInstantanea(false));
    if (estado.historialDeshacer.length > MAX_HISTORIAL) {
      estado.historialDeshacer.shift();
    }
    estado.historialRehacer = [];

    estado.lienzoBase = nuevoLienzo;
    estado.anotaciones = [];
    // Mantener el contador o resetear? Mantenemos el contador si el usuario sigue anotando
  }

  function rotar(grados, renderAnotacionesFn) {
    if (!estado.cargada) return;
    var origen = prepararLienzoParaOperacion(renderAnotacionesFn);
    var w = origen.width;
    var h = origen.height;
    var normalizado = ((grados % 360) + 360) % 360;
    var destino = (normalizado === 90 || normalizado === 270)
      ? crearLienzo(h, w)
      : crearLienzo(w, h);
    var ctx = destino.getContext("2d");

    ctx.save();
    ctx.translate(destino.width / 2, destino.height / 2);
    ctx.rotate((normalizado * Math.PI) / 180);
    ctx.drawImage(origen, -w / 2, -h / 2);
    ctx.restore();

    aplicarResultadoGeometrico(destino, renderAnotacionesFn);
  }

  function reflejarHorizontal(renderAnotacionesFn) {
    if (!estado.cargada) return;
    var origen = prepararLienzoParaOperacion(renderAnotacionesFn);
    var destino = crearLienzo(origen.width, origen.height);
    var ctx = destino.getContext("2d");

    ctx.save();
    ctx.translate(destino.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(origen, 0, 0);
    ctx.restore();

    aplicarResultadoGeometrico(destino, renderAnotacionesFn);
  }

  function voltearVertical(renderAnotacionesFn) {
    if (!estado.cargada) return;
    var origen = prepararLienzoParaOperacion(renderAnotacionesFn);
    var destino = crearLienzo(origen.width, origen.height);
    var ctx = destino.getContext("2d");

    ctx.save();
    ctx.translate(0, destino.height);
    ctx.scale(1, -1);
    ctx.drawImage(origen, 0, 0);
    ctx.restore();

    aplicarResultadoGeometrico(destino, renderAnotacionesFn);
  }

  function redimensionar(nuevoAncho, nuevoAlto, renderAnotacionesFn) {
    if (!estado.cargada) return false;
    var w = Math.max(1, Math.min(MAX_LADO_CANVAS, Math.round(Number(nuevoAncho) || 0)));
    var h = Math.max(1, Math.min(MAX_LADO_CANVAS, Math.round(Number(nuevoAlto) || 0)));
    if (!w || !h) return false;
    if (w === estado.lienzoBase.width && h === estado.lienzoBase.height && estado.anotaciones.length === 0) {
      return false;
    }

    var origen = prepararLienzoParaOperacion(renderAnotacionesFn);
    var destino = crearLienzo(w, h);
    var ctx = destino.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(origen, 0, 0, w, h);

    aplicarResultadoGeometrico(destino, renderAnotacionesFn);
    return true;
  }

  function recortar(x, y, ancho, alto, renderAnotacionesFn) {
    if (!estado.cargada) return false;
    var maxW = estado.lienzoBase.width;
    var maxH = estado.lienzoBase.height;

    var rx = Math.max(0, Math.min(maxW - 1, Math.round(x)));
    var ry = Math.max(0, Math.min(maxH - 1, Math.round(y)));
    var rw = Math.max(1, Math.min(maxW - rx, Math.round(ancho)));
    var rh = Math.max(1, Math.min(maxH - ry, Math.round(alto)));

    if (rw < 1 || rh < 1) return false;

    var origen = prepararLienzoParaOperacion(renderAnotacionesFn);
    var destino = crearLienzo(rw, rh);
    var ctx = destino.getContext("2d");
    ctx.drawImage(origen, rx, ry, rw, rh, 0, 0, rw, rh);

    aplicarResultadoGeometrico(destino, renderAnotacionesFn);
    return true;
  }

  function restablecerOriginal() {
    if (!estado.cargada || !estado.lienzoOriginal) return false;
    guardarEstadoEnHistorial(false);
    estado.lienzoBase = clonarLienzo(estado.lienzoOriginal);
    estado.anotaciones = [];
    estado.siguienteNumero = 1;
    return true;
  }

  function deshacer() {
    if (estado.historialDeshacer.length === 0) return false;
    estado.historialRehacer.push(crearInstantanea(false));
    var anterior = estado.historialDeshacer.pop();
    restaurarInstantanea(anterior);
    return true;
  }

  function rehacer() {
    if (estado.historialRehacer.length === 0) return false;
    estado.historialDeshacer.push(crearInstantanea(false));
    var siguiente = estado.historialRehacer.pop();
    restaurarInstantanea(siguiente);
    return true;
  }

  function exportarBlob(formato, calidadPct, renderAnotacionesFn) {
    return new Promise(function (resolve, reject) {
      if (!estado.cargada || !estado.lienzoBase) {
        reject(new Error("No hay imagen cargada."));
        return;
      }

      var fmt = String(formato || "png").toLowerCase();
      var mime = "image/png";
      if (fmt === "jpeg" || fmt === "jpg") mime = "image/jpeg";
      else if (fmt === "webp") mime = "image/webp";

      var salida = crearLienzo(estado.lienzoBase.width, estado.lienzoBase.height);
      var ctx = salida.getContext("2d");

      // JPEG no soporta transparencia: rellenar fondo blanco antes de componer
      if (mime === "image/jpeg") {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, salida.width, salida.height);
      }

      ctx.drawImage(estado.lienzoBase, 0, 0);
      if (estado.anotaciones.length > 0 && typeof renderAnotacionesFn === "function") {
        renderAnotacionesFn(ctx, estado.anotaciones, null);
      }

      var calidad = Math.max(0.1, Math.min(1, (Number(calidadPct) || 92) / 100));
      salida.toBlob(function (blob) {
        if (!blob) {
          reject(new Error("No se pudo generar el archivo de imagen."));
          return;
        }
        resolve(blob);
      }, mime, mime === "image/png" ? undefined : calidad);
    });
  }

  function obtenerNombreExportacion(formato) {
    var base = (estado.nombreArchivo || "imagen").replace(/\.[^.]+$/, "");
    var ext = formato === "jpeg" ? "jpg" : (formato || "png");
    return base + "_editada." + ext;
  }

  global.DUtilsEditorMotor = {
    estado: estado,
    cargarArchivo: cargarArchivo,
    guardarEstadoEnHistorial: guardarEstadoEnHistorial,
    rotar: rotar,
    reflejarHorizontal: reflejarHorizontal,
    voltearVertical: voltearVertical,
    redimensionar: redimensionar,
    recortar: recortar,
    restablecerOriginal: restablecerOriginal,
    deshacer: deshacer,
    rehacer: rehacer,
    exportarBlob: exportarBlob,
    obtenerNombreExportacion: obtenerNombreExportacion,
    clonarAnotaciones: clonarAnotaciones
  };
})(window);
