/* =========================================================
   D-Utils · Recortar imágenes · Lógica de la Herramienta
   pages/recortar/recortar.js
   ========================================================= */
(function () {
  "use strict";

  var AREA_OBJETIVO = 1000 * 1000;
  var LADO_MAXIMO = 1200;
  var CALIDAD_SALIDA = 0.98;
  var SUFIJO = "_recortada";

  var FORMATOS_MIME = {
    "image/jpeg": { mimeSalida: "image/jpeg", ext: ".jpg", calidad: CALIDAD_SALIDA },
    "image/png": { mimeSalida: "image/png", ext: ".png", calidad: undefined },
    "image/webp": { mimeSalida: "image/png", ext: ".png", calidad: undefined }
  };

  var $ = function (id) {
    return document.getElementById(id);
  };
  var resultados = []; // { nombre, blob }
  var usados = new Set();
  var dropzone = null;

  function mostrarError(mensaje) {
    var caja = $("aviso-error");
    var texto = $("aviso-error-texto");
    if (!caja || !texto) return;
    if (!mensaje) {
      caja.classList.add("oculto");
      texto.textContent = "";
      return;
    }
    texto.textContent = mensaje;
    caja.classList.remove("oculto");
  }

  // ---------- Algoritmo ----------

  function calcularBbox(data, w, h, umbral) {
    var minX = w, minY = h, maxX = -1, maxY = -1;
    for (var y = 0; y < h; y++) {
      var i = y * w * 4;
      for (var x = 0; x < w; x++, i += 4) {
        var r = 255 - data[i];
        var g = 255 - data[i + 1];
        var b = 255 - data[i + 2];
        var m = Math.max(Math.abs(r), Math.abs(g), Math.abs(b));
        if (m > umbral) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return null; // imagen totalmente blanca
    return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
  }

  function calcularEscala(w, h) {
    return Math.min(1, Math.sqrt(AREA_OBJETIVO / (w * h)), LADO_MAXIMO / Math.max(w, h));
  }

  function lienzo(w, h) {
    var c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  async function procesarBitmap(bitmap, margen, umbral) {
    var w = bitmap.width;
    var h = bitmap.height;
    var base = lienzo(w, h);
    var ctx = base.getContext("2d", { willReadFrequently: true });
    ctx.fillStyle = "#fff"; // la transparencia se compone sobre blanco
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0);

    var bbox = calcularBbox(ctx.getImageData(0, 0, w, h).data, w, h, umbral);
    if (!bbox) return null;

    var recorte = lienzo(bbox.w, bbox.h);
    recorte.getContext("2d").drawImage(base, bbox.x, bbox.y, bbox.w, bbox.h, 0, 0, bbox.w, bbox.h);

    var escala = calcularEscala(bbox.w, bbox.h);
    if (escala < 1) {
      recorte = window.DUtilsConversor.escalarProgresivo(
        recorte,
        bbox.w,
        bbox.h,
        Math.max(1, Math.round(bbox.w * escala)),
        Math.max(1, Math.round(bbox.h * escala))
      );
    }

    // El margen se añade DESPUÉS de reescalar: son exactamente `margen` px finales.
    var final = lienzo(recorte.width + 2 * margen, recorte.height + 2 * margen);
    var fctx = final.getContext("2d");
    fctx.fillStyle = "#fff";
    fctx.fillRect(0, 0, final.width, final.height);
    fctx.drawImage(recorte, margen, margen);
    return final;
  }

  function aBlob(canvas, mime, calidad) {
    return new Promise(function (ok, ko) {
      canvas.toBlob(
        function (b) {
          if (b) ok(b);
          else ko(new Error("no se pudo codificar la imagen"));
        },
        mime,
        calidad
      );
    });
  }

  function normalizarMime(mime) {
    var m = (mime || "").split(";")[0].trim().toLowerCase();
    return m === "image/jpg" ? "image/jpeg" : m;
  }

  function inferirMimePorNombre(nombreOUrl) {
    var limpio = (nombreOUrl || "").split("?")[0].split("#")[0].toLowerCase();
    if (/\.png$/.test(limpio)) return "image/png";
    if (/\.webp$/.test(limpio)) return "image/webp";
    if (/\.jpe?g$/.test(limpio)) return "image/jpeg";
    return "";
  }

  // ---------- Entrada: archivos y URLs ----------

  function nombreUnico(base) {
    var n = base;
    var i = 2;
    while (usados.has(n)) n = base + "_" + i++;
    usados.add(n);
    return n;
  }

  function partirNombre(nombre) {
    var i = nombre.lastIndexOf(".");
    return i > 0 ? nombre.slice(0, i) : nombre;
  }

  async function procesarBlob(blob, nombreBase, mime, margen, umbral) {
    var mimeNorm = normalizarMime(mime);
    var cfg = FORMATOS_MIME[mimeNorm];
    if (!cfg) {
      throw new Error("formato no soportado (" + (mime || "desconocido") + ")");
    }
    var bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" });
    try {
      var canvas = await procesarBitmap(bitmap, margen, umbral);
      if (!canvas) return { aviso: "imagen totalmente blanca, se omite" };
      var salida = await aBlob(canvas, cfg.mimeSalida, cfg.calidad);
      var tipoSalida = normalizarMime(salida.type);
      var ext = (FORMATOS_MIME[tipoSalida] && FORMATOS_MIME[tipoSalida].ext) || cfg.ext;
      return {
        blob: salida,
        nombre: nombreUnico(nombreBase) + SUFIJO + ext,
        w: canvas.width,
        h: canvas.height
      };
    } finally {
      bitmap.close();
    }
  }

  function leerOpciones() {
    mostrarError("");
    var margen = parseInt($("margen").value, 10);
    var umbral = parseInt($("umbral").value, 10);
    if (!(margen >= 0)) {
      mostrarError("El margen no puede ser negativo.");
      return null;
    }
    if (!(umbral >= 0 && umbral <= 254)) {
      mostrarError("El umbral debe estar entre 0 y 254.");
      return null;
    }
    return { margen: margen, umbral: umbral };
  }

  function nombreDesdeUrl(url) {
    try {
      var ruta = new URL(url).pathname;
      var f = decodeURIComponent(ruta.split("/").pop() || "");
      return partirNombre(f) || "imagen";
    } catch (e) {
      return "imagen";
    }
  }

  async function lote(tareas) {
    var op = leerOpciones();
    if (!op) return;
    var hechas = 0;
    for (var i = 0; i < tareas.length; i++) {
      $("estado").textContent = "Procesando " + (++hechas) + " de " + tareas.length + "…";
      try {
        var r = await tareas[i](op);
        if (r.aviso) anadirTarjeta({ titulo: r.etiqueta, error: r.aviso });
        else anadirResultado(r);
      } catch (e) {
        anadirTarjeta({ titulo: e.etiqueta || "Error", error: e.message });
      }
      await new Promise(function (r) { setTimeout(r); }); // deja respirar a la interfaz
    }
    $("estado").textContent = resultados.length + " imagen(es) listas";
  }

  function procesarFicheros(lista) {
    var ficheros = Array.from(lista).filter(function (f) {
      var mime = normalizarMime(f.type);
      return !!FORMATOS_MIME[mime] || !!inferirMimePorNombre(f.name);
    });
    if (!ficheros.length) {
      $("estado").textContent = "No hay JPG, PNG ni WebP en la selección.";
      return;
    }
    lote(ficheros.map(function (f) {
      return async function (op) {
        var mime = normalizarMime(f.type);
        if (!FORMATOS_MIME[mime]) {
          mime = inferirMimePorNombre(f.name);
        }
        try {
          var r = await procesarBlob(f, partirNombre(f.name), mime, op.margen, op.umbral);
          if (r.aviso) r.etiqueta = f.name;
          return r;
        } catch (e) {
          e.etiqueta = f.name;
          throw e;
        }
      };
    }));
  }

  function procesarUrls() {
    var lineas = $("urls").value.split(/\r?\n/).map(function (l) {
      return l.trim();
    }).filter(function (l) {
      return l && !l.startsWith("#");
    });
    var urls = Array.from(new Set(lineas));
    if (!urls.length) return;
    lote(urls.map(function (u) {
      return async function (op) {
        var etiqueta = nombreDesdeUrl(u);
        try {
          var resp;
          try {
            resp = await fetch(u);
          } catch (eNet) {
            throw new Error("el servidor no permite descargarla desde el navegador (CORS) o no responde");
          }
          if (!resp.ok) throw new Error("HTTP " + resp.status);
          var blob = await resp.blob();
          var mime = normalizarMime(resp.headers.get("content-type"));
          if (!mime || mime === "application/octet-stream") {
            mime = normalizarMime(blob.type) || inferirMimePorNombre(u);
          }
          var r = await procesarBlob(blob, etiqueta, mime, op.margen, op.umbral);
          if (r.aviso) r.etiqueta = etiqueta;
          return r;
        } catch (e) {
          e.etiqueta = etiqueta;
          throw e;
        }
      };
    }));
  }

  // ---------- Resultados ----------

  function anadirTarjeta(cfg) {
    var d = document.createElement("div");
    d.className = "item" + (cfg.error ? " err" : "");
    if (cfg.error) {
      d.innerHTML = '<div class="n"></div><div class="m"></div>';
      d.querySelector(".n").textContent = cfg.titulo;
      d.querySelector(".m").textContent = cfg.error;
    } else {
      d.innerHTML = '<div class="th patron-ajedrez"><img alt=""></div><div class="n"></div><div class="m"></div><a download>Descargar</a>';
      d.querySelector("img").src = cfg.url;
      d.querySelector(".n").textContent = cfg.nombre;
      d.querySelector(".m").textContent = cfg.w + "×" + cfg.h + " · " + window.DUtilsUtil.formatearTamano(cfg.bytes, { decimalesMB: 1 });
      var a = d.querySelector("a");
      a.href = cfg.url;
      a.download = cfg.nombre;
    }
    $("resultados").appendChild(d);
  }

  function anadirResultado(r) {
    resultados.push({ nombre: r.nombre, blob: r.blob });
    anadirTarjeta({
      url: URL.createObjectURL(r.blob),
      w: r.w,
      h: r.h,
      bytes: r.blob.size,
      nombre: r.nombre
    });
    $("btnZip").disabled = false;
    $("btnLimpiar").disabled = false;
  }

  function limpiar() {
    var imgs = $("resultados").querySelectorAll("img");
    for (var i = 0; i < imgs.length; i++) {
      if (imgs[i].src && imgs[i].src.indexOf("blob:") === 0) {
        URL.revokeObjectURL(imgs[i].src);
      }
    }
    $("resultados").innerHTML = "";
    resultados.length = 0;
    usados.clear();
    $("btnZip").disabled = true;
    $("btnLimpiar").disabled = true;
    $("estado").textContent = "";
    mostrarError("");
  }

  async function descargarZip() {
    if (!resultados.length) return;
    var zip = await window.DUtilsZip.crearZip(resultados);
    window.DUtilsUtil.descargarBlob(zip, "recortadas.zip", 10000);
  }

  // ---------- Inicialización ----------

  function iniciar() {
    dropzone = window.DUtilsDropzone.crear({
      contenedor: $("drop"),
      id: "drop",
      idInput: "fichero",
      accept: "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp",
      multiple: true,
      texto: "Arrastra imágenes aquí o <strong>haz clic para elegirlas</strong>",
      pista: "JPG, PNG y WebP, tantas como quieras",
      icono: "subir",
      soportaPegado: true,
      onArchivos: function (ficheros) {
        procesarFicheros(ficheros);
      }
    });

    $("btnUrls").addEventListener("click", procesarUrls);
    $("btnZip").addEventListener("click", descargarZip);
    $("btnLimpiar").addEventListener("click", limpiar);
    $("margen").addEventListener("input", function () { mostrarError(""); });
    $("umbral").addEventListener("input", function () { mostrarError(""); });

    window.addEventListener("beforeunload", function () {
      limpiar();
      if (dropzone && typeof dropzone.destruir === "function") {
        dropzone.destruir();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
