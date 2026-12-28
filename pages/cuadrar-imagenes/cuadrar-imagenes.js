/* =========================================================
   D-Utils · Cuadrar imágenes · Lógica de la Herramienta
   pages/cuadrar-imagenes/cuadrar-imagenes.js
   - Encuadra imágenes y logos en 1:1 con color de fondo
   - Detección automática del color del borde (respeta transparencia)
   - Extracción de colores principales de la imagen
   - Cuentagotas de precisión con lupa de píxeles 9×9
   - Soporte de lotes con colores individuales o globales y ZIP
   ========================================================= */
(function () {
  "use strict";

  var LADO_PREVIEW_MAX = 640;
  var LADO_MINIATURA = 120;
  var SUFIJO_SALIDA = "_cuadrada";
  var COLOR_DEFECTO = "#ffffff";

  var FORMATOS_SALIDA = {
    png: { mime: "image/png", ext: ".png", usaCalidad: false },
    jpeg: { mime: "image/jpeg", ext: ".jpg", usaCalidad: true },
    webp: { mime: "image/webp", ext: ".webp", usaCalidad: true }
  };

  var EXTENSIONES_ACEPTADAS = /\.(png|jpe?g|webp|gif|bmp|svg)$/i;

  var estado = {
    items: [],
    indiceActivo: -1,
    siguienteId: 1,
    detectarFondo: true,
    margenPct: 8,
    recortarAlfa: true,
    modoTamano: "auto",
    ladoFijo: 1000,
    formato: "png",
    calidad: 92,
    cuentagotasActivo: false,
    geoPreview: null,
    exportando: false
  };

  var dropzone = null;
  var dom = {};

  function $(id) {
    return document.getElementById(id);
  }

  // ---------- Utilidades de color ----------

  function limitar(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function rgbAHex(r, g, b) {
    var hr = limitar(Math.round(r), 0, 255).toString(16).padStart(2, "0");
    var hg = limitar(Math.round(g), 0, 255).toString(16).padStart(2, "0");
    var hb = limitar(Math.round(b), 0, 255).toString(16).padStart(2, "0");
    return "#" + hr + hg + hb;
  }

  function hexARgb(hex) {
    var limpio = normalizarHex(hex);
    if (!limpio) return { r: 255, g: 255, b: 255 };
    return {
      r: parseInt(limpio.slice(1, 3), 16),
      g: parseInt(limpio.slice(3, 5), 16),
      b: parseInt(limpio.slice(5, 7), 16)
    };
  }

  function normalizarHex(texto) {
    var s = String(texto || "").trim().replace(/^#/, "");
    if (/^[0-9a-fA-F]{3}$/.test(s)) {
      s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    }
    if (/^[0-9a-fA-F]{6}$/.test(s)) {
      return "#" + s.toLowerCase();
    }
    return null;
  }

  function distanciaRgb(a, b) {
    var dr = a.r - b.r;
    var dg = a.g - b.g;
    var db = a.b - b.b;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  }

  function mediana(lista) {
    if (!lista.length) return 255;
    lista.sort(function (a, b) { return a - b; });
    var mitad = Math.floor(lista.length / 2);
    return lista.length % 2 ? lista[mitad] : Math.round((lista[mitad - 1] + lista[mitad]) / 2);
  }

  function partirNombre(nombre) {
    var limpio = String(nombre || "imagen").trim();
    var idx = limpio.lastIndexOf(".");
    return idx > 0 ? limpio.slice(0, idx) : limpio;
  }

  function nombreDesdeUrl(url) {
    try {
      var ruta = new URL(url).pathname;
      var archivo = decodeURIComponent(ruta.split("/").pop() || "");
      return archivo || "imagen.png";
    } catch (e) {
      return "imagen.png";
    }
  }

  function esArchivoImagenValido(archivo) {
    if (!archivo) return false;
    var tipo = (archivo.type || "").toLowerCase();
    if (tipo.indexOf("image/") === 0) return true;
    return EXTENSIONES_ACEPTADAS.test(archivo.name || "");
  }

  // ---------- Avisos, iconos y sonido ----------

  function mostrarError(mensaje) {
    if (!dom.avisoError || !dom.avisoErrorTexto) return;
    if (!mensaje) {
      dom.avisoError.classList.add("oculto");
      dom.avisoErrorTexto.textContent = "";
      return;
    }
    dom.avisoErrorTexto.textContent = mensaje;
    dom.avisoError.classList.remove("oculto");
  }

  function notificar(mensaje, tipo) {
    if (window.DUtilsToast && typeof window.DUtilsToast.mostrar === "function") {
      window.DUtilsToast.mostrar(mensaje, tipo || "info");
    }
  }

  function sonido(tipo) {
    if (window.DUtilsUtil && typeof window.DUtilsUtil.reproducirSonido === "function") {
      window.DUtilsUtil.reproducirSonido(tipo || "click");
    }
  }

  function inyectarIconos() {
    if (!window.DUtilsIconos) return;
    var nodos = document.querySelectorAll("[data-icono]");
    for (var i = 0; i < nodos.length; i++) {
      var id = nodos[i].getAttribute("data-icono");
      var svg = typeof window.DUtilsIconos.obtener === "function"
        ? window.DUtilsIconos.obtener(id)
        : (window.DUtilsIconos[id] || "");
      if (svg) nodos[i].innerHTML = svg;
    }
  }

  // ---------- Decodificación y análisis de imagen ----------

  function crearLienzo(w, h, lecturaFrecuente) {
    var c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    if (lecturaFrecuente) {
      c.getContext("2d", { willReadFrequently: true });
    }
    return c;
  }

  function decodificarConImage(blob) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(blob);
      var img = new Image();
      img.onload = function () {
        try {
          var w = img.naturalWidth || img.width;
          var h = img.naturalHeight || img.height;
          if (!w || !h) throw new Error("Dimensiones inválidas.");
          var c = crearLienzo(w, h, true);
          c.getContext("2d", { willReadFrequently: true }).drawImage(img, 0, 0, w, h);
          URL.revokeObjectURL(url);
          resolve(c);
        } catch (err) {
          URL.revokeObjectURL(url);
          reject(err);
        }
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error("No se pudo decodificar la imagen."));
      };
      img.src = url;
    });
  }

  async function decodificarImagenALienzo(blob) {
    var esSvg = ((blob.type || "").toLowerCase().indexOf("svg") !== -1);
    if (!esSvg && typeof createImageBitmap === "function") {
      try {
        var bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" });
        try {
          var c = crearLienzo(bitmap.width, bitmap.height, true);
          c.getContext("2d", { willReadFrequently: true }).drawImage(bitmap, 0, 0);
          return c;
        } finally {
          if (typeof bitmap.close === "function") bitmap.close();
        }
      } catch (e) {
        return decodificarConImage(blob);
      }
    }
    return decodificarConImage(blob);
  }

  /**
   * Calcula la caja delimitadora de píxeles visibles (alpha > 8).
   */
  function calcularBboxAlfa(data, w, h) {
    var minX = w, minY = h, maxX = -1, maxY = -1;
    for (var y = 0; y < h; y++) {
      var fila = y * w * 4;
      for (var x = 0; x < w; x++) {
        if (data[fila + x * 4 + 3] > 8) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) {
      return { x: 0, y: 0, w: w, h: h };
    }
    return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
  }

  /**
   * Detecta si el perímetro de la imagen tiene un fondo opaco uniforme
   * (ej. logos rectangulares con fondo de color) o transparencia/silueta.
   */
  function detectarFondoBorde(data, w, h) {
    var esquinas = [
      [0, 0],
      [w - 1, 0],
      [0, h - 1],
      [w - 1, h - 1]
    ];
    var esquinasTransparentes = 0;
    for (var e = 0; e < esquinas.length; e++) {
      var idxE = (esquinas[e][1] * w + esquinas[e][0]) * 4;
      if (data[idxE + 3] < 200) esquinasTransparentes++;
    }

    var opacos = [];
    var totalMuestras = 0;
    var muestrasTransparentes = 0;
    var grosor = Math.min(2, Math.max(1, Math.floor(Math.min(w, h) / 4)));
    var pasoX = Math.max(1, Math.floor(w / 220));
    var pasoY = Math.max(1, Math.floor(h / 220));

    function registrarPixel(x, y) {
      var idx = (y * w + x) * 4;
      totalMuestras++;
      if (data[idx + 3] < 200) {
        muestrasTransparentes++;
      } else {
        opacos.push([data[idx], data[idx + 1], data[idx + 2]]);
      }
    }

    for (var gx = 0; gx < grosor; gx++) {
      for (var x = 0; x < w; x += pasoX) {
        registrarPixel(x, gx);
        if (h - 1 - gx !== gx) registrarPixel(x, h - 1 - gx);
      }
    }
    for (var gy = 0; gy < grosor; gy++) {
      for (var y = grosor; y < h - grosor; y += pasoY) {
        registrarPixel(gy, y);
        if (w - 1 - gy !== gy) registrarPixel(w - 1 - gy, y);
      }
    }

    var ratioTransparente = totalMuestras ? (muestrasTransparentes / totalMuestras) : 1;
    if (ratioTransparente >= 0.15 || esquinasTransparentes >= 3 || !opacos.length) {
      return {
        tieneFondoSolido: false,
        esTransparente: true,
        color: COLOR_DEFECTO,
        etiqueta: "Transparente → blanco"
      };
    }

    // Cuantización en cubos de paso 8 para encontrar el color dominante del borde
    var cubos = Object.create(null);
    var mejorClave = "";
    var mejorCuenta = 0;
    for (var i = 0; i < opacos.length; i++) {
      var p = opacos[i];
      var clave = (p[0] >> 3) + "," + (p[1] >> 3) + "," + (p[2] >> 3);
      var c = (cubos[clave] || 0) + 1;
      cubos[clave] = c;
      if (c > mejorCuenta) {
        mejorCuenta = c;
        mejorClave = clave;
      }
    }

    var partes = mejorClave.split(",");
    var semillaR = parseInt(partes[0], 10) * 8 + 4;
    var semillaG = parseInt(partes[1], 10) * 8 + 4;
    var semillaB = parseInt(partes[2], 10) * 8 + 4;

    var rs = [];
    var gs = [];
    var bs = [];
    var tolerancia = 18;
    for (var j = 0; j < opacos.length; j++) {
      var px = opacos[j];
      if (
        Math.abs(px[0] - semillaR) <= tolerancia &&
        Math.abs(px[1] - semillaG) <= tolerancia &&
        Math.abs(px[2] - semillaB) <= tolerancia
      ) {
        rs.push(px[0]);
        gs.push(px[1]);
        bs.push(px[2]);
      }
    }

    var cobertura = rs.length / totalMuestras;
    if (cobertura >= 0.58 && rs.length > 0) {
      var hexDetectado = rgbAHex(mediana(rs), mediana(gs), mediana(bs));
      return {
        tieneFondoSolido: true,
        esTransparente: false,
        color: hexDetectado,
        etiqueta: hexDetectado === COLOR_DEFECTO ? "Borde blanco" : ("Borde " + hexDetectado.toUpperCase())
      };
    }

    return {
      tieneFondoSolido: false,
      esTransparente: false,
      color: COLOR_DEFECTO,
      etiqueta: "Borde variado → blanco"
    };
  }

  /**
   * Extrae hasta 4 colores representativos de la imagen para ofrecer muestras rápidas.
   */
  function extraerPaletaImagen(lienzoOrigen, colorExcluido) {
    var maxLado = 64;
    var escala = Math.min(1, maxLado / Math.max(lienzoOrigen.width, lienzoOrigen.height));
    var mw = Math.max(1, Math.round(lienzoOrigen.width * escala));
    var mh = Math.max(1, Math.round(lienzoOrigen.height * escala));
    var mini = crearLienzo(mw, mh, true);
    var mctx = mini.getContext("2d", { willReadFrequently: true });
    mctx.drawImage(lienzoOrigen, 0, 0, mw, mh);

    var data = mctx.getImageData(0, 0, mw, mh).data;
    var cubos = Object.create(null);
    for (var i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 180) continue;
      var r = data[i];
      var g = data[i + 1];
      var b = data[i + 2];
      var clave = Math.floor(r / 24) + "," + Math.floor(g / 24) + "," + Math.floor(b / 24);
      if (!cubos[clave]) {
        cubos[clave] = { n: 0, sr: 0, sg: 0, sb: 0 };
      }
      cubos[clave].n++;
      cubos[clave].sr += r;
      cubos[clave].sg += g;
      cubos[clave].sb += b;
    }

    var ordenados = Object.keys(cubos).map(function (k) {
      var o = cubos[k];
      return {
        n: o.n,
        r: Math.round(o.sr / o.n),
        g: Math.round(o.sg / o.n),
        b: Math.round(o.sb / o.n)
      };
    }).sort(function (a, b) { return b.n - a.n; });

    var reservados = [
      { r: 255, g: 255, b: 255 },
      { r: 0, g: 0, b: 0 }
    ];
    if (colorExcluido) {
      reservados.push(hexARgb(colorExcluido));
    }

    var paleta = [];
    for (var j = 0; j < ordenados.length && paleta.length < 4; j++) {
      var cand = ordenados[j];
      var muyCerca = false;
      for (var rIdx = 0; rIdx < reservados.length; rIdx++) {
        if (distanciaRgb(cand, reservados[rIdx]) < 42) {
          muyCerca = true;
          break;
        }
      }
      if (!muyCerca) {
        reservados.push(cand);
        paleta.push(rgbAHex(cand.r, cand.g, cand.b));
      }
    }

    return paleta;
  }

  async function crearItemDesdeBlob(blob, nombreArchivo) {
    var lienzo = await decodificarImagenALienzo(blob);
    var ctx = lienzo.getContext("2d", { willReadFrequently: true });
    var w = lienzo.width;
    var h = lienzo.height;
    var data = ctx.getImageData(0, 0, w, h).data;

    var bboxAlfa = calcularBboxAlfa(data, w, h);
    var deteccion = detectarFondoBorde(data, w, h);
    var paleta = extraerPaletaImagen(lienzo, deteccion.tieneFondoSolido ? deteccion.color : null);

    var colorInicial = estado.detectarFondo ? deteccion.color : COLOR_DEFECTO;

    return {
      id: estado.siguienteId++,
      nombreOriginal: nombreArchivo || "imagen.png",
      nombreBase: partirNombre(nombreArchivo || "imagen.png"),
      lienzoOrigen: lienzo,
      anchoOrig: w,
      altoOrig: h,
      bboxAlfa: bboxAlfa,
      deteccion: deteccion,
      paleta: paleta,
      colorFondo: colorInicial,
      colorManual: false
    };
  }

  // ---------- Geometría y renderizado del cuadrado ----------

  function obtenerItemActivo() {
    if (estado.indiceActivo < 0 || estado.indiceActivo >= estado.items.length) return null;
    return estado.items[estado.indiceActivo];
  }

  function calcularGeometria(item) {
    var sx = estado.recortarAlfa ? item.bboxAlfa.x : 0;
    var sy = estado.recortarAlfa ? item.bboxAlfa.y : 0;
    var sw = estado.recortarAlfa ? item.bboxAlfa.w : item.anchoOrig;
    var sh = estado.recortarAlfa ? item.bboxAlfa.h : item.altoOrig;

    var m = limitar(estado.margenPct, 0, 35) / 100;
    var factorContenido = Math.max(0.2, 1 - 2 * m);
    var ladoMayor = Math.max(sw, sh);

    var lado;
    var dw;
    var dh;

    if (estado.modoTamano === "fijo") {
      lado = limitar(Math.round(estado.ladoFijo || 1000), 32, 8000);
      var cajaFija = Math.max(1, lado * factorContenido);
      var escalaFija = cajaFija / ladoMayor;
      dw = Math.max(1, Math.round(sw * escalaFija));
      dh = Math.max(1, Math.round(sh * escalaFija));
    } else {
      lado = Math.max(1, Math.round(ladoMayor / factorContenido));
      var cajaAuto = Math.max(1, lado * factorContenido);
      var escalaAuto = Math.min(1, cajaAuto / ladoMayor);
      dw = Math.max(1, Math.round(sw * escalaAuto));
      dh = Math.max(1, Math.round(sh * escalaAuto));
    }

    var dx = Math.round((lado - dw) / 2);
    var dy = Math.round((lado - dh) / 2);

    return {
      lado: lado,
      sx: sx,
      sy: sy,
      sw: sw,
      sh: sh,
      dx: dx,
      dy: dy,
      dw: dw,
      dh: dh
    };
  }

  function renderizarCuadradoEnLienzo(canvasDestino, item, ladoObjetivo, altaCalidadExport) {
    var geo = calcularGeometria(item);
    var ladoRender = ladoObjetivo ? Math.min(ladoObjetivo, Math.max(ladoObjetivo, 1)) : geo.lado;
    var ratio = ladoRender / geo.lado;

    var dx = Math.round(geo.dx * ratio);
    var dy = Math.round(geo.dy * ratio);
    var dw = Math.max(1, Math.round(geo.dw * ratio));
    var dh = Math.max(1, Math.round(geo.dh * ratio));

    canvasDestino.width = ladoRender;
    canvasDestino.height = ladoRender;
    var ctx = canvasDestino.getContext("2d", { willReadFrequently: !altaCalidadExport });

    ctx.fillStyle = item.colorFondo;
    ctx.fillRect(0, 0, ladoRender, ladoRender);

    // Usar reducción progresiva cuando se exporta reduciendo más de la mitad
    var necesitaProgresivo = altaCalidadExport &&
      window.DUtilsConversor &&
      typeof window.DUtilsConversor.escalarProgresivo === "function" &&
      (dw < geo.sw * 0.5 || dh < geo.sh * 0.5);

    if (necesitaProgresivo) {
      var fuenteRecortada = item.lienzoOrigen;
      if (geo.sx !== 0 || geo.sy !== 0 || geo.sw !== item.anchoOrig || geo.sh !== item.altoOrig) {
        fuenteRecortada = crearLienzo(geo.sw, geo.sh, false);
        fuenteRecortada.getContext("2d").drawImage(
          item.lienzoOrigen,
          geo.sx, geo.sy, geo.sw, geo.sh,
          0, 0, geo.sw, geo.sh
        );
      }
      var escalado = window.DUtilsConversor.escalarProgresivo(fuenteRecortada, geo.sw, geo.sh, dw, dh);
      ctx.drawImage(escalado, dx, dy, dw, dh);
    } else {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(
        item.lienzoOrigen,
        geo.sx, geo.sy, geo.sw, geo.sh,
        dx, dy, dw, dh
      );
    }

    return {
      geoFull: geo,
      ladoRender: ladoRender,
      dx: dx,
      dy: dy,
      dw: dw,
      dh: dh
    };
  }

  function renderizarPreviewActiva() {
    var item = obtenerItemActivo();
    if (!item || !dom.canvasPreview) return;

    var geoFull = calcularGeometria(item);
    var ladoPrev = Math.min(LADO_PREVIEW_MAX, Math.max(360, geoFull.lado));
    var info = renderizarCuadradoEnLienzo(dom.canvasPreview, item, ladoPrev, false);
    estado.geoPreview = info;

    dom.infoNombre.textContent = item.nombreOriginal;
    dom.infoNombre.title = item.nombreOriginal;
    dom.infoDimensiones.textContent =
      item.anchoOrig + "×" + item.altoOrig + " → " + geoFull.lado + "×" + geoFull.lado + " px";

    if (dom.infoDeteccion) {
      if (item.colorManual) {
        dom.infoDeteccion.textContent = "Color manual";
        dom.infoDeteccion.classList.remove("oculto");
      } else if (estado.detectarFondo && item.deteccion) {
        dom.infoDeteccion.textContent = item.deteccion.etiqueta;
        dom.infoDeteccion.classList.remove("oculto");
      } else {
        dom.infoDeteccion.textContent = "Blanco por defecto";
        dom.infoDeteccion.classList.remove("oculto");
      }
    }
  }

  function actualizarMiniatura(item) {
    var nodo = dom.listaLote && dom.listaLote.querySelector('[data-item-id="' + item.id + '"]');
    if (!nodo) return;
    var canvasThumb = nodo.querySelector(".ci-thumb-canvas");
    if (canvasThumb) {
      renderizarCuadradoEnLienzo(canvasThumb, item, LADO_MINIATURA, false);
    }
    var dot = nodo.querySelector(".ci-thumb-dot");
    if (dot) dot.style.background = item.colorFondo;
    var dims = nodo.querySelector(".ci-thumb-dims");
    if (dims) {
      var geo = calcularGeometria(item);
      dims.textContent = geo.lado + "×" + geo.lado;
    }
  }

  function actualizarTodasLasMiniaturas() {
    for (var i = 0; i < estado.items.length; i++) {
      actualizarMiniatura(estado.items[i]);
    }
  }

  // ---------- Sincronización de interfaz ----------

  function sincronizarPaletaColores() {
    var item = obtenerItemActivo();
    if (!dom.paletaColores) return;
    dom.paletaColores.innerHTML = "";
    if (!item) return;

    var entradas = [
      { hex: "#ffffff", titulo: "Blanco (#FFFFFF)", esAuto: false },
      { hex: "#000000", titulo: "Negro (#000000)", esAuto: false }
    ];

    if (
      item.deteccion &&
      item.deteccion.tieneFondoSolido &&
      item.deteccion.color !== "#ffffff" &&
      item.deteccion.color !== "#000000"
    ) {
      entradas.push({
        hex: item.deteccion.color,
        titulo: "Color detectado del borde (" + item.deteccion.color.toUpperCase() + ")",
        esAuto: true
      });
    }

    for (var i = 0; i < item.paleta.length; i++) {
      var hexPal = item.paleta[i];
      var yaExiste = entradas.some(function (e) { return e.hex === hexPal; });
      if (!yaExiste) {
        entradas.push({
          hex: hexPal,
          titulo: "Color de la imagen (" + hexPal.toUpperCase() + ")",
          esAuto: false
        });
      }
    }

    for (var j = 0; j < entradas.length; j++) {
      var ent = entradas[j];
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ci-swatch" +
        (ent.esAuto ? " ci-swatch-auto" : "") +
        (item.colorFondo.toLowerCase() === ent.hex ? " activo" : "");
      btn.style.backgroundColor = ent.hex;
      btn.title = ent.titulo;
      btn.setAttribute("aria-label", ent.titulo);
      btn.setAttribute("data-color", ent.hex);
      btn.addEventListener("click", (function (colorElegido, esDetectado) {
        return function () {
          sonido("click");
          aplicarColorAlActivo(colorElegido, !esDetectado);
        };
      })(ent.hex, ent.esAuto));
      dom.paletaColores.appendChild(btn);
    }
  }

  function sincronizarControlesColor() {
    var item = obtenerItemActivo();
    var color = item ? item.colorFondo : COLOR_DEFECTO;
    var hexUpper = color.toUpperCase();

    dom.inputColor.value = color;
    dom.muestraColorActual.style.backgroundColor = color;
    if (document.activeElement !== dom.inputHex) {
      dom.inputHex.value = hexUpper;
    }
    dom.colorHexBadge.textContent = hexUpper;

    var swatches = dom.paletaColores.querySelectorAll(".ci-swatch");
    for (var i = 0; i < swatches.length; i++) {
      var c = (swatches[i].getAttribute("data-color") || "").toLowerCase();
      swatches[i].classList.toggle("activo", c === color.toLowerCase());
    }
  }

  function renderizarListaLote() {
    var total = estado.items.length;
    var hayVarias = total > 1;

    dom.zonaLote.classList.toggle("oculto", !hayVarias);
    dom.accionesColorLote.classList.toggle("oculto", !hayVarias);
    dom.btnDescargarZip.classList.toggle("oculto", !hayVarias);
    dom.txtBtnDescargar.textContent = hayVarias ? "Descargar actual" : "Descargar";
    dom.txtBtnZip.textContent = "Descargar todo (" + total + " en ZIP)";
    dom.badgeLoteTotal.textContent = total + (total === 1 ? " imagen" : " imágenes");

    if (!hayVarias) {
      dom.listaLote.innerHTML = "";
      return;
    }

    dom.listaLote.innerHTML = "";
    var svgCerrar = (window.DUtilsIconos && window.DUtilsIconos.cerrar) ? window.DUtilsIconos.cerrar : "×";

    for (var i = 0; i < total; i++) {
      var item = estado.items[i];
      var geo = calcularGeometria(item);
      var tarjeta = document.createElement("div");
      tarjeta.className = "ci-thumb-item" + (i === estado.indiceActivo ? " activo" : "");
      tarjeta.setAttribute("role", "option");
      tarjeta.setAttribute("tabindex", "0");
      tarjeta.setAttribute("aria-selected", i === estado.indiceActivo ? "true" : "false");
      tarjeta.setAttribute("data-item-id", String(item.id));

      var btnQuitar = document.createElement("button");
      btnQuitar.type = "button";
      btnQuitar.className = "ci-thumb-quitar";
      btnQuitar.title = "Quitar " + item.nombreOriginal;
      btnQuitar.setAttribute("aria-label", "Quitar " + item.nombreOriginal);
      btnQuitar.innerHTML = svgCerrar;
      btnQuitar.addEventListener("click", (function (idItem) {
        return function (ev) {
          ev.stopPropagation();
          quitarItemPorId(idItem);
        };
      })(item.id));

      var marco = document.createElement("div");
      marco.className = "ci-thumb-marco patron-ajedrez";
      var canvasThumb = document.createElement("canvas");
      canvasThumb.className = "ci-thumb-canvas";
      renderizarCuadradoEnLienzo(canvasThumb, item, LADO_MINIATURA, false);
      marco.appendChild(canvasThumb);

      var nombre = document.createElement("div");
      nombre.className = "ci-thumb-nombre";
      nombre.textContent = item.nombreOriginal;
      nombre.title = item.nombreOriginal;

      var meta = document.createElement("div");
      meta.className = "ci-thumb-meta";
      var dot = document.createElement("span");
      dot.className = "ci-thumb-dot";
      dot.style.background = item.colorFondo;
      var dims = document.createElement("span");
      dims.className = "ci-thumb-dims";
      dims.textContent = geo.lado + "×" + geo.lado;
      meta.appendChild(dot);
      meta.appendChild(dims);

      tarjeta.appendChild(btnQuitar);
      tarjeta.appendChild(marco);
      tarjeta.appendChild(nombre);
      tarjeta.appendChild(meta);

      tarjeta.addEventListener("click", (function (indice) {
        return function () {
          seleccionarIndice(indice);
        };
      })(i));

      tarjeta.addEventListener("keydown", (function (indice) {
        return function (ev) {
          if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            seleccionarIndice(indice);
          }
        };
      })(i));

      dom.listaLote.appendChild(tarjeta);
    }
  }

  function actualizarEstadoVista() {
    var hayImagenes = estado.items.length > 0;
    dom.zonaCarga.classList.toggle("oculto", hayImagenes);
    dom.zonaVisor.classList.toggle("oculto", !hayImagenes);
    dom.panelControles.classList.toggle("em-sin-imagen", !hayImagenes);

    if (!hayImagenes) {
      desactivarCuentagotas();
      dom.paletaColores.innerHTML = "";
      dom.zonaLote.classList.add("oculto");
      dom.accionesColorLote.classList.add("oculto");
      dom.btnDescargarZip.classList.add("oculto");
      return;
    }

    if (estado.indiceActivo < 0 || estado.indiceActivo >= estado.items.length) {
      estado.indiceActivo = 0;
    }

    renderizarPreviewActiva();
    sincronizarPaletaColores();
    sincronizarControlesColor();
    renderizarListaLote();
  }

  function seleccionarIndice(indice) {
    if (indice < 0 || indice >= estado.items.length) return;
    if (indice === estado.indiceActivo) return;
    sonido("click");
    estado.indiceActivo = indice;
    desactivarCuentagotas();
    renderizarPreviewActiva();
    sincronizarPaletaColores();
    sincronizarControlesColor();

    var tarjetas = dom.listaLote.querySelectorAll(".ci-thumb-item");
    for (var i = 0; i < tarjetas.length; i++) {
      var activa = i === indice;
      tarjetas[i].classList.toggle("activo", activa);
      tarjetas[i].setAttribute("aria-selected", activa ? "true" : "false");
    }
  }

  function aplicarColorAlActivo(hexColor, esManual) {
    var item = obtenerItemActivo();
    var norm = normalizarHex(hexColor);
    if (!item || !norm) return;
    item.colorFondo = norm;
    item.colorManual = esManual !== false;
    renderizarPreviewActiva();
    sincronizarControlesColor();
    actualizarMiniatura(item);
  }

  // ---------- Cuentagotas con lupa de precisión 9×9 ----------

  function activarCuentagotas() {
    if (!obtenerItemActivo()) return;
    estado.cuentagotasActivo = true;
    dom.btnCuentagotas.classList.add("activo");
    dom.btnCuentagotas.setAttribute("aria-pressed", "true");
    dom.escenarioVisor.classList.add("modo-cuentagotas");
    dom.bannerCuentagotas.classList.remove("oculto");
    sonido("click");
  }

  function desactivarCuentagotas() {
    estado.cuentagotasActivo = false;
    if (dom.btnCuentagotas) {
      dom.btnCuentagotas.classList.remove("activo");
      dom.btnCuentagotas.setAttribute("aria-pressed", "false");
    }
    if (dom.escenarioVisor) {
      dom.escenarioVisor.classList.remove("modo-cuentagotas");
    }
    if (dom.bannerCuentagotas) {
      dom.bannerCuentagotas.classList.add("oculto");
    }
    if (dom.lupa) {
      dom.lupa.classList.add("oculto");
    }
  }

  function alternarCuentagotas() {
    if (estado.cuentagotasActivo) {
      desactivarCuentagotas();
      sonido("click");
    } else {
      activarCuentagotas();
    }
  }

  /**
   * Lee el color exacto bajo (px, py) en el lienzo de previsualización.
   * Si cae sobre la imagen original, muestrea directamente de lienzoOrigen
   * sin pérdidas de reescalado y compone la transparencia sobre el fondo actual.
   */
  function leerPixelEnPreview(item, px, py) {
    var gp = estado.geoPreview;
    if (!gp) return hexARgb(item.colorFondo);

    var fondoRgb = hexARgb(item.colorFondo);
    if (px >= gp.dx && px < gp.dx + gp.dw && py >= gp.dy && py < gp.dy + gp.dh) {
      var u = (px - gp.dx) / gp.dw;
      var v = (py - gp.dy) / gp.dh;
      var ox = limitar(Math.floor(gp.geoFull.sx + u * gp.geoFull.sw), 0, item.anchoOrig - 1);
      var oy = limitar(Math.floor(gp.geoFull.sy + v * gp.geoFull.sh), 0, item.altoOrig - 1);
      var ctxOrig = item.lienzoOrigen.getContext("2d", { willReadFrequently: true });
      var d = ctxOrig.getImageData(ox, oy, 1, 1).data;
      var a = d[3] / 255;
      if (a >= 0.996) {
        return { r: d[0], g: d[1], b: d[2] };
      }
      return {
        r: Math.round(d[0] * a + fondoRgb.r * (1 - a)),
        g: Math.round(d[1] * a + fondoRgb.g * (1 - a)),
        b: Math.round(d[2] * a + fondoRgb.b * (1 - a))
      };
    }
    return fondoRgb;
  }

  function dibujarLupa(item, px, py, rgbCentro) {
    var ctxLupa = dom.canvasLupa.getContext("2d");
    var celdas = 9;
    var radio = 4;
    var tamCelda = 11; // 9 * 11 = 99px exactos
    var ctxPrev = dom.canvasPreview.getContext("2d", { willReadFrequently: true });
    var lado = dom.canvasPreview.width;
    var fondoRgb = hexARgb(item.colorFondo);

    ctxLupa.clearRect(0, 0, 99, 99);

    for (var dy = -radio; dy <= radio; dy++) {
      for (var dx = -radio; dx <= radio; dx++) {
        var cx = px + dx;
        var cy = py + dy;
        var r, g, b;
        if (dx === 0 && dy === 0) {
          r = rgbCentro.r;
          g = rgbCentro.g;
          b = rgbCentro.b;
        } else if (cx >= 0 && cx < lado && cy >= 0 && cy < lado) {
          var p = ctxPrev.getImageData(cx, cy, 1, 1).data;
          r = p[0];
          g = p[1];
          b = p[2];
        } else {
          r = fondoRgb.r;
          g = fondoRgb.g;
          b = fondoRgb.b;
        }
        ctxLupa.fillStyle = "rgb(" + r + "," + g + "," + b + ")";
        ctxLupa.fillRect((dx + radio) * tamCelda, (dy + radio) * tamCelda, tamCelda, tamCelda);
      }
    }

    // Rejilla sutil entre píxeles
    ctxLupa.strokeStyle = "rgba(128, 128, 128, 0.25)";
    ctxLupa.lineWidth = 1;
    for (var k = 1; k < celdas; k++) {
      var pos = k * tamCelda + 0.5;
      ctxLupa.beginPath();
      ctxLupa.moveTo(pos, 0);
      ctxLupa.lineTo(pos, 99);
      ctxLupa.moveTo(0, pos);
      ctxLupa.lineTo(99, pos);
      ctxLupa.stroke();
    }

    // Marco de alto contraste en el píxel central
    var centro = radio * tamCelda;
    ctxLupa.strokeStyle = "#000000";
    ctxLupa.lineWidth = 2;
    ctxLupa.strokeRect(centro + 1, centro + 1, tamCelda - 2, tamCelda - 2);
    ctxLupa.strokeStyle = "#ffffff";
    ctxLupa.lineWidth = 1;
    ctxLupa.strokeRect(centro + 2.5, centro + 2.5, tamCelda - 5, tamCelda - 5);

    var hex = rgbAHex(rgbCentro.r, rgbCentro.g, rgbCentro.b).toUpperCase();
    dom.lupaMuestra.style.backgroundColor = hex;
    dom.lupaHex.textContent = hex;
  }

  function posicionarLupa(clientX, clientY) {
    var rectEsc = dom.escenarioVisor.getBoundingClientRect();
    var relX = clientX - rectEsc.left;
    var relY = clientY - rectEsc.top;
    var anchoLupa = 116;
    var altoLupa = 142;
    var margen = 18;

    var left = relX + margen;
    var top = relY - altoLupa - 12;

    if (left + anchoLupa > rectEsc.width - 8) {
      left = relX - anchoLupa - margen;
    }
    if (left < 8) left = 8;

    if (top < 8) {
      top = relY + margen;
    }
    if (top + altoLupa > rectEsc.height - 8) {
      top = Math.max(8, rectEsc.height - altoLupa - 8);
    }

    dom.lupa.style.left = Math.round(left) + "px";
    dom.lupa.style.top = Math.round(top) + "px";
  }

  function coordenadasPreviewDesdeEvento(ev) {
    var rect = dom.canvasPreview.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    var x = Math.floor(((ev.clientX - rect.left) / rect.width) * dom.canvasPreview.width);
    var y = Math.floor(((ev.clientY - rect.top) / rect.height) * dom.canvasPreview.height);
    if (x < 0 || y < 0 || x >= dom.canvasPreview.width || y >= dom.canvasPreview.height) {
      return null;
    }
    return { x: x, y: y };
  }

  function manejarMovimientoCuentagotas(ev) {
    if (!estado.cuentagotasActivo) return;
    var item = obtenerItemActivo();
    if (!item) return;

    var coords = coordenadasPreviewDesdeEvento(ev);
    if (!coords) {
      dom.lupa.classList.add("oculto");
      return;
    }

    var rgb = leerPixelEnPreview(item, coords.x, coords.y);
    dibujarLupa(item, coords.x, coords.y, rgb);
    posicionarLupa(ev.clientX, ev.clientY);
    dom.lupa.classList.remove("oculto");
  }

  function manejarClicCuentagotas(ev) {
    if (!estado.cuentagotasActivo) return;
    var item = obtenerItemActivo();
    if (!item) return;

    var coords = coordenadasPreviewDesdeEvento(ev);
    if (!coords) return;

    ev.preventDefault();
    var rgb = leerPixelEnPreview(item, coords.x, coords.y);
    var hex = rgbAHex(rgb.r, rgb.g, rgb.b);
    aplicarColorAlActivo(hex, true);
    desactivarCuentagotas();
    sonido("accion");
    notificar("Color seleccionado: " + hex.toUpperCase(), "ok");
  }

  // ---------- Carga de archivos y URLs ----------

  async function anadirArchivos(lista) {
    mostrarError("");
    var archivos = Array.from(lista || []).filter(esArchivoImagenValido);
    if (!archivos.length) {
      mostrarError("Selecciona o arrastra archivos de imagen válidos (PNG, JPG, WebP, GIF, BMP o SVG).");
      return;
    }

    var primerIndiceNuevo = estado.items.length;
    var errores = [];

    for (var i = 0; i < archivos.length; i++) {
      try {
        var item = await crearItemDesdeBlob(archivos[i], archivos[i].name);
        estado.items.push(item);
      } catch (err) {
        errores.push(archivos[i].name + ": " + (err.message || "error al leer"));
      }
    }

    if (estado.items.length > primerIndiceNuevo) {
      estado.indiceActivo = primerIndiceNuevo;
      actualizarEstadoVista();
      var anadidas = estado.items.length - primerIndiceNuevo;
      notificar(
        anadidas === 1
          ? ("Imagen cargada: " + estado.items[primerIndiceNuevo].nombreOriginal)
          : (anadidas + " imágenes cargadas"),
        "ok"
      );
    }

    if (errores.length) {
      mostrarError("No se pudieron cargar algunas imágenes: " + errores.join(" · "));
    }
  }

  async function cargarDesdeUrls() {
    mostrarError("");
    var lineas = (dom.inputUrls.value || "")
      .split(/\r?\n/)
      .map(function (l) { return l.trim(); })
      .filter(function (l) { return l && l.charAt(0) !== "#"; });

    var urls = Array.from(new Set(lineas));
    if (!urls.length) {
      mostrarError("Introduce al menos una URL de imagen.");
      return;
    }

    dom.btnCargarUrls.disabled = true;
    var textoOrig = dom.btnCargarUrls.textContent;
    dom.btnCargarUrls.textContent = "Cargando...";

    var primerIndiceNuevo = estado.items.length;
    var errores = [];

    try {
      for (var i = 0; i < urls.length; i++) {
        var url = urls[i];
        var nombre = nombreDesdeUrl(url);
        try {
          var resp;
          try {
            resp = await fetch(url);
          } catch (eNet) {
            throw new Error("bloqueada por CORS o sin respuesta");
          }
          if (!resp.ok) throw new Error("HTTP " + resp.status);
          var blob = await resp.blob();
          var item = await crearItemDesdeBlob(blob, nombre);
          estado.items.push(item);
        } catch (err) {
          errores.push(nombre + " (" + (err.message || "error") + ")");
        }
      }
    } finally {
      dom.btnCargarUrls.disabled = false;
      dom.btnCargarUrls.textContent = textoOrig;
    }

    if (estado.items.length > primerIndiceNuevo) {
      estado.indiceActivo = primerIndiceNuevo;
      dom.inputUrls.value = "";
      actualizarEstadoVista();
      sonido("accion");
    }

    if (errores.length) {
      mostrarError("No se pudieron cargar: " + errores.join(" · "));
    }
  }

  function quitarItemPorId(idItem) {
    var idx = -1;
    for (var i = 0; i < estado.items.length; i++) {
      if (estado.items[i].id === idItem) {
        idx = i;
        break;
      }
    }
    if (idx === -1) return;

    sonido("click");
    estado.items.splice(idx, 1);
    if (!estado.items.length) {
      estado.indiceActivo = -1;
    } else if (estado.indiceActivo >= estado.items.length) {
      estado.indiceActivo = estado.items.length - 1;
    } else if (idx < estado.indiceActivo) {
      estado.indiceActivo--;
    }
    actualizarEstadoVista();
  }

  function limpiarTodo() {
    sonido("click");
    estado.items = [];
    estado.indiceActivo = -1;
    mostrarError("");
    actualizarEstadoVista();
  }

  // ---------- Exportación (individual, portapapeles y ZIP) ----------

  function canvasABlob(canvas, mime, calidad) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (blob) resolve(blob);
        else reject(new Error("No se pudo codificar la imagen."));
      }, mime, calidad);
    });
  }

  async function generarBlobItem(item, forzarPng) {
    var cfg = forzarPng ? FORMATOS_SALIDA.png : (FORMATOS_SALIDA[estado.formato] || FORMATOS_SALIDA.png);
    var geo = calcularGeometria(item);
    var lienzoFinal = crearLienzo(geo.lado, geo.lado, false);
    renderizarCuadradoEnLienzo(lienzoFinal, item, geo.lado, true);

    var calidad = cfg.usaCalidad ? (estado.calidad / 100) : undefined;
    var blob = await canvasABlob(lienzoFinal, cfg.mime, calidad);
    return {
      blob: blob,
      ext: cfg.ext,
      lado: geo.lado
    };
  }

  async function descargarActual() {
    var item = obtenerItemActivo();
    if (!item || estado.exportando) return;
    mostrarError("");
    estado.exportando = true;
    dom.btnDescargar.disabled = true;

    try {
      var res = await generarBlobItem(item, false);
      var nombreFinal = item.nombreBase + SUFIJO_SALIDA + res.ext;
      window.DUtilsUtil.descargarBlob(res.blob, nombreFinal, 10000);
      sonido("accion");
      notificar("Descargada: " + nombreFinal + " (" + res.lado + "×" + res.lado + ")", "ok");
    } catch (err) {
      mostrarError("Error al exportar: " + (err.message || err));
    } finally {
      estado.exportando = false;
      dom.btnDescargar.disabled = false;
    }
  }

  async function copiarActual() {
    var item = obtenerItemActivo();
    if (!item || estado.exportando) return;
    mostrarError("");

    if (!navigator.clipboard || typeof navigator.clipboard.write !== "function" || typeof ClipboardItem === "undefined") {
      notificar("Tu navegador no permite copiar imágenes al portapapeles en este contexto.", "warn");
      return;
    }

    estado.exportando = true;
    dom.btnCopiar.disabled = true;

    try {
      var res = await generarBlobItem(item, true);
      await navigator.clipboard.write([new ClipboardItem({ "image/png": res.blob })]);
      sonido("accion");
      notificar("Imagen cuadrada copiada al portapapeles (" + res.lado + "×" + res.lado + ")", "ok");
    } catch (err) {
      notificar("No se pudo copiar al portapapeles. Usa Descargar en su lugar.", "warn");
    } finally {
      estado.exportando = false;
      dom.btnCopiar.disabled = false;
    }
  }

  async function descargarTodoZip() {
    if (estado.items.length < 2 || estado.exportando) return;
    mostrarError("");
    estado.exportando = true;
    dom.btnDescargarZip.disabled = true;
    dom.btnDescargar.disabled = true;
    dom.barraProgresoCaja.classList.remove("oculto");

    var usados = new Set();
    var ficheros = [];

    function nombreUnico(base, ext) {
      var candidato = base + SUFIJO_SALIDA + ext;
      var n = 2;
      while (usados.has(candidato.toLowerCase())) {
        candidato = base + "_" + n++ + SUFIJO_SALIDA + ext;
      }
      usados.add(candidato.toLowerCase());
      return candidato;
    }

    try {
      for (var i = 0; i < estado.items.length; i++) {
        var item = estado.items[i];
        var pct = Math.round(((i + 1) / estado.items.length) * 100);
        dom.progresoTexto.textContent = "Procesando " + (i + 1) + " de " + estado.items.length + "...";
        dom.progresoPorcentaje.textContent = pct + "%";
        dom.progresoRelleno.style.width = pct + "%";

        var res = await generarBlobItem(item, false);
        ficheros.push({
          nombre: nombreUnico(item.nombreBase, res.ext),
          blob: res.blob
        });

        await new Promise(function (r) { setTimeout(r, 0); });
      }

      dom.progresoTexto.textContent = "Empaquetando ZIP...";
      var zipBlob = await window.DUtilsZip.crearZip(ficheros);
      window.DUtilsUtil.descargarBlob(zipBlob, "cuadradas.zip", 10000);
      sonido("accion");
      notificar("ZIP descargado con " + ficheros.length + " imágenes cuadradas", "ok");
    } catch (err) {
      mostrarError("Error al generar el ZIP: " + (err.message || err));
    } finally {
      estado.exportando = false;
      dom.btnDescargarZip.disabled = false;
      dom.btnDescargar.disabled = false;
      setTimeout(function () {
        dom.barraProgresoCaja.classList.add("oculto");
        dom.progresoRelleno.style.width = "0%";
      }, 900);
    }
  }

  // ---------- Sincronización de presets y controles geométricos ----------

  function actualizarMargen(nuevoMargen) {
    estado.margenPct = limitar(parseInt(nuevoMargen, 10) || 0, 0, 35);
    dom.rangoMargen.value = String(estado.margenPct);
    if (window.DUtilsRango && typeof window.DUtilsRango.actualizarProgreso === "function") {
      window.DUtilsRango.actualizarProgreso(dom.rangoMargen);
    }
    dom.valorMargen.textContent = estado.margenPct + "%";

    var botones = document.querySelectorAll(".ci-btn-margen");
    for (var i = 0; i < botones.length; i++) {
      var m = parseInt(botones[i].getAttribute("data-margen"), 10);
      botones[i].classList.toggle("activo", m === estado.margenPct);
    }

    renderizarPreviewActiva();
    actualizarTodasLasMiniaturas();
  }

  function actualizarModoTamano(modo) {
    estado.modoTamano = modo === "fijo" ? "fijo" : "auto";
    dom.cajaTamanoFijo.classList.toggle("oculto", estado.modoTamano !== "fijo");

    var botones = document.querySelectorAll("[data-modo-tamano]");
    for (var i = 0; i < botones.length; i++) {
      var activo = botones[i].getAttribute("data-modo-tamano") === estado.modoTamano;
      botones[i].classList.toggle("activo", activo);
      botones[i].setAttribute("aria-checked", activo ? "true" : "false");
    }

    renderizarPreviewActiva();
    actualizarTodasLasMiniaturas();
  }

  function actualizarLadoFijo(valor) {
    var num = parseInt(valor, 10);
    if (!isFinite(num) || num < 32) return;
    estado.ladoFijo = limitar(num, 32, 8000);

    var botones = document.querySelectorAll(".ci-btn-lado");
    for (var i = 0; i < botones.length; i++) {
      var l = parseInt(botones[i].getAttribute("data-lado"), 10);
      botones[i].classList.toggle("activo", l === estado.ladoFijo);
    }

    renderizarPreviewActiva();
    actualizarTodasLasMiniaturas();
  }

  function actualizarFormato(formato) {
    if (!FORMATOS_SALIDA[formato]) return;
    estado.formato = formato;
    var usaCal = FORMATOS_SALIDA[formato].usaCalidad;
    dom.cajaCalidad.classList.toggle("oculto", !usaCal);
    dom.calidadValor.classList.toggle("oculto", !usaCal);

    var botones = document.querySelectorAll("[data-formato]");
    for (var i = 0; i < botones.length; i++) {
      var activo = botones[i].getAttribute("data-formato") === formato;
      botones[i].classList.toggle("activo", activo);
      botones[i].setAttribute("aria-checked", activo ? "true" : "false");
    }
  }

  // ---------- Eventos e inicialización ----------

  function vincularDragEnEscenario() {
    var contador = 0;
    dom.escenarioVisor.addEventListener("dragenter", function (e) {
      e.preventDefault();
      contador++;
      dom.escenarioVisor.classList.add("drag-sobre");
    });
    dom.escenarioVisor.addEventListener("dragover", function (e) {
      e.preventDefault();
    });
    dom.escenarioVisor.addEventListener("dragleave", function (e) {
      e.preventDefault();
      contador--;
      if (contador <= 0) {
        contador = 0;
        dom.escenarioVisor.classList.remove("drag-sobre");
      }
    });
    dom.escenarioVisor.addEventListener("drop", function (e) {
      e.preventDefault();
      contador = 0;
      dom.escenarioVisor.classList.remove("drag-sobre");
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        anadirArchivos(e.dataTransfer.files);
      }
    });
  }

  function vincularEventos() {
    // Dropzone principal
    dropzone = window.DUtilsDropzone.crear({
      contenedor: $("drop-imagen"),
      id: "drop-imagen",
      idInput: "fichero-imagen",
      accept: "image/png,image/jpeg,image/webp,image/gif,image/bmp,image/svg+xml,.png,.jpg,.jpeg,.webp,.gif,.bmp,.svg",
      multiple: true,
      texto: "Arrastra imágenes o logos aquí o <strong>haz clic para elegirlos</strong>",
      pista: "PNG, JPG, WebP, GIF, BMP o SVG · También puedes pegar con Ctrl+V",
      icono: "subir",
      soportaPegado: true,
      onArchivos: function (ficheros) {
        anadirArchivos(ficheros);
      },
      onError: function () {
        mostrarError("Algunos archivos no son imágenes compatibles y se omitieron.");
      }
    });

    vincularDragEnEscenario();

    // URLs remotas
    dom.btnCargarUrls.addEventListener("click", cargarDesdeUrls);

    // Barra superior del visor
    dom.btnAnadirMas.addEventListener("click", function () {
      dom.inputAnadirMas.click();
    });
    dom.inputAnadirMas.addEventListener("change", function () {
      if (this.files && this.files.length) {
        anadirArchivos(this.files);
        this.value = "";
      }
    });
    dom.btnLimpiarTodo.addEventListener("click", limpiarTodo);

    // Detección automática del color del borde
    dom.checkDetectarFondo.addEventListener("change", function () {
      estado.detectarFondo = !!this.checked;
      for (var i = 0; i < estado.items.length; i++) {
        var it = estado.items[i];
        if (!it.colorManual) {
          it.colorFondo = estado.detectarFondo ? it.deteccion.color : COLOR_DEFECTO;
        }
      }
      renderizarPreviewActiva();
      sincronizarControlesColor();
      actualizarTodasLasMiniaturas();
      sonido("click");
    });

    // Cuentagotas
    dom.btnCuentagotas.addEventListener("click", alternarCuentagotas);
    dom.canvasPreview.addEventListener("pointermove", manejarMovimientoCuentagotas);
    dom.canvasPreview.addEventListener("pointerleave", function () {
      if (dom.lupa) dom.lupa.classList.add("oculto");
    });
    dom.canvasPreview.addEventListener("pointerdown", manejarClicCuentagotas);

    // Selector nativo y campo HEX
    dom.inputColor.addEventListener("input", function () {
      aplicarColorAlActivo(this.value, true);
    });

    dom.inputHex.addEventListener("input", function () {
      var limpio = this.value.trim();
      if (/^#?[0-9a-fA-F]{6}$/.test(limpio)) {
        aplicarColorAlActivo(limpio, true);
      }
    });

    dom.inputHex.addEventListener("blur", function () {
      var norm = normalizarHex(this.value);
      if (norm) {
        aplicarColorAlActivo(norm, true);
        this.value = norm.toUpperCase();
      } else {
        var item = obtenerItemActivo();
        this.value = (item ? item.colorFondo : COLOR_DEFECTO).toUpperCase();
      }
    });

    // Acciones de color en lote
    dom.btnAplicarColorTodas.addEventListener("click", function () {
      var activo = obtenerItemActivo();
      if (!activo) return;
      for (var i = 0; i < estado.items.length; i++) {
        estado.items[i].colorFondo = activo.colorFondo;
        estado.items[i].colorManual = true;
      }
      actualizarTodasLasMiniaturas();
      renderizarPreviewActiva();
      sonido("accion");
      notificar("Color " + activo.colorFondo.toUpperCase() + " aplicado a las " + estado.items.length + " imágenes", "ok");
    });

    dom.btnAutoTodas.addEventListener("click", function () {
      estado.detectarFondo = true;
      dom.checkDetectarFondo.checked = true;
      for (var i = 0; i < estado.items.length; i++) {
        estado.items[i].colorManual = false;
        estado.items[i].colorFondo = estado.items[i].deteccion.color;
      }
      renderizarPreviewActiva();
      sincronizarControlesColor();
      actualizarTodasLasMiniaturas();
      sonido("accion");
      notificar("Color automático restaurado en todo el lote", "ok");
    });

    // Margen interior
    dom.rangoMargen.addEventListener("input", function () {
      actualizarMargen(this.value);
    });
    var btnsMargen = document.querySelectorAll(".ci-btn-margen");
    for (var i = 0; i < btnsMargen.length; i++) {
      btnsMargen[i].addEventListener("click", function () {
        sonido("click");
        actualizarMargen(this.getAttribute("data-margen"));
      });
    }

    // Recortar transparencia sobrante
    dom.checkRecortarAlfa.addEventListener("change", function () {
      estado.recortarAlfa = !!this.checked;
      renderizarPreviewActiva();
      actualizarTodasLasMiniaturas();
      sonido("click");
    });

    // Modo de tamaño y presets
    var btnsModo = document.querySelectorAll("[data-modo-tamano]");
    for (var j = 0; j < btnsModo.length; j++) {
      btnsModo[j].addEventListener("click", function () {
        sonido("click");
        actualizarModoTamano(this.getAttribute("data-modo-tamano"));
      });
    }

    dom.inputLadoFijo.addEventListener("input", function () {
      actualizarLadoFijo(this.value);
    });
    dom.inputLadoFijo.addEventListener("blur", function () {
      var val = limitar(parseInt(this.value, 10) || 1000, 32, 8000);
      this.value = String(val);
      actualizarLadoFijo(val);
    });

    var btnsLado = document.querySelectorAll(".ci-btn-lado");
    for (var k = 0; k < btnsLado.length; k++) {
      btnsLado[k].addEventListener("click", function () {
        sonido("click");
        var l = this.getAttribute("data-lado");
        dom.inputLadoFijo.value = l;
        actualizarLadoFijo(l);
      });
    }

    // Formato y calidad de exportación
    var btnsFormato = document.querySelectorAll("[data-formato]");
    for (var f = 0; f < btnsFormato.length; f++) {
      btnsFormato[f].addEventListener("click", function () {
        sonido("click");
        actualizarFormato(this.getAttribute("data-formato"));
      });
    }

    dom.rangoCalidad.addEventListener("input", function () {
      estado.calidad = limitar(parseInt(this.value, 10) || 92, 50, 100);
      dom.calidadValor.textContent = estado.calidad + "%";
    });

    // Botones de descarga y copiado
    dom.btnDescargar.addEventListener("click", descargarActual);
    dom.btnCopiar.addEventListener("click", copiarActual);
    dom.btnDescargarZip.addEventListener("click", descargarTodoZip);

    // Atajos de teclado locales (I cuentagotas, Esc cancelar, flechas cambiar imagen)
    document.addEventListener("keydown", function (ev) {
      var tag = (ev.target && ev.target.tagName) ? ev.target.tagName.toLowerCase() : "";
      var enCampo = tag === "input" || tag === "textarea" || tag === "select" || (ev.target && ev.target.isContentEditable);

      if (ev.key === "Escape" && estado.cuentagotasActivo) {
        ev.preventDefault();
        desactivarCuentagotas();
        sonido("click");
        return;
      }

      if (enCampo || ev.ctrlKey || ev.metaKey || ev.altKey) return;

      if ((ev.key === "i" || ev.key === "I") && estado.items.length > 0) {
        ev.preventDefault();
        alternarCuentagotas();
        return;
      }

      if (estado.items.length > 1) {
        if (ev.key === "ArrowLeft") {
          ev.preventDefault();
          seleccionarIndice((estado.indiceActivo - 1 + estado.items.length) % estado.items.length);
        } else if (ev.key === "ArrowRight") {
          ev.preventDefault();
          seleccionarIndice((estado.indiceActivo + 1) % estado.items.length);
        }
      }
    });

    window.addEventListener("beforeunload", function () {
      if (dropzone && typeof dropzone.destruir === "function") {
        dropzone.destruir();
      }
    });
  }

  function cachearDom() {
    dom = {
      avisoError: $("aviso-error"),
      avisoErrorTexto: $("aviso-error-texto"),
      zonaCarga: $("zona-carga"),
      zonaVisor: $("zona-visor"),
      panelControles: $("panel-controles"),
      inputUrls: $("input-urls"),
      btnCargarUrls: $("btn-cargar-urls"),
      infoNombre: $("info-nombre"),
      infoDimensiones: $("info-dimensiones"),
      infoDeteccion: $("info-deteccion"),
      btnAnadirMas: $("btn-anadir-mas"),
      inputAnadirMas: $("input-anadir-mas"),
      btnLimpiarTodo: $("btn-limpiar-todo"),
      escenarioVisor: $("escenario-visor"),
      bannerCuentagotas: $("banner-cuentagotas"),
      canvasPreview: $("canvas-preview"),
      lupa: $("lupa-cuentagotas"),
      canvasLupa: $("canvas-lupa"),
      lupaMuestra: $("lupa-muestra"),
      lupaHex: $("lupa-hex"),
      zonaLote: $("zona-lote"),
      badgeLoteTotal: $("badge-lote-total"),
      listaLote: $("lista-lote"),
      colorHexBadge: $("color-hex-badge"),
      checkDetectarFondo: $("check-detectar-fondo"),
      btnCuentagotas: $("btn-cuentagotas"),
      inputColor: $("input-color"),
      muestraColorActual: $("muestra-color-actual"),
      inputHex: $("input-hex"),
      paletaColores: $("paleta-colores"),
      accionesColorLote: $("acciones-color-lote"),
      btnAplicarColorTodas: $("btn-aplicar-color-todas"),
      btnAutoTodas: $("btn-auto-todas"),
      rangoMargen: $("rango-margen"),
      valorMargen: $("valor-margen"),
      checkRecortarAlfa: $("check-recortar-alfa"),
      cajaTamanoFijo: $("caja-tamano-fijo"),
      inputLadoFijo: $("input-lado-fijo"),
      calidadValor: $("calidad-valor"),
      cajaCalidad: $("caja-calidad"),
      rangoCalidad: $("rango-calidad"),
      btnDescargar: $("btn-descargar"),
      txtBtnDescargar: $("txt-btn-descargar"),
      btnCopiar: $("btn-copiar"),
      btnDescargarZip: $("btn-descargar-zip"),
      txtBtnZip: $("txt-btn-zip"),
      barraProgresoCaja: $("barra-progreso-caja"),
      progresoTexto: $("progreso-texto"),
      progresoPorcentaje: $("progreso-porcentaje"),
      progresoRelleno: $("progreso-relleno")
    };
  }

  function iniciar() {
    cachearDom();
    inyectarIconos();
    vincularEventos();
    actualizarFormato("png");
    actualizarEstadoVista();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
